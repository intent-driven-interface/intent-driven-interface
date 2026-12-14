import type {
  IDIChatMessage,
  UIToolMetadata,
} from '@intent-driven-interface/backend/api-contracts';
import {
  defineComponent,
  schema,
} from '@intent-driven-interface/backend/component-definitions';
import { renderHook } from '@testing-library/react';
import { expect, vi } from 'vitest';

import {
  defineComponentGraphic,
  type IDIRenderMessage,
  useIDI,
} from '../src/index.js';

export const componentId = 'editNote';
export const componentToolType = `tool-${componentId}`;
export const toolCallId = 'edit-note-call';
export const initialInput = { title: 'Original title' };
export const editedInput = { title: 'Edited title' };
export const draftOutput = { note: 'Draft note' };
export const finalOutput = { note: 'Saved note' };

const noteEditorDefinition = defineComponent({
  schema: {
    input: schema.object({ title: schema.string() }),
    output: schema.object({ note: schema.string() }),
  },
});

export const componentDefinitions = { [componentId]: noteEditorDefinition };

export const componentGraphics = {
  [componentId]: defineComponentGraphic<typeof noteEditorDefinition>({
    open: () => null,
    closed: () => null,
  }),
};

const backend = {
  url: 'https://idi.test/chat',
  requestHeaders: { Authorization: 'Bearer test-token' },
};

export function openComponentMessage(
  toolMetadata: UIToolMetadata = {}
): IDIChatMessage {
  return {
    id: 'open-editor-message',
    role: 'assistant',
    metadata: { timestamp: '2026-01-01T00:00:00.000Z' },
    parts: [
      {
        type: componentToolType,
        toolCallId,
        state: 'output-available',
        input: initialInput,
        output: undefined,
        toolMetadata,
      },
    ],
  };
}

export function renderIDI(initialMessages?: IDIChatMessage[]) {
  return renderHook(() =>
    useIDI({
      backend,
      componentDefinitions,
      componentGraphics,
      initialMessages,
    })
  );
}

type RenderMessages = IDIRenderMessage<typeof componentDefinitions>[];

export function renderParts(messages: RenderMessages) {
  return messages.flatMap(({ parts }) => parts);
}

export function getComponent(messages: RenderMessages) {
  const component = renderParts(messages).find(
    (part) => part.type === 'render-component'
  );
  if (!component)
    throw new Error(`Expected a rendered ${componentId} component`);
  return component;
}

export function stubEndpoint(
  handleRequest: (request: Request) => Response | Promise<Response>
) {
  const respond = vi.fn(handleRequest);
  const receiveBody = vi.fn<(body: unknown) => void>();
  const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
    const request = new Request(input, init);
    expect(request.url).toBe(backend.url);
    expect(request.method).toBe('POST');
    expect(request.headers.get('authorization')).toBe(
      backend.requestHeaders.Authorization
    );
    expect(request.headers.get('content-type')).toContain('application/json');
    receiveBody(await request.clone().json());
    return respond(request);
  });
  vi.stubGlobal('fetch', fetch);
  return { fetch, receiveBody, respond };
}

export function deferred<Value>() {
  let resolve = (_value: Value): void => {
    throw new Error('Deferred promise is not initialized');
  };
  const promise = new Promise<Value>((resolveValue) => {
    resolve = resolveValue;
  });
  return { promise, resolve };
}
