import { idiMessagesSchema } from '@intent-driven-interface/backend/api-contracts';
import {
  defineComponentSchema,
  schema as z,
  type ComponentSchemas,
} from '@intent-driven-interface/backend/component-schemas';
import { describe, expect, it } from 'vitest';

import { defineScenarios } from './scenarios.js';

const noteComponentId = 'note';
const amountComponentId = 'amount';
const emptyComponentId = 'empty';

const componentSchemas = {
  [noteComponentId]: defineComponentSchema({
    inputSchema: z.strictObject({ title: z.string() }),
  }),
  // Parsing doubles the value, so raw seed input must not be pre-parsed.
  [amountComponentId]: defineComponentSchema({
    inputSchema: z.object({
      cents: z.number().transform((cents) => cents * 2),
    }),
  }),
  [emptyComponentId]: defineComponentSchema({}),
} satisfies ComponentSchemas;

describe('defineScenarios', () => {
  it('builds a closed component, a user restart, and a live component for each scenario', async () => {
    const catalog = defineScenarios(componentSchemas, {
      [noteComponentId]: {
        greeting: { name: 'Greeting', input: { title: 'Hello' } },
      },
    });

    const scenario = catalog[noteComponentId].greeting;
    expect(scenario.name).toBe('Greeting');
    expect(scenario.input).toEqual({ title: 'Hello' });

    const [closed, user, live] = scenario.initialMessages;
    expect(scenario.initialMessages).toHaveLength(3);
    expect(closed).toMatchObject({
      role: 'assistant',
      parts: [
        {
          type: `tool-${noteComponentId}`,
          state: 'output-available',
          input: { title: 'Hello' },
          toolMetadata: { closedAt: expect.any(String) },
        },
      ],
    });
    expect(user).toMatchObject({
      role: 'user',
      parts: [{ type: 'text', text: 'start over' }],
    });
    expect(live).toMatchObject({
      role: 'assistant',
      parts: [
        {
          type: `tool-${noteComponentId}`,
          state: 'output-available',
          input: { title: 'Hello' },
        },
      ],
    });
    expect(live?.parts[0]).not.toHaveProperty('toolMetadata');

    const ids = scenario.initialMessages.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    const validated = await idiMessagesSchema.safeParseAsync(
      scenario.initialMessages
    );
    expect(validated.success).toBe(true);
  });

  it('keeps the raw input so transforming schemas are applied only by the renderer', () => {
    const catalog = defineScenarios(componentSchemas, {
      [amountComponentId]: { small: { name: 'Small', input: { cents: 5 } } },
    });

    const scenario = catalog[amountComponentId].small;
    expect(scenario.input).toEqual({ cents: 5 });
    for (const message of scenario.initialMessages) {
      if (message.role !== 'assistant') continue;
      expect(message.parts[0]).toMatchObject({ input: { cents: 5 } });
    }
  });

  it('accepts an empty input for a component without an input schema', () => {
    const catalog = defineScenarios(componentSchemas, {
      [emptyComponentId]: { blank: { name: 'Blank', input: {} } },
    });

    expect(catalog[emptyComponentId].blank.initialMessages).toHaveLength(3);
  });

  it('names the scenario whose input fails the component schema', () => {
    const define = () =>
      defineScenarios(componentSchemas, {
        [noteComponentId]: {
          // @ts-expect-error The scenario input must match the component schema.
          invalid: { name: 'Invalid', input: { title: 1 } },
        },
      });

    expect(define).toThrow(`Invalid scenario ${noteComponentId}.invalid`);
    expect(define).toThrow(
      expect.objectContaining({ cause: expect.any(z.ZodError) })
    );
  });

  it('rejects input that is not JSON-serializable', () => {
    expect(() =>
      defineScenarios(componentSchemas, {
        [noteComponentId]: {
          // @ts-expect-error A function is neither JSON nor a valid title.
          callback: { name: 'Callback', input: { title: () => 'Hello' } },
        },
      })
    ).toThrow(`Invalid scenario ${noteComponentId}.callback`);
  });

  it('rejects an empty scenario name', () => {
    expect(() =>
      defineScenarios(componentSchemas, {
        [noteComponentId]: { unnamed: { name: '', input: { title: 'Hello' } } },
      })
    ).toThrow(`Invalid scenario ${noteComponentId}.unnamed`);
  });

  it('rejects scenarios for unregistered or inherited component IDs', () => {
    expect(() =>
      // @ts-expect-error Scenarios may only target registered components.
      defineScenarios(componentSchemas, { missing: {} })
    ).toThrow('Unknown scenario component: missing');
    expect(() =>
      // @ts-expect-error Inherited object keys are not registered components.
      defineScenarios(componentSchemas, { toString: {} })
    ).toThrow('Unknown scenario component: toString');
  });
});
