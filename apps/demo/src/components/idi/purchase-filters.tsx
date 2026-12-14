/* eslint-disable react-refresh/only-export-components -- Keep the shared purchase controls and their filtering API in one module. */
import type { ComponentInputOf } from '@intent-driven-interface/frontend';
import { ChevronDown } from 'lucide-react';
import { PURCHASE_CATEGORIES, type Purchase } from '../../domain/bank';
import { spendingComponent } from './spending.component';

export type PurchaseFilters = Pick<
  ComponentInputOf<typeof spendingComponent>,
  'category' | 'month'
>;

export interface PurchaseFilterControlsProps {
  filters: PurchaseFilters;
  /** Merge the changed field into the latest input. */
  onChange: (changes: Partial<PurchaseFilters>) => void;
}

const allCategoriesValue = '';
const monthLabels: Record<PurchaseFilters['month'], string> = {
  thisMonth: 'This month',
  lastMonth: 'Last month',
};
const monthFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const fieldClassName =
  'block w-full appearance-none rounded-md border border-primary/65 bg-background px-2 py-1.5 pr-8 text-sm hover:border-primary focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
const chevronClassName =
  'pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-muted-foreground';
const filterFields = spendingComponent.schema.input.shape;

export function getPurchaseCategoryLabel(
  category: PurchaseFilters['category']
) {
  return category === null ? 'All categories' : PURCHASE_CATEGORIES[category];
}

/** Uses a calendar month label when a UTC month-start date is available. */
export function getPurchaseMonthLabel(
  month: PurchaseFilters['month'],
  monthStart?: string
) {
  return monthStart
    ? monthFormatter.format(new Date(monthStart))
    : monthLabels[month];
}

/** Selects purchases in the requested UTC calendar month, preserving their order. */
export function getFilteredPurchases(
  purchases: readonly Purchase[],
  { category, month }: PurchaseFilters,
  now = new Date()
) {
  const monthStart = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() + (month === 'lastMonth' ? -1 : 0),
      1
    )
  )
    .toISOString()
    .slice(0, 10);
  const monthPrefix = monthStart.slice(0, 7);
  const matchingPurchases = purchases.filter(
    (purchase) =>
      purchase.postedOn.startsWith(monthPrefix) &&
      (category === null || purchase.category === category)
  );
  return { monthStart, matchingPurchases };
}

export function PurchaseFilterControls({
  filters: { category, month },
  onChange,
}: PurchaseFilterControlsProps) {
  return (
    <div className="flex flex-wrap gap-3">
      <label className="space-y-1 text-xs font-medium">
        <span>Category</span>
        <span className="relative block">
          <select
            className={fieldClassName}
            value={category ?? allCategoriesValue}
            onChange={(event) => {
              const value = event.currentTarget.value;
              const nextCategory = filterFields.category.safeParse(
                value === allCategoriesValue ? null : value
              );
              if (nextCategory.success) {
                onChange({ category: nextCategory.data });
              }
            }}
          >
            <option value={allCategoriesValue}>
              {getPurchaseCategoryLabel(null)}
            </option>
            {filterFields.category.unwrap().options.map((option) => (
              <option key={option} value={option}>
                {getPurchaseCategoryLabel(option)}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className={chevronClassName} />
        </span>
      </label>
      <label className="space-y-1 text-xs font-medium">
        <span>Month</span>
        <span className="relative block">
          <select
            className={fieldClassName}
            value={month}
            onChange={(event) => {
              const nextMonth = filterFields.month.safeParse(
                event.currentTarget.value
              );
              if (nextMonth.success) {
                onChange({ month: nextMonth.data });
              }
            }}
          >
            {filterFields.month.options.map((option) => (
              <option key={option} value={option}>
                {getPurchaseMonthLabel(option)}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className={chevronClassName} />
        </span>
      </label>
    </div>
  );
}
