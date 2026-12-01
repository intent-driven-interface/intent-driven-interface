import { type IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import {
  type ReasoningUIPart,
  type StepStartUIPart,
  type TextUIPart,
  type ToolUIPart,
} from 'ai';

import type {
  ComponentSchema,
  ComponentSchemas,
} from '@intent-driven-interface/backend/component-schemas';
import {
  type ComponentsFor,
  type ComponentRenderProps,
  type ComponentInputOf,
} from '../component-map/define-component.js';

/** Message with renderable parts for the host's chat UI. */
export type IDIRenderMessage<Schemas extends ComponentSchemas> = Pick<
  IDIChatMessage,
  'id' | 'role' | 'metadata'
> & {
  parts: Array<
    | StepStartUIPart
    | ReasoningUIPart
    | TextUIPart
    | ComponentRenderUIPart<Schemas>
  >;
};

export type ComponentRenderUIPart<
  Schemas extends ComponentSchemas,
  K extends Extract<keyof Schemas, string> = Extract<keyof Schemas, string>,
> = {
  type: 'render-component';
  componentId: K;
  toolState: ToolUIPart['state'];
  /** Render the live view when true and the summary otherwise, independent of SDK tool state. */
  isLive: boolean;
  componentProps: ComponentRenderProps<Schemas[K]>;
  /** Current input: the full replacement if edited, otherwise the initial input. */
  componentInput: ComponentInputOf<Schemas[K]>;
  /** Original input for this invocation, unchanged by edits. */
  componentInputInitial: ComponentInputOf<Schemas[K]>;
  /** Draft while open; finalized output once closed. */
  componentOutput?: unknown;
  _toolCall: Omit<ToolUIPart, 'input'>;
} & ComponentSchema &
  Schemas[K] &
  ComponentsFor<Schemas>[K];

export { type TextUIPart };
