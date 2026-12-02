import { defineComponentSchema } from '@intent-driven-interface/backend/component-schemas';
import { spendingSchema } from './spending.schema';

export const PURCHASE_MAP_COMPONENT_ID = 'purchaseMap';

export const purchaseMapSchema = defineComponentSchema({
  title: 'View purchase map',
  description:
    'Show where purchases happened on a map of fictional merchant locations. Use for questions about purchase locations. When referring to a previous spending view, use its month and category unless the user requests others.',
  inputSchema: spendingSchema.inputSchema,
});
