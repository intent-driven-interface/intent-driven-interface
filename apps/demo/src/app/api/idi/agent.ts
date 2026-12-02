import 'server-only';
import { IDIAgent, gateway } from '@intent-driven-interface/backend';
import { componentSchemas } from '../../../components/idi/component-schemas';

export const demoAgent = new IDIAgent({
  componentSchemas,
  model: gateway('openai/gpt-oss-20b'),
  providerOptions: { gateway: { order: ['groq'], sort: 'ttft' } },
  instructions: `You are Future Bank’s assistant. Keep replies brief and focused on the request. Mention that this is a demo only if asked.`,
});
