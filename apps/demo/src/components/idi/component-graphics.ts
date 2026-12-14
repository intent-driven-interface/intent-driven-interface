import type { ComponentGraphicsFor } from '@intent-driven-interface/frontend';
import type { componentDefinitions } from './component-definitions';
import { PURCHASE_DETAILS_COMPONENT_ID } from './purchase-details.component';
import { purchaseDetailsGraphic } from './purchase-details.graphic';
import { PURCHASE_MAP_COMPONENT_ID } from './purchase-map.component';
import { purchaseMapGraphic } from './purchase-map.graphic';
import { SPENDING_COMPONENT_ID } from './spending.component';
import { spendingGraphic } from './spending.graphic';
import { transferGraphic } from './transfer.graphic';
import { TRANSFER_COMPONENT_ID } from './transfer.component';

export const componentGraphics = {
  [SPENDING_COMPONENT_ID]: spendingGraphic,
  [PURCHASE_MAP_COMPONENT_ID]: purchaseMapGraphic,
  [PURCHASE_DETAILS_COMPONENT_ID]: purchaseDetailsGraphic,
  [TRANSFER_COMPONENT_ID]: transferGraphic,
} satisfies ComponentGraphicsFor<typeof componentDefinitions>;
