import {
  defineComponent,
  schema,
} from '@intent-driven-interface/backend/component-definitions';

export const PURCHASE_DETAILS_COMPONENT_ID = 'purchaseDetails';

export const purchaseDetailsComponent = defineComponent({
  title: 'View purchase details',
  description:
    'Show the merchant, amount, posted date, location, category, and account for a selected purchase.',
  openBy: { model: false },
  schema: {
    input: schema.object({ purchaseId: schema.string().min(1) }),
  },
});
