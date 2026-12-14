import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import {
  getComponentInputSchema,
  schema as z,
  type ComponentDefinition,
  type ComponentDefinitions,
} from '@intent-driven-interface/backend/component-definitions';
import { generateId } from 'ai';

const jsonInputSchema = z.json();
const scenarioNameSchema = z.string().min(1);
const scenarioUserMessage = 'start over';

type ScenarioInput<Definition extends ComponentDefinition> =
  Definition extends {
    schema?: { input?: infer Input };
  }
    ? NonNullable<Input> extends z.ZodType<object>
      ? z.input<NonNullable<Input>>
      : Record<string, never>
    : Record<string, never>;

type ScenarioDefinition<Input = unknown> = {
  readonly name: string;
  readonly input: Input;
};

type ScenarioRegistry = Readonly<
  Record<string, Readonly<Record<string, ScenarioDefinition>>>
>;

/** Optional named input fixtures grouped by component ID. */
export type ScenarioDefinitions<Definitions extends ComponentDefinitions> = {
  readonly [ComponentId in keyof Definitions]?: Readonly<
    Record<string, ScenarioDefinition<ScenarioInput<Definitions[ComponentId]>>>
  >;
};

type NamedScenarios<Scenarios> = {
  [
    ScenarioId in keyof Scenarios
  ]: Scenarios[ScenarioId] extends ScenarioDefinition
    ? Pick<Scenarios[ScenarioId], 'name' | 'input'> & {
        initialMessages: IDIChatMessage[];
      }
    : never;
};

/** The fixture registry with a ready-to-render conversation for each input. */
export type ScenarioCatalog<
  Scenarios extends ScenarioRegistry = ScenarioRegistry,
> = {
  [ComponentId in keyof Scenarios]: NamedScenarios<Scenarios[ComponentId]>;
};

/** @internal Shared with the explorer to validate edited input and seed an open component. */
export function buildScenarioMessages(
  componentId: string,
  component: ComponentDefinition,
  input: unknown
): IDIChatMessage[] {
  const wireInput = jsonInputSchema.parse(input);
  // The renderer parses the tool input itself. Keep raw arguments so schemas
  // that transform their input aren't applied twice to the same value.
  getComponentInputSchema(component).parse(wireInput);

  const timestamp = new Date().toISOString();
  const createComponentMessage = (closedAt?: string): IDIChatMessage => ({
    id: generateId(),
    role: 'assistant',
    metadata: { timestamp },
    parts: [
      {
        type: `tool-${componentId}`,
        toolCallId: generateId(),
        state: 'output-available',
        input: wireInput,
        output: undefined,
        ...(closedAt ? { toolMetadata: { closedAt } } : {}),
      },
    ],
  });

  // A realistic flow: the closed component renders its closed graphic in history,
  // the user asks to start over,
  // and the component opens again with its initial input.
  return [
    createComponentMessage(timestamp),
    {
      id: generateId(),
      role: 'user',
      metadata: { timestamp },
      parts: [{ type: 'text', text: scenarioUserMessage }],
    },
    createComponentMessage(),
  ];
}

/** Validate named inputs against the component definitions and build seed messages that end with an open component. */
export function defineScenarios<
  const Definitions extends ComponentDefinitions,
  const Scenarios extends ScenarioDefinitions<NoInfer<Definitions>> &
    ScenarioRegistry,
>(
  componentDefinitions: Definitions,
  scenarioDefinitions: Scenarios &
    Record<Exclude<keyof Scenarios, keyof Definitions>, never>
): ScenarioCatalog<Scenarios>;
export function defineScenarios(
  componentDefinitions: ComponentDefinitions,
  scenarioDefinitions: ScenarioRegistry
): ScenarioCatalog {
  return Object.fromEntries(
    Object.entries(scenarioDefinitions).map(([componentId, scenarios]) => {
      const component = componentDefinitions[componentId];
      if (!component || !Object.hasOwn(componentDefinitions, componentId)) {
        throw new Error(`Unknown scenario component: ${componentId}`);
      }

      const catalog = Object.fromEntries(
        Object.entries(scenarios).map(([scenarioId, definition]) => {
          try {
            const name = scenarioNameSchema.parse(definition.name);
            const { input } = definition;
            const initialMessages = buildScenarioMessages(
              componentId,
              component,
              input
            );
            return [scenarioId, { name, input, initialMessages }];
          } catch (cause) {
            throw new Error(`Invalid scenario ${componentId}.${scenarioId}`, {
              cause,
            });
          }
        })
      );
      return [componentId, catalog];
    })
  );
}
