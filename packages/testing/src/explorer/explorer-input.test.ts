import {
  defineComponent,
  schema as z,
} from '@intent-driven-interface/backend/component-definitions';
import { describe, expect, it } from 'vitest';

import {
  formatInput,
  formatPath,
  parseDraft,
  validateInput,
} from './explorer-input.js';
import type { ExplorerComponent } from './explorer-selection.js';

const noteComponent: ExplorerComponent = {
  id: 'note',
  title: 'Note',
  scenarios: [],
  definition: defineComponent({
    schema: {
      input: z.strictObject({
        title: z.string(),
        items: z.array(z.object({ 'due date': z.string() })).optional(),
      }),
    },
  }),
};

describe('formatPath', () => {
  it('uses dot access for identifiers and brackets for indexes and other keys', () => {
    expect(formatPath([])).toBe('$');
    expect(formatPath(['items', 0, 'due date', '$ok'])).toBe(
      '$.items[0]["due date"].$ok'
    );
  });
});

describe('formatInput', () => {
  it('pretty-prints JSON and falls back to an empty string', () => {
    expect(formatInput({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(formatInput(undefined)).toBe('');
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(formatInput(circular)).toBe('');
  });
});

describe('parseDraft', () => {
  it('parses valid JSON', () => {
    expect(parseDraft('{"title":"Hi"}')).toEqual({
      ok: true,
      input: { title: 'Hi' },
    });
  });

  it('reports invalid JSON as a root issue', () => {
    const result = parseDraft('{');

    expect(result.ok).toBe(false);
    expect(result).toMatchObject({
      issues: [
        {
          field: null,
          path: '$',
          message: expect.stringMatching(/^Invalid JSON\./),
        },
      ],
    });
  });
});

describe('validateInput', () => {
  it('returns seed messages for valid input', () => {
    const result = validateInput(noteComponent, { title: 'Hi' });

    expect(result.ok).toBe(true);
    expect(result).toMatchObject({
      initialMessages: [
        { role: 'assistant' },
        { role: 'user' },
        { role: 'assistant' },
      ],
    });
  });

  it('attaches schema issues to their top-level field and full path', () => {
    const result = validateInput(noteComponent, {
      title: 1,
      items: [{ 'due date': 2 }],
    });

    expect(result).toEqual({
      ok: false,
      issues: [
        { field: 'title', path: '$.title', message: expect.any(String) },
        {
          field: 'items',
          path: '$.items[0]["due date"]',
          message: expect.any(String),
        },
      ],
    });
  });

  it('reports each unrecognized key on its own path', () => {
    const result = validateInput(noteComponent, {
      title: 'Hi',
      extra: true,
      other: 1,
    });

    expect(result).toEqual({
      ok: false,
      issues: [
        { field: 'extra', path: '$.extra', message: 'Unrecognized key' },
        { field: 'other', path: '$.other', message: 'Unrecognized key' },
      ],
    });
  });

  it('reports a root issue when the input is not an object', () => {
    const result = validateInput(noteComponent, 'Hi');

    expect(result).toMatchObject({
      ok: false,
      issues: [{ field: null, path: '$' }],
    });
  });
});
