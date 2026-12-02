'use client';

import { defineComponent } from '@intent-driven-interface/frontend';
import { useId, useState } from 'react';
import { PURCHASE_CATEGORIES } from '../../domain/bank';
import { useBank } from '../../domain/bank-context';
import { formatCurrency } from '../../domain/currency';
import { Button } from '../../ui/button';
import type { purchaseDetailsSchema } from './purchase-details.schema';

const detailsTitle = 'Purchase details';
const postedDateFormatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

function focusHeading(heading: HTMLHeadingElement | null) {
  if (heading && document.activeElement === document.body) heading.focus();
}

export const purchaseDetails = defineComponent<typeof purchaseDetailsSchema>({
  component: function PurchaseDetails({
    componentInput: { purchaseId },
    closeComponent,
  }) {
    const titleId = useId();
    const { purchases, accounts } = useBank();
    const purchase = purchases.find(({ id }) => id === purchaseId);
    const account = accounts.find(({ id }) => id === purchase?.accountId);
    const [closing, setClosing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function closeDetails() {
      if (closing) return;
      setClosing(true);
      setError(null);
      try {
        await closeComponent({ agentFollowUp: false });
      } catch {
        setError('Couldn’t close purchase details. Try again.');
      } finally {
        setClosing(false);
      }
    }

    return (
      <section
        aria-labelledby={titleId}
        aria-busy={closing}
        className="min-w-0 space-y-4 rounded-lg border bg-card p-4 text-card-foreground"
      >
        <h3
          id={titleId}
          ref={focusHeading}
          tabIndex={-1}
          className="font-semibold"
        >
          {detailsTitle}
        </h3>
        {purchase ? (
          <>
            <div className="space-y-1">
              <p className="font-medium">{purchase.merchant}</p>
              <p className="text-2xl font-semibold tabular-nums">
                {formatCurrency(purchase.amountCents)}
              </p>
            </div>
            <dl className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Posted</dt>
                <dd>
                  <time dateTime={purchase.postedOn}>
                    {postedDateFormatter.format(new Date(purchase.postedOn))}
                  </time>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Category</dt>
                <dd>{PURCHASE_CATEGORIES[purchase.category]}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Location</dt>
                <dd>{purchase.location.label}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Account</dt>
                <dd>{account?.name ?? 'Unknown account'}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Purchase not found.</p>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-disabled={closing}
          onClick={closeDetails}
        >
          Close details
        </Button>
        <p role="alert" className="text-sm text-destructive empty:m-0">
          {error}
        </p>
      </section>
    );
  },
  componentSummary: function PurchaseDetailsSummary({ componentInput }) {
    const { purchases } = useBank();
    const purchase = purchases.find(
      ({ id }) => id === componentInput.purchaseId
    );
    return (
      <span>
        {detailsTitle}
        {purchase && (
          <>
            {' '}
            · {purchase.merchant} · {formatCurrency(purchase.amountCents)}
          </>
        )}
      </span>
    );
  },
});
