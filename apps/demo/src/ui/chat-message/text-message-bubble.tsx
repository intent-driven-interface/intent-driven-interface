import type { TextUIPart } from '@intent-driven-interface/frontend';
import { cn } from '../../utils/cn';
import { ChatMessageTimestamp } from './chat-message-timestamp';

/** Text and its timestamp share the same alignment on either side of the chat. */
export function TextMessageBubble({
  isAssistant,
  timestamp,
  textPart,
}: {
  isAssistant: boolean;
  timestamp: string;
  textPart: TextUIPart;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1.5',
        isAssistant ? 'items-start' : 'items-end'
      )}
    >
      <p
        className={cn(
          'max-w-prose whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed',
          !isAssistant &&
            'w-fit max-w-5/6 rounded-xl bg-secondary px-3 py-2 text-secondary-foreground'
        )}
      >
        <span className="sr-only">{isAssistant ? 'Assistant: ' : 'You: '}</span>
        {textPart.text}
      </p>
      <span className="text-xs text-muted-foreground tabular-nums">
        <ChatMessageTimestamp timestamp={timestamp} />
      </span>
    </div>
  );
}
