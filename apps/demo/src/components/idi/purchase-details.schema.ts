import {
  defineComponentSchema,
  schema,
} from '@intent-driven-interface/backend/component-schemas';

export const PURCHASE_DETAILS_COMPONENT_ID = 'purchaseDetails';

export const purchaseDetailsSchema = defineComponentSchema({
  title: 'View purchase details',
  description:
    'Show the merchant, amount, posted date, location, category, and account for a selected purchase.',
  disableAgentOpen: true,

  inputSchema: schema.object({ purchaseId: schema.string().min(1) }),
});
