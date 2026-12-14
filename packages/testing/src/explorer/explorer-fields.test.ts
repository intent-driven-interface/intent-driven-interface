import {
  defineComponent,
  schema as z,
} from '@intent-driven-interface/backend/component-definitions';
import { describe, expect, it } from 'vitest';

import { describeInputFields } from './explorer-fields.js';

describe('describeInputFields', () => {
  it('derives a control for each top-level property', () => {
    const component = defineComponent({
      schema: {
        input: z.object({
          title: z.string(),
          count: z.number().int(),
          ratio: z.number().optional(),
          done: z.boolean(),
          tone: z.enum(['calm', 'loud']),
          kind: z.literal('note'),
          tags: z.array(z.string()),
        }),
      },
    });

    expect(describeInputFields(component)).toEqual([
      {
        key: 'title',
        nullable: false,
        required: true,
        control: { kind: 'string' },
      },
      {
        key: 'count',
        nullable: false,
        required: true,
        control: { kind: 'number', integer: true },
      },
      {
        key: 'ratio',
        nullable: false,
        required: false,
        control: { kind: 'number', integer: false },
      },
      {
        key: 'done',
        nullable: false,
        required: true,
        control: { kind: 'enum', options: [true, false] },
      },
      {
        key: 'tone',
        nullable: false,
        required: true,
        control: { kind: 'enum', options: ['calm', 'loud'] },
      },
      {
        key: 'kind',
        nullable: false,
        required: true,
        control: { kind: 'enum', options: ['note'] },
      },
      {
        key: 'tags',
        nullable: false,
        required: true,
        control: { kind: 'json' },
      },
    ]);
  });

  it('edits a string or number union in one text field and other unions in JSON', () => {
    // Zod emits these unions as a type array, e.g. ["string", "number", "null"].
    const component = defineComponent({
      schema: {
        input: z.object({
          target: z.union([z.string(), z.number()]),
          fallback: z.union([z.string(), z.number()]).nullable(),
          flag: z.union([z.string(), z.boolean()]),
        }),
      },
    });

    expect(describeInputFields(component)).toEqual([
      {
        key: 'target',
        nullable: false,
        required: true,
        control: { kind: 'stringOrNumber' },
      },
      {
        key: 'fallback',
        nullable: true,
        required: true,
        control: { kind: 'stringOrNumber' },
      },
      {
        key: 'flag',
        nullable: false,
        required: true,
        control: { kind: 'json' },
      },
    ]);
  });

  it('marks nullable properties and keeps the non-null control', () => {
    const component = defineComponent({
      schema: {
        input: z.object({
          note: z.string().nullable(),
          level: z.enum(['low', 'high']).nullable(),
          mixed: z.union([z.literal('a'), z.literal(1), z.null()]),
        }),
      },
    });

    expect(describeInputFields(component)).toEqual([
      {
        key: 'note',
        nullable: true,
        required: true,
        control: { kind: 'string' },
      },
      {
        key: 'level',
        nullable: true,
        required: true,
        control: { kind: 'enum', options: ['low', 'high'] },
      },
      {
        key: 'mixed',
        nullable: true,
        required: true,
        control: { kind: 'enum', options: ['a', 1] },
      },
    ]);
  });

  it('returns no fields for a component without input', () => {
    expect(describeInputFields(defineComponent({}))).toEqual([]);
  });

  it('returns null when the input schema is not a plain object', () => {
    const component = defineComponent({
      schema: {
        input: z.union([
          z.object({ kind: z.literal('a') }),
          z.object({ kind: z.literal('b') }),
        ]),
      },
    });

    expect(describeInputFields(component)).toBeNull();
  });
});
