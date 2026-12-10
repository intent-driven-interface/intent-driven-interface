import assert from 'node:assert/strict';
import {
  defineComponent,
  useIDI,
  type ComponentsFor,
  type IDIChatMessage,
} from '@intent-driven-interface/frontend';
import {
  defineComponentSchema,
  schema,
  type ComponentSchemas,
} from '@intent-driven-interface/backend/component-schemas';

const noteComponentId = 'note';
const noteSchema = defineComponentSchema({
  inputSchema: schema.object({ title: schema.string() }),
  outputSchema: schema.object({ saved: schema.boolean() }),
});

const componentSchemas = {
  [noteComponentId]: noteSchema,
} satisfies ComponentSchemas;

const components = {
  [noteComponentId]: defineComponent<typeof noteSchema>({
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
} satisfies ComponentsFor<typeof componentSchemas>;

export function useOpenNote() {
  const { openComponent } = useIDI({
    componentSchemas,
    components,
    backend: { url: '/chat' },
  });
  return () => {
    openComponent(noteComponentId, { title: 'Hello' });
    // @ts-expect-error Only registered component IDs are accepted.
    openComponent('unknown', { title: 'Hello' });
    // @ts-expect-error The registered component requires a string title.
    openComponent(noteComponentId, { title: 123 });
  };
}

const message: IDIChatMessage = {
  id: 'example',
  role: 'user',
  metadata: { timestamp: '2026-01-01T00:00:00.000Z' },
  parts: [{ type: 'text', text: 'Hello' }],
};
assert.equal(message.parts.length, 1);
assert.equal(typeof defineComponent, 'function');
assert.equal(typeof useIDI, 'function');
