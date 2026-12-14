import type { OpenComponent } from '@intent-driven-interface/frontend';
import { Pin } from 'lucide-react';
import { useLayoutEffect, useRef, type Ref } from 'react';
import type { componentDefinitions } from '../components/idi/component-definitions';
import { componentGraphics } from '../components/idi/component-graphics';
import {
  canUserOpenDemoComponent,
  parseDemoPinInput,
  type DemoPinnedComponent,
} from '../components/idi/pinned-component';
import { cn } from '../utils/cn';
import { Button } from './button';

/** Pins keep their own invocation inputs, rather than linking to an old message. */
export function PinnedComponentsPanel({
  id,
  panelRef,
  pinnedComponents,
  openComponent,
  disabled,
  isOpen,
  isOpenOnDesktop,
  isOpenOnMobile,
  onClose,
}: {
  id: string;
  panelRef: Ref<HTMLElement>;
  pinnedComponents: DemoPinnedComponent[];
  openComponent: OpenComponent<typeof componentDefinitions>;
  disabled: boolean;
  isOpen: boolean;
  isOpenOnDesktop: boolean;
  isOpenOnMobile: boolean;
  onClose: () => void;
}) {
  const headingId = `${id}-heading`;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (isOpenOnMobile) headingRef.current?.focus();
  }, [isOpenOnMobile]);

  const availablePins = pinnedComponents.filter(({ componentId }) =>
    canUserOpenDemoComponent(componentId)
  );

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          'absolute inset-0 z-10 bg-foreground/20 transition-opacity duration-300 motion-reduce:transition-none lg:hidden',
          isOpenOnMobile ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
      />
      <aside
        id={id}
        ref={panelRef}
        aria-labelledby={headingId}
        inert={!isOpen}
        className={cn(
          'absolute inset-y-0 left-0 z-20 max-w-full overflow-hidden bg-sidebar text-sidebar-foreground transition-[width] duration-300 ease-in-out motion-reduce:transition-none lg:relative lg:shrink-0',
          isOpenOnMobile ? 'w-72' : 'w-0',
          isOpenOnDesktop ? 'lg:w-72' : 'lg:w-0'
        )}
      >
        <div className="h-full w-72 max-w-dvw overflow-y-auto border-r border-sidebar-border p-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Pin
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <h2
                id={headingId}
                ref={headingRef}
                tabIndex={-1}
                className="text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Pinned
              </h2>
            </div>
            {availablePins.length === 0 ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Pin a tool in chat to reopen it here with your selections.
              </p>
            ) : (
              <ul role="list" aria-label="Pinned" className="space-y-2 p-1">
                {availablePins.map((pin) => (
                  <li key={pin.id}>
                    <PinnedComponentItem
                      pin={pin}
                      disabled={disabled}
                      openComponent={openComponent}
                      onOpen={onClose}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

function PinnedComponentItem({
  pin,
  disabled,
  openComponent,
  onOpen,
}: {
  pin: DemoPinnedComponent;
  disabled: boolean;
  openComponent: OpenComponent<typeof componentDefinitions>;
  onOpen: () => void;
}) {
  const { componentId, componentInput } = pin;
  const savedInput = parseDemoPinInput(componentId, componentInput);
  if (savedInput === undefined) return null;
  const Closed = componentGraphics[componentId].closed;
  const closedProps = { componentInput: savedInput };

  return (
    <Button
      type="button"
      variant="ghost"
      disabled={disabled}
      title="Reopen with saved inputs"
      className="h-auto min-h-11 w-full justify-start whitespace-normal wrap-anywhere border border-primary/45 px-3 py-3 text-left enabled:hover:border-primary disabled:border-sidebar-border motion-reduce:transition-none"
      onClick={() => {
        openComponent(componentId, savedInput);
        onOpen();
      }}
    >
      {/* @ts-expect-error The registration's schema validates the input; the union graphic loses that correlation. */}
      <Closed {...closedProps} />
    </Button>
  );
}
