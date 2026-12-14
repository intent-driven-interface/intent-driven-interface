import {
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type Ref,
} from 'react';
import type {
  OpenComponent,
  IDIRenderMessage,
} from '@intent-driven-interface/frontend';
import type { componentDefinitions } from '../../components/idi/component-definitions';
import type { PinDemoComponent } from '../../components/idi/pinned-component';
import { TextMessageBubble } from './text-message-bubble';
import { RenderComponent } from './render-component';
import { TypingIndicator } from './typing-indicator';

type DemoComponentId = keyof typeof componentDefinitions;

export type ChatMessagesHandle = {
  followLatest: () => void;
  focusOnReopen: (componentId: DemoComponentId) => void;
};

type ComponentReopenRequest = {
  componentId: DemoComponentId;
  previousMessageId: string | undefined;
};

export function ChatMessages({
  ref,
  messages,
  agentAnswerInProgress,
  generationFailed,
  openComponent,
  pinComponent,
  pinnedIds,
}: {
  ref: Ref<ChatMessagesHandle>;
  messages: IDIRenderMessage<typeof componentDefinitions>[];
  agentAnswerInProgress: boolean;
  generationFailed: boolean;
  openComponent: OpenComponent<typeof componentDefinitions>;
  pinComponent: PinDemoComponent;
  pinnedIds: ReadonlySet<string>;
}) {
  const headingId = useId();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const latestCardRef = useRef<HTMLDivElement>(null);
  const followLatestRef = useRef(true);
  const reopenRequestRef = useRef<ComponentReopenRequest | null>(null);
  const promptOriginRef = useRef<Element | null>(null);
  const handledCardRef = useRef<HTMLDivElement | null>(null);

  const lastMessage = messages.at(-1);
  const lastMessageId = lastMessage?.id;
  const latestCard = lastMessage?.parts.find(
    (part) =>
      part.type === 'render-component' &&
      part.isOpen &&
      part.toolState !== 'input-streaming'
  );
  const latestComponentId =
    latestCard?.type === 'render-component'
      ? latestCard.componentId
      : undefined;
  const responseAvailable =
    !generationFailed &&
    messages.length > 1 &&
    lastMessage?.role === 'assistant' &&
    lastMessage.parts.some(
      (part) => part.type === 'text' || part.type === 'render-component'
    );

  useImperativeHandle(
    ref,
    (): ChatMessagesHandle => ({
      followLatest() {
        followLatestRef.current = true;
        promptOriginRef.current = document.activeElement;
      },
      focusOnReopen(componentId) {
        reopenRequestRef.current = {
          componentId,
          previousMessageId: lastMessageId,
        };
      },
    }),
    [lastMessageId]
  );

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    // Follow layout changes, not streamed tokens, and leave readers in place when they scroll up.
    const followContent = () => {
      if (followLatestRef.current) container.scrollTop = container.scrollHeight;
    };
    followContent();
    const observer = new ResizeObserver(followContent);
    observer.observe(content);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (agentAnswerInProgress) return;
    const request = reopenRequestRef.current;
    const isReopen =
      request &&
      request.previousMessageId !== lastMessageId &&
      request.componentId === latestComponentId;
    if (request && request.previousMessageId !== lastMessageId) {
      reopenRequestRef.current = null;
    }

    const card = latestCardRef.current;
    const container = scrollContainerRef.current;
    const promptOrigin = promptOriginRef.current;
    promptOriginRef.current = null;
    if (handledCardRef.current === card) return;
    handledCardRef.current = card;
    if (!card || !container) return;

    const activeElement = document.activeElement;
    const focusLost = activeElement === document.body;
    if (!isReopen && !focusLost && activeElement !== promptOrigin) return;

    // Start at the top even when the new card is taller than the transcript.
    followLatestRef.current = false;
    const heading = card.querySelector<HTMLElement>('h3');
    (heading ?? card).focus({ preventScroll: true });
    container.scrollTop +=
      card.getBoundingClientRect().top -
      container.getBoundingClientRect().top -
      8;
  }, [agentAnswerInProgress, lastMessageId, latestComponentId]);

  return (
    <div
      ref={scrollContainerRef}
      role="region"
      aria-labelledby={headingId}
      tabIndex={0}
      onFocus={(event) => {
        if (event.target !== event.currentTarget)
          followLatestRef.current = false;
      }}
      onScroll={(event) => {
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        followLatestRef.current = scrollHeight - scrollTop - clientHeight <= 24;
      }}
      className="h-full overflow-y-auto px-4 py-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-6 sm:py-8"
    >
      <h2 id={headingId} className="sr-only">
        Messages
      </h2>
      <p role="status" className="sr-only">
        {agentAnswerInProgress
          ? 'Assistant is responding…'
          : responseAvailable
            ? 'New response in chat.'
            : ''}
      </p>
      <div ref={contentRef} className="mx-auto max-w-3xl space-y-5">
        {messages.map((message) =>
          message.parts.map((part, partIndex) => {
            if (part.type === 'text')
              // Text message
              return (
                <TextMessageBubble
                  key={`${message.id}-${partIndex}`}
                  isAssistant={message.role === 'assistant'}
                  timestamp={message.metadata.timestamp}
                  textPart={part}
                />
              );

            if (part.type === 'render-component') {
              // Render component message
              return (
                <RenderComponent
                  key={`${message.id}-${partIndex}`}
                  timestamp={message.metadata.timestamp}
                  renderComponentPart={part}
                  openGraphicRef={
                    part === latestCard ? latestCardRef : undefined
                  }
                  restoreClosedGraphicFocus={!latestCard}
                  openComponent={openComponent}
                  pinComponent={pinComponent}
                  pinnedIds={pinnedIds}
                  disabled={agentAnswerInProgress}
                />
              );
            }

            return null;
          })
        )}

        {agentAnswerInProgress && <TypingIndicator />}
      </div>
    </div>
  );
}
