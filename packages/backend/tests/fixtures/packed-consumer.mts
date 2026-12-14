import assert from 'node:assert/strict';
import {
  IDIAgent,
  trimMessagesForAgent as trimFromRoot,
  type IDIChatMessage,
} from '@intent-driven-interface/backend';
import {
  idiRequestBodySchema,
  type IDIRequestBody,
} from '@intent-driven-interface/backend/api-contracts';
import {
  defineComponent,
  getComponentInputSchema,
  schema,
} from '@intent-driven-interface/backend/component-definitions';
import { trimMessagesForAgent } from '@intent-driven-interface/backend/trim-messages-for-agent';

const noteDefinition = defineComponent({
  schema: {
    input: schema.object({ title: schema.string() }),
    output: schema.object({ saved: schema.boolean() }),
  },
});

const message: IDIChatMessage = {
  id: 'example',
  role: 'user',
  metadata: { timestamp: '2026-01-01T00:00:00.000Z' },
  parts: [{ type: 'text', text: 'Hello' }],
};
const request = { messages: [message] } satisfies IDIRequestBody;
assert.deepEqual(await idiRequestBodySchema.parseAsync(request), request);
assert.deepEqual(
  getComponentInputSchema(noteDefinition).parse({ title: 'Hello' }),
  { title: 'Hello' }
);
assert.equal(typeof IDIAgent, 'function');
assert.equal(trimFromRoot, trimMessagesForAgent);
assert.deepEqual(trimMessagesForAgent([message]), [message]);
