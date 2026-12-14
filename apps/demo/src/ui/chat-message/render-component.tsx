import { useCallback, useRef, type Ref } from 'react';
import { Check, Pin } from 'lucide-react';
import { canUserOpenComponent } from '@intent-driven-interface/backend/component-definitions';
import type {
  OpenComponent,
  ComponentRenderUIPart,
} from '@intent-driven-interface/frontend';
import type { componentDefinitions } from '../../components/idi/component-definitions';
import {
  getDemoPinId,
  type PinDemoComponent,
} from '../../components/idi/pinned-component';
import { ChatMessageTimestamp } from './chat-message-timestamp';
import { Button } from '../button';

type DemoComponentPart = ComponentRenderUIPart<typeof componentDefinitions>;

/** Closed instances render `graphic.closed`; eligible components reopen with their latest input. */
export function RenderComponent({
  timestamp,
  renderComponentPart,
  openGraphicRef,
  restoreClosedGraphicFocus,
  openComponent,
  pinComponent,
  pinnedIds,
  disabled,
}: {
  timestamp: string;
  renderComponentPart: DemoComponentPart;
  openGraphicRef?: Ref<HTMLDivElement>;
  restoreClosedGraphicFocus: boolean;
  openComponent: OpenComponent<typeof componentDefinitions>;
  pinComponent: PinDemoComponent;
  pinnedIds: ReadonlySet<string>;
  disabled: boolean;
}) {
  const {
    componentId,
    toolState,
    isOpen,
    componentProps,
    componentInput,
    componentOutput,
  } = renderComponentPart;
  const actionHadFocus = useRef(false);
  const restoreActionFocus = useCallback((target: HTMLElement | null) => {
    if (
      target &&
      actionHadFocus.current &&
      document.activeElement === document.body
    ) {
      target.focus();
    }
  }, []);

  if (toolState === 'input-streaming') return null;

  const Open = renderComponentPart.graphic.open;
  const Closed = renderComponentPart.graphic.closed;
  const closedProps = { componentInput, componentOutput };

  // @ts-expect-error IDI validates this graphic's input; the heterogeneous render type erases the correlation.
  const closed = <Closed {...closedProps} />;
  const canUserOpen = canUserOpenComponent(renderComponentPart);
  const hasPinned =
    canUserOpen && pinnedIds.has(getDemoPinId(componentId, componentInput));
  const pinLabel = hasPinned ? 'Pinned' : 'Pin';

  return (
    <div className="space-y-2 wrap-anywhere">
      <div className="flex min-h-8 flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="tabular-nums">
          <ChatMessageTimestamp timestamp={timestamp} />
        </span>
        {canUserOpen && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              className="text-primary disabled:text-muted-foreground"
              onClick={() => pinComponent(componentId, componentInput)}
              aria-label={`${pinLabel}: ${renderComponentPart.title ?? componentId}`}
            >
              {hasPinned ? (
                <Check aria-hidden="true" />
              ) : (
                <Pin aria-hidden="true" />
              )}
              {pinLabel}
            </Button>
            <span role="status" className="sr-only">
              {hasPinned ? 'Pinned.' : ''}
            </span>
          </>
        )}
      </div>
      {!isOpen ? (
        <div
          ref={
            restoreClosedGraphicFocus && !canUserOpen
              ? restoreActionFocus
              : undefined
          }
          tabIndex={canUserOpen ? undefined : -1}
          className="relative w-fit max-w-full rounded-lg border border-border bg-card p-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {canUserOpen ? (
            <button
              ref={restoreClosedGraphicFocus ? restoreActionFocus : undefined}
              type="button"
              aria-disabled={disabled}
              onClick={() => {
                if (!disabled) openComponent(componentId, componentInput);
              }}
              className="cursor-pointer text-left text-foreground after:absolute after:inset-0 after:rounded-lg after:border after:border-primary/45 not-aria-disabled:hover:after:bg-primary/5 aria-disabled:after:border-transparent focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring aria-disabled:cursor-default aria-disabled:opacity-50 motion-reduce:transition-none"
            >
              <span className="sr-only">Open again: </span>
              {closed}
            </button>
          ) : (
            closed
          )}
        </div>
      ) : (
        <div
          ref={openGraphicRef}
          tabIndex={openGraphicRef ? -1 : undefined}
          role={openGraphicRef ? 'group' : undefined}
          aria-label={
            openGraphicRef
              ? (renderComponentPart.title ?? componentId)
              : undefined
          }
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onFocusCapture={() => {
            actionHadFocus.current = true;
          }}
          onBlurCapture={(event) => {
            // A removed control may blur without a destination. Preserve focus only
            // if the user has not moved it elsewhere by the time the closed graphic mounts.
            if (
              event.relatedTarget &&
              !event.currentTarget.contains(event.relatedTarget)
            ) {
              actionHadFocus.current = false;
            }
          }}
        >
          {/* @ts-expect-error IDI binds these validated lifecycle props to this component; the public render boundary erases their correlation. */}
          <Open {...componentProps} />
        </div>
      )}
    </div>
  );
}
