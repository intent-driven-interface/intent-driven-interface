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

import nextConfig from '../next.config';
import Page from '../src/app/page';
import { SPENDING_COMPONENT_ID } from '../src/components/idi/spending.component';

const { gateway } = vi.hoisted(() => ({ gateway: vi.fn() }));
vi.mock('@intent-driven-interface/backend', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@intent-driven-interface/backend')
  >()),
  gateway,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it('streams the spending tool for a prompt and acknowledges a filter edit without another model turn', async () => {
  const prompt = 'How much did I spend on groceries this month?';
  const sentAt = '2026-12-02T12:00:00.000Z';
  const toolName = SPENDING_COMPONENT_ID;
  const toolCallId = 'spending-call';
  const input = { category: 'groceries', month: 'thisMonth' };
  const editedCategory = 'dining';
  const model = new MockLanguageModelV4({
    doStream: [
      {
        stream: convertArrayToReadableStream([
          {
            type: 'tool-call',
            toolCallId,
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
  const { POST } = await import('../src/app/api/idi/route');
  vi.setSystemTime(new Date(sentAt));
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
  const composer = await screen.findByRole('textbox', {
    name: 'What would you like to do?',
  });
  fireEvent.change(composer, { target: { value: prompt } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await screen.findByRole('heading', { name: 'Spending' });
  expect(model.doStreamCalls).toHaveLength(1);
  const [call] = model.doStreamCalls;
  expect(call.prompt.at(-1)).toMatchObject({
    role: 'user',
    content: expect.arrayContaining([
      expect.objectContaining({
        type: 'text',
        text: `(sent at: ${sentAt}): ${prompt}`,
      }),
    ]),
  });
  expect(call.tools).toContainEqual(
    expect.objectContaining({
      name: toolName,
      inputSchema: expect.objectContaining({
        properties: expect.objectContaining({
          category: expect.objectContaining({
            anyOf: expect.arrayContaining([
              expect.objectContaining({
                enum: expect.arrayContaining([input.category, editedCategory]),
              }),
              { type: 'null' },
            ]),
          }),
          month: expect.objectContaining({
            enum: expect.arrayContaining([input.month]),
          }),
        }),
      }),
    })
  );
  expect(screen.getByRole('combobox', { name: 'Month' })).toHaveProperty(
    'value',
    input.month
  );
  const category = screen.getByRole('combobox', { name: 'Category' });
  expect(category).toHaveProperty('value', input.category);

  await waitFor(() => expect(composer).toHaveProperty('readOnly', false));
  fireEvent.change(category, { target: { value: editedCategory } });
  await waitFor(() => {
    expect(
      JSON.parse(String(routeFetch.mock.lastCall?.[1]?.body ?? 'null'))
    ).toMatchObject({
      message: {
        parts: expect.arrayContaining([
          expect.objectContaining({
            toolCallId,
            toolMetadata: expect.objectContaining({
              componentInputState: { ...input, category: editedCategory },
            }),
          }),
        ]),
      },
    });
    expect(routeFetch).toHaveLastResolvedWith(
      expect.objectContaining({ status: 204 })
    );
  });
  expect(category).toHaveProperty('value', editedCategory);
  expect(model.doStreamCalls).toHaveLength(1);
  expect(model.doGenerateCalls).toHaveLength(0);
});
