import {
  CHECKING_ACCOUNT_ID,
  SAVINGS_ACCOUNT_ID,
  type BankAccount,
  type Purchase,
} from './bank';

type PurchaseSeed = Pick<Purchase, 'category' | 'amountCents'> & {
  day: number;
  merchant: { name: Purchase['merchant']; location: Purchase['location'] };
};

// Fictional merchant locations use neighborhood-level labels, not street addresses.
const MERCHANTS = {
  juniperMarket: {
    name: 'Juniper Market',
    location: {
      latitude: 37.7765,
      longitude: -122.4258,
      label: 'Hayes Valley, San Francisco',
    },
  },
  lanternCinema: {
    name: 'Lantern Cinema',
    location: {
      latitude: 37.7823,
      longitude: -122.4648,
      label: 'Inner Richmond, San Francisco',
    },
  },
  blueFinchFoods: {
    name: 'Blue Finch Foods',
    location: {
      latitude: 37.7606,
      longitude: -122.4215,
      label: 'Mission District, San Francisco',
    },
  },
  copperKettleCafe: {
    name: 'Copper Kettle Café',
    location: {
      latitude: 37.8008,
      longitude: -122.4092,
      label: 'North Beach, San Francisco',
    },
  },
  cedarlineTransit: {
    name: 'Cedarline Transit',
    location: {
      latitude: 37.7929,
      longitude: -122.397,
      label: 'Financial District, San Francisco',
    },
  },
  mapleStreetProduce: {
    name: 'Maple Street Produce',
    location: {
      latitude: 37.7647,
      longitude: -122.4661,
      label: 'Inner Sunset, San Francisco',
    },
  },
  littleHarborBooks: {
    name: 'Little Harbor Books',
    location: {
      latitude: 37.7594,
      longitude: -122.3887,
      label: 'Dogpatch, San Francisco',
    },
  },
} satisfies Record<string, PurchaseSeed['merchant']>;

const CURRENT_MONTH_PURCHASES: readonly PurchaseSeed[] = [
  {
    day: 24,
    merchant: MERCHANTS.juniperMarket,
    category: 'groceries',
    amountCents: 3995,
  },
  {
    day: 21,
    merchant: MERCHANTS.lanternCinema,
    category: 'entertainment',
    amountCents: 2800,
  },
  {
    day: 17,
    merchant: MERCHANTS.blueFinchFoods,
    category: 'groceries',
    amountCents: 5680,
  },
  {
    day: 14,
    merchant: MERCHANTS.copperKettleCafe,
    category: 'dining',
    amountCents: 1850,
  },
  {
    day: 10,
    merchant: MERCHANTS.juniperMarket,
    category: 'groceries',
    amountCents: 6525,
  },
  {
    day: 7,
    merchant: MERCHANTS.cedarlineTransit,
    category: 'transport',
    amountCents: 2500,
  },
  {
    day: 3,
    merchant: MERCHANTS.mapleStreetProduce,
    category: 'groceries',
    amountCents: 2440,
  },
  {
    day: 1,
    merchant: MERCHANTS.littleHarborBooks,
    category: 'shopping',
    amountCents: 3200,
  },
];

const PREVIOUS_MONTH_PURCHASES: readonly PurchaseSeed[] = [
  {
    day: 26,
    merchant: MERCHANTS.juniperMarket,
    category: 'groceries',
    amountCents: 5835,
  },
  {
    day: 20,
    merchant: MERCHANTS.copperKettleCafe,
    category: 'dining',
    amountCents: 2195,
  },
  {
    day: 16,
    merchant: MERCHANTS.blueFinchFoods,
    category: 'groceries',
    amountCents: 4975,
  },
  {
    day: 13,
    merchant: MERCHANTS.lanternCinema,
    category: 'entertainment',
    amountCents: 1400,
  },
  {
    day: 9,
    merchant: MERCHANTS.mapleStreetProduce,
    category: 'groceries',
    amountCents: 3520,
  },
  {
    day: 6,
    merchant: MERCHANTS.cedarlineTransit,
    category: 'transport',
    amountCents: 2500,
  },
  {
    day: 2,
    merchant: MERCHANTS.littleHarborBooks,
    category: 'shopping',
    amountCents: 2850,
  },
];

/** Creates fictional demo data relative to the UTC calendar month containing `now`. */
export function createBankSeed(now = new Date()): {
  accounts: readonly BankAccount[];
  purchases: readonly Purchase[];
} {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const today = now.getUTCDate();

  function seedPurchases(
    seeds: readonly PurchaseSeed[],
    monthOffset: number,
    latestDay: number
  ): Purchase[] {
    return seeds.map(({ day, merchant, ...purchase }, index) => {
      const postedOn = new Date(
        Date.UTC(year, month + monthOffset, Math.min(day, latestDay))
      )
        .toISOString()
        .slice(0, 10);
      return {
        ...purchase,
        merchant: merchant.name,
        location: merchant.location,
        id: `purchase-${postedOn}-${index + 1}`,
        accountId: CHECKING_ACCOUNT_ID,
        postedOn,
      };
    });
  }

  return {
    accounts: [
      { id: CHECKING_ACCOUNT_ID, name: 'Checking', balanceCents: 248_750 },
      { id: SAVINGS_ACCOUNT_ID, name: 'Savings', balanceCents: 625_000 },
    ],
    purchases: [
      ...seedPurchases(CURRENT_MONTH_PURCHASES, 0, today),
      ...seedPurchases(PREVIOUS_MONTH_PURCHASES, -1, 28),
    ],
  };
}
