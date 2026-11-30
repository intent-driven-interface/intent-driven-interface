import { idiRequestBodySchema } from '@intent-driven-interface/backend/api-contracts';

import { createDemoAgent } from '../../../server/idi/agent';
import { isDemoAIAvailable } from '../../../server/idi/ai-availability';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = await idiRequestBodySchema.safeParseAsync(body);
  if (!parsed.success)
    return Response.json({ error: 'Invalid payload' }, { status: 400 });

  if ('messages' in parsed.data) {
    if (!isDemoAIAvailable())
      return Response.json(
        { error: 'AI generation is unavailable' },
        { status: 503 }
      );
    if (
      parsed.data.messages.some(({ parts }) =>
        parts.some(
          (part) => part.type === 'file' || part.type === 'reasoning-file'
        )
      )
    )
      return Response.json(
        { error: 'Chat supports text messages only.' },
        { status: 400 }
      );
  }

  return createDemoAgent().handleChatRequest(body);
}
˝