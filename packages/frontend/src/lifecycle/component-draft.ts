import { type UIToolMetadata } from '@intent-driven-interface/backend/api-contracts';
import { type JSONType, z } from 'zod';

import {
  getComponentInputSchema,
  type ComponentDefinitions,
} from '@intent-driven-interface/backend/component-definitions';
import { type ComponentStateUpdate } from '../component-map/define-component-graphic.js';

const isSameDraftValue = (
  previous: JSONType | undefined,
  next: JSONType | undefined
): boolean => {
  if (previous === next) return true;
  if (
    !previous ||
    !next ||
    typeof previous !== 'object' ||
    typeof next !== 'object'
  ) {
    return false;
  }
  if (Array.isArray(previous)) {
    return (
      Array.isArray(next) &&
      previous.length === next.length &&
      previous.every((value, index) => isSameDraftValue(value, next[index]))
    );
  }
  if (Array.isArray(next)) return false;
  const entries = Object.entries(previous);
  return (
    entries.length === Object.keys(next).length &&
    entries.every(
      ([key, value]) =>
        Object.hasOwn(next, key) && isSameDraftValue(value, next[key])
    )
  );
};

/** Validates the replacement and preserves metadata identity if the draft is unchanged. */
export const updateInputOverride = (
  component: Pick<ComponentDefinitions[string], 'schema'>,
  metadata: UIToolMetadata,
  invocationInput: unknown,
  update: ComponentStateUpdate<object>
): UIToolMetadata => {
  const inputSchema = getComponentInputSchema(component);
  const previous = inputSchema.parse(
    metadata.componentInputState ?? invocationInput
  );
  const next = typeof update === 'function' ? update(previous) : update;
  const value = z.json().parse(inputSchema.parse(next));
  if (isSameDraftValue(metadata.componentInputState, value)) return metadata;
  return { ...metadata, componentInputState: value };
};

/** Clears the draft on undefined, preserving metadata identity if unchanged. */
export const updateOutputDraft = (
  component: Pick<ComponentDefinitions[string], 'schema'>,
  metadata: UIToolMetadata,
  update: ComponentStateUpdate<object | undefined>
): UIToolMetadata => {
  const previous =
    metadata.componentOutputState === undefined
      ? undefined
      : component.schema?.output?.parse(metadata.componentOutputState);
  const next = typeof update === 'function' ? update(previous) : update;
  const value =
    next === undefined
      ? undefined
      : z.json().parse(component.schema?.output?.parse(next));
  if (isSameDraftValue(metadata.componentOutputState, value)) return metadata;

  const { componentOutputState: _previous, ...retainedMetadata } = metadata;
  return value === undefined
    ? retainedMetadata
    : { ...retainedMetadata, componentOutputState: value };
};
