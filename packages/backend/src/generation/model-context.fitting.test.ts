import { describe, expect, it } from 'vitest';

import type { IDIChatMessage } from '../api-contracts.js';
import { fitModelContext } from './model-context.fitting.js';

function textMessage(
  id: string,
  role: 'user' | 'assistant',
  text: string,
  timestamp: string
): IDIChatMessage {
  return { id, role, metadata: { timestamp }, parts: [{ type: 'text', text }] };
}

describe('fitModelContext', () => {
  it('keeps older exchanges in order but timestamps only the current exchange', async () => {
    const currentTimestamp = '2026-04-01T09:00:02Z';
    const messages = [
      textMessage('earlier', 'user', 'Past question', '2026-04-01T09:00:00Z'),
      textMessage('reply', 'assistant', 'Past reply', '2026-04-01T09:00:01Z'),
      textMessage('current', 'user', 'New question', currentTimestamp),
    ];

    await expect(
      fitModelContext(messages, { instructions: 'Be concise.', tools: {} })
    ).resolves.toMatchObject({
      modelMessages: [
        { role: 'user', content: [{ type: 'text', text: 'Past question' }] },
        { role: 'assistant', content: [{ type: 'text', text: 'Past reply' }] },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `(sent at: ${currentTimestamp}): New question`,
            },
          ],
        },
      ],
    });
  });
});
