import type { ComponentDefinitions } from '@intent-driven-interface/backend/component-definitions';
import {
  PURCHASE_DETAILS_COMPONENT_ID,
  purchaseDetailsComponent,
} from './purchase-details.component';
import {
  PURCHASE_MAP_COMPONENT_ID,
  purchaseMapComponent,
} from './purchase-map.component';
import {
  SPENDING_COMPONENT_ID,
  spendingComponent,
} from './spending.component';
import {
  TRANSFER_COMPONENT_ID,
  transferComponent,
} from './transfer.component';

export const componentDefinitions = {
  [SPENDING_COMPONENT_ID]: spendingComponent,
  [PURCHASE_MAP_COMPONENT_ID]: purchaseMapComponent,
  [PURCHASE_DETAILS_COMPONENT_ID]: purchaseDetailsComponent,
  [TRANSFER_COMPONENT_ID]: transferComponent,
} satisfies ComponentDefinitions;
