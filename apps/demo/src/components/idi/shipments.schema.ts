import {
  defineComponentSchema,
  schema,
} from '@intent-driven-interface/backend/component-schemas';

const inputSchema = schema.object({
  displayType: schema
    .enum(['list', 'map'])
    .describe('Use map unless the user asks for a list or table.'),
  filter: schema
    .enum(['inTransit', 'delayed', 'delivered'])
    .describe(
      'Shipment status to display. Use inTransit when no status is requested.'
    ),
});

export const maxDispatchNoteLength = 1_000;

export const showShipmentsSchema = defineComponentSchema({
  title: 'View shipments',
  description:
    'Show shipments on a map or in a list, filtered by status. The user can change the status filter or view, open shipment details, or review and confirm a delivery update. An optional dispatch note is saved in the chat when this card closes and does not change shipments.',
  inputSchema,
  outputSchema: schema.object({
    note: schema.string().min(1).max(maxDispatchNoteLength),
  }),
});

export const shipmentFilters = inputSchema.shape.filter.options;
export const shipmentDisplayTypes = inputSchema.shape.displayType.options;

export function parseShipmentFilter(value: string) {
  const parsed = inputSchema.shape.filter.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}
