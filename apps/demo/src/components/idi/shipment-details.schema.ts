import {
  defineComponentSchema,
  schema,
} from '@intent-driven-interface/backend/component-schemas';

export const shipmentDetailsSchema = defineComponentSchema({
  title: 'View shipment details',
  description:
    'Show a shipment’s carrier, estimated delivery time, and delay reason without changing the shipment.',
  disableAgentOpen: true,
  disableStandaloneOpen: true,
  inputSchema: schema.object({ shipmentId: schema.string().min(1) }),
});
