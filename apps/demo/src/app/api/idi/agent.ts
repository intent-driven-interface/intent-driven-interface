import 'server-only';
import { IDIAgent, gateway } from '@intent-driven-interface/backend';
import { componentDefinitions } from '../../../components/idi/component-definitions';

export const demoAgent = new IDIAgent({
  componentDefinitions,
  model: gateway('openai/gpt-oss-20b'),
  providerOptions: { gateway: { order: ['groq'], sort: 'ttft' } },
  instructions: `You are Future Bank’s assistant. Keep replies brief and focused on the request. Mention that this is a demo only if asked.`,
});
