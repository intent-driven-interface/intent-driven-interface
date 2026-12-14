import assert from 'node:assert/strict';

import { setImmediate } from 'node:timers/promises';
import { IDIAgent, IDIRequestError } from '@intent-driven-interface/backend';
import {
  IDI_REQUEST_MAX_BYTES,
  IDI_REQUEST_SIZE_ERROR,
} from '@intent-driven-interface/backend/trim-messages-for-agent';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, test } from 'vitest';

import { createChatRequest, textMessage } from './chat-fixtures.mjs';

const timestamp = '2026-04-01T09:00:00Z';
const componentMessage = {
  id: 'assistant-1',
  role: 'assistant',
  metadata: { timestamp },
  parts: [
    {
      type: 'tool-selectWeek',
      toolCallId: 'call-1',
      state: 'output-available',
      input: { weekOf: '2026-04-06' },
      toolMetadata: { componentInputState: { weekOf: '2026-04-13' } },
    },
  ],
};
const userMessage = textMessage('user-1', 'user', 'Show me next week.');

function assertModelNotCalled(model) {
  assert.equal(model.doStreamCalls.length, 0);
  assert.equal(model.doGenerateCalls.length, 0);
}

test('awaits one component update before returning 204 without running the model', async () => {
  const model = new MockLanguageModelV4();
  const updates = [];
  const agent = new IDIAgent({
    model,
    componentDefinitions: {},
    beforeGenerate() {
      assert.fail('component updates must not call beforeGenerate');
    },
  });

  // A live component's undefined output was omitted by JSON serialization.
  const response = await agent.handleChatRequest(
    createChatRequest({ message: componentMessage }),
    {
      async onMessageUpdate(message) {
        await setImmediate();
        updates.push(message);
      },
    }
  );

  assert.equal(response.status, 204);
  assert.equal(response.body, null);
  assert.deepEqual(updates, [
    {
      ...componentMessage,
      parts: [{ ...componentMessage.parts[0], output: undefined }],
    },
  ]);
  assertModelNotCalled(model);
});

test('returns 204 for a valid component update without a callback', async () => {
  const model = new MockLanguageModelV4();
  const response = await new IDIAgent({
    model,
    componentDefinitions: {},
  }).handleChatRequest(createChatRequest({ message: componentMessage }));

  assert.equal(response.status, 204);
  assert.equal(response.body, null);
  assertModelNotCalled(model);
});

describe('rejects invalid chat bodies with 400 before persistence or generation', () => {
  const invalidBodies = {
    'empty generation history': { messages: [] },
    'mixed request shapes': {
      message: componentMessage,
      messages: [userMessage],
    },
    'unexpected tool definitions': {
      messages: [userMessage],
      componentMap: {},
    },
    'invalid timestamp': {
      messages: [{ ...userMessage, metadata: { timestamp: 'yesterday' } }],
    },
    'remote generation file': {
      messages: [
        {
          ...userMessage,
          parts: [
            {
              type: 'file',
              mediaType: 'text/plain',
              url: 'https://example.test/attachment.txt',
            },
          ],
        },
      ],
    },
    'inline generation file': {
      messages: [
        {
          ...userMessage,
          parts: [
            {
              type: 'file',
              mediaType: 'text/plain',
              url: 'data:text/plain;base64,SGVsbG8=',
            },
          ],
        },
      ],
    },
    'user-only update': { message: userMessage },
    'assistant update without a component': {
      message: { ...userMessage, role: 'assistant' },
    },
    'streaming component update': {
      message: {
        ...componentMessage,
        parts: [{ ...componentMessage.parts[0], state: 'input-streaming' }],
      },
    },
  };

  test.each(Object.entries(invalidBodies))('%s', async (_name, body) => {
    const model = new MockLanguageModelV4();
    const updates = [];
    const agent = new IDIAgent({ model, componentDefinitions: {} });

    const response = await agent.handleChatRequest(createChatRequest(body), {
      onMessageUpdate: (message) => updates.push(message),
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Invalid payload' });
    assert.deepEqual(updates, []);
    assertModelNotCalled(model);
  });
});

describe('returns a generic 500 when a write fails before generation', () => {
  const requests = {
    'component update': { message: componentMessage },
    'new user message': { messages: [userMessage] },
  };

  test.each(Object.entries(requests))('%s', async (_name, request) => {
    const model = new MockLanguageModelV4();
    const updates = [];
    const agent = new IDIAgent({ model, componentDefinitions: {} });

    const response = await agent.handleChatRequest(createChatRequest(request), {
      async onMessageUpdate(message) {
        updates.push(message.id);
        throw new Error('Private storage failure details');
      },
    });

    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      error: 'Message update failed',
    });
    assert.deepEqual(updates, [(request.message ?? userMessage).id]);
    assertModelNotCalled(model);
  });
});

test('returns a beforeGenerate rejection before saving or calling the model', async () => {
  const model = new MockLanguageModelV4();
  const agent = new IDIAgent({
    model,
    componentDefinitions: {},
    beforeGenerate({ messages }) {
      assert.deepEqual(messages, [userMessage]);
      throw new IDIRequestError(403, 'Generation is unavailable');
    },
  });

  const response = await agent.handleChatRequest(
    createChatRequest({ messages: [userMessage] }),
    { onMessageUpdate: () => assert.fail('rejected message must not be saved') }
  );

  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), {
    error: 'Generation is unavailable',
  });
  assertModelNotCalled(model);
});

test('accepts a component update at the byte limit and rejects an over-limit update', async () => {
  const model = new MockLanguageModelV4();
  const updates = [];
  const agent = new IDIAgent({ model, componentDefinitions: {} });
  const json = JSON.stringify({ message: componentMessage });
  const encoder = new globalThis.TextEncoder();
  const weekOf =
    componentMessage.parts[0].toolMetadata.componentInputState.weekOf;
  const valueStart = json.lastIndexOf(weekOf);
  const prefix = encoder.encode(json.slice(0, valueStart));
  const suffix = encoder.encode(json.slice(valueStart + weekOf.length));
  const character = 'é';
  const characterBytes = encoder.encode(character);
  const padding = 'a'.repeat(
    IDI_REQUEST_MAX_BYTES -
      prefix.length -
      suffix.length -
      characterBytes.length
  );
  // Split a multibyte character across chunks; it must survive decoding intact.
  const bodyChunks = [
    prefix,
    characterBytes.subarray(0, 1),
    characterBytes.subarray(1),
    encoder.encode(padding),
    suffix,
  ];
  const send = (chunks) =>
    agent.handleChatRequest(
      createChatRequest(undefined, {
        body: new globalThis.ReadableStream({
          start(controller) {
            for (const chunk of chunks) controller.enqueue(chunk);
            controller.close();
          },
        }),
        duplex: 'half',
      }),
      { onMessageUpdate: (message) => updates.push(message) }
    );

  const accepted = await send(bodyChunks);
  const rejected = await send([...bodyChunks, encoder.encode(' ')]);

  assert.equal(accepted.status, 204);
  assert.equal(rejected.status, 413);
  assert.deepEqual(await rejected.json(), { error: IDI_REQUEST_SIZE_ERROR });
  assert.equal(updates.length, 1);
  assert.equal(
    updates[0].parts[0].toolMetadata.componentInputState.weekOf,
    character + padding
  );
  assertModelNotCalled(model);
});
