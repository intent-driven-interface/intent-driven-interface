import { type IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import { type ToolUIPart } from 'ai';

import {
  getComponentInputSchema,
  getComponentOutputSchema,
  type ComponentDefinitions,
} from '@intent-driven-interface/backend/component-definitions';
import { isComponentId } from '../component-map/is-component-id.js';
import { type ComponentGraphicsFor } from '../component-map/define-component-graphic.js';
import {
  bindComponentActions,
  type ComponentActionRuntime,
} from '../lifecycle/component-actions.js';
import { canMutateComponentMessage } from '../lifecycle/component-message-mutation.js';
import {
  getComponentIdFromToolType,
  isComponentToolPart,
  readToolMetadata,
} from '../lifecycle/component-part.js';
import { logger } from '../logger.js';
import {
  type ComponentRenderUIPart,
  type IDIRenderMessage,
} from './idi-render-message.js';

const convertToolPartToRenderPart = <
  Definitions extends ComponentDefinitions,
  K extends Extract<keyof Definitions, string>,
>(
  componentDefinitions: Definitions,
  componentGraphics: ComponentGraphicsFor<Definitions>,
  componentId: K,
  part: ToolUIPart,
  runtime: ComponentActionRuntime,
  hideOpenComponents: boolean
): ComponentRenderUIPart<Definitions, K> | null => {
  const componentDefinition = componentDefinitions[componentId];
  if (!componentDefinition) {
    throw new Error(`component '${componentId}' not found in component map`);
  }

  // Partial tool args stream as DeepPartial JSON — do not mount UI until complete.
  if (part.state === 'input-streaming') return null;

  const { input, ...toolCallWithoutInput } = part;
  // Stored invocations can predate the current component schema.
  const inputSchema =
    getComponentInputSchema<Definitions[K]>(componentDefinition);
  const parsedInput = inputSchema.safeParse(input ?? {});
  if (!parsedInput.success) {
    logger.error(
      'component input schema validation failed',
      componentId,
      input,
      parsedInput.error
    );
    return null;
  }

  const initialInput = parsedInput.data;
  const metadata = readToolMetadata(part);
  const isOpen = !metadata.closedAt;
  // Don't expose open-graphic actions for snapshots that can't be edited.
  if (hideOpenComponents && isOpen) return null;
  const effectiveInput =
    metadata.componentInputState === undefined
      ? parsedInput
      : inputSchema.safeParse(metadata.componentInputState);
  if (!effectiveInput.success) {
    logger.error(
      'component input override validation failed',
      componentId,
      effectiveInput.error
    );
    return null;
  }
  const componentInput = effectiveInput.data;
  // Draft while open, final once closed; stored output can predate the current schema.
  const storedOutput = isOpen ? metadata.componentOutputState : part.output;
  const parsedOutput =
    storedOutput === undefined || storedOutput === null
      ? undefined
      : getComponentOutputSchema<Definitions[K]>(
          componentDefinition
        )?.safeParse(storedOutput);
  const componentOutput = parsedOutput?.success ? parsedOutput.data : undefined;

  return {
    type: 'render-component',
    componentId,
    toolState: part.state,
    isOpen,
    componentInput,
    componentInputInitial: initialInput,
    componentOutput,
    componentProps: {
      componentInput,
      componentOutput: isOpen ? componentOutput : undefined,
      ...bindComponentActions(
        {
          componentDefinitions,
          componentId,
          component: componentDefinition,
          part,
          initialInput,
        },
        runtime
      ),
    },
    ...componentDefinition,
    graphic: componentGraphics[componentId],
    _toolCall: toolCallWithoutInput,
  };
};

/** Builds render parts, omitting open graphics whose full message cannot be published yet. */
export const convertIDIChatMessagesToRenderMessages = <
  Definitions extends ComponentDefinitions,
>(
  messages: IDIChatMessage[],
  componentDefinitions: Definitions,
  componentGraphics: ComponentGraphicsFor<Definitions>,
  runtime: ComponentActionRuntime,
  hideOpenComponents: boolean
): IDIRenderMessage<Definitions>[] =>
  messages.map((message) => {
    const { id, role, metadata } = message;
    // Actions publish the whole message, even when only one tool part changes.
    const hideOpen = hideOpenComponents || !canMutateComponentMessage(message);
    const parts = message.parts.flatMap(
      (part): IDIRenderMessage<Definitions>['parts'] => {
        if (isComponentToolPart(part)) {
          const componentId = getComponentIdFromToolType(part.type);
          if (!isComponentId(componentDefinitions, componentId)) {
            logger.error(
              `tool '${componentId}' not found in component map`,
              `component map keys: ${Object.keys(componentDefinitions).join(', ')}`
            );
            return [];
          }

          const renderPart = convertToolPartToRenderPart(
            componentDefinitions,
            componentGraphics,
            componentId,
            part,
            runtime,
            hideOpen
          );
          return renderPart ? [renderPart] : [];
        }

        // SDK media and custom parts have no IDI renderer.
        if (
          part.type === 'text' ||
          part.type === 'reasoning' ||
          part.type === 'step-start'
        ) {
          return [part];
        }

        return [];
      }
    );

    return { id, role, metadata, parts };
  });
