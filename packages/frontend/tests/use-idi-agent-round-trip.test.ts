// @vitest-environment jsdom

import { IDIAgent } from '@intent-driven-interface/backend';
import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import { act, cleanup, waitFor } from '@testing-library/react';
import { convertArrayToReadableStream, MockLanguageModelV4 } from 'ai/test';
import { afterEach, expect, it, vi } from 'vitest';

import {
  componentId,
  componentSchemas,
  componentToolType,
  deferred,
  draftOutput,
  editedInput,
  finalOutput,
  getComponent,
  initialInput,
  renderIDI,
  renderParts,
  stubEndpoint,
  toolCallId,
} from './use-idi-lifecycle.fixture.js';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('streams a component from IDIAgent, sends its final result back to the model, and replays without echoing', async () => {
  const finishOpeningTurn = deferred<void>();
  const openingText = 'Here is the note editor.';
  const followUpText = 'Your note was saved.';
  const textId = 'assistant-text';
  const model = new MockLanguageModelV4({
    doStream: [
      {
        stream: new ReadableStream({
          async start(controller) {
            // Update the existing text part after the tool call so observing the
            // text proves the tool arrived without displacing it as the last part.
            controller.enqueue({ type: 'text-start', id: textId });
            controller.enqueue({
              type: 'tool-call',
              toolCallId,
              toolName: componentId,
              input: JSON.stringify(initialInput),
            });
            controller.enqueue({
              type: 'text-delta',
              id: textId,
              delta: openingText,
            });
            controller.enqueue({ type: 'text-end', id: textId });
            await finishOpeningTurn.promise;
            controller.enqueue({
              type: 'finish',
              finishReason: { unified: 'tool-calls', raw: undefined },
              usage,
            });
            controller.close();
          },
        }),
      },
      {
        stream: convertArrayToReadableStream([
          { type: 'text-start', id: textId },
          { type: 'text-delta', id: textId, delta: followUpText },
          { type: 'text-end', id: textId },
          {
            type: 'finish',
            finishReason: { unified: 'stop', raw: undefined },
            usage,
          },
        ]),
      },
    ],
  });
  const stored = new Map<string, IDIChatMessage>();
  const onMessageUpdate = vi.fn((message: IDIChatMessage) => {
    stored.set(message.id, message);
  });
  const agent = new IDIAgent({ model, componentSchemas });
  const { fetch, receiveBody } = stubEndpoint((request) =>
    agent.handleChatRequest(request, { onMessageUpdate })
  );
  const { result, unmount } = renderIDI();

  let openingTurn: Promise<void> | undefined;
  try {
    await act(async () => {
      openingTurn = result.current.sendMessage('Open the note editor');
    });
    await waitFor(() => {
      expect(result.current.status).toBe('streaming');
      expect(renderParts(result.current.messages)).toContainEqual(
        expect.objectContaining({ type: 'text', text: openingText })
      );
    });
    expect(
      renderParts(result.current.messages).map(({ type }) => type)
    ).not.toContain('render-component');
    expect(onMessageUpdate).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => {
      finishOpeningTurn.resolve();
      await openingTurn;
    });
  }

  expect(result.current.status).toBe('ready');
  expect(result.current.error).toBeUndefined();
  expect(getComponent(result.current.messages)).toMatchObject({
    isLive: true,
    toolState: 'input-available',
    componentInput: initialInput,
  });
  const [userMessage, assistantMessage] = result.current.messages;
  expect(
    onMessageUpdate.mock.calls.map(([message]) => [message.role, message.id])
  ).toEqual([
    ['user', userMessage?.id],
    ['assistant', assistantMessage?.id],
  ]);
  expect(fetch).toHaveBeenCalledTimes(1);

  await act(async () => {
    const actions = getComponent(result.current.messages).componentProps;
    actions.setComponentInput(editedInput);
    actions.setComponentOutput?.(draftOutput);
  });
  await waitFor(() => expect(onMessageUpdate).toHaveBeenCalledTimes(4));
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(model.doStreamCalls).toHaveLength(1);
  expect(getComponent(result.current.messages)).toMatchObject({
    componentInputInitial: initialInput,
    componentProps: {
      componentInput: editedInput,
      componentOutput: draftOutput,
    },
  });

  await act(async () => {
    await getComponent(result.current.messages).componentProps.closeComponent({
      setComponentOutput: finalOutput,
    });
  });

  expect(result.current.status).toBe('ready');
  expect(result.current.error).toBeUndefined();
  expect(renderParts(result.current.messages)).toContainEqual(
    expect.objectContaining({ type: 'text', text: followUpText })
  );
  expect(getComponent(result.current.messages)).toMatchObject({
    isLive: false,
    componentInput: editedInput,
    componentOutput: finalOutput,
  });
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(receiveBody).toHaveBeenNthCalledWith(4, {
    message: expect.objectContaining({
      id: assistantMessage?.id,
      role: 'assistant',
      parts: expect.arrayContaining([
        expect.objectContaining({
          type: componentToolType,
          toolCallId,
          state: 'output-available',
          input: initialInput,
          output: finalOutput,
          toolMetadata: {
            componentInputState: editedInput,
            closedAt: expect.any(String),
          },
        }),
      ]),
    }),
  });
  expect(model.doStreamCalls).toHaveLength(2);
  expect(model.doStreamCalls[1]?.prompt).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        role: 'assistant',
        content: expect.arrayContaining([
          expect.objectContaining({
            type: 'tool-call',
            toolCallId,
            toolName: componentId,
            input: initialInput,
          }),
        ]),
      }),
      expect.objectContaining({
        role: 'tool',
        content: expect.arrayContaining([
          expect.objectContaining({
            type: 'tool-result',
            toolCallId,
            toolName: componentId,
            output: {
              type: 'json',
              value: {
                              closedAt: expect.any(String),
                              inputOverride: editedInput,
                              output: finalOutput,
                            },
            },
          }),
        ]),
      }),
    ])
  );
  expect(
    onMessageUpdate.mock.calls.slice(2).map(([message]) => message.id)
  ).toEqual(Array(4).fill(assistantMessage?.id));

  unmount();
  const replay = renderIDI([...stored.values()]);
  await act(async () => {});
  expect(getComponent(replay.result.current.messages)).toMatchObject({
    isLive: false,
    componentInputInitial: initialInput,
    componentInput: editedInput,
    componentOutput: finalOutput,
  });
  expect(renderParts(replay.result.current.messages)).toContainEqual(
    expect.objectContaining({ type: 'text', text: followUpText })
  );
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(onMessageUpdate).toHaveBeenCalledTimes(6);
});
