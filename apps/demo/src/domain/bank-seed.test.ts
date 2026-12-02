import { describe, expect, it } from 'vitest';

import { CHECKING_ACCOUNT_ID, SAVINGS_ACCOUNT_ID } from './bank';
import { createBankSeed } from './bank-seed';

describe('createBankSeed', () => {
  it('seeds checking and savings with non-negative whole-cent balances', () => {
    const { accounts } = createBankSeed(new Date('2026-01-01T00:00:00Z'));

    expect(accounts.map(({ id }) => id)).toEqual([
      CHECKING_ACCOUNT_ID,
      SAVINGS_ACCOUNT_ID,
    ]);
    for (const { balanceCents } of accounts) {
      expect(Number.isSafeInteger(balanceCents)).toBe(true);
      expect(balanceCents).toBeGreaterThanOrEqual(0);
    }
  });

  it('clamps current purchases to January 1 and includes December purchases when UTC crosses the year boundary', () => {
    const { purchases } = createBankSeed(new Date('2025-12-31T19:00:00-05:00'));

    expect(
      new Set(purchases.map(({ postedOn }) => postedOn.slice(0, 7)))
    ).toEqual(new Set(['2026-01', '2025-12']));
    expect(
      purchases
        .map(({ postedOn }) => postedOn)
        .sort()
        .at(-1)
    ).toBe('2026-01-01');
  });
});
