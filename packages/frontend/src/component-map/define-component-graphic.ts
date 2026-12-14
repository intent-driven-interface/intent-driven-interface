import type {
  ComponentDefinition,
  ComponentDefinitions,
  ComponentInputOf,
  ComponentOutputOf,
} from '@intent-driven-interface/backend/component-definitions';
import type { ComponentType } from 'react';

/** A complete state replacement or an updater based on the latest local state. */
export type ComponentStateUpdate<STATE> = STATE | ((previous: STATE) => STATE);

/** Closing may atomically replace the final output before ending the lifecycle. */
export type CloseComponentOptions<OUTPUT = undefined> = {
  agentFollowUp?: boolean;
} & ([OUTPUT] extends [undefined]
  ? { setComponentOutput?: never }
  : { setComponentOutput?: OUTPUT });

/** The closed graphic receives the latest input and the final output, never live data. */
export type ComponentClosedProps<INPUT, OUTPUT> = {
  componentInput: INPUT;
} & ([OUTPUT] extends [undefined] ? unknown : { componentOutput?: OUTPUT });

/** Draft setters leave the original invocation and finalized output untouched. */
export type ComponentOpenProps<INPUT, OUTPUT> = Pick<
  ComponentClosedProps<INPUT, OUTPUT>,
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
export type OpenComponent<Definitions extends ComponentDefinitions> = <
  K extends Extract<keyof Definitions, string>,
>(
  componentId: K,
  ...options: IsEmptyObject<ComponentInputOf<Definitions[K]>> extends true
    ? [input?: ComponentInputOf<Definitions[K]>, options?: OpenComponentOptions]
    : [input: ComponentInputOf<Definitions[K]>, options?: OpenComponentOptions]
) => void;

type UseOpenComponent = <
  Definitions extends ComponentDefinitions,
>() => OpenComponent<Definitions>;

export type { ComponentInputOf, ComponentOutputOf };

/** A component's React graphic; output controls exist only for declared outputs. */
export type ComponentGraphicFor<Definition extends ComponentDefinition> = {
  /** Rendered while the instance is open. */
  open: ComponentType<
    ComponentOpenProps<
      ComponentInputOf<Definition>,
      ComponentOutputOf<Definition>
    >
  >;
  /** Rendered after the instance closes, and for pins that have no output. */
  closed: ComponentType<
    ComponentClosedProps<
      ComponentInputOf<Definition>,
      ComponentOutputOf<Definition>
    >
  >;
};

/** A matching React graphic for every ID in the host's definition registry. */
export type ComponentGraphicsFor<Definitions extends ComponentDefinitions> = {
  readonly [Id in keyof Definitions]: ComponentGraphicFor<Definitions[Id]>;
};

/** Contextually type a separately authored graphic without importing a runtime definition. */
export function defineComponentGraphic<Definition extends ComponentDefinition>(
  definition: ComponentGraphicFor<Definition>
): ComponentGraphicFor<Definition> {
  return definition;
}

/** Erased render boundary: definitions validate heterogeneous component payloads at runtime. */
export type ComponentRenderProps<T extends ComponentDefinition> = {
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
