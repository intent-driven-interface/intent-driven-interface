import {
  defineComponentSchema,
  schema,
} from '@intent-driven-interface/backend/component-schemas';
import { berlinTimeZone } from './berlin-calendar';
import { shipmentIdInputSchema } from './shipment-input';

export const deliverySlotTitle = 'Choose a delivery slot';

// Date-only values and explicit delivery timezone avoid browser-dependent slot times.
const windowSchema = schema.enum(['morning', 'afternoon', 'evening']);
const inputSchema = schema.object({
  shipmentId: shipmentIdInputSchema,
  date: schema.iso
    .date()
    .describe(
      'Requested delivery date in YYYY-MM-DD. If unspecified, use the first weekday after today in Europe/Berlin. Past dates, today, and weekends have no availability.'
    ),
  selectedWindow: windowSchema
    .nullable()
    .describe(
      'Requested morning (09:00–12:00), afternoon (13:00–17:00), or evening (17:00–20:00) window in Europe/Berlin, or null for no preference. An unavailable preference is not silently replaced.'
    ),
});
const outputSchema = schema.discriminatedUnion('status', [
  schema.object({
    status: schema.literal('confirmed'),
    shipmentId: schema.string(),
    date: schema.iso.date(),
    window: windowSchema,
    start: schema.string(),
    end: schema.string(),
    timezone: schema.literal(berlinTimeZone),
  }),
  schema.object({
    status: schema.literal('cancelled'),
    shipmentId: schema.string().nullable(),
  }),
]);

export type DeliverySlotOutcome = schema.infer<typeof outputSchema>;
export const deliveryWindowIds = windowSchema.options;

export function parseDeliverySlotDate(value: string) {
  const parsed = inputSchema.shape.date.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

/** Let the user choose a sample delivery window without rescheduling a shipment. */
export const selectDeliverySlotSchema = defineComponentSchema({
  title: deliverySlotTitle,
  description:
    'Open a calendar of delivery windows. The user can choose a shipment if needed, change the date, and confirm an available window or cancel. Availability is weekdays from tomorrow, in Europe/Berlin, with one fully booked window per day. Confirmation records the choice without booking or rescheduling a delivery.',
  inputSchema,
  outputSchema,
});
