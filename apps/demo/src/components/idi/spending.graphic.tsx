'use client';

import { defineComponentGraphic } from '@intent-driven-interface/frontend';
import { ChevronRight } from 'lucide-react';
import { useEffect, useId } from 'react';
import { useBank } from '../../domain/bank-context';
import { formatCurrency } from '../../domain/currency';
import { Button } from '../../ui/button';
import {
  PURCHASE_DETAILS_COMPONENT_ID,
  type purchaseDetailsComponent,
} from './purchase-details.component';
import {
  getFilteredPurchases,
  getPurchaseCategoryLabel,
  getPurchaseMonthLabel,
  PurchaseFilterControls,
} from './purchase-filters';
import {
  PURCHASE_MAP_COMPONENT_ID,
  type purchaseMapComponent,
} from './purchase-map.component';
import type { spendingComponent } from './spending.component';

const spendingTitle = 'Spending';
const postedDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export const spendingGraphic = defineComponentGraphic<
  typeof spendingComponent
>({
  open: function Spending({
    componentInput,
    setComponentInput,
    componentOutput,
    setComponentOutput,
    useOpenComponent,
  }) {
    const titleId = useId();
    const { purchases } = useBank();
    const { category, month } = componentInput;
    const openComponent = useOpenComponent<{
      [PURCHASE_DETAILS_COMPONENT_ID]: typeof purchaseDetailsComponent;
      [PURCHASE_MAP_COMPONENT_ID]: typeof purchaseMapComponent;
    }>();
    const { monthStart, matchingPurchases } = getFilteredPurchases(
      purchases,
      componentInput
    );
    const totalCents = matchingPurchases.reduce(
      (total, purchase) => total + purchase.amountCents,
      0
    );

    useEffect(() => {
      if (
        componentOutput?.monthStart !== monthStart ||
        componentOutput.totalCents !== totalCents
      ) {
        setComponentOutput({ monthStart, totalCents });
      }
    }, [componentOutput, monthStart, setComponentOutput, totalCents]);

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
            {spendingTitle}
          </h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              openComponent(PURCHASE_MAP_COMPONENT_ID, { category, month })
            }
          >
            View purchase map
          </Button>
        </header>
        <PurchaseFilterControls
          filters={componentInput}
          onChange={(changes) =>
            setComponentInput((previous) => ({ ...previous, ...changes }))
          }
        />
        <p role="status" className="space-y-1">
          <span className="block text-xs font-medium text-muted-foreground">
            Total spent
          </span>
          <span className="block text-2xl font-semibold tabular-nums">
            {formatCurrency(totalCents)}
          </span>
        </p>
        {matchingPurchases.length ? (
          <ul aria-label="Purchases" className="divide-y rounded-md border">
            {matchingPurchases.map((purchase) => (
              <li key={purchase.id}>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-11 w-full justify-start gap-3 whitespace-normal px-3 py-2 text-left focus-visible:ring-inset"
                  onClick={() =>
                    openComponent(
                      PURCHASE_DETAILS_COMPONENT_ID,
                      { purchaseId: purchase.id },
                      { reopenThisComponentOnClose: true }
                    )
                  }
                >
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    {purchase.merchant}
                    <time
                      dateTime={purchase.postedOn}
                      className="block text-xs font-normal text-muted-foreground"
                    >
                      {postedDateFormatter.format(
                        new Date(purchase.postedOn)
                      )}
                    </time>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatCurrency(purchase.amountCents)}
                  </span>
                  <ChevronRight className="text-primary" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No purchases match these filters.
          </p>
        )}
      </section>
    );
  },
  closed: function SpendingClosed({ componentInput, componentOutput }) {
    const { category, month } = componentInput;
    return (
      <>
        <span>
          {spendingTitle} · {getPurchaseCategoryLabel(category)} ·{' '}
          {getPurchaseMonthLabel(month, componentOutput?.monthStart)}
        </span>
        {componentOutput && (
          <span className="mt-2 block text-muted-foreground">
            Total spent: {formatCurrency(componentOutput.totalCents)}
          </span>
        )}
      </>
    );
  },
});
