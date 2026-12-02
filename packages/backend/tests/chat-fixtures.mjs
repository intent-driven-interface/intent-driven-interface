const timestamp = '2026-04-01T09:00:00Z';

export function textMessage(id, role, text) {
  return { id, role, metadata: { timestamp }, parts: [{ type: 'text', text }] };
}

export function createChatRequest(body, options = {}) {
  return new globalThis.Request('https://example.test/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    ...options,
  });
}
