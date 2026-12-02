import type { ComponentsFor } from '@intent-driven-interface/frontend';
import type { componentSchemas } from './component-schemas';
import { PURCHASE_DETAILS_COMPONENT_ID } from './purchase-details.schema';
import { purchaseDetails } from './purchase-details';
import { PURCHASE_MAP_COMPONENT_ID } from './purchase-map.schema';
import { purchaseMap } from './purchase-map';
import { SPENDING_COMPONENT_ID } from './spending.schema';
import { spending } from './spending';
import { transfer } from './transfer';

export const components = {
  [SPENDING_COMPONENT_ID]: spending,
  [PURCHASE_MAP_COMPONENT_ID]: purchaseMap,
  [PURCHASE_DETAILS_COMPONENT_ID]: purchaseDetails,
  transfer,
} satisfies ComponentsFor<typeof componentSchemas>;
