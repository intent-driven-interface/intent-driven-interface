import {
  defineComponentSchema,
  schema,
} from '@intent-driven-interface/backend/component-schemas';
import { shipmentIdInputSchema } from './shipment-input';

export const compareCarriersTitle = 'Compare carriers';
const quoteIdSchema = schema.enum([
  'meadow-economy',
  'harbor-standard',
  'comet-express',
]);
const quoteSchema = schema.object({
  id: quoteIdSchema,
  carrierName: schema.string(),
  price: schema.number().positive().describe('Total price in EUR.'),
  currency: schema.literal('EUR'),
  serviceLevel: schema.enum(['Economy', 'Standard', 'Express']),
  deliveryDate: schema.iso.date(),
});
const inputSchema = schema.object({
  shipmentId: shipmentIdInputSchema,
  dispatchDate: schema.iso
    .date()
    .describe(
      'Dispatch date in YYYY-MM-DD. Use today in Europe/Berlin if no dispatch date is requested. Delivery is dispatch plus 5, 3, or 1 calendar days, including weekends. Example dates illustrate the format and deadline arithmetic, not dates to reuse.'
    ),
  deliverBy: schema.iso
    .date()
    .nullable()
    .describe(
      'Inclusive latest delivery date, YYYY-MM-DD, or null for no deadline. Quotes arriving after this date remain visible but cannot be selected.'
    ),
  selectedQuoteId: quoteIdSchema
    .nullable()
    .describe(
      'Preselect only a requested quote: meadow-economy (Meadow Parcel, EUR 8.90, +5 calendar days), harbor-standard (Harbor Dispatch, EUR 13.50, +3), or comet-express (Comet Courier, EUR 22.00, +1). Null means no choice. Ineligible quotes cannot be confirmed; never silently substitute another.'
    ),
});
const outputSchema = schema.discriminatedUnion('status', [
  schema.object({
    status: schema.literal('confirmed'),
    shipmentId: schema.string(),
    quote: quoteSchema,
  }),
  schema.object({
    status: schema.literal('cancelled'),
    shipmentId: schema.string().nullable(),
  }),
]);

export type CarrierQuote = schema.infer<typeof quoteSchema>;
export type CarrierComparisonOutcome = schema.infer<typeof outputSchema>;
export const carrierQuoteIds = quoteIdSchema.options;

export function parseCarrierDeliveryDeadline(value: string | null) {
  const parsed = inputSchema.shape.deliverBy.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

/** Compare demo carriers and return an explicit choice, never a shipment mutation. */
export const compareCarriersSchema = defineComponentSchema({
  title: compareCarriersTitle,
  description:
    'Compare three carrier quotes by EUR price, delivery date, and service level. The user can choose a shipment if needed, edit the inclusive delivery deadline, then confirm an eligible quote or cancel. Confirmation records the quote without booking a carrier.',
  inputSchema,
  inputExamples: [
    {
      shipmentId: null,
      dispatchDate: '2026-04-06',
      deliverBy: '2026-04-09',
      selectedQuoteId: 'harbor-standard',
    },
  ],
  outputSchema,
});
