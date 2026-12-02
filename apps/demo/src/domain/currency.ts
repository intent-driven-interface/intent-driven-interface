const CENTS_PER_DOLLAR = 100;
const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

/** Formats signed, safe integer cents as USD without rounding away any cents. */
export function formatCurrency(amountCents: number): string {
  if (!Number.isSafeInteger(amountCents)) {
    throw new RangeError('Currency amount must be a safe integer in cents');
  }

  const absoluteCents = Math.abs(amountCents);
  const dollars = Math.floor(absoluteCents / CENTS_PER_DOLLAR);
  const fraction = String(absoluteCents % CENTS_PER_DOLLAR).padStart(2, '0');
  return usdFormatter
    .formatToParts(amountCents < 0 ? -dollars : dollars)
    .map((part) => (part.type === 'fraction' ? fraction : part.value))
    .join('');
}

/** Parses a plain, non-negative USD decimal (such as `12.50`), or returns null. */
export function parseDollarsToCents(value: string): number | null {
  const text = value.trim();
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text)) return null;

  const [dollars, fraction = ''] = text.split('.');
  const cents = Number(dollars + fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}
