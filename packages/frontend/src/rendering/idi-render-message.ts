import { type IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import {
  type ReasoningUIPart,
  type StepStartUIPart,
  type TextUIPart,
  type ToolUIPart,
} from 'ai';

import type {
  ComponentDefinition,
  ComponentDefinitions,
} from '@intent-driven-interface/backend/component-definitions';
import {
  type ComponentGraphicsFor,
  type ComponentRenderProps,
  type ComponentInputOf,
  type ComponentOutputOf,
} from '../component-map/define-component-graphic.js';

/** Message with renderable parts for the host's chat UI. */
export type IDIRenderMessage<Definitions extends ComponentDefinitions> = Pick<
  IDIChatMessage,
  'id' | 'role' | 'metadata'
> & {
  parts: Array<
    | StepStartUIPart
    | ReasoningUIPart
    | TextUIPart
    | ComponentRenderUIPart<Definitions>
  >;
};

export type ComponentRenderUIPart<
  Definitions extends ComponentDefinitions,
  K extends Extract<keyof Definitions, string> = Extract<
    keyof Definitions,
    string
  >,
> = {
  type: 'render-component';
  componentId: K;
  toolState: ToolUIPart['state'];
  /** Render `graphic.open` when true and `graphic.closed` otherwise, independent of SDK tool state. */
  isOpen: boolean;
  componentProps: ComponentRenderProps<Definitions[K]>;
  /** Current input: the full replacement if edited, otherwise the initial input. */
  componentInput: ComponentInputOf<Definitions[K]>;
  /** Original input for this invocation, unchanged by edits. */
  componentInputInitial: ComponentInputOf<Definitions[K]>;
  /** Validated draft while open; validated final output once closed. */
  componentOutput?: ComponentOutputOf<Definitions[K]>;
  graphic: ComponentGraphicsFor<Definitions>[K];
  _toolCall: Omit<ToolUIPart, 'input'>;
} & ComponentDefinition &
  Definitions[K];

export { type TextUIPart };
