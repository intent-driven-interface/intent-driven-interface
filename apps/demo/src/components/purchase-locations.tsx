'use client';

import { ChevronRight } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Purchase } from '../domain/bank';
import { formatCurrency } from '../domain/currency';
import { Button } from '../ui/button';
import { mapboxAccessToken } from '../utils/mapbox';
import type { MapProps, Marker } from './map';

const PurchaseMap = dynamic(
  () =>
    import('./map').then(
      ({ Map }) => Map,
      () => MapImportFailure
    ),
  { ssr: false, loading: MapLoading }
);

const postedDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

type PurchaseLocationsProps = {
  purchases: readonly Purchase[];
  onSelectPurchase: (purchaseId: string) => void;
};

const purchaseLocationsLabel = 'Purchase locations';

type LocationGroup = {
  id: string;
  position: Marker['position'];
  label: string;
  purchases: Purchase[];
};

function groupByCoordinates(purchases: readonly Purchase[]) {
  const groups = new Map<string, LocationGroup>();
  for (const purchase of purchases) {
    const { latitude, longitude, label } = purchase.location;
    const id = `${longitude},${latitude}`;
    const group = groups.get(id);
    if (group) {
      group.purchases.push(purchase);
    } else {
      groups.set(id, {
        id,
        position: [longitude, latitude],
        label,
        purchases: [purchase],
      });
    }
  }
  return [...groups.values()];
}

function purchaseCount(count: number) {
  return `${count} ${count === 1 ? 'purchase' : 'purchases'}`;
}

function MapLoading() {
  return (
    <div
      role="status"
      className="absolute inset-0 z-10 flex items-center justify-center bg-muted text-sm font-medium text-muted-foreground"
    >
      Loading map…
    </div>
  );
}

function MapImportFailure({ onUnavailable }: MapProps) {
  useEffect(onUnavailable, [onUnavailable]);
  return null;
}

function LocationPurchases({
  group,
  onSelectPurchase,
  inPopup = false,
}: {
  group: LocationGroup;
  onSelectPurchase: PurchaseLocationsProps['onSelectPurchase'];
  inPopup?: boolean;
}) {
  return (
    <>
      <div className={inPopup ? 'py-2 pl-3 pr-10' : 'px-3 py-2'}>
        <p className="text-sm font-semibold wrap-anywhere">{group.label}</p>
        <p className="text-xs text-muted-foreground">
          {purchaseCount(group.purchases.length)}
        </p>
      </div>
      <ul role="list" aria-label={group.label} className="divide-y">
        {group.purchases.map((purchase) => (
          <li key={purchase.id}>
            <Button
              type="button"
              variant="ghost"
              className="h-auto min-h-11 w-full justify-start gap-2 whitespace-normal px-3 py-2 text-left hover:bg-muted hover:text-foreground focus-visible:ring-inset"
              onClick={() => onSelectPurchase(purchase.id)}
            >
              <span className="min-w-0 flex-1 wrap-anywhere">
                {purchase.merchant}
                <time
                  dateTime={purchase.postedOn}
                  className="block text-xs font-normal text-muted-foreground"
                >
                  {postedDateFormatter.format(new Date(purchase.postedOn))}
                </time>
              </span>
              <span className="shrink-0 tabular-nums">
                {formatCurrency(purchase.amountCents)}
              </span>
              {!inPopup && (
                <ChevronRight
                  className="text-muted-foreground"
                  aria-hidden="true"
                />
              )}
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}

function PurchaseLocationList({
  groups,
  onSelectPurchase,
}: {
  groups: LocationGroup[];
  onSelectPurchase: PurchaseLocationsProps['onSelectPurchase'];
}) {
  return (
    <ul
      role="list"
      aria-label={purchaseLocationsLabel}
      className="divide-y rounded-md border bg-card text-card-foreground"
    >
      {groups.map((group) => (
        <li key={group.id}>
          <LocationPurchases
            group={group}
            onSelectPurchase={onSelectPurchase}
          />
        </li>
      ))}
    </ul>
  );
}

/** Uses the same purchase groups and detail actions in the list and map popups. */
export function PurchaseLocations({
  purchases,
  onSelectPurchase,
}: PurchaseLocationsProps) {
  const groups = useMemo(() => groupByCoordinates(purchases), [purchases]);
  const [mapFailed, setMapFailed] = useState(false);
  const handleMapUnavailable = useCallback(() => setMapFailed(true), []);
  const accessToken = mapFailed ? undefined : mapboxAccessToken;

  if (groups.length === 0) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        No purchase locations match these filters.
      </p>
    );
  }

  const markers: Marker[] = accessToken
    ? groups.map((group) => ({
        id: group.id,
        label: `${group.label}, ${purchaseCount(group.purchases.length)}`,
        position: group.position,
        badge: group.purchases.length > 1 ? group.purchases.length : undefined,
        popup: (
          <LocationPurchases
            group={group}
            onSelectPurchase={onSelectPurchase}
            inPopup
          />
        ),
      }))
    : [];

  return (
    <div className="space-y-3">
      {!accessToken && (
        <p role="status" className="text-sm text-muted-foreground">
          The map is unavailable. You can still view purchase locations in the
          list.
        </p>
      )}
      <details open={accessToken ? undefined : true}>
        <summary className="w-fit cursor-pointer py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          {purchaseLocationsLabel}
        </summary>
        <PurchaseLocationList
          groups={groups}
          onSelectPurchase={onSelectPurchase}
        />
      </details>
      {accessToken && (
        <div className="relative h-64 overflow-hidden rounded-lg border sm:h-96">
          <PurchaseMap
            accessToken={accessToken}
            markers={markers}
            loading={<MapLoading />}
            onUnavailable={handleMapUnavailable}
          />
        </div>
      )}
    </div>
  );
}
