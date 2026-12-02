import { describe, expect, it } from 'vitest';

import { CHECKING_ACCOUNT_ID, type Purchase } from '../../domain/bank';
import {
  getFilteredPurchases,
  getPurchaseCategoryLabel,
  getPurchaseMonthLabel,
} from './purchase-filters';

function purchase(
  postedOn: Purchase['postedOn'],
  category: Purchase['category']
): Purchase {
  return {
    id: `${postedOn}-${category}`,
    accountId: CHECKING_ACCOUNT_ID,
    merchant: 'Harbor Market',
    location: { latitude: 0, longitude: 0, label: 'Harbor' },
    postedOn,
    category,
    amountCents: 100,
  };
}

describe('getFilteredPurchases', () => {
  it('returns all categories in the current UTC month in input order', () => {
    const now = new Date('2026-01-31T23:45:00-01:00');
    const later = purchase('2026-02-02', 'dining');
    const earlier = purchase('2026-02-01', 'groceries');
    const purchases = [later, purchase('2026-01-31', 'dining'), earlier];

    expect(
      getFilteredPurchases(
        purchases,
        { month: 'thisMonth', category: null },
        now
      )
    ).toEqual({
      monthStart: '2026-02-01',
      matchingPurchases: [later, earlier],
    });
  });

  it('returns only the requested category in December when last month is selected in January', () => {
    const match = purchase('2025-12-31', 'dining');
    const purchases = [
      purchase('2026-01-01', 'dining'),
      purchase('2025-12-31', 'groceries'),
      match,
      purchase('2024-12-31', 'dining'),
    ];

    expect(
      getFilteredPurchases(
        purchases,
        { month: 'lastMonth', category: 'dining' },
        new Date('2026-01-01T00:00:00Z')
      )
    ).toEqual({ monthStart: '2025-12-01', matchingPurchases: [match] });
  });

  it('returns the selected month start with an empty list when nothing matches', () => {
    expect(
      getFilteredPurchases(
        [purchase('2026-02-01', 'groceries')],
        { month: 'thisMonth', category: 'dining' },
        new Date('2026-02-01T00:00:00Z')
      )
    ).toEqual({ monthStart: '2026-02-01', matchingPurchases: [] });
  });
});

describe('getPurchaseCategoryLabel', () => {
  it('labels a null category as all categories', () => {
    expect(getPurchaseCategoryLabel(null)).toBe('All categories');
  });

  it('returns the display label when a category is selected', () => {
    expect(getPurchaseCategoryLabel('groceries')).toBe('Groceries');
  });
});

describe('getPurchaseMonthLabel', () => {
  it('returns the UTC month and year when given a month start', () => {
    expect(getPurchaseMonthLabel('lastMonth', '2025-12-01')).toBe(
      'December 2025'
    );
  });

  it('returns a relative label when no month start is provided', () => {
    expect(getPurchaseMonthLabel('lastMonth')).toBe('Last month');
  });
});
