import { describe, expect, it } from 'vitest';

import { formatCurrency, parseDollarsToCents } from './currency';

describe('formatCurrency', () => {
  it.each([
    [0, '$0.00'],
    [-1, '-$0.01'],
    [123_405, '$1,234.05'],
    [Number.MAX_SAFE_INTEGER, '$90,071,992,547,409.91'],
    [Number.MIN_SAFE_INTEGER, '-$90,071,992,547,409.91'],
  ])('formats %s cents as %s without losing precision', (cents, expected) => {
    expect(formatCurrency(cents)).toBe(expected);
  });

  it.each([0.5, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity])(
    'throws when %s is not a safe integer in cents',
    (cents) => {
      expect(() => formatCurrency(cents)).toThrow(RangeError);
    }
  );
});

describe('parseDollarsToCents', () => {
  it.each([
    ['0', 0],
    ['12', 1200],
    ['12.', 1200],
    [' 12.5 ', 1250],
    ['.05', 5],
    ['90071992547409.91', Number.MAX_SAFE_INTEGER],
  ])('parses %j as %s cents', (dollars, expected) => {
    expect(parseDollarsToCents(dollars)).toBe(expected);
  });

  it.each(['', '.', '-0.01', '1.001', '$1.00', '1,000', '1e2'])(
    'returns null when %j is not a plain non-negative USD decimal',
    (dollars) => {
      expect(parseDollarsToCents(dollars)).toBeNull();
    }
  );

  it('returns null when the amount is one cent above the safe integer limit', () => {
    expect(parseDollarsToCents('90071992547409.92')).toBeNull();
  });
});
