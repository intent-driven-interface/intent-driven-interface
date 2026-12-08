import type { ComponentSchemas } from '@intent-driven-interface/backend/component-schemas';
import {
  PURCHASE_DETAILS_COMPONENT_ID,
  purchaseDetailsSchema,
} from './purchase-details.schema';
import {
  PURCHASE_MAP_COMPONENT_ID,
  purchaseMapSchema,
} from './purchase-map.schema';
import { SPENDING_COMPONENT_ID, spendingSchema } from './spending.schema';
import { TRANSFER_COMPONENT_ID, transferSchema } from './transfer.schema';

export const componentSchemas = {
  [SPENDING_COMPONENT_ID]: spendingSchema,
  [PURCHASE_MAP_COMPONENT_ID]: purchaseMapSchema,
  [PURCHASE_DETAILS_COMPONENT_ID]: purchaseDetailsSchema,
  [TRANSFER_COMPONENT_ID]: transferSchema,
} satisfies ComponentSchemas;
