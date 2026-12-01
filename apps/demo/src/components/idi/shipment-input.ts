import { schema } from '@intent-driven-interface/backend/component-schemas';

export const shipmentIdInputSchema = schema
  .string()
  .min(1)
  .nullable()
  .describe('The shipment ID if known; otherwise null. Never guess an ID.');
