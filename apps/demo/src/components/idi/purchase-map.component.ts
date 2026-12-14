import { defineComponent } from '@intent-driven-interface/backend/component-definitions';
import { spendingComponent } from './spending.component';

export const PURCHASE_MAP_COMPONENT_ID = 'purchaseMap';

export const purchaseMapComponent = defineComponent({
  title: 'View purchase map',
  description:
    'Show where purchases happened on a map of fictional merchant locations. Use for questions about purchase locations. When referring to a previous spending view, use its month and category unless the user requests others.',
  schema: { input: spendingComponent.schema.input },
});
