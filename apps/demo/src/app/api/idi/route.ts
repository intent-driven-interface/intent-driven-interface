import { demoAgent } from '../../../server/idi/agent';

export const runtime = 'nodejs';

export function POST(request: Request) {
  return demoAgent.handleChatRequest(request);
}
