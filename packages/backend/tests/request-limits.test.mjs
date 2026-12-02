import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';

import {
  AGENT_CONTEXT_MAX_MESSAGES,
  assertRequestSize,
  IDI_REQUEST_MAX_BYTES,
  IDI_REQUEST_SIZE_ERROR,
  trimMessagesForAgent,
} from '@intent-driven-interface/backend/trim-messages-for-agent';
import { test } from 'vitest';

import { textMessage } from './chat-fixtures.mjs';

const serializeMessages = (messages) => JSON.stringify({ messages });

function assertSizeError(run) {
  assert.throws(run, { name: 'RangeError', message: IDI_REQUEST_SIZE_ERROR });
}

test('counts UTF-8 bytes including the generation wrapper at the request size boundary', () => {
  const empty = textMessage('user', 'user', '');
  const textBudget = 256 * 1024 - Buffer.byteLength(serializeMessages([empty]));
  const text =
    'é'.repeat(Math.floor(textBudget / 2)) + 'a'.repeat(textBudget % 2);
  const atLimit = [textMessage(empty.id, 'user', text)];
  const overLimit = [textMessage(empty.id, 'user', `${text}a`)];

  assert.doesNotThrow(() => assertRequestSize(serializeMessages(atLimit)));
  assert.deepEqual(trimMessagesForAgent(atLimit), atLimit);
  assertSizeError(() => assertRequestSize(serializeMessages(overLimit)));
  assertSizeError(() => trimMessagesForAgent(overLimit));
});

test('drops a whole older exchange when only the current exchange fits the byte limit', () => {
  const largeText = 'a'.repeat(Math.floor((IDI_REQUEST_MAX_BYTES * 3) / 4));
  const older = [
    textMessage('old-user', 'user', 'Earlier question'),
    textMessage('old-assistant', 'assistant', largeText),
  ];
  const current = [
    textMessage('current-user', 'user', largeText),
    textMessage('current-assistant', 'assistant', 'Current reply'),
  ];

  assert.deepEqual(trimMessagesForAgent([...older, ...current]), current);
});

test('rejects a current exchange over the message count limit instead of splitting it', () => {
  const user = textMessage('user', 'user', 'Open a series of components');
  const assistants = Array.from(
    { length: AGENT_CONTEXT_MAX_MESSAGES },
    (_, index) =>
      textMessage(`assistant-${index}`, 'assistant', 'Component update')
  );
  const atLimit = [user, ...assistants.slice(1)];

  assert.deepEqual(trimMessagesForAgent(atLimit), atLimit);
  assert.throws(() => trimMessagesForAgent([user, ...assistants]), {
    name: 'RangeError',
    message: `The current exchange exceeds ${AGENT_CONTEXT_MAX_MESSAGES} messages.`,
  });
});
