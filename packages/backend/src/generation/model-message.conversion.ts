import { convertToModelMessages } from 'ai';

import { type IDIChatMessage, uiToolMetadataSchema } from '../api-contracts.js';

/**
 * Projects one exchange without changing stored messages or component output schemas.
 * Tool calls keep their original arguments; results carry the final outcome and any full input override.
 * @param messages Messages in the exchange, in conversation order.
 * @param isCurrentExchange If true, include the send time when the last message is from the user,
 * or the close time when the last message is from the assistant and ends with a finalized tool result.
 */
export const convertIDIChatMessagesToModelMessages = (
  messages: IDIChatMessage[],
  isCurrentExchange: boolean
) =>
  convertToModelMessages(
    messages.map((message, messageIndex): IDIChatMessage => {
      const triggersTurn =
        isCurrentExchange && messageIndex === messages.length - 1;
      const parts = message.parts.map((part, partIndex) => {
        if (
          !part.type.startsWith('tool-') ||
          !('toolCallId' in part) ||
          part.state !== 'output-available'
        )
          return part;
        const metadata = uiToolMetadataSchema.parse(part.toolMetadata ?? {});
        return {
          ...part,
          output: {
            ...(triggersTurn &&
            message.role === 'assistant' &&
            partIndex === message.parts.length - 1 &&
            metadata.closedAt
              ? { closedAt: metadata.closedAt }
              : {}),
            ...(metadata.componentInputState === undefined
              ? {}
              : { inputOverride: metadata.componentInputState }),
            output: part.output ?? null,
          },
        };
      });

      if (triggersTurn && message.role === 'user') {
        const prefix = `(sent at: ${message.metadata.timestamp}):`;
        const firstText = parts.find((part) => part.type === 'text');
        if (firstText) {
          parts[parts.indexOf(firstText)] = {
            ...firstText,
            text: `${prefix} ${firstText.text}`,
          };
        } else {
          parts.unshift({ type: 'text', text: prefix });
        }
      }
      return { ...message, parts };
    })
  );
