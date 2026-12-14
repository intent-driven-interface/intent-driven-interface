import assert from 'node:assert/strict';
import {
  defineComponentGraphic,
  useIDI,
  type ComponentGraphicsFor,
  type IDIChatMessage,
} from '@intent-driven-interface/frontend';
import {
  defineComponent,
  schema,
  type ComponentDefinitions,
} from '@intent-driven-interface/backend/component-definitions';

const noteComponentId = 'note';
const noteDefinition = defineComponent({
  schema: {
    input: schema.object({ title: schema.string() }),
    output: schema.object({ saved: schema.boolean() }),
  },
});

const componentDefinitions = {
  [noteComponentId]: noteDefinition,
} satisfies ComponentDefinitions;

const componentGraphics = {
  [noteComponentId]: defineComponentGraphic<typeof noteDefinition>({
    open: ({ componentInput, closeComponent }) => {
      componentInput.title.toUpperCase();
      // @ts-expect-error The input schema does not declare this field.
      void componentInput.missing;
      void closeComponent({ setComponentOutput: { saved: true } });
      // @ts-expect-error The output schema requires a boolean.
      void closeComponent({ setComponentOutput: { saved: 'yes' } });
      return null;
    },
    closed: () => null,
  }),
} satisfies ComponentGraphicsFor<typeof componentDefinitions>;

export function useOpenNote() {
  const { openComponent } = useIDI({
    componentDefinitions,
    componentGraphics,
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
assert.equal(typeof defineComponentGraphic, 'function');
assert.equal(typeof useIDI, 'function');
