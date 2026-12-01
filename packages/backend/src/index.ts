export type { IDIChatMessage, IDIRequestBody } from './api-contracts.js';
export { defaultAgentSettings } from './agent/default.instructions.js';
export {
  IDIAgent,
  type IDIAgentOptions,
  type IDIChatRequestOptions,
  type OnMessageUpdate,
} from './agent/idi-agent.js';
export { IDIRequestError } from './agent/idi-request-error.js';
export {
  trimMessagesForAgent,
  AGENT_CONTEXT_MAX_MESSAGES,
} from './trim-messages-for-agent.js';
export { gateway } from 'ai';
