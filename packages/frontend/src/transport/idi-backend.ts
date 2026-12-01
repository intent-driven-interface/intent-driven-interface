import type {
  IDIChatMessage,
  IDIGenerationRequest,
  IDIRequestBody,
} from '@intent-driven-interface/backend/api-contracts';
import {
  assertRequestSize,
  trimMessagesForAgent,
} from '@intent-driven-interface/backend/trim-messages-for-agent';
import { DefaultChatTransport } from 'ai';

/** Host endpoint and optional authentication headers shared by both request types. */
export type IDIBackend = {
  url: string;
  requestHeaders?: HeadersInit;
};

export function createGenerationTransport(backend: IDIBackend) {
  return new DefaultChatTransport<IDIChatMessage>({
    api: backend.url,
    prepareSendMessagesRequest: ({ messages }) => ({
      headers: backend.requestHeaders,
      body: {
        messages: trimMessagesForAgent(messages),
      } satisfies IDIGenerationRequest,
    }),
  });
}

export async function postMessageUpdate(
  backend: IDIBackend,
  message: IDIChatMessage
) {
  const headers = new Headers(backend.requestHeaders);
  headers.set('Content-Type', 'application/json');
  const body = JSON.stringify({ message } satisfies IDIRequestBody);
  assertRequestSize(body);
  const response = await fetch(backend.url, {
    method: 'POST',
    headers,
    body,
  });
  if (response.status !== 204) {
    throw new Error(`Message update failed (HTTP ${response.status})`);
  }
}
