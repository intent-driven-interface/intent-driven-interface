import 'server-only';
import { IDIAgent, gateway } from '@intent-driven-interface/backend';

export function createDemoAgent() {
  return new IDIAgent({
    model: gateway('openai/gpt-oss-20b'),
    providerOptions: { gateway: { order: ['groq'], sort: 'ttft' } },
    instructions: 'You are the logistics assistant in Flowdock.',
  });
}
