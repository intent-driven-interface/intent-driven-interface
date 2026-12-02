import { createContext, useContext } from 'react';
import type {
  BankAccount,
  Purchase,
  TransferRequest,
  TransferResult,
} from './bank';

interface Bank {
  readonly accounts: readonly BankAccount[];
  readonly purchases: readonly Purchase[];
  /** Moves funds immediately after confirmation. Rejected requests leave both balances unchanged. */
  readonly confirmTransfer: (request: TransferRequest) => TransferResult;
}

export const BankContext = createContext<Bank | null>(null);

export function useBank() {
  const bank = useContext(BankContext);
  if (!bank) throw new Error('BankProvider is missing');
  return bank;
}
