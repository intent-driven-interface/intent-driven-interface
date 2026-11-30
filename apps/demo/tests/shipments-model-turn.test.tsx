// @vitest-environment jsdom
import {
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { convertArrayToReadableStream, MockLanguageModelV4 } from 'ai/test';
import { afterEach, expect, it, vi } from 'vitest';

import { POST } from '../src/app/api/idi/route';
import Page from '../src/app/page';
import nextConfig from '../next.config';

const { gateway } = vi.hoisted(() => ({ gateway: vi.fn() }));
vi.mock('@intent-driven-interface/backend', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@intent-driven-interface/backend')
  >()),
  gateway,
}));
vi.mock('../src/server/idi/ai-availability', () => ({
  isDemoAIAvailable: () => true,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('streams the shipments tool for a prompt and acknowledges a filter edit without another model turn', async () => {
  const prompt = 'Show delayed shipments as a list.';
  const toolName = 'showShipments';
  const input = { displayType: 'list', filter: 'delayed' };
  const model = new MockLanguageModelV4({
    doStream: [
      {
        stream: convertArrayToReadableStream([
          {
            type: 'tool-call',
            toolCallId: 'shipments-call',
            toolName,
            input: JSON.stringify(input),
          },
          {
            type: 'finish',
            finishReason: { unified: 'tool-calls', raw: undefined },
            usage: {
              inputTokens: {
                total: 1,
                noCache: 1,
                cacheRead: 0,
                cacheWrite: 0,
              },
              outputTokens: { total: 1, text: 1, reasoning: 0 },
            },
          },
        ]),
      },
    ],
  });
  gateway.mockReturnValue(model);
  vi.stubEnv('NEXT_PUBLIC_DEMO_BASE_PATH', nextConfig.basePath);
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );

  const routeFetch = vi.fn<typeof fetch>(async (url, init) => {
    const request = new Request(
      typeof url === 'string' ? new URL(url, location.origin) : url,
      init
    );
    expect(new URL(request.url).pathname).toBe('/demo/api/idi');
    expect(request.method).toBe('POST');
    return POST(request);
  });
  vi.stubGlobal('fetch', routeFetch);

  render(<Page />);
  fireEvent.change(
    await screen.findByRole('textbox', { name: 'Ask Flowdock' }),
    { target: { value: prompt } }
  );
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  await screen.findByRole('heading', { name: 'Shipments' });
  expect(model.doStreamCalls).toHaveLength(1);
  const [call] = model.doStreamCalls;
  expect(call.prompt.at(-1)).toMatchObject({
    role: 'user',
    content: expect.arrayContaining([
      expect.objectContaining({ type: 'text', text: prompt }),
    ]),
  });
  expect(call.tools).toContainEqual(
    expect.objectContaining({
      name: toolName,
      inputSchema: expect.objectContaining({
        properties: expect.objectContaining({
          displayType: expect.objectContaining({
            enum: expect.arrayContaining([input.displayType]),
          }),
          filter: expect.objectContaining({
            enum: expect.arrayContaining([input.filter]),
          }),
        }),
      }),
    })
  );
  expect(
    screen.getByRole('button', { name: 'List', pressed: true })
  ).toBeTruthy();
  const status = screen.getByRole('combobox', { name: 'Status' });
  expect(status).toHaveProperty('value', input.filter);

  fireEvent.change(status, { target: { value: 'delivered' } });
  await waitFor(() =>
    expect(routeFetch).toHaveLastResolvedWith(
      expect.objectContaining({ status: 204 })
    )
  );
  expect(status).toHaveProperty('value', 'delivered');
  expect(model.doStreamCalls).toHaveLength(1);
  expect(model.doGenerateCalls).toHaveLength(0);
});
