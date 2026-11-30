import assert from 'node:assert/strict';

import { setImmediate } from 'node:timers/promises';
import { IDIAgent } from '@intent-driven-interface/backend';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, test } from 'vitest';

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
const userMessage = {
  id: 'user-1',
  role: 'user',
  metadata: { timestamp },
  parts: [{ type: 'text', text: 'Show me next week.' }],
};

function assertModelNotCalled(model) {
  assert.equal(model.doStreamCalls.length, 0);
  assert.equal(model.doGenerateCalls.length, 0);
}

test('awaits one component update before returning 204 without running the model', async () => {
  const model = new MockLanguageModelV4();
  const updates = [];
  const agent = new IDIAgent({
    model,
    async onMessageUpdate(message) {
      await setImmediate();
      updates.push(message);
    },
  });

  // A live component's undefined output was omitted by JSON serialization.
  const response = await agent.handleChatRequest({ message: componentMessage });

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
  const response = await new IDIAgent({ model }).handleChatRequest({
    message: componentMessage,
  });

  assert.equal(response.status, 204);
  assert.equal(response.body, null);
  assertModelNotCalled(model);
});

describe('rejects invalid chat bodies with 400 before persistence or generation', () => {
  const invalidBodies = {
    'empty generation history': { messages: [], componentMap: {} },
    'mixed request shapes': {
      message: componentMessage,
      messages: [userMessage],
      componentMap: {},
    },
    'invalid timestamp': {
      messages: [{ ...userMessage, metadata: { timestamp: 'yesterday' } }],
      componentMap: {},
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
    const agent = new IDIAgent({
      model,
      onMessageUpdate: (message) => updates.push(message),
    });

    const response = await agent.handleChatRequest(body);

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Invalid payload' });
    assert.deepEqual(updates, []);
    assertModelNotCalled(model);
  });
});

describe('returns a generic 500 when a write fails before generation', () => {
  const requests = {
    'component update': { message: componentMessage },
    'new user message': { messages: [userMessage], componentMap: {} },
  };

  test.each(Object.entries(requests))('%s', async (_name, request) => {
    const model = new MockLanguageModelV4();
    const updates = [];
    const agent = new IDIAgent({
      model,
      async onMessageUpdate(message) {
        updates.push(message.id);
        throw new Error('Private storage failure details');
      },
    });

    const response = await agent.handleChatRequest(request);

    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      error: 'Message update failed',
    });
    assert.deepEqual(updates, [(request.message ?? userMessage).id]);
    assertModelNotCalled(model);
  });
});
