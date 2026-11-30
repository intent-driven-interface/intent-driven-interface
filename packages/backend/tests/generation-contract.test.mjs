import assert from 'node:assert/strict';
import { TransformStream } from 'node:stream/web';

import { setImmediate } from 'node:timers/promises';
import {
  AGENT_CONTEXT_MAX_MESSAGES,
  IDIAgent,
} from '@intent-driven-interface/backend';
import {
  parseJsonEventStream,
  readUIMessageStream,
  simulateReadableStream,
  uiMessageChunkSchema,
} from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { test } from 'vitest';

const timestamp = '2026-04-01T09:00:00Z';
const componentId = 'selectWeek';
const componentPartType = `tool-${componentId}`;
const toolCallId = 'week-selection';
const originalInput = { weekOf: '2026-04-06' };
const componentMap = {
  [componentId]: {
    inputSchema: {
      type: 'object',
      properties: { weekOf: { type: 'string' } },
      required: ['weekOf'],
      additionalProperties: false,
    },
    outputSchema: {
      type: 'object',
      properties: { confirmed: { type: 'boolean' } },
      required: ['confirmed'],
      additionalProperties: false,
    },
  },
};

function textMessage(id, role, text) {
  return { id, role, metadata: { timestamp }, parts: [{ type: 'text', text }] };
}

function textChunks(...deltas) {
  const id = 'reply-text';
  return [
    { type: 'text-start', id },
    ...deltas.map((delta) => ({ type: 'text-delta', id, delta })),
    { type: 'text-end', id },
  ];
}

function modelStream(finishReason, ...parts) {
  return {
    stream: simulateReadableStream({
      initialDelayInMs: null,
      chunkDelayInMs: null,
      chunks: [
        { type: 'stream-start', warnings: [] },
        ...parts,
        {
          type: 'finish',
          finishReason: { unified: finishReason, raw: undefined },
          usage: {
            inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
            outputTokens: { total: 1, text: 1, reasoning: 0 },
          },
        },
      ],
    }),
  };
}

function readUIChunks(response) {
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/event-stream\b/);
  assert.equal(response.headers.get('x-vercel-ai-ui-message-stream'), 'v1');
  assert.ok(response.body);
  return parseJsonEventStream({
    stream: response.body,
    schema: uiMessageChunkSchema,
  }).pipeThrough(
    new TransformStream({
      transform(result, controller) {
        if (!result.success) throw result.error;
        controller.enqueue(result.value);
      },
    })
  );
}

async function readAssistant(response, previousMessage) {
  let assistant;
  for await (const snapshot of readUIMessageStream({
    // The SDK updates its continuation seed in place as it reads chunks.
    message: globalThis.structuredClone(previousMessage),
    stream: readUIChunks(response),
    terminateOnError: true,
  })) {
    assistant = snapshot;
  }
  assert.ok(assistant, 'expected an assistant message in the UI stream');
  return assistant;
}

test('saves the latest user before one model call and publishes only the completed assistant', async () => {
  const latestUser = textMessage('new-user', 'user', 'Show me another week.');
  const messages = [
    textMessage('old-user', 'user', 'Show me this week.'),
    textMessage('old-assistant', 'assistant', 'Here it is.'),
    latestUser,
  ];
  const events = [];
  const model = new MockLanguageModelV4({
    doStream() {
      events.push('model');
      return modelStream('tool-calls', ...textChunks('Pick a ', 'week.'), {
        type: 'tool-call',
        toolName: componentId,
        toolCallId,
        input: JSON.stringify(originalInput),
      });
    },
  });
  const agent = new IDIAgent({
    model,
    async onMessageUpdate(message) {
      await setImmediate();
      events.push(message);
    },
  });

  const response = await agent.handleChatRequest({ messages, componentMap });
  const assistant = await readAssistant(response);

  assert.deepEqual(events, [latestUser, 'model', assistant]);
  assert.equal(assistant.role, 'assistant');
  assert.ok(assistant.id);
  assert.ok(messages.every(({ id }) => id !== assistant.id));
  assert.equal(
    new Date(assistant.metadata.timestamp).toISOString(),
    assistant.metadata.timestamp
  );
  const text = assistant.parts.find(({ type }) => type === 'text');
  assert.equal(text?.text, 'Pick a week.');
  assert.equal(text?.state, 'done');
  const component = assistant.parts.find(
    ({ type }) => type === componentPartType
  );
  assert.equal(component?.toolCallId, toolCallId);
  assert.deepEqual(component.input, originalInput);
  assert.equal(component.state, 'input-available');
  assert.equal(model.doStreamCalls.length, 1);
  assert.equal(model.doGenerateCalls.length, 0);
  const [tool] = model.doStreamCalls[0].tools;
  assert.equal(tool.name, componentId);
  assert.deepEqual(tool.inputSchema, componentMap[componentId].inputSchema);
});

test('continues the assistant with bounded, timestamped context and projects finalized component results', async () => {
  const inputOverride = { weekOf: '2026-04-13' };
  const output = { confirmed: true };
  const user = textMessage('latest-user', 'user', 'Show me next week.');
  const previousAssistant = {
    id: 'existing-assistant',
    role: 'assistant',
    metadata: { timestamp: '2026-04-01T09:00:01+00:00' },
    parts: [
      { type: 'step-start' },
      { type: 'text', text: 'Pick a week.' },
      {
        type: componentPartType,
        toolCallId,
        state: 'output-available',
        input: originalInput,
        output,
        toolMetadata: {
          componentInputState: inputOverride,
          componentOutputState: { draft: true },
          closedAt: '2026-04-01T09:00:02Z',
        },
      },
    ],
  };
  const olderMessages = Array.from(
    { length: AGENT_CONTEXT_MAX_MESSAGES },
    (_, index) =>
      textMessage(
        `history-${index}`,
        index % 2 === 0 ? 'user' : 'assistant',
        `History ${index}.`
      )
  );
  const request = {
    messages: [...olderMessages, user, previousAssistant],
    componentMap,
  };
  const originalRequest = globalThis.structuredClone(request);
  const model = new MockLanguageModelV4({
    doStream: () => modelStream('stop', ...textChunks('Week confirmed.')),
  });
  const updates = [];
  const agent = new IDIAgent({
    model,
    onMessageUpdate: (message) => updates.push(message),
  });

  const response = await agent.handleChatRequest(request);
  const assistant = await readAssistant(response, previousAssistant);

  assert.deepEqual(updates, [assistant]);
  assert.equal(assistant.id, previousAssistant.id);
  assert.deepEqual(assistant.metadata, previousAssistant.metadata);
  assert.deepEqual(
    assistant.parts.slice(0, previousAssistant.parts.length),
    previousAssistant.parts
  );
  assert.equal(assistant.parts.at(-1).text, 'Week confirmed.');
  assert.deepEqual(request, originalRequest);

  assert.equal(model.doStreamCalls.length, 1);
  const { prompt } = model.doStreamCalls[0];
  const dialogue = prompt.filter(
    ({ role }) => role === 'user' || role === 'assistant'
  );
  assert.equal(dialogue.length, AGENT_CONTEXT_MAX_MESSAGES);
  assert.deepEqual(
    dialogue
      .slice(0, -1)
      .map(({ role, content }) => [
        role,
        content.map(({ text }) => text).join(''),
      ]),
    [...olderMessages.slice(2), user].map(({ role, metadata, parts }) => [
      role,
      `[${metadata.timestamp}]\n${parts[0].text}`,
    ])
  );
  const assistantContext = dialogue.at(-1);
  assert.equal(assistantContext.role, 'assistant');
  assert.equal(
    assistantContext.content[0].text,
    `[${previousAssistant.metadata.timestamp}]\n`
  );
  const call = assistantContext.content.find(
    ({ type }) => type === 'tool-call'
  );
  assert.equal(call?.toolName, componentId);
  assert.equal(call.toolCallId, toolCallId);
  assert.deepEqual(call.input, originalInput);
  const resultMessage = prompt.at(-1);
  assert.equal(resultMessage.role, 'tool');
  assert.equal(resultMessage.content.length, 1);
  const [result] = resultMessage.content;
  assert.equal(result.type, 'tool-result');
  assert.equal(result.toolName, componentId);
  assert.equal(result.toolCallId, toolCallId);
  assert.deepEqual(result.output, {
    type: 'json',
    value: { inputOverride, output },
  });
});

test('does not publish a partial assistant message when generation is interrupted', async () => {
  const user = textMessage('new-user', 'user', 'Start a reply.');
  const model = new MockLanguageModelV4({
    doStream: () => modelStream('interrupted', ...textChunks('Partial reply')),
  });
  const updates = [];
  const agent = new IDIAgent({
    model,
    onMessageUpdate: (message) => updates.push(message),
  });

  const response = await agent.handleChatRequest({
    messages: [user],
    componentMap: {},
  });
  const chunks = [];
  for await (const chunk of readUIChunks(response)) chunks.push(chunk);

  assert.ok(
    chunks.some(
      ({ type, delta }) => type === 'text-delta' && delta === 'Partial reply'
    )
  );
  assert.equal(
    chunks.find(({ type }) => type === 'finish')?.finishReason,
    'interrupted'
  );
  assert.deepEqual(updates, [user]);
});
