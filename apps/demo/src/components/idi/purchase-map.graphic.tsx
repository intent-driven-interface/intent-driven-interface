'use client';

import { defineComponentGraphic } from '@intent-driven-interface/frontend';
import { useId } from 'react';
import { useBank } from '../../domain/bank-context';
import { Button } from '../../ui/button';
import { PurchaseLocations } from '../purchase-locations';
import {
  PURCHASE_DETAILS_COMPONENT_ID,
  type purchaseDetailsComponent,
} from './purchase-details.component';
import {
  PurchaseFilterControls,
  getFilteredPurchases,
  getPurchaseCategoryLabel,
  getPurchaseMonthLabel,
} from './purchase-filters';
import type { purchaseMapComponent } from './purchase-map.component';
import {
  SPENDING_COMPONENT_ID,
  type spendingComponent,
} from './spending.component';

const mapTitle = 'Purchase map';

export const purchaseMapGraphic = defineComponentGraphic<
  typeof purchaseMapComponent
>({
  open: function PurchaseMapCard({
    componentInput,
    setComponentInput,
    useOpenComponent,
  }) {
    const titleId = useId();
    const { purchases } = useBank();
    const { matchingPurchases } = getFilteredPurchases(
      purchases,
      componentInput
    );
    const openComponent = useOpenComponent<{
      [SPENDING_COMPONENT_ID]: typeof spendingComponent;
      [PURCHASE_DETAILS_COMPONENT_ID]: typeof purchaseDetailsComponent;
    }>();

    return (
      <section
        aria-labelledby={titleId}
        className="min-w-0 space-y-4 rounded-lg border bg-card p-4 text-card-foreground"
      >
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id={titleId}
            tabIndex={-1}
            className="font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {mapTitle}
          </h3>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              openComponent(SPENDING_COMPONENT_ID, componentInput)
            }
          >
            View spending
          </Button>
        </header>
        <PurchaseFilterControls
          filters={componentInput}
          onChange={(changes) =>
            setComponentInput((previous) => ({ ...previous, ...changes }))
          }
        />
        <PurchaseLocations
          purchases={matchingPurchases}
          onSelectPurchase={(purchaseId) =>
            openComponent(
              PURCHASE_DETAILS_COMPONENT_ID,
              { purchaseId },
              { reopenThisComponentOnClose: true }
            )
          }
        />
      </section>
    );
  },
  closed: function PurchaseMapClosed({
    componentInput: { month, category },
  }) {
    return (
      <span>
        {mapTitle} · {getPurchaseCategoryLabel(category)} ·{' '}
        {getPurchaseMonthLabel(month)}
      </span>
    );
  },
});
