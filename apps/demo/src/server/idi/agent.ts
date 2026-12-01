import 'server-only';
import { IDIAgent, gateway } from '@intent-driven-interface/backend';
import { componentSchemas } from '../../components/idi/component-schemas';

export function createDemoAgent() {
  return new IDIAgent({
    componentSchemas,
    model: gateway('openai/gpt-oss-20b'),
    providerOptions: { gateway: { order: ['groq'], sort: 'ttft' } },
    instructions: 'You are the logistics assistant in Flowdock.',
  });
}
