import type {
  ComponentSchema,
  ComponentSchemas,
  ComponentInputOf,
} from '@intent-driven-interface/backend/component-schemas';
import type { ComponentType } from 'react';
import type { z } from 'zod';

/** A complete state replacement or an updater based on the latest local state. */
export type ComponentStateUpdate<STATE> = STATE | ((previous: STATE) => STATE);

/** Closing may atomically replace the final output before ending the lifecycle. */
export type CloseComponentOptions<OUTPUT = undefined> = {
  agentFollowUp?: boolean;
} & ([OUTPUT] extends [undefined]
  ? { setComponentOutput?: never }
  : { setComponentOutput?: OUTPUT });

/** Live views and summaries receive only the latest effective input. */
export type ComponentSummaryProps<INPUT, OUTPUT> = {
  componentInput: INPUT;
} & ([OUTPUT] extends [undefined] ? unknown : { componentOutput?: OUTPUT });

/** Draft setters leave the original invocation and finalized output untouched. */
export type ComponentRuntimeProps<INPUT, OUTPUT> = Pick<
  ComponentSummaryProps<INPUT, OUTPUT>,
  'componentInput'
> & {
  setComponentInput: (update: ComponentStateUpdate<INPUT>) => void;
  /** Awaits the final message update before closing; if it fails, the draft stays open. */
  closeComponent: (options?: CloseComponentOptions<OUTPUT>) => Promise<void>;
  useOpenComponent: UseOpenComponent;
} & ([OUTPUT] extends [undefined]
    ? unknown
    : {
        /** Editable output draft, not the finalized result. */
        componentOutput: OUTPUT | undefined;
        setComponentOutput: (
          update: ComponentStateUpdate<OUTPUT | undefined>
        ) => void;
      });

/** Options used only for opens via the injected `useOpenComponent`. */
export type OpenComponentOptions = {
  /**
   * When opening another component via `useOpenComponent`, set this to true
   * to reopen this component with its initial input and latest override after
   * the opened component closes successfully, even if it produces no output.
   */
  reopenThisComponentOnClose?: boolean;
};

/**
 * Opens a registered component with new input, without calling the LLM.
 */
export type OpenComponent<Schemas extends ComponentSchemas> = <
  K extends Extract<keyof Schemas, string>,
>(
  componentId: K,
  ...options: IsEmptyObject<ComponentInputOf<Schemas[K]>> extends true
    ? [input?: ComponentInputOf<Schemas[K]>, options?: OpenComponentOptions]
    : [input: ComponentInputOf<Schemas[K]>, options?: OpenComponentOptions]
) => void;

type UseOpenComponent = <
  Schemas extends ComponentSchemas,
>() => OpenComponent<Schemas>;

export type { ComponentInputOf };

type ComponentOutputOf<S extends ComponentSchema> = S extends {
  outputSchema: z.ZodType<infer Output extends object>;
}
  ? Output
  : undefined;

/** React bindings for a single schema; output controls exist only for declared outputs. */
export type ComponentFor<S extends ComponentSchema> = {
  component: ComponentType<
    ComponentRuntimeProps<ComponentInputOf<S>, ComponentOutputOf<S>>
  >;
  componentSummary: ComponentType<
    ComponentSummaryProps<ComponentInputOf<S>, ComponentOutputOf<S>>
  >;
  outputSummary?: S extends {
    outputSchema: z.ZodType<infer Output extends object>;
  }
    ? ComponentType<Output>
    : never;
};

/** A matching React binding for every ID in the host's schema catalog. */
export type ComponentsFor<Schemas extends ComponentSchemas> = {
  readonly [Id in keyof Schemas]: ComponentFor<Schemas[Id]>;
};

/** Contextually type separately authored views without importing a runtime schema. */
export function defineComponent<S extends ComponentSchema>(
  views: ComponentFor<S>
): ComponentFor<S> {
  return views;
}

/** Erased render boundary: schemas validate heterogeneous component payloads at runtime. */
export type ComponentRenderProps<T extends ComponentSchema> = {
  componentInput: ComponentInputOf<T>;
  componentOutput?: unknown;
  setComponentInput: (update: ComponentStateUpdate<object>) => void;
  setComponentOutput?: (
    update: ComponentStateUpdate<object | undefined>
  ) => void;
  closeComponent: (options?: CloseComponentOptions<object>) => Promise<void>;
  useOpenComponent: UseOpenComponent;
};

type IsEmptyObject<T extends object> = keyof T extends never
  ? true
  : [T] extends [Record<string, never>]
    ? true
    : false;
