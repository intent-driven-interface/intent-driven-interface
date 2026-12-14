import type { ComponentDefinitions } from '@intent-driven-interface/backend/component-definitions';

export const isComponentId = <Definitions extends ComponentDefinitions>(
  componentDefinitions: Definitions,
  componentId: string
): componentId is Extract<keyof Definitions, string> =>
  Object.hasOwn(componentDefinitions, componentId);
