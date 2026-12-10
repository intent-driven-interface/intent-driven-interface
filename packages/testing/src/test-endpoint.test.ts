import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import {
  IDI_REQUEST_MAX_BYTES,
  IDI_REQUEST_SIZE_ERROR,
} from '@intent-driven-interface/backend/trim-messages-for-agent';
import { describe, expect, it } from 'vitest';

import { createTestEndpoint } from './test-endpoint.js';

const timestamp = '2026-04-01T09:00:00Z';
const endpointUrl = 'http://idi.test/api/idi';

const componentMessage: IDIChatMessage = {
  id: 'assistant-1',
  role: 'assistant',
  metadata: { timestamp },
  parts: [
    {
      type: 'tool-note',
      toolCallId: 'call-1',
      state: 'output-available',
      input: { title: 'Hello' },
      output: { saved: true },
    },
  ],
};

const userMessage: IDIChatMessage = {
  id: 'user-1',
  role: 'user',
  metadata: { timestamp },
  parts: [{ type: 'text', text: 'Hello' }],
};

function post(body: unknown, url = endpointUrl): Request {
  return new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('createTestEndpoint', () => {
  it('acknowledges a component update with 204 and records it', async () => {
    const endpoint = createTestEndpoint();

    const response = await endpoint.handleRequest(
      post({ message: componentMessage })
    );

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
    expect(endpoint.messageUpdates).toEqual([{ message: componentMessage }]);
    expect(endpoint.generationRequests).toEqual([]);
  });

  it('streams a fixed assistant reply to a generation request and records it', async () => {
    const endpoint = createTestEndpoint();

    const response = await endpoint.handleRequest(
      post({ messages: [userMessage] })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    const stream = await response.text();
    expect(stream).toContain('"type":"start"');
    expect(stream).toContain('fixed preview reply');
    expect(stream).toContain('"type":"finish"');
    expect(endpoint.generationRequests).toEqual([{ messages: [userMessage] }]);
    expect(endpoint.messageUpdates).toEqual([]);
  });

  it('fails one queued acknowledgement per call while still recording the update', async () => {
    const endpoint = createTestEndpoint();
    endpoint.failNextMessageUpdate();
    endpoint.failNextMessageUpdate();

    const statuses = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await endpoint.handleRequest(
        post({ message: componentMessage })
      );
      statuses.push(response.status);
    }

    expect(statuses).toEqual([500, 500, 204]);
    expect(endpoint.messageUpdates).toHaveLength(3);
  });

  it('does not let an invalid request consume a queued failure', async () => {
    const endpoint = createTestEndpoint();
    endpoint.failNextMessageUpdate();

    await endpoint.handleRequest(post({ message: userMessage }));
    const response = await endpoint.handleRequest(
      post({ message: componentMessage })
    );

    expect(response.status).toBe(500);
  });

  it('skips recording when record is false', async () => {
    const endpoint = createTestEndpoint({ record: false });

    await endpoint.handleRequest(post({ message: componentMessage }));
    await (
      await endpoint.handleRequest(post({ messages: [userMessage] }))
    ).text();

    expect(endpoint.messageUpdates).toEqual([]);
    expect(endpoint.generationRequests).toEqual([]);
  });

  it('rejects non-POST methods with 405', async () => {
    const endpoint = createTestEndpoint();

    const response = await endpoint.handleRequest(new Request(endpointUrl));

    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('POST');
  });

  it.each([
    ['malformed JSON', '{'],
    ['an unknown body shape', { prompt: 'Hello' }],
    ['an empty conversation', { messages: [] }],
    ['a user message as a component update', { message: userMessage }],
  ])('rejects %s with 400', async (_label, body) => {
    const endpoint = createTestEndpoint();

    const response = await endpoint.handleRequest(post(body));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Invalid payload' });
    expect(endpoint.messageUpdates).toEqual([]);
    expect(endpoint.generationRequests).toEqual([]);
  });

  it('rejects a body over the request size limit with 413', async () => {
    const endpoint = createTestEndpoint();
    const oversizedText = 'x'.repeat(IDI_REQUEST_MAX_BYTES);

    const response = await endpoint.handleRequest(
      post({
        messages: [
          { ...userMessage, parts: [{ type: 'text', text: oversizedText }] },
        ],
      })
    );

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: IDI_REQUEST_SIZE_ERROR });
  });

  describe('fetch', () => {
    it('serves the default relative URL in memory', async () => {
      const endpoint = createTestEndpoint();

      const response = await endpoint.fetch('/api/idi', {
        method: 'POST',
        body: JSON.stringify({ message: componentMessage }),
      });

      expect(endpoint.url).toBe('/api/idi');
      expect(response.status).toBe(204);
      expect(endpoint.messageUpdates).toHaveLength(1);
    });

    it('serves a custom URL given as a string, URL, or Request', async () => {
      const url = 'https://host.test/chat';
      const endpoint = createTestEndpoint({ url });
      const init = {
        method: 'POST',
        body: JSON.stringify({ message: componentMessage }),
      };

      const responses = await Promise.all([
        endpoint.fetch(url, init),
        endpoint.fetch(new URL(url), init),
        endpoint.fetch(new Request(url, init)),
      ]);

      expect(responses.map(({ status }) => status)).toEqual([204, 204, 204]);
      expect(endpoint.messageUpdates).toHaveLength(3);
    });

    it('throws for requests to any other URL', async () => {
      const endpoint = createTestEndpoint();

      await expect(
        endpoint.fetch('/api/other', { method: 'POST', body: '{}' })
      ).rejects.toThrow('Unexpected request to http://idi.test/api/other');
    });
  });
});
