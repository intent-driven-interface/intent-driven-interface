import type { IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import {
  getComponentInputSchema,
  schema as z,
  type ComponentSchema,
  type ComponentSchemas,
} from '@intent-driven-interface/backend/component-schemas';
import { generateId } from 'ai';

const jsonInputSchema = z.json();
const scenarioNameSchema = z.string().min(1);
const scenarioUserMessage = 'start over';

type ScenarioInput<Schema extends ComponentSchema> = [
  NonNullable<Schema['inputSchema']>,
] extends [never]
  ? Record<string, never>
  : z.input<NonNullable<Schema['inputSchema']>>;

type ScenarioDefinition<Input = unknown> = {
  readonly name: string;
  readonly input: Input;
};

type ScenarioRegistry = Readonly<
  Record<string, Readonly<Record<string, ScenarioDefinition>>>
>;

/** Optional named input fixtures grouped by component ID. */
export type ScenarioDefinitions<Schemas extends ComponentSchemas> = {
  readonly [ComponentId in keyof Schemas]?: Readonly<
    Record<string, ScenarioDefinition<ScenarioInput<Schemas[ComponentId]>>>
  >;
};

type NamedScenarios<Definitions> = {
  [
    ScenarioId in keyof Definitions
  ]: Definitions[ScenarioId] extends ScenarioDefinition
    ? Pick<Definitions[ScenarioId], 'name' | 'input'> & {
        initialMessages: IDIChatMessage[];
      }
    : never;
};

/** The fixture registry with a ready-to-render conversation for each input. */
export type ScenarioCatalog<
  Definitions extends ScenarioRegistry = ScenarioRegistry,
> = {
  [ComponentId in keyof Definitions]: NamedScenarios<Definitions[ComponentId]>;
};

/** @internal Shared with the explorer to validate edited input and seed a live component. */
export function buildScenarioMessages(
  componentId: string,
  component: ComponentSchema,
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

  // A realistic flow: the closed component renders its summary in history,
  // the user asks to start over,
  // and the live component opens with its initial input.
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

/** Validate named inputs against the component schemas and build live seed messages. */
export function defineScenarios<
  const Schemas extends ComponentSchemas,
  const Definitions extends ScenarioDefinitions<NoInfer<Schemas>> &
    ScenarioRegistry,
>(
  componentSchemas: Schemas,
  definitions: Definitions &
    Record<Exclude<keyof Definitions, keyof Schemas>, never>
): ScenarioCatalog<Definitions>;
export function defineScenarios(
  componentSchemas: ComponentSchemas,
  definitions: ScenarioRegistry
): ScenarioCatalog {
  return Object.fromEntries(
    Object.entries(definitions).map(([componentId, scenarios]) => {
      const component = componentSchemas[componentId];
      if (!component || !Object.hasOwn(componentSchemas, componentId)) {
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
