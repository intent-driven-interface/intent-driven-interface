export const CHECKING_ACCOUNT_ID = 'checking';
export const SAVINGS_ACCOUNT_ID = 'savings';

export const PURCHASE_CATEGORIES = Object.freeze({
  groceries: 'Groceries',
  dining: 'Dining',
  transport: 'Transport',
  shopping: 'Shopping',
  entertainment: 'Entertainment',
});

export type AccountId = typeof CHECKING_ACCOUNT_ID | typeof SAVINGS_ACCOUNT_ID;
export type PurchaseCategory = keyof typeof PURCHASE_CATEGORIES;

export interface BankAccount {
  readonly id: AccountId;
  readonly name: string;
  readonly balanceCents: number;
}

/** Merchant coordinates in decimal degrees, with a human-readable place label. */
export interface PurchaseLocation {
  readonly latitude: number;
  readonly longitude: number;
  readonly label: string;
}

export interface Purchase {
  readonly id: string;
  readonly accountId: AccountId;
  readonly merchant: string;
  readonly location: PurchaseLocation;
  readonly category: PurchaseCategory;
  readonly amountCents: number;
  /** UTC calendar date (YYYY-MM-DD). */
  readonly postedOn: string;
}

export interface TransferRequest {
  readonly fromAccountId: AccountId;
  readonly toAccountId: AccountId;
  readonly amountCents: number;
  readonly confirmed: boolean;
}

export type TransferResult =
  | { ok: true }
  | {
      ok: false;
      reason:
        | 'confirmation-required'
        | 'invalid-amount'
        | 'invalid-accounts'
        | 'insufficient-funds'
        | 'balance-overflow';
    };
