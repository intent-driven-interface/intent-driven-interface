import { tool, zodSchema, type ToolSet } from 'ai';

import {
  canModelOpenComponent,
  getComponentInputSchema,
  type ComponentDefinitions,
} from '../component-definitions.js';

/** Tools describe components the model can open; only the client completes them. */
export function buildComponentTools(
  componentDefinitions: ComponentDefinitions
): ToolSet {
  return Object.fromEntries<ToolSet[string]>(
    Object.entries(componentDefinitions)
      .filter(([, component]) => canModelOpenComponent(component))
      .map(([componentId, component]) => {
        const options = {
          title: component.title,
          description: component.description,
          inputExamples: component.schema?.inputExamples?.map((input) => ({
            input,
          })),
          inputSchema: zodSchema(getComponentInputSchema(component)),
          strict: true,
        };
        return [
          componentId,
          component.schema?.output
            ? tool({
                ...options,
                outputSchema: zodSchema(component.schema.output),
              })
            : tool(options),
        ];
      })
  );
}
