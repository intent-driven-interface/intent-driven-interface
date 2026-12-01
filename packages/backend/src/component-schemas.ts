import { z } from 'zod';

export { z as schema };

/** Shared component metadata and payload schemas, independent of any renderer. */
export type ComponentSchema = {
  /** Short, action-oriented name for the model's tool list. */
  title?: string;
  /** Model-facing guidance on when to open the component and what it does. */
  description?: string;
  /** Omit this component from model tools while allowing client opens. */
  disableAgentOpen?: boolean;
  /** Block standalone opens without affecting model tools or nested opens. */
  disableStandaloneOpen?: boolean;
  /** Omit for a component that opens with no arguments. */
  inputSchema?: z.ZodType<object>;
  /** Example payloads as supplied by the model, before Zod parsing. */
  inputExamples?: readonly object[];
  /** Schema for the component's finalized output, when it has one. */
  outputSchema?: z.ZodType<object>;
};

/** Shared schemas keyed by component ID. Use `satisfies` to keep each entry's type. */
export type ComponentSchemas = Readonly<Record<string, ComponentSchema>>;

const emptyInputSchema = z.strictObject({});

type InputSchemaOrEmpty<Input> =
  Input extends z.ZodType<object> ? Input : typeof emptyInputSchema;

type ResolvedInputSchema<S extends ComponentSchema> = S extends unknown
  ? InputSchemaOrEmpty<S['inputSchema']>
  : never;

/** Parsed input passed to live views and summaries. */
export type ComponentInputOf<S extends ComponentSchema> = z.output<
  ResolvedInputSchema<S>
>;

/** The schema used to validate tool arguments, local opens, and saved inputs. */
export function getComponentInputSchema<S extends ComponentSchema>(
  component: S
): z.ZodType<ComponentInputOf<S>>;
export function getComponentInputSchema(component: ComponentSchema) {
  return component.inputSchema ?? emptyInputSchema;
}

/** Check examples against the input schema without widening the definition. */
export function defineComponentSchema<const Definition extends ComponentSchema>(
  definition: Definition & {
    inputExamples?: readonly NoInfer<
      z.input<ResolvedInputSchema<Definition>>
    >[];
  }
): Definition {
  return definition;
}
