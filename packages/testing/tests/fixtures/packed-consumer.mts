import assert from 'node:assert/strict';
import {
  defineComponent,
  schema,
  type ComponentDefinitions,
} from '@intent-driven-interface/backend/component-definitions';
import {
  createTestEndpoint,
  defineScenarios,
} from '@intent-driven-interface/testing';
import { IDIComponentExplorer } from '@intent-driven-interface/testing/explorer';

const noteComponentId = 'note';
const componentDefinitions = {
  [noteComponentId]: defineComponent({
    schema: {
      input: schema.object({ title: schema.string() }),
    },
  }),
} satisfies ComponentDefinitions;

const scenarios = defineScenarios(componentDefinitions, {
  [noteComponentId]: {
    greeting: { name: 'Greeting', input: { title: 'Hello' } },
  },
});
assert.equal(scenarios[noteComponentId].greeting.input.title, 'Hello');
assert.ok(scenarios[noteComponentId].greeting.initialMessages.length > 0);

assert.throws(() =>
  defineScenarios(componentDefinitions, {
    // @ts-expect-error The scenario input must match the component schema.
    [noteComponentId]: { invalid: { name: 'Invalid', input: { title: 123 } } },
  })
);

const endpoint = createTestEndpoint();
assert.equal(typeof endpoint.handleRequest, 'function');
assert.equal(typeof IDIComponentExplorer, 'function');
