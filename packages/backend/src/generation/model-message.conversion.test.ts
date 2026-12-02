import type { ModelMessage, ToolUIPart } from 'ai';
import { describe, expect, it } from 'vitest';

import type { IDIChatMessage } from '../api-contracts.js';
import { convertIDIChatMessagesToModelMessages } from './model-message.conversion.js';

const sentAt = '2026-04-01T09:00:00+02:00';
const createdAt = '2026-04-01T07:00:01Z';
const closedAt = '2026-04-01T07:00:02Z';
const toolName = 'selectWeek';
const componentPartType: `tool-${typeof toolName}` = `tool-${toolName}`;
const toolCallId = 'week-selection';
const originalInput = { weekOf: '2026-04-06' };
const inputOverride = { weekOf: '2026-04-13' };
const output = { confirmed: true };

function userMessage(...parts: IDIChatMessage['parts']): IDIChatMessage {
  return { id: 'user', role: 'user', metadata: { timestamp: sentAt }, parts };
}

function assistantMessage(...parts: IDIChatMessage['parts']): IDIChatMessage {
  return {
    id: 'assistant',
    role: 'assistant',
    metadata: { timestamp: createdAt },
    parts,
  };
}

function finalizedPart(callId = toolCallId): ToolUIPart {
  return {
    type: componentPartType,
    toolCallId: callId,
    state: 'output-available',
    input: originalInput,
    output,
    toolMetadata: {
      closedAt,
      componentInputState: inputOverride,
      componentOutputState: { draft: true },
    },
  };
}

const toolResults = (messages: ModelMessage[]) =>
  messages
    .flatMap((message) => (message.role === 'tool' ? message.content : []))
    .filter((part) => part.type === 'tool-result');

describe('convertIDIChatMessagesToModelMessages', () => {
  it('prefixes only the first text part when the current user message starts the turn', async () => {
    const user = userMessage(
      { type: 'text', text: 'Show me next week.' },
      { type: 'text', text: 'In checking.' }
    );

    await expect(
      convertIDIChatMessagesToModelMessages([user], true)
    ).resolves.toEqual([
      {
        role: 'user',
        content: [
          { type: 'text', text: `(sent at: ${sentAt}): Show me next week.` },
          { type: 'text', text: 'In checking.' },
        ],
      },
    ]);
  });

  it('adds a standalone timestamp when the current user message has no text', async () => {
    const user = userMessage({ type: 'data-context', data: { week: 15 } });

    await expect(
      convertIDIChatMessagesToModelMessages([user], true)
    ).resolves.toEqual([
      {
        role: 'user',
        content: [{ type: 'text', text: `(sent at: ${sentAt}):` }],
      },
    ]);
  });

  it('adds the close time only to the trailing result when the current assistant starts the turn', async () => {
    const earlierCallId = 'earlier-selection';
    const messages = [
      userMessage({ type: 'text', text: 'Pick a week.' }),
      assistantMessage(finalizedPart(earlierCallId), finalizedPart()),
    ];
    const snapshot = structuredClone(messages);

    const projected = await convertIDIChatMessagesToModelMessages(
      messages,
      true
    );

    expect(projected[0]).toEqual({
      role: 'user',
      content: [{ type: 'text', text: 'Pick a week.' }],
    });
    expect(projected[1]).toMatchObject({
      role: 'assistant',
      content: [
        {
          type: 'tool-call',
          toolName,
          toolCallId: earlierCallId,
          input: originalInput,
        },
        { type: 'tool-call', toolName, toolCallId, input: originalInput },
      ],
    });
    expect(toolResults(projected)).toMatchObject([
      { toolCallId: earlierCallId },
      { toolCallId },
    ]);
    expect(toolResults(projected).map((part) => part.output)).toEqual([
      { type: 'json', value: { inputOverride, output } },
      { type: 'json', value: { closedAt, inputOverride, output } },
    ]);
    expect(messages).toEqual(snapshot);
  });

  it.each([
    {
      scenario: 'the exchange is historical',
      isCurrent: false,
      trailingText: false,
    },
    {
      scenario: 'text follows the result',
      isCurrent: true,
      trailingText: true,
    },
  ])(
    'omits the close time when $scenario',
    async ({ isCurrent, trailingText }) => {
      const assistant = assistantMessage(finalizedPart());
      if (trailingText)
        assistant.parts.push({ type: 'text', text: 'All set.' });

      const prompt = await convertIDIChatMessagesToModelMessages(
        [assistant],
        isCurrent
      );

      expect(toolResults(prompt).map((part) => part.output)).toEqual([
        { type: 'json', value: { inputOverride, output } },
      ]);
    }
  );
});
