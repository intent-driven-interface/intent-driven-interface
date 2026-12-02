import { type IDIChatMessage } from '@intent-driven-interface/backend/api-contracts';
import { type ToolUIPart } from 'ai';

import {
  getComponentInputSchema,
  type ComponentSchemas,
} from '@intent-driven-interface/backend/component-schemas';
import { isComponentId } from '../component-map/is-component-id.js';
import { type ComponentsFor } from '../component-map/define-component.js';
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
  Schemas extends ComponentSchemas,
  K extends Extract<keyof Schemas, string>,
>(
  componentSchemas: Schemas,
  components: ComponentsFor<Schemas>,
  componentId: K,
  part: ToolUIPart,
  runtime: ComponentActionRuntime,
  hideOpenComponents: boolean
): ComponentRenderUIPart<Schemas, K> | null => {
  const componentSchema = componentSchemas[componentId];
  if (!componentSchema) {
    throw new Error(`component '${componentId}' not found in component map`);
  }

  // Partial tool args stream as DeepPartial JSON — do not mount UI until complete.
  if (part.state === 'input-streaming') return null;

  const { input, ...toolCallWithoutInput } = part;
  // Stored invocations can predate the current component schema.
  const inputSchema = getComponentInputSchema<Schemas[K]>(componentSchema);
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
  const isLive = !metadata.closedAt;
  // Don't expose live actions for snapshots that can't be edited.
  if (hideOpenComponents && isLive) return null;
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
  const parsedDraft =
    isLive && metadata.componentOutputState !== undefined
      ? componentSchema.outputSchema?.safeParse(metadata.componentOutputState)
      : undefined;
  const draftOutput = parsedDraft?.success ? parsedDraft.data : undefined;

  return {
    type: 'render-component',
    componentId,
    toolState: part.state,
    isLive,
    componentInput,
    componentInputInitial: initialInput,
    componentOutput: isLive ? draftOutput : part.output,
    componentProps: {
      componentInput,
      componentOutput: draftOutput,
      ...bindComponentActions(
        {
          componentSchemas,
          componentId,
          component: componentSchema,
          part,
          initialInput,
        },
        runtime
      ),
    },
    ...componentSchema,
    ...components[componentId],
    _toolCall: toolCallWithoutInput,
  };
};

/** Builds render parts, omitting live views whose full message cannot be published yet. */
export const convertIDIChatMessagesToRenderMessages = <
  Schemas extends ComponentSchemas,
>(
  messages: IDIChatMessage[],
  componentSchemas: Schemas,
  components: ComponentsFor<Schemas>,
  runtime: ComponentActionRuntime,
  hideOpenComponents: boolean
): IDIRenderMessage<Schemas>[] =>
  messages.map((message) => {
    const { id, role, metadata } = message;
    // Actions publish the whole message, even when only one tool part changes.
    const hideLive = hideOpenComponents || !canMutateComponentMessage(message);
    const parts = message.parts.flatMap(
      (part): IDIRenderMessage<Schemas>['parts'] => {
        if (isComponentToolPart(part)) {
          const componentId = getComponentIdFromToolType(part.type);
          if (!isComponentId(componentSchemas, componentId)) {
            logger.error(
              `tool '${componentId}' not found in component map`,
              `component map keys: ${Object.keys(componentSchemas).join(', ')}`
            );
            return [];
          }

          const renderPart = convertToolPartToRenderPart(
            componentSchemas,
            components,
            componentId,
            part,
            runtime,
            hideLive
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
