import type { UseChatHelpers } from '@ai-sdk/react';
import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import type { ComponentSchemas } from '@intent-driven-interface/backend/component-schemas';
import type { OpenComponent } from '../component-map/define-component.js';
import {
  closeInactiveComponents,
  closeOpenComponents,
  getPendingComponentClosure,
  isClosingComponent,
} from '../lifecycle/component-lifecycle.js';
import { hasInactiveComponents } from '../lifecycle/component-displacement.js';
import { createAppendComponentMessage } from '../lifecycle/open-component.js';
import { logger } from '../logger.js';
import type { NotifyMessageUpdate } from '../transport/use-message-updates.js';

/** Coordinates chat turns with local actions so a new turn sees finalized components. */
export function useConversationActions<Schemas extends ComponentSchemas>(
  {
    messages,
    status,
    setMessages,
    sendMessage,
  }: Pick<
    UseChatHelpers<IDIChatMessage>,
    'messages' | 'status' | 'setMessages' | 'sendMessage'
  >,
  componentSchemas: Schemas,
  notifyMessageUpdate: NotifyMessageUpdate
) {
  const activeTurn = useRef<Promise<void> | undefined>(undefined);
  const canInteract = useCallback(
    () => !activeTurn.current && !isClosingComponent(setMessages),
    [setMessages]
  );

  // Host-loaded history and incoming assistant parts can displace an open view.
  useEffect(() => {
    if (
      status === 'ready' &&
      !isClosingComponent(setMessages) &&
      hasInactiveComponents(messages, componentSchemas)
    ) {
      void closeInactiveComponents(
        setMessages,
        notifyMessageUpdate,
        componentSchemas
      ).catch(() => undefined);
    }
  }, [messages, status, setMessages, notifyMessageUpdate, componentSchemas]);

  const sendAgentTurn = useCallback(
    async (text?: string) => {
      if (text === undefined) {
        // Automatic follow-ups never queue behind another interaction.
        if (!canInteract()) return;
      } else {
        const closure = getPendingComponentClosure(setMessages);
        if (closure) await closure;
        while (activeTurn.current)
          await activeTurn.current.catch(() => undefined);
      }

      // Claim the turn before invoking callbacks that may synchronously trigger another action.
      const turn = Promise.resolve().then(async () => {
        if (text === undefined) return sendMessage();
        await closeOpenComponents(
          setMessages,
          notifyMessageUpdate,
          componentSchemas
        );
        await sendMessage({
          text,
          metadata: { timestamp: new Date().toISOString() },
        });
      });
      activeTurn.current = turn;
      try {
        await turn;
      } finally {
        activeTurn.current = undefined;
      }
    },
    [
      canInteract,
      setMessages,
      sendMessage,
      notifyMessageUpdate,
      componentSchemas,
    ]
  );

  const appendComponentMessage = useMemo(
    () =>
      createAppendComponentMessage(
        setMessages,
        componentSchemas,
        notifyMessageUpdate,
        canInteract
      ),
    [setMessages, componentSchemas, notifyMessageUpdate, canInteract]
  );
  const openComponent = useCallback<OpenComponent<Schemas>>(
    (componentId, ...[input]) => {
      if (componentSchemas[componentId]?.disableStandaloneOpen) {
        logger.error(
          `Standalone open is disabled for component '${componentId}'.`
        );
        return;
      }
      appendComponentMessage(componentId, { initial: input ?? {} });
    },
    [appendComponentMessage, componentSchemas]
  );

  return {
    openComponent,
    sendAgentTurn,
    runtime: {
      appendComponentMessage,
      setMessages,
      notifyMessageUpdate,
      requestAgentFollowUp: sendAgentTurn,
      canInteract,
    },
  };
}
