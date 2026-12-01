import { tool, zodSchema, type ToolSet } from 'ai';

import {
  getComponentInputSchema,
  type ComponentSchemas,
} from '../component-schemas.js';

/** Tools describe components the model can open; only the client completes them. */
export function buildComponentTools(
  componentSchemas: ComponentSchemas
): ToolSet {
  return Object.fromEntries<ToolSet[string]>(
    Object.entries(componentSchemas)
      .filter(([, component]) => !component.disableAgentOpen)
      .map(([componentId, component]) => {
        const options = {
          title: component.title,
          description: component.description,
          inputExamples: component.inputExamples?.map((input) => ({ input })),
          inputSchema: zodSchema(getComponentInputSchema(component)),
          strict: true,
        };
        return [
          componentId,
          component.outputSchema
            ? tool({
                ...options,
                outputSchema: zodSchema(component.outputSchema),
              })
            : tool(options),
        ];
      })
  );
}
