import {
  defineComponentSchema,
  schema,
} from '@intent-driven-interface/backend/component-schemas';
import { shipmentIdInputSchema } from './shipment-input';

export const delayNotificationTitle = 'Compose delay notification';

// Demo contacts are intentionally independent of shipment data.
const recipientIdSchema = schema.enum(['alex', 'sam']);
export const recipients: Record<
  schema.infer<typeof recipientIdSchema>,
  { name: string; email: string; sms: string }
> = {
  alex: {
    name: 'Alex Morgan',
    email: 'alex@example.com',
    sms: '+1 202-555-0101',
  },
  sam: { name: 'Sam Taylor', email: 'sam@example.com', sms: '+1 202-555-0102' },
};
const channelSchema = schema.enum(['email', 'sms']);
export const channelLabels = { email: 'Email', sms: 'SMS' };
export const maxNotificationSubjectLength = 180;
export const maxNotificationMessageLength = 1_200;

/** Editable inputs retain the email subject when the user switches to SMS. */
const inputSchema = schema.object({
  shipmentId: shipmentIdInputSchema,
  recipientId: recipientIdSchema
    .nullable()
    .describe(
      'Available recipient: alex (Alex Morgan) or sam (Sam Taylor). Use null unless the user explicitly chose one; do not infer a recipient from the shipment.'
    ),
  channel: channelSchema.describe(
    'Requested channel: email or sms. Default to email when unspecified; the user can change it.'
  ),
  subject: schema
    .string()
    .max(maxNotificationSubjectLength)
    .describe(
      'Editable email subject describing the delivery delay. Required as a string, but may start empty. For SMS, pass an empty string unless retaining an existing email subject; the SMS preview excludes it.'
    ),
  message: schema
    .string()
    .max(maxNotificationMessageLength)
    .describe(
      'Editable draft message; may start empty. When drafting, use a neutral greeting and only known facts. Omit unknown reasons and dates, and do not promise compensation or other unapproved actions.'
    ),
});

// The final snapshot contains only content relevant to the reviewed channel.
const messageSchema = schema.object({
  recipientName: schema.string(),
  destination: schema.string(),
  message: schema.string().trim().min(1).max(maxNotificationMessageLength),
});
const notificationSchema = schema.discriminatedUnion('channel', [
  messageSchema.extend({
    channel: schema.literal('email'),
    subject: schema.string().trim().min(1).max(maxNotificationSubjectLength),
  }),
  messageSchema.extend({ channel: schema.literal('sms') }),
]);
export const confirmedNotificationStatus = 'confirmed';
const outputSchema = schema.discriminatedUnion('status', [
  schema.object({
    status: schema.literal(confirmedNotificationStatus),
    shipmentId: schema.string(),
    notification: notificationSchema,
  }),
  schema.object({
    status: schema.literal('cancelled'),
    shipmentId: schema.string().nullable(),
  }),
]);

export type DelayNotificationPreview = schema.infer<typeof notificationSchema>;
export type DelayNotificationOutcome = schema.infer<typeof outputSchema>;
export const notificationRecipientIds = recipientIdSchema.options;
export const notificationChannels = channelSchema.options;

export function parseNotificationRecipientId(value: string) {
  const parsed = recipientIdSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Confirmation records the reviewed message, not a delivery receipt. */
export const composeDelayNotificationSchema = defineComponentSchema({
  title: delayNotificationTitle,
  description:
    'Draft a delay notice using known shipment details. The user chooses a shipment, recipient, and channel (email or SMS), then reviews the message before confirming or cancelling. Confirmation records the approved notification in chat.',
  inputSchema,
  inputExamples: [
    {
      shipmentId: null,
      recipientId: 'alex',
      channel: 'sms',
      subject: '',
      message:
        'Hi, your delivery is delayed. We’re sorry for the inconvenience.',
    },
  ],
  outputSchema,
});
