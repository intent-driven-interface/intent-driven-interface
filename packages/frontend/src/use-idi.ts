'use client';

import { useChat } from '@ai-sdk/react';
import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import type { ComponentDefinitions } from '@intent-driven-interface/backend/component-definitions';
import type { ChatOnErrorCallback, ChatStatus } from 'ai';

import { useConversationActions } from './chat/use-conversation-actions.js';
import type {
  ComponentGraphicsFor,
  OpenComponent,
} from './component-map/define-component-graphic.js';
import type { IDIRenderMessage } from './rendering/idi-render-message.js';
import { convertIDIChatMessagesToRenderMessages } from './rendering/render-message.conversion.js';
import {
  createGenerationTransport,
  type IDIBackend,
} from './transport/idi-backend.js';
import { useMessageUpdates } from './transport/use-message-updates.js';

type UseIDIOptions<Definitions extends ComponentDefinitions> = {
  /** Client-side only. Changing this ID starts a fresh chat; omit to generate one. */
  id?: string;
  backend: IDIBackend;
  /** Shared runtime validators for component inputs, drafts, and outputs. */
  componentDefinitions: Definitions;
  /** Open and closed graphics keyed by the same component IDs. */
  componentGraphics: ComponentGraphicsFor<NoInfer<Definitions>>;
  /** Host-loaded history or seed messages, read when the chat is created. */
  initialMessages?: IDIChatMessage[];
  /** Generation errors only. Failed component updates surface in the returned `error`. */
  onError?: ChatOnErrorCallback;
};

/** Connects an in-memory component conversation to the host's IDI endpoint. */
export function useIDI<Definitions extends ComponentDefinitions>({
  id,
  backend,
  componentDefinitions,
  componentGraphics,
  initialMessages,
  onError,
}: UseIDIOptions<Definitions>): {
  id: string;
  messages: IDIRenderMessage<Definitions>[];
  /** Latest generation error, or a failed component message update. */
  error: Error | undefined;
  /** Opens a registered component without a model turn, unless `openBy.user` is false. */
  openComponent: OpenComponent<Definitions>;
  sendMessage: (text: string) => Promise<void>;
  status: ChatStatus;
} {
  const chat = useChat<IDIChatMessage>({
    id,
    messages: initialMessages,
    transport: createGenerationTransport(backend),
    onError,
  });
  const { notifyMessageUpdate, updateError } = useMessageUpdates(backend);
  const { openComponent, sendAgentTurn, runtime } = useConversationActions(
    chat,
    componentDefinitions,
    notifyMessageUpdate
  );
  const isGenerating =
    chat.status === 'submitted' || chat.status === 'streaming';
  return {
    id: chat.id,
    messages: convertIDIChatMessagesToRenderMessages(
      chat.messages,
      componentDefinitions,
      componentGraphics,
      runtime,
      isGenerating
    ),
    error: chat.error ?? updateError,
    openComponent,
    sendMessage: sendAgentTurn,
    status: chat.status,
  };
}
