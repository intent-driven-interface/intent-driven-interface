// @vitest-environment jsdom

import { act, cleanup, waitFor } from '@testing-library/react';
import { createUIMessageStreamResponse, type UIMessageChunk } from 'ai';
import { convertArrayToReadableStream } from 'ai/test';
import { afterEach, expect, it, vi } from 'vitest';

import {
  componentToolType,
  deferred,
  draftOutput,
  editedInput,
  finalOutput,
  getComponent,
  initialInput,
  openComponentMessage,
  renderIDI,
  stubEndpoint,
  toolCallId,
} from './use-idi-lifecycle.fixture.js';

const openWithDraft = () =>
  openComponentMessage({
    componentInputState: editedInput,
    componentOutputState: draftOutput,
  });

function controlledEndpoint() {
  return stubEndpoint(() => {
    throw new Error('Unexpected IDI request');
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('keeps the draft live until close is acknowledged, then exposes the final output and follows up', async () => {
  const acknowledgment = deferred<Response>();
  const followUp = deferred<Response>();
  const { fetch, receiveBody, respond } = controlledEndpoint();
  respond
    .mockReturnValueOnce(acknowledgment.promise)
    .mockReturnValueOnce(followUp.promise);
  const openMessage = openWithDraft();
  const { result } = renderIDI([openMessage]);

  let close: Promise<void> | undefined;
  await act(async () => {
    close = getComponent(result.current.messages).componentProps.closeComponent(
      {
        setComponentOutput: finalOutput,
      }
    );
  });

  const finalSnapshot = {
    ...openMessage,
    parts: [
      {
        type: componentToolType,
        toolCallId,
        state: 'output-available',
        input: initialInput,
        output: finalOutput,
        toolMetadata: {
          componentInputState: editedInput,
          closedAt: expect.any(String),
        },
      },
    ],
  };
  await waitFor(() =>
    expect(receiveBody).toHaveBeenCalledExactlyOnceWith({
      message: finalSnapshot,
    })
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(getComponent(result.current.messages)).toMatchObject({
    toolState: 'output-available',
    isLive: true,
    componentInputInitial: initialInput,
    componentProps: {
      componentInput: editedInput,
      componentOutput: draftOutput,
    },
  });

  await act(async () => {
    acknowledgment.resolve(new Response(null, { status: 204 }));
  });
  await waitFor(() =>
    expect(receiveBody).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ messages: [finalSnapshot] })
    )
  );
  expect(getComponent(result.current.messages)).toMatchObject({
    isLive: false,
    componentInput: editedInput,
    componentOutput: finalOutput,
  });

  await act(async () => {
    followUp.resolve(
      createUIMessageStreamResponse({
        stream: convertArrayToReadableStream<UIMessageChunk>([
          { type: 'finish', finishReason: 'stop' },
        ]),
      })
    );
    await expect(close).resolves.toBeUndefined();
  });
  expect(result.current.error).toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('keeps the edited draft open and skips follow-up if the close update fails', async () => {
  const acknowledgment = deferred<Response>();
  const { fetch, respond } = controlledEndpoint();
  respond.mockReturnValueOnce(acknowledgment.promise);
  const { result } = renderIDI([openWithDraft()]);

  let close: Promise<void> | undefined;
  await act(async () => {
    close = getComponent(result.current.messages).componentProps.closeComponent(
      {
        setComponentOutput: finalOutput,
      }
    );
  });
  await waitFor(() => expect(respond).toHaveBeenCalledTimes(1));

  const expectedError = 'Message update failed (HTTP 500)';
  await act(async () => {
    const rejected = expect(close).rejects.toThrow(expectedError);
    acknowledgment.resolve(new Response(null, { status: 500 }));
    await rejected;
  });

  expect(result.current.status).toBe('ready');
  expect(result.current.error?.message).toBe(expectedError);
  expect(getComponent(result.current.messages)).toMatchObject({
    isLive: true,
    componentInputInitial: initialInput,
    componentProps: {
      componentInput: editedInput,
      componentOutput: draftOutput,
    },
  });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('queues the final snapshot behind an in-flight draft update, even if the draft fails', async () => {
  const draftResponse = deferred<Response>();
  const closeResponse = deferred<Response>();
  const { fetch, receiveBody, respond } = controlledEndpoint();
  respond
    .mockReturnValueOnce(draftResponse.promise)
    .mockReturnValueOnce(closeResponse.promise);
  const message = openComponentMessage({ componentOutputState: draftOutput });
  const { result } = renderIDI([message]);

  let close: Promise<void> | undefined;
  await act(async () => {
    const actions = getComponent(result.current.messages).componentProps;
    actions.setComponentInput(editedInput);
    close = actions.closeComponent({ agentFollowUp: false });
  });

  await waitFor(() =>
    expect(receiveBody).toHaveBeenCalledExactlyOnceWith({
      message: {
        ...message,
        parts: [
          {
            type: componentToolType,
            toolCallId,
            state: 'output-available',
            input: initialInput,
            toolMetadata: {
              componentInputState: editedInput,
              componentOutputState: draftOutput,
            },
          },
        ],
      },
    })
  );
  expect(fetch).toHaveBeenCalledTimes(1);

  await act(async () => {
    draftResponse.resolve(new Response(null, { status: 500 }));
  });
  await waitFor(() =>
    expect(receiveBody).toHaveBeenNthCalledWith(2, {
      message: {
        ...message,
        parts: [
          {
            type: componentToolType,
            toolCallId,
            state: 'output-available',
            input: initialInput,
            output: draftOutput,
            toolMetadata: {
              componentInputState: editedInput,
              closedAt: expect.any(String),
            },
          },
        ],
      },
    })
  );
  expect(getComponent(result.current.messages).isLive).toBe(true);

  await act(async () => {
    closeResponse.resolve(new Response(null, { status: 204 }));
    await expect(close).resolves.toBeUndefined();
  });

  expect(getComponent(result.current.messages)).toMatchObject({
    isLive: false,
    componentOutput: draftOutput,
  });
  expect(result.current.error).toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(2);
});
