import {
  canUserOpenComponent,
  getComponentInputSchema,
  schema,
} from '@intent-driven-interface/backend/component-definitions';
import type { ComponentRenderUIPart } from '@intent-driven-interface/frontend';

import { componentDefinitions } from './component-definitions';

const pinsStorageKey = 'future-bank.demo.pins';
export const maxDemoPins = 20;
const storedPinSchema = schema.object({
  componentId: schema.string(),
  componentInput: schema.unknown(),
});

function isRegisteredComponent(
  id: string
): id is keyof typeof componentDefinitions {
  return Object.hasOwn(componentDefinitions, id);
}

export function canUserOpenDemoComponent(
  componentId: keyof typeof componentDefinitions
) {
  return canUserOpenComponent(componentDefinitions[componentId]);
}

export function parseDemoPinInput(
  componentId: keyof typeof componentDefinitions,
  componentInput: unknown
) {
  const parsed = getComponentInputSchema(
    componentDefinitions[componentId]
  ).safeParse(componentInput);
  return parsed.success ? parsed.data : undefined;
}

export function readDemoPins(): DemoPinnedComponent[] {
  try {
    const raw = localStorage.getItem(pinsStorageKey);
    const stored: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(stored)) return [];
    return stored.slice(0, maxDemoPins).flatMap((entry: unknown) => {
      const pin = storedPinSchema.safeParse(entry);
      if (!pin.success) return [];
      const { componentId, componentInput } = pin.data;
      if (
        !isRegisteredComponent(componentId) ||
        !canUserOpenDemoComponent(componentId)
      )
        return [];
      const parsedInput = parseDemoPinInput(componentId, componentInput);
      return parsedInput === undefined
        ? []
        : [createDemoPin(componentId, parsedInput)];
    });
  } catch {
    return [];
  }
}

export function saveDemoPins(pins: DemoPinnedComponent[]): void {
  try {
    localStorage.setItem(
      pinsStorageKey,
      JSON.stringify(
        pins.map(({ componentId, componentInput }) => ({
          componentId,
          componentInput,
        }))
      )
    );
  } catch {
    // Pins remain usable in memory when storage is blocked or full.
  }
}

export type DemoPinnedComponent = {
  id: string;
  componentId: keyof typeof componentDefinitions;
  componentInput: ComponentRenderUIPart<
    typeof componentDefinitions
  >['componentInput'];
};

export type PinDemoComponent = (
  componentId: DemoPinnedComponent['componentId'],
  componentInput: DemoPinnedComponent['componentInput']
) => void;

export function getDemoPinId(
  componentId: DemoPinnedComponent['componentId'],
  componentInput: DemoPinnedComponent['componentInput']
): string {
  // Ignore object key order, but preserve array order.
  return JSON.stringify(
    [componentId, componentInput],
    (_key, value: unknown) =>
      value !== null && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value).sort(([left], [right]) =>
              left < right ? -1 : left > right ? 1 : 0
            )
          )
        : value
  );
}

export function createDemoPin(
  componentId: DemoPinnedComponent['componentId'],
  componentInput: DemoPinnedComponent['componentInput']
): DemoPinnedComponent {
  return {
    id: getDemoPinId(componentId, componentInput),
    componentId,
    componentInput: structuredClone(componentInput),
  };
}
