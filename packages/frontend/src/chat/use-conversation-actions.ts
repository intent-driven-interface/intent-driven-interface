import type { UseChatHelpers } from '@ai-sdk/react';
import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import {
  canUserOpenComponent,
  type ComponentDefinitions,
} from '@intent-driven-interface/backend/component-definitions';
import type { OpenComponent } from '../component-map/define-component-graphic.js';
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
export function useConversationActions<
  Definitions extends ComponentDefinitions,
>(
  {
    messages,
    status,
    setMessages,
    sendMessage,
  }: Pick<
    UseChatHelpers<IDIChatMessage>,
    'messages' | 'status' | 'setMessages' | 'sendMessage'
  >,
  componentDefinitions: Definitions,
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
      hasInactiveComponents(messages, componentDefinitions)
    ) {
      void closeInactiveComponents(
        setMessages,
        notifyMessageUpdate,
        componentDefinitions
      ).catch(() => undefined);
    }
  }, [
    messages,
    status,
    setMessages,
    notifyMessageUpdate,
    componentDefinitions,
  ]);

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
          componentDefinitions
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
      componentDefinitions,
    ]
  );

  const appendComponentMessage = useMemo(
    () =>
      createAppendComponentMessage(
        setMessages,
        componentDefinitions,
        notifyMessageUpdate,
        canInteract
      ),
    [setMessages, componentDefinitions, notifyMessageUpdate, canInteract]
  );
  const openComponent = useCallback<OpenComponent<Definitions>>(
    (componentId, ...[input]) => {
      const component = componentDefinitions[componentId];
      if (component && !canUserOpenComponent(component)) {
        logger.error(`User open is disabled for component '${componentId}'.`);
        return;
      }
      appendComponentMessage(componentId, { initial: input ?? {} });
    },
    [appendComponentMessage, componentDefinitions]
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
