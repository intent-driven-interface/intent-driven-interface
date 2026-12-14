import assert from 'node:assert/strict';

import { asSchema } from 'ai';
import { test } from 'vitest';

import { buildComponentTools } from '../dist/generation/component-definitions-to-tools.conversion.js';

test('only agent-enabled components become strict client-completed tools', async () => {
  const tools = buildComponentTools({
    clientOnly: { openBy: { model: false } },
    calendar: { openBy: { user: false } },
  });

  assert.deepEqual(Object.keys(tools), ['calendar']);
  const { execute, inputSchema, strict } = tools.calendar;
  assert.equal(execute, undefined);
  assert.equal(strict, true);

  const jsonSchema = await asSchema(inputSchema).jsonSchema;
  assert.equal(jsonSchema.type, 'object');
  assert.deepEqual(jsonSchema.properties, {});
  assert.equal(jsonSchema.additionalProperties, false);
});
