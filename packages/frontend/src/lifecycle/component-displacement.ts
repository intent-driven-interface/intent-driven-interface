import { type IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import { type ToolUIPart } from 'ai';

import type { ComponentSchemas } from '@intent-driven-interface/backend/component-schemas';
import { isComponentId } from '../component-map/is-component-id.js';
import {
  canMutateComponentMessage,
  mapComponentMessages,
  type SetMessages,
} from './component-message-mutation.js';
import {
  finalizeComponentPart,
  getComponentIdFromToolType,
  isComponentToolPart,
  matchesComponentToolCall,
  readToolMetadata,
} from './component-part.js';

const getLatestPart = (messages: IDIChatMessage[]) =>
  messages.at(-1)?.parts.at(-1);

const isRegisteredComponentPart = (
  part: ToolUIPart,
  componentSchemas: ComponentSchemas
) => isComponentId(componentSchemas, getComponentIdFromToolType(part.type));

export const finalizeDisplacedComponents = (
  messages: IDIChatMessage[],
  componentSchemas: ComponentSchemas,
  keepLatest: boolean
) => {
  const lastPart = keepLatest ? getLatestPart(messages) : undefined;
  return mapComponentMessages(messages, (part) =>
    part !== lastPart && isRegisteredComponentPart(part, componentSchemas)
      ? finalizeComponentPart(part)
      : part
  );
};

/** Checks before reconciling: SDK setMessages emits even for an unchanged array. */
export const hasInactiveComponents = (
  messages: IDIChatMessage[],
  componentSchemas: ComponentSchemas
): boolean =>
  messages.some(
    (message, messageIndex) =>
      canMutateComponentMessage(message) &&
      message.parts.some(
        (part, partIndex) =>
          isComponentToolPart(part) &&
          isRegisteredComponentPart(part, componentSchemas) &&
          !readToolMetadata(part).closedAt &&
          (messageIndex !== messages.length - 1 ||
            partIndex !== message.parts.length - 1)
      )
  );

/** Prevents a delayed update from resuming an invocation displaced by a new action. */
export const isLatestComponent = (
  setMessages: SetMessages,
  toolCallId: string
): boolean => {
  let isLatest = false;
  setMessages((messages) => {
    isLatest = matchesComponentToolCall(getLatestPart(messages), toolCallId);
    return messages;
  });
  return isLatest;
};
