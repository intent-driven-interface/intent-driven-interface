import { demoAgent } from './agent';

export const runtime = 'nodejs';

export function POST(request: Request) {
  return demoAgent.handleChatRequest(request);
}
