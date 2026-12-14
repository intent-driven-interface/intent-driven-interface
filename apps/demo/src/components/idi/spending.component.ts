import {
  defineComponent,
  schema,
} from '@intent-driven-interface/backend/component-definitions';
import { PURCHASE_CATEGORIES, type PurchaseCategory } from '../../domain/bank';

const purchaseCategories = Object.keys(PURCHASE_CATEGORIES).filter(
  (category): category is PurchaseCategory =>
    Object.hasOwn(PURCHASE_CATEGORIES, category)
);

export const SPENDING_COMPONENT_ID = 'spending';

export const spendingComponent = defineComponent({
  title: 'View spending',
  description:
    'Open the read-only Spending card when the user asks how much they spent or wants to browse purchases. The card shows the total and matching purchases in USD. The user can change the category and month or select a purchase to see its details. Use this card rather than guessing amounts. It does not move money.',
  schema: {
    input: schema.object({
      category: schema
        .enum(purchaseCategories)
        .nullable()
        .describe(
          'Purchase category. Use null for all categories or if none is requested.'
        ),
      month: schema
        .enum(['thisMonth', 'lastMonth'])
        .describe(
          'UTC calendar month. Use thisMonth if no month is requested.'
        ),
    }),
    output: schema.object({
      monthStart: schema.iso
        .date()
        .describe('First day of the selected UTC month.'),
      totalCents: schema
        .int()
        .nonnegative()
        .describe('Total spending in USD cents.'),
    }),
  },
});
