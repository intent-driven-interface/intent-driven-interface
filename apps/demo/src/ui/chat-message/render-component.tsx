import { useCallback, useRef, type Ref } from 'react';
import { Check, Pin } from 'lucide-react';
import type {
  OpenComponent,
  ComponentRenderUIPart,
} from '@intent-driven-interface/frontend';
import type { componentSchemas } from '../../components/idi/component-schemas';
import {
  getDemoPinId,
  type PinDemoComponent,
} from '../../components/idi/pinned-component';
import { ChatMessageTimestamp } from './chat-message-timestamp';
import { Button } from '../button';

type DemoComponentPart = ComponentRenderUIPart<typeof componentSchemas>;

/** Closed tools render summaries; eligible components reopen with their latest input. */
export function RenderComponent({
  timestamp,
  renderComponentPart,
  liveCardRef,
  restoreSummaryFocus,
  openComponent,
  pinComponent,
  pinnedIds,
  disabled,
}: {
  timestamp: string;
  renderComponentPart: DemoComponentPart;
  liveCardRef?: Ref<HTMLDivElement>;
  restoreSummaryFocus: boolean;
  openComponent: OpenComponent<typeof componentSchemas>;
  pinComponent: PinDemoComponent;
  pinnedIds: ReadonlySet<string>;
  disabled: boolean;
}) {
  const {
    componentId,
    toolState,
    isLive,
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

  const Component = renderComponentPart.component;
  const Summary = renderComponentPart.componentSummary;
  const OutputSummary = renderComponentPart.outputSummary;
  const output =
    !isLive && componentOutput !== undefined
      ? renderComponentPart.outputSchema?.safeParse(componentOutput)
      : undefined;
  const summaryProps = {
    componentInput,
    componentOutput: output?.success ? output.data : undefined,
  };

  // @ts-expect-error IDI validates this summary's input; the heterogeneous render type erases the correlation.
  const summary = <Summary {...summaryProps} />;
  const canOpenStandalone = !renderComponentPart.disableStandaloneOpen;
  const hasPinned =
    canOpenStandalone &&
    pinnedIds.has(getDemoPinId(componentId, componentInput));
  const pinLabel = hasPinned ? 'Pinned' : 'Pin';

  return (
    <div className="space-y-2 wrap-anywhere">
      <div className="flex min-h-8 flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="tabular-nums">
          <ChatMessageTimestamp timestamp={timestamp} />
        </span>
        {canOpenStandalone && (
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
              {hasPinned ? 'Tool pinned.' : ''}
            </span>
          </>
        )}
      </div>
      {!isLive ? (
        <div
          ref={
            restoreSummaryFocus && !canOpenStandalone
              ? restoreActionFocus
              : undefined
          }
          tabIndex={canOpenStandalone ? undefined : -1}
          className="relative w-fit max-w-full rounded-lg border border-border bg-card p-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {canOpenStandalone ? (
            <button
              ref={restoreSummaryFocus ? restoreActionFocus : undefined}
              type="button"
              aria-disabled={disabled}
              onClick={() => {
                if (!disabled) openComponent(componentId, componentInput);
              }}
              className="cursor-pointer text-left text-foreground after:absolute after:inset-0 after:rounded-lg after:border after:border-primary/45 not-aria-disabled:hover:after:bg-primary/5 aria-disabled:after:border-transparent focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring aria-disabled:cursor-default aria-disabled:opacity-50 motion-reduce:transition-none"
            >
              <span className="sr-only">Open again: </span>
              {summary}
            </button>
          ) : (
            summary
          )}
          {OutputSummary && output?.success && output.data !== undefined && (
            <div className="mt-2 text-muted-foreground">
              {/* @ts-expect-error This output was narrowed by the same registration's output schema. */}
              <OutputSummary {...output.data} />
            </div>
          )}
        </div>
      ) : (
        <div
          ref={liveCardRef}
          tabIndex={liveCardRef ? -1 : undefined}
          role={liveCardRef ? 'group' : undefined}
          aria-label={
            liveCardRef ? (renderComponentPart.title ?? componentId) : undefined
          }
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onFocusCapture={() => {
            actionHadFocus.current = true;
          }}
          onBlurCapture={(event) => {
            // A removed control may blur without a destination. Preserve focus only
            // if the user has not moved it elsewhere by the time the summary mounts.
            if (
              event.relatedTarget &&
              !event.currentTarget.contains(event.relatedTarget)
            ) {
              actionHadFocus.current = false;
            }
          }}
        >
          {/* @ts-expect-error IDI binds these validated lifecycle props to this component; the public render boundary erases their correlation. */}
          <Component {...componentProps} />
        </div>
      )}
    </div>
  );
}
