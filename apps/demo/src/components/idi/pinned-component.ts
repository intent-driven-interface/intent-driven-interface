import {
  getComponentInputSchema,
  schema,
} from '@intent-driven-interface/backend/component-schemas';
import type { ComponentRenderUIPart } from '@intent-driven-interface/frontend';

import { componentSchemas } from './component-schemas';

const pinsStorageKey = 'future-bank.demo.pins';
export const maxDemoPins = 20;
const storedPinSchema = schema.object({
  componentId: schema.string(),
  componentInput: schema.unknown(),
});

function isRegisteredComponent(
  id: string
): id is keyof typeof componentSchemas {
  return Object.hasOwn(componentSchemas, id);
}

export function canOpenDemoComponentStandalone(
  componentId: keyof typeof componentSchemas
) {
  const contract = componentSchemas[componentId];
  return !(
    'disableStandaloneOpen' in contract && contract.disableStandaloneOpen
  );
}

export function parseDemoPinInput(
  componentId: keyof typeof componentSchemas,
  componentInput: unknown
) {
  const parsed = getComponentInputSchema(
    componentSchemas[componentId]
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
        !canOpenDemoComponentStandalone(componentId)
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
  componentId: keyof typeof componentSchemas;
  componentInput: ComponentRenderUIPart<
    typeof componentSchemas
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
