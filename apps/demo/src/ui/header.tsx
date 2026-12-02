'use client';

import type { Ref } from 'react';
import { Menu } from 'lucide-react';

import { useBank } from '../domain/bank-context';
import { formatCurrency } from '../domain/currency';
import { Button } from './button';

export function ChatHeader({
  pins,
}: {
  pins?: {
    panelId: string;
    toggleRef: Ref<HTMLButtonElement>;
    isOpen: boolean;
    onToggle: () => void;
  };
}) {
  const { accounts } = useBank();

  return (
    <header className="shrink-0 border-b border-border bg-card px-4 sm:pr-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 sm:flex-nowrap">
        <div className="order-1 -ml-3 flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            ref={pins?.toggleRef}
            aria-label="Pinned"
            aria-controls={pins?.panelId}
            aria-expanded={pins?.isOpen ?? false}
            onClick={pins?.onToggle}
            disabled={!pins}
          >
            <Menu aria-hidden="true" />
          </Button>
          <h1 className="py-3 text-lg leading-tight font-semibold tracking-tight">
            Future Bank
          </h1>
        </div>
        <dl
          aria-label="Account balances"
          aria-live="polite"
          aria-atomic="true"
          className="order-3 flex w-full divide-x divide-border border-t border-border py-2 sm:order-2 sm:w-auto sm:border-0 sm:py-3"
        >
          {accounts.map(({ id, name, balanceCents }) => (
            <div
              key={id}
              className="flex-1 first:pr-4 last:pl-4 sm:flex-none sm:px-6"
            >
              <dt className="text-xs text-muted-foreground">{name}</dt>
              <dd className="text-base leading-tight font-semibold tabular-nums">
                {formatCurrency(balanceCents)}
              </dd>
            </div>
          ))}
        </dl>

      </div>
    </header>
  );
}
