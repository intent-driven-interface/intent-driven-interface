import { z } from 'zod';

export { z as schema };

/** A component's definition: its model-facing metadata, contract, and opening rules, independent of any renderer. */
export type ComponentDefinition = {
  /** Short, action-oriented name for the model's tool list. */
  title?: string;
  /** Model-facing guidance on when to open the component and what it does. */
  description?: string;
  /** Who can open the component. Nested opens are always allowed. */
  openBy?: {
    /** The model can open it with a tool call. Defaults to true. */
    model?: boolean;
    /** The user can open it with `useIDI().openComponent()`, such as from history or pins. Defaults to true. */
    user?: boolean;
  };
  /** The component's contract. Omit it for a component with no input or output. */
  schema?: {
    /** Validates the input, wherever it comes from. Omit it for a component that opens with no arguments. */
    input?: z.ZodType<object>;
    /**
     * Example inputs as supplied by the model, before Zod parsing. Kept beside
     * `input` because the AI SDK sends them as the tool's `inputExamples`,
     * which Zod metadata does not populate.
     */
    inputExamples?: readonly object[];
    /** Validates the component's output, when it has one. */
    output?: z.ZodType<object>;
  };
};

/** Definition registry keyed by component ID. Use `satisfies` to keep each entry's type. */
export type ComponentDefinitions = Readonly<
  Record<string, ComponentDefinition>
>;

/** Whether the model can open the component with a tool call. */
export const canModelOpenComponent = (component: ComponentDefinition) =>
  component.openBy?.model ?? true;

/** Whether the user can open the component with `useIDI().openComponent()`. */
export const canUserOpenComponent = (component: ComponentDefinition) =>
  component.openBy?.user ?? true;

const emptyInputSchema = z.strictObject({});

type InputSchemaOrEmpty<Input> =
  Input extends z.ZodType<object> ? Input : typeof emptyInputSchema;

type DeclaredInputSchema<Definition extends ComponentDefinition> =
  Definition extends {
    schema?: infer Schema;
  }
    ? Schema extends { input?: infer Input }
      ? Input
      : undefined
    : undefined;

type ResolvedInputSchema<Definition extends ComponentDefinition> =
  Definition extends unknown
    ? InputSchemaOrEmpty<DeclaredInputSchema<Definition>>
    : never;

/** Parsed input passed to open and closed graphics. */
export type ComponentInputOf<Definition extends ComponentDefinition> = z.output<
  ResolvedInputSchema<Definition>
>;

/** The schema used to validate tool arguments, local opens, and saved inputs. */
export function getComponentInputSchema<Definition extends ComponentDefinition>(
  component: Definition
): z.ZodType<ComponentInputOf<Definition>>;
export function getComponentInputSchema(component: ComponentDefinition) {
  return component.schema?.input ?? emptyInputSchema;
}

/** Parsed draft or final output; `undefined` when the component declares no output. */
export type ComponentOutputOf<Definition extends ComponentDefinition> =
  Definition extends {
    schema: { output: z.ZodType<infer Output extends object> };
  }
    ? Output
    : undefined;

/** The schema used to validate draft and final output, when the component declares one. */
export function getComponentOutputSchema<
  Definition extends ComponentDefinition,
>(component: Definition): z.ZodType<ComponentOutputOf<Definition>> | undefined;
export function getComponentOutputSchema(component: ComponentDefinition) {
  return component.schema?.output;
}

/** Check examples against the input schema without widening the definition. */
export function defineComponent<const Definition extends ComponentDefinition>(
  definition: Definition & {
    schema?: {
      inputExamples?: readonly NoInfer<
        z.input<ResolvedInputSchema<Definition>>
      >[];
    };
  }
): Definition {
  return definition;
}
