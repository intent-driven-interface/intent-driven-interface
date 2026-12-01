import {
  defineComponentSchema,
  schema,
} from '@intent-driven-interface/backend/component-schemas';
import { shipmentIdInputSchema } from './shipment-input';

const outputSchema = schema.discriminatedUnion('status', [
  schema.object({
    status: schema.literal('confirmed'),
    shipmentId: schema.string(),
  }),
  schema.object({
    status: schema.literal('cancelled'),
    shipmentId: schema.string().nullable(),
  }),
]);

export type UpdateShipmentOutcome = schema.infer<typeof outputSchema>;

export const updateShipmentSchema = defineComponentSchema({
  title: 'Update delivery details',
  description:
    'Edit a shipment’s status, carrier, estimated delivery, delay reason, or current coordinates. The user chooses a shipment if needed, then reviews the changes before applying them.',
  disableAgentOpen: true,
  inputSchema: schema.object({ shipmentId: shipmentIdInputSchema }),
  outputSchema,
});
