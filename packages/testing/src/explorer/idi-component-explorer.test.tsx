// @vitest-environment jsdom

import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import {
  defineComponent,
  schema as z,
} from '@intent-driven-interface/backend/component-definitions';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { defineScenarios } from '../scenarios.js';
import { IDIComponentExplorer } from './idi-component-explorer.js';

const backend = { url: '/api/idi' };
const componentDefinitions = {
  note: defineComponent({
    title: 'Sticky note',
    schema: {
      input: z.strictObject({ title: z.string().min(1) }),
      inputExamples: [{ title: 'Example' }],
    },
  }),
  transfer: defineComponent({
    title: 'Transfer',
    schema: {
      input: z.strictObject({ amount: z.number() }),
    },
  }),
  recipient: defineComponent({
    title: 'Recipient',
    schema: {
      input: z.strictObject({ account: z.union([z.string(), z.number()]) }),
      inputExamples: [{ account: 42 }],
    },
  }),
};
const scenarios = defineScenarios(componentDefinitions, {
  note: {
    greeting: { name: 'Greeting', input: { title: 'Hello' } },
    farewell: { name: 'Farewell', input: { title: 'Bye' } },
  },
});

let chatMounts: unknown[] = [];

/** Shows the live component's input and logs each mount. */
function ChatProbe({ initialMessages }: { initialMessages: IDIChatMessage[] }) {
  const livePart = initialMessages.at(-1)?.parts[0];
  const input = livePart && 'input' in livePart ? livePart.input : undefined;
  useEffect(() => {
    chatMounts.push(input);
  }, [input]);
  return <output aria-label="Chat">{JSON.stringify(input)}</output>;
}

function renderExplorer(search = '') {
  window.history.replaceState(null, '', `/explorer${search}`);
  return render(
    <IDIComponentExplorer
      componentDefinitions={componentDefinitions}
      scenarios={scenarios}
      backend={backend}
      renderChat={({ initialMessages, backend: chatBackend }) => {
        expect(chatBackend).toBe(backend);
        return <ChatProbe initialMessages={initialMessages} />;
      }}
    />
  );
}

const chat = () => screen.getByRole('status', { name: 'Chat' });
// The explorer's issue count is the only status without a label.
const inputStatus = () => screen.getByRole('status', { name: '' });
const description = (control: HTMLElement) =>
  document.getElementById(control.getAttribute('aria-describedby') ?? '')
    ?.textContent;
const navigation = () =>
  screen.getByRole('navigation', { name: 'Components and scenarios' });
const entry = (name: string) =>
  within(navigation()).getByRole('button', { name });
const searchParams = () =>
  Object.fromEntries(new URLSearchParams(window.location.search));

beforeEach(() => {
  chatMounts = [];
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('IDIComponentExplorer', () => {
  it('opens the first scenario when the URL selects nothing', () => {
    renderExplorer();

    expect(chat().textContent).toBe('{"title":"Hello"}');
    expect(entry('Greeting').getAttribute('aria-current')).toBe('true');
    expect(screen.getByLabelText('title')).toHaveProperty('value', 'Hello');
  });

  it('restores the component and scenario from the URL', () => {
    renderExplorer('?component=note&scenario=farewell');

    expect(chat().textContent).toBe('{"title":"Bye"}');
    expect(entry('Farewell').getAttribute('aria-current')).toBe('true');
  });

  it('pushes the chosen scenario to the URL and restarts the chat', () => {
    renderExplorer();
    const startLength = window.history.length;

    fireEvent.click(entry('Farewell'));

    expect(chat().textContent).toBe('{"title":"Bye"}');
    expect(searchParams()).toEqual({ component: 'note', scenario: 'farewell' });
    expect(window.history.length).toBe(startLength + 1);

    fireEvent.click(entry('Farewell'));
    expect(chatMounts).toEqual([
      { title: 'Hello' },
      { title: 'Bye' },
      { title: 'Bye' },
    ]);
  });

  it('opens custom input with the first input example', () => {
    renderExplorer();
    const [noteCustomInput] = within(navigation()).getAllByRole('button', {
      name: 'Custom input',
    });

    fireEvent.click(noteCustomInput!);

    expect(chat().textContent).toBe('{"title":"Example"}');
    expect(searchParams()).toEqual({ component: 'note' });
  });

  it('keeps the last chat and shows the issue while a field edit is invalid', () => {
    renderExplorer();

    fireEvent.change(screen.getByLabelText('title'), {
      target: { value: '' },
    });

    expect(description(screen.getByLabelText('title'))).toMatch(/\S/);
    expect(inputStatus().textContent).toBe('Input has 1 error.');
    expect(screen.getByLabelText('title').getAttribute('aria-invalid')).toBe(
      'true'
    );
    expect(chat().textContent).toBe('{"title":"Hello"}');
    expect(chatMounts).toHaveLength(1);
  });

  it('restarts the chat for a valid edit and keeps the URL in sync by replacing it', () => {
    renderExplorer('?component=note&scenario=greeting');
    const startLength = window.history.length;

    fireEvent.change(screen.getByLabelText('title'), {
      target: { value: 'Draft' },
    });

    expect(chat().textContent).toBe('{"title":"Draft"}');
    expect(searchParams()).toEqual({ component: 'note' });

    fireEvent.change(screen.getByLabelText('title'), {
      target: { value: 'Bye' },
    });

    expect(searchParams()).toEqual({ component: 'note', scenario: 'farewell' });
    expect(entry('Farewell').getAttribute('aria-current')).toBe('true');
    expect(window.history.length).toBe(startLength);
  });

  it('edits input as JSON and drops an unparsed draft when switching back', () => {
    renderExplorer();
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    const editor = screen.getByLabelText('Input (JSON)');

    // Formatting-only edits keep the current chat.
    fireEvent.change(editor, { target: { value: '{"title": "Hello"}' } });
    expect(chatMounts).toHaveLength(1);

    fireEvent.change(editor, { target: { value: '{"title":' } });
    expect(description(editor)).toContain('Invalid JSON.');
    expect(inputStatus().textContent).toBe('Input has 1 error.');
    expect(chatMounts).toHaveLength(1);

    fireEvent.change(editor, { target: { value: '{"title": "Hi", "x": 1}' } });
    expect(description(editor)).toBe('$.x: Unrecognized key');

    fireEvent.change(editor, { target: { value: '{"title": "Hi"}' } });
    expect(chat().textContent).toBe('{"title":"Hi"}');
    expect(inputStatus().textContent).toBe('');

    fireEvent.change(editor, { target: { value: '{' } });
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    expect(screen.getByLabelText('Input (JSON)')).toHaveProperty(
      'value',
      '{\n  "title": "Hi"\n}'
    );
  });

  it('remounts the chat with the current input on reset', () => {
    renderExplorer();

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    expect(chatMounts).toEqual([{ title: 'Hello' }, { title: 'Hello' }]);
  });

  it('shows no chat and disables reset when custom input starts invalid', () => {
    renderExplorer('?component=transfer');

    expect(screen.queryByRole('status', { name: 'Chat' })).toBeNull();
    expect(inputStatus().textContent).toBe('Input has 1 error.');
    expect(screen.getByRole('button', { name: 'Reset' })).toHaveProperty(
      'disabled',
      true
    );

    fireEvent.change(screen.getByLabelText('amount'), {
      target: { value: '5' },
    });

    expect(chat().textContent).toBe('{"amount":5}');
  });

  it('saves typed numbers as numbers and other text as strings in a string or number field', () => {
    renderExplorer('?component=recipient');
    const account = screen.getByLabelText('account');
    expect(account).toHaveProperty('value', '42');

    for (const [text, expected] of [
      ['1.0', '{"account":"1.0"}'],
      ['1.05', '{"account":1.05}'],
      ['007', '{"account":"007"}'],
      ['IBAN-1', '{"account":"IBAN-1"}'],
      ['-3', '{"account":-3}'],
    ]) {
      fireEvent.change(account, { target: { value: text } });
      expect(chat().textContent).toBe(expected);
      expect(account).toHaveProperty('value', text);
    }
  });

  it('follows browser history navigation', () => {
    renderExplorer();
    fireEvent.click(entry('Farewell'));

    act(() => {
      window.history.replaceState(
        null,
        '',
        '/explorer?component=note&scenario=greeting'
      );
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    expect(chat().textContent).toBe('{"title":"Hello"}');
  });

  it('filters components and scenarios by search', () => {
    renderExplorer();
    const search = screen.getByLabelText('Search components and scenarios');

    fireEvent.change(search, { target: { value: 'fare' } });
    expect(
      within(navigation()).queryByRole('button', { name: 'Greeting' })
    ).toBeNull();
    expect(entry('Farewell')).toBeTruthy();
    expect(within(navigation()).queryByText('Transfer')).toBeNull();

    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(
      screen.getByText('No components or scenarios match your search.')
    ).toBeTruthy();
  });

  it('reports an empty registry', () => {
    render(
      <IDIComponentExplorer
        componentDefinitions={{}}
        backend={backend}
        renderChat={() => null}
      />
    );

    expect(screen.getByText('No components registered.')).toBeTruthy();
  });
});
