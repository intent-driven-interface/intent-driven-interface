'use client';

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  ChatMessages,
  type ChatMessagesHandle,
} from './ui/chat-message/chat-messages';
import { ChatHeader } from './ui/header';
import { ChatInput } from './ui/chat-input';
import { PinnedComponentsPanel } from './ui/pinned-components-panel';
import {
  defineInitialMessages,
  type IDIBackend,
  type IDIChatMessage,
  useIDI,
} from '@intent-driven-interface/frontend';
import { componentDefinitions } from './components/idi/component-definitions';
import { componentGraphics } from './components/idi/component-graphics';
import {
  createDemoPin,
  maxDemoPins,
  readDemoPins,
  saveDemoPins,
  type PinDemoComponent,
} from './components/idi/pinned-component';

const demoBackend = {
  url: `${process.env.NEXT_PUBLIC_DEMO_BASE_PATH}/api/idi`,
};

const welcomeMessages = defineInitialMessages([
  {
    id: 'initial',
    role: 'assistant',
    text: 'Explore your spending or try a transfer.',
  },
]);

const desktopQuery = '(min-width: 1024px)';

/** Match Tailwind's desktop breakpoint for panel accessibility and toggle behavior. */
function subscribeToDesktopViewport(onChange: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const getDesktopViewport = () => window.matchMedia(desktopQuery).matches;
const getServerViewport = () => false;

export type AppProps = {
  backend?: IDIBackend;
  /** Seed messages for a fresh chat. Omit to use the demo welcome message. */
  initialMessages?: IDIChatMessage[];
  /** Disable to keep pins in memory without reading or writing browser storage. */
  persistPins?: boolean;
};

export function App({
  backend = demoBackend,
  initialMessages = welcomeMessages,
  persistPins = true,
}: AppProps) {
  const isDesktop = useSyncExternalStore(
    subscribeToDesktopViewport,
    getDesktopViewport,
    getServerViewport
  );
  const [pinnedComponents, setPinnedComponents] = useState(() =>
    persistPins ? readDemoPins() : []
  );
  useEffect(() => {
    if (persistPins) saveDemoPins(pinnedComponents);
  }, [persistPins, pinnedComponents]);
  const pinnedIds = useMemo(
    () => new Set(pinnedComponents.map(({ id }) => id)),
    [pinnedComponents]
  );
  const sidebarId = useId();
  const sidebarRef = useRef<HTMLElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const [isSidebarOpenOnDesktop, setIsSidebarOpenOnDesktop] = useState(false);
  const [isSidebarOpenOnMobile, setIsSidebarOpenOnMobile] = useState(false);
  const isMobileSidebarOpen = !isDesktop && isSidebarOpenOnMobile;
  const isSidebarOpen = isDesktop
    ? isSidebarOpenOnDesktop
    : isMobileSidebarOpen;

  function toggleSidebar() {
    if (isDesktop) setIsSidebarOpenOnDesktop((open) => !open);
    else setIsSidebarOpenOnMobile((open) => !open);
  }

  function closeMobileSidebar() {
    setIsSidebarOpenOnMobile(false);
    if (!isDesktop) sidebarToggleRef.current?.focus();
  }

  const { messages, error, sendMessage, status, openComponent } = useIDI({
    backend,
    componentDefinitions,
    componentGraphics,
    initialMessages,
  });

  /** Reveal the new pin using the current viewport. */
  const handlePinComponent: PinDemoComponent = (
    componentId,
    componentInput
  ) => {
    const pin = createDemoPin(componentId, componentInput);
    setPinnedComponents((previous) =>
      [pin, ...previous.filter((entry) => entry.id !== pin.id)].slice(
        0,
        maxDemoPins
      )
    );
    if (getDesktopViewport()) {
      setIsSidebarOpenOnDesktop(true);
    } else {
      // Move focus out of the chat before the mobile overlay makes it inert.
      sidebarToggleRef.current?.focus();
      setIsSidebarOpenOnMobile(true);
    }
  };

  const agentAnswerInProgress =
    status === 'streaming' || status === 'submitted';
  const chatMessagesRef = useRef<ChatMessagesHandle>(null);

  const reopenComponent: typeof openComponent = (componentId, ...options) => {
    chatMessagesRef.current?.focusOnReopen(componentId);
    openComponent(componentId, ...options);
  };

  return (
    <main
      className="flex h-full flex-col overflow-hidden bg-background"
      onKeyDown={(event) => {
        if (
          event.key !== 'Escape' ||
          event.defaultPrevented ||
          event.nativeEvent.isComposing ||
          !isSidebarOpen
        ) {
          return;
        }

        if (!isDesktop) {
          closeMobileSidebar();
        } else if (
          event.target === sidebarToggleRef.current ||
          (event.target instanceof Node &&
            sidebarRef.current?.contains(event.target))
        ) {
          setIsSidebarOpenOnDesktop(false);
          sidebarToggleRef.current?.focus();
        }
      }}
    >
      <ChatHeader
        pins={{
          panelId: sidebarId,
          toggleRef: sidebarToggleRef,
          isOpen: isSidebarOpen,
          onToggle: toggleSidebar,
        }}
      />
      <div className="relative flex min-h-0 flex-1">
        <PinnedComponentsPanel
          id={sidebarId}
          panelRef={sidebarRef}
          pinnedComponents={pinnedComponents}
          openComponent={reopenComponent}
          disabled={agentAnswerInProgress}
          isOpen={isSidebarOpen}
          isOpenOnDesktop={isSidebarOpenOnDesktop}
          isOpenOnMobile={isMobileSidebarOpen}
          onClose={closeMobileSidebar}
        />
        <div
          className="flex min-w-0 flex-1 flex-col"
          inert={isMobileSidebarOpen}
        >
          <div className="min-h-0 flex-1 overflow-hidden">
            <ChatMessages
              ref={chatMessagesRef}
              messages={messages}
              agentAnswerInProgress={agentAnswerInProgress}
              generationFailed={status === 'error'}
              openComponent={reopenComponent}
              pinComponent={handlePinComponent}
              pinnedIds={pinnedIds}
            />
          </div>
          <ChatInput
            onSendMessage={(text) => {
              chatMessagesRef.current?.followLatest();
              return sendMessage(text);
            }}
            generationFailed={status === 'error'}
            updateFailed={Boolean(error) && status !== 'error'}
            disabled={agentAnswerInProgress}
          />
        </div>
      </div>
    </main>
  );
}
