import type { ComponentSchemas } from '@intent-driven-interface/backend/component-schemas';

export const isComponentId = <Schemas extends ComponentSchemas>(
  componentSchemas: Schemas,
  componentId: string
): componentId is Extract<keyof Schemas, string> =>
  Object.hasOwn(componentSchemas, componentId);
