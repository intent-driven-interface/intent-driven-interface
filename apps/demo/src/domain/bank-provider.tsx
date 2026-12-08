'use client';

import { useRef, useState, type ReactNode } from 'react';
import type { TransferRequest, TransferResult } from './bank';
import { BankContext } from './bank-context';
import { createBankSeed } from './bank-seed';

export function BankProvider({
  children,
  initialBank,
}: {
  children: ReactNode;
  initialBank?: ReturnType<typeof createBankSeed>;
}) {
  const [bank, setBank] = useState(() => initialBank ?? createBankSeed());
  // Track committed transfers immediately, even when React batches the renders.
  const latestBank = useRef(bank);

  function confirmTransfer({
    fromAccountId,
    toAccountId,
    amountCents,
    confirmed,
  }: TransferRequest): TransferResult {
    if (confirmed !== true)
      return { ok: false, reason: 'confirmation-required' };
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      return { ok: false, reason: 'invalid-amount' };
    }

    const current = latestBank.current;
    const source = current.accounts.find(({ id }) => id === fromAccountId);
    const destination = current.accounts.find(({ id }) => id === toAccountId);
    if (!source || !destination || source === destination) {
      return { ok: false, reason: 'invalid-accounts' };
    }
    if (amountCents > source.balanceCents) {
      return { ok: false, reason: 'insufficient-funds' };
    }
    const destinationBalanceCents = destination.balanceCents + amountCents;
    if (!Number.isSafeInteger(destinationBalanceCents)) {
      return { ok: false, reason: 'balance-overflow' };
    }

    const accounts = current.accounts.map((account) => {
      if (account === source) {
        return { ...account, balanceCents: source.balanceCents - amountCents };
      }
      if (account === destination) {
        return { ...account, balanceCents: destinationBalanceCents };
      }
      return account;
    });
    const next = { ...current, accounts };
    latestBank.current = next;
    setBank(next);
    return { ok: true };
  }

  return (
    <BankContext value={{ ...bank, confirmTransfer }}>{children}</BankContext>
  );
}
