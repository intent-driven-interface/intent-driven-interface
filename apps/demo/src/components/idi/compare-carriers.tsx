'use client';

import { defineComponent } from '@intent-driven-interface/frontend';
import { useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '../../ui/button';
import { getCalendarDate } from './berlin-calendar';
import {
  carrierQuoteIds,
  compareCarriersTitle as actionTitle,
  parseCarrierDeliveryDeadline,
  type CarrierComparisonOutcome,
  type CarrierQuote as Quote,
  type compareCarriersSchema,
} from './compare-carriers.schema';
import { ShipmentPicker } from './shipment-picker';
import { useShipmentSelection } from './use-shipment-selection';

const priceFormatter = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
});

const carrierRates: Record<
  Quote['id'],
  Omit<Quote, 'id' | 'deliveryDate'> & { calendarDays: number }
> = {
  'meadow-economy': {
    carrierName: 'Meadow Parcel',
    price: 8.9,
    currency: 'EUR',
    serviceLevel: 'Economy',
    calendarDays: 5,
  },
  'harbor-standard': {
    carrierName: 'Harbor Dispatch',
    price: 13.5,
    currency: 'EUR',
    serviceLevel: 'Standard',
    calendarDays: 3,
  },
  'comet-express': {
    carrierName: 'Comet Courier',
    price: 22,
    currency: 'EUR',
    serviceLevel: 'Express',
    calendarDays: 1,
  },
};

function getQuotes(dispatchDate: string): Quote[] {
  return carrierQuoteIds.map((id) => {
    const { calendarDays, ...rate } = carrierRates[id];
    const deliveryDate = getCalendarDate(dispatchDate, calendarDays)
      .toISOString()
      .slice(0, 10);
    return { id, ...rate, deliveryDate };
  });
}

/** Inclusive ISO date-only comparisons include delivery on the deadline. */
function meetsDeadline(quote: Quote, deliverBy: string | null) {
  return deliverBy === null || quote.deliveryDate <= deliverBy;
}

function formatPrice(quote: Pick<Quote, 'price'>) {
  return priceFormatter.format(quote.price);
}

export const compareCarriers = defineComponent<typeof compareCarriersSchema>({
  component: function CompareCarriers({
    componentInput,
    setComponentInput,
    closeComponent,
  }) {
    const id = useId();
    const [busy, setBusy] = useState<CarrierComparisonOutcome['status'] | null>(
      null
    );
    const [error, setError] = useState<string | null>(null);
    const { shipment, chooseShipment, headingRef } = useShipmentSelection(
      componentInput.shipmentId,
      (shipmentId) =>
        setComponentInput((previous) => ({ ...previous, shipmentId }))
    );

    function cancelComparison(shipmentId: string | null) {
      void finish({ status: 'cancelled', shipmentId });
    }

    if (!shipment) {
      return (
        <ShipmentPicker
          title={actionTitle}
          label="Choose a shipment to compare carriers for"
          onSelect={chooseShipment}
          cancel={{
            label: 'Cancel',
            variant: 'outline',
            pending: busy === 'cancelled',
            error,
            onCancel: cancelComparison,
          }}
        />
      );
    }

    const quotes = getQuotes(componentInput.dispatchDate);
    const selectedQuote = quotes.find(
      (quote) =>
        quote.id === componentInput.selectedQuoteId &&
        meetsDeadline(quote, componentInput.deliverBy)
    );
    const matchingCount = quotes.filter((quote) =>
      meetsDeadline(quote, componentInput.deliverBy)
    ).length;

    async function finish(output: CarrierComparisonOutcome) {
      if (busy !== null) return;
      setBusy(output.status);
      setError(null);
      try {
        await closeComponent({
          setComponentOutput: output,
          agentFollowUp: false,
        });
      } catch {
        setError('Could not save your selection. Please try again.');
      } finally {
        setBusy(null);
      }
    }

    return (
      <section
        aria-label={actionTitle}
        aria-busy={busy !== null}
        className="space-y-4 rounded-lg border border-border bg-card p-4 text-card-foreground"
      >
        <header className="space-y-1">
          <h3 ref={headingRef} tabIndex={-1} className="font-semibold">
            {actionTitle}
          </h3>
          <p className="wrap-break-word text-sm text-muted-foreground">
            Shipment {shipment.id} · Dispatch{' '}
            <time dateTime={componentInput.dispatchDate}>
              {componentInput.dispatchDate}
            </time>
          </p>
          <p className="text-xs text-muted-foreground">
            Prices in EUR · Delivery estimates include weekends.
          </p>
        </header>

        <fieldset disabled={busy !== null} className="min-w-0 space-y-4">
          <legend className="sr-only">Carrier comparison preferences</legend>
          <div className="space-y-1.5">
            <label
              htmlFor={`${id}-deadline`}
              className="block text-sm font-medium"
            >
              Deliver by{' '}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <input
              id={`${id}-deadline`}
              type="date"
              value={componentInput.deliverBy ?? ''}
              aria-describedby={`${id}-deadline-help`}
              onChange={(event) => {
                const deliverBy = parseCarrierDeliveryDeadline(
                  event.currentTarget.value || null
                );
                if (deliverBy === undefined) return;
                setError(null);
                setComponentInput((previous) => {
                  const previousQuote = getQuotes(previous.dispatchDate).find(
                    (quote) => quote.id === previous.selectedQuoteId
                  );
                  return {
                    ...previous,
                    deliverBy,
                    selectedQuoteId:
                      previousQuote && meetsDeadline(previousQuote, deliverBy)
                        ? previousQuote.id
                        : null,
                  };
                });
              }}
              className="min-h-10 w-full min-w-0 max-w-full rounded-md border border-muted-foreground bg-background px-3 py-2 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:w-auto"
            />
            <p
              id={`${id}-deadline-help`}
              className="text-xs text-muted-foreground"
            >
              Delivery on this date qualifies. Clear the date for no deadline.
            </p>
          </div>

          <fieldset className="min-w-0 space-y-2">
            <legend className="mb-2 text-sm font-medium">
              Choose one carrier
            </legend>
            {quotes.map((quote) => {
              const available = meetsDeadline(quote, componentInput.deliverBy);
              const selected = selectedQuote?.id === quote.id;
              return (
                <label
                  key={quote.id}
                  className={`flex items-start gap-3 rounded-lg border p-3 transition-colors duration-150 focus-within:ring-2 focus-within:ring-ring motion-reduce:transition-none ${
                    !available
                      ? 'cursor-not-allowed border-border bg-muted text-muted-foreground'
                      : selected
                        ? 'cursor-pointer border-primary bg-primary/10'
                        : 'cursor-pointer border-border hover:border-primary/50'
                  }`}
                >
                  <input
                    type="radio"
                    name={`${id}-carrier`}
                    value={quote.id}
                    checked={selected}
                    disabled={!available}
                    onChange={() => {
                      setError(null);
                      setComponentInput((previous) => ({
                        ...previous,
                        selectedQuoteId: quote.id,
                      }));
                    }}
                    className="mt-1 size-4 shrink-0 accent-primary"
                  />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="text-sm font-medium">
                        {quote.carrierName}
                      </span>
                      <span className="text-sm font-semibold tabular-nums">
                        {formatPrice(quote)}
                      </span>
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {quote.serviceLevel} ·{' '}
                      {carrierRates[quote.id].calendarDays} calendar days
                    </span>
                    <span className="block text-sm">
                      Delivery{' '}
                      <time dateTime={quote.deliveryDate}>
                        {quote.deliveryDate}
                      </time>
                    </span>
                    <span
                      className={`block text-xs ${selected ? 'font-medium text-primary' : 'text-muted-foreground'}`}
                    >
                      {!available
                        ? 'Unavailable · After your deadline'
                        : selected
                          ? 'Selected'
                          : 'Available'}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        </fieldset>

        <div aria-live="polite" className="text-sm text-muted-foreground">
          {matchingCount === 0
            ? 'No carriers meet this deadline. Change or clear it to choose a quote.'
            : selectedQuote
              ? `${selectedQuote.carrierName} selected · ${formatPrice(selectedQuote)}`
              : 'No carrier selected. Choose an available quote to continue.'}
        </div>
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={busy === 'confirmed'}
            aria-disabled={busy === 'cancelled'}
            className="motion-reduce:transition-none"
            onClick={() => cancelComparison(shipment.id)}
          >
            {busy === 'cancelled' && (
              <Loader2
                aria-hidden="true"
                className="size-4 motion-safe:animate-spin"
              />
            )}
            {busy === 'cancelled' ? 'Cancelling…' : 'Cancel'}
          </Button>
          <Button
            type="button"
            disabled={busy === 'cancelled' || selectedQuote === undefined}
            aria-disabled={busy === 'confirmed'}
            className="motion-reduce:transition-none"
            onClick={() => {
              if (selectedQuote) {
                void finish({
                  status: 'confirmed',
                  shipmentId: shipment.id,
                  quote: selectedQuote,
                });
              }
            }}
          >
            {busy === 'confirmed' && (
              <Loader2
                aria-hidden="true"
                className="size-4 motion-safe:animate-spin"
              />
            )}
            {busy === 'confirmed' ? 'Confirming…' : 'Confirm selection'}
          </Button>
        </div>
      </section>
    );
  },
  componentSummary: function CarrierSummary({ componentInput }) {
    return (
      <span>
        Carriers
        {componentInput.shipmentId ? ` · ${componentInput.shipmentId}` : ''}
        {` · Dispatch ${componentInput.dispatchDate}`}
        {componentInput.deliverBy ? ` · By ${componentInput.deliverBy}` : ''}
        {componentInput.selectedQuoteId
          ? ` · ${carrierRates[componentInput.selectedQuoteId].carrierName}`
          : ''}
      </span>
    );
  },
  outputSummary: function CarrierResult(output) {
    return (
      <span>
        {output.status === 'cancelled'
          ? 'Carrier comparison cancelled'
          : `Selected ${output.quote.carrierName} · ${formatPrice(output.quote)} · ${output.quote.serviceLevel} · ${output.quote.deliveryDate}`}
      </span>
    );
  },
});
