import type { FileUIPart, ToolUIPart } from 'ai';
import { describe, expect, it } from 'vitest';

import {
  idiMessagesSchema,
  idiRequestBodySchema,
  type IDIChatMessage,
} from './api-contracts.js';

const timestamp = '2026-04-01T09:00:00Z';
const filePart: FileUIPart = {
  type: 'file',
  mediaType: 'text/plain',
  url: 'https://example.test/receipt.txt',
};

function userMessage(
  id: string,
  ...parts: IDIChatMessage['parts']
): IDIChatMessage {
  return { id, role: 'user', metadata: { timestamp }, parts };
}

function componentPart(): ToolUIPart {
  return {
    type: 'tool-selectWeek',
    toolCallId: 'selection',
    state: 'output-available',
    input: { weekOf: '2026-04-06' },
    output: { confirmed: true },
  };
}

function assistantMessage(...parts: IDIChatMessage['parts']): IDIChatMessage {
  return { id: 'assistant', role: 'assistant', metadata: { timestamp }, parts };
}

describe('idiMessagesSchema', () => {
  it('accepts a file part when validating stored history', async () => {
    const history = [userMessage('earlier', filePart)];

    await expect(idiMessagesSchema.parseAsync(history)).resolves.toEqual(
      history
    );
  });
});

describe('idiRequestBodySchema', () => {
  it('accepts a non-empty generation request containing only text', async () => {
    const body = {
      messages: [userMessage('latest', { type: 'text', text: 'Hello.' })],
    };

    await expect(idiRequestBodySchema.parseAsync(body)).resolves.toEqual(body);
  });

  it('rejects a generation request when only an older message contains a file', async () => {
    const body = {
      messages: [
        userMessage('earlier', filePart),
        userMessage('latest', { type: 'text', text: 'Show spending.' }),
      ],
    };

    await expect(
      idiRequestBodySchema.safeParseAsync(body)
    ).resolves.toMatchObject({
      success: false,
    });
  });

  it.each(['2026-04-01T09:00:02Z', '2026-04-01T11:00:02+02:00'])(
    'accepts a component update when closedAt is %s',
    async (closedAt) => {
      const message = assistantMessage({
        ...componentPart(),
        toolMetadata: { closedAt },
      });

      await expect(
        idiRequestBodySchema.parseAsync({ message })
      ).resolves.toEqual({ message });
    }
  );

  it.each(['yesterday', '2026-04-01T09:00:02'])(
    'rejects a component update when closedAt has no valid ISO timezone (%s)',
    async (closedAt) => {
      const message = assistantMessage({
        ...componentPart(),
        toolMetadata: { closedAt },
      });

      await expect(
        idiRequestBodySchema.safeParseAsync({ message })
      ).resolves.toMatchObject({
        success: false,
      });
    }
  );

  it('rejects a component update when sibling text is still streaming', async () => {
    const message = assistantMessage(componentPart(), {
      type: 'text',
      text: 'Here it is.',
      state: 'streaming',
    });

    await expect(
      idiRequestBodySchema.safeParseAsync({ message })
    ).resolves.toMatchObject({
      success: false,
    });
  });
});
