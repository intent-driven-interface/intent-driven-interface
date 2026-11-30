import assert from 'node:assert/strict';
import {
  defineComponentMap,
  defineIDIComponent,
  schema,
  useIDI,
  type IDIChatMessage,
} from '@intent-driven-interface/frontend';
import {
  IDIAgent,
  trimMessagesForAgent as trimFromRoot,
} from '@intent-driven-interface/backend';
import {
  idiRequestBodySchema,
  type IDIRequestBody,
} from '@intent-driven-interface/backend/api-contracts';
import { trimMessagesForAgent } from '@intent-driven-interface/backend/trim-messages-for-agent';

const components = defineComponentMap({
  note: defineIDIComponent({
    inputSchema: schema.object({ title: schema.string() }),
    outputSchema: schema.object({ saved: schema.boolean() }),
    component: ({ componentInput, closeComponent }) => {
      componentInput.title.toUpperCase();
      // @ts-expect-error The input schema does not declare this field.
      void componentInput.missing;
      void closeComponent({ setComponentOutput: { saved: true } });
      // @ts-expect-error The output schema requires a boolean.
      void closeComponent({ setComponentOutput: { saved: 'yes' } });
      return null;
    },
    componentSummary: () => null,
  }),
});

export function useOpenNote() {
  const { openComponent } = useIDI({ components, backend: { url: '/chat' } });
  return () => {
    openComponent('note', { title: 'Hello' });
    // @ts-expect-error Only registered component IDs are accepted.
    openComponent('unknown', { title: 'Hello' });
    // @ts-expect-error The registered component requires a string title.
    openComponent('note', { title: 123 });
  };
}

const message: IDIChatMessage = {
  id: 'example',
  role: 'user',
  metadata: { timestamp: '2026-01-01T00:00:00.000Z' },
  parts: [{ type: 'text', text: 'Hello' }],
};
const request = {
  messages: [message],
  componentMap: {},
} satisfies IDIRequestBody;
assert.deepEqual(await idiRequestBodySchema.parseAsync(request), request);
assert.deepEqual(components.note.inputSchema.parse({ title: 'Hello' }), {
  title: 'Hello',
});
assert.equal(typeof IDIAgent, 'function');
assert.equal(trimFromRoot, trimMessagesForAgent);
assert.deepEqual(trimMessagesForAgent([message]), [message]);
