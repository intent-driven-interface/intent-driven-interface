import {
  defineComponent,
  type ComponentInputOf,
} from '@intent-driven-interface/frontend';
import { useId, useRef, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  CHECKING_ACCOUNT_ID,
  SAVINGS_ACCOUNT_ID,
  type AccountId,
  type BankAccount,
  type TransferRequest,
  type TransferResult,
} from '../../domain/bank';
import { useBank } from '../../domain/bank-context';
import { formatCurrency, parseDollarsToCents } from '../../domain/currency';
import { Button } from '../../ui/button';
import { transferSchema, type TransferOutcome } from './transfer.schema';

type TransferInput = ComponentInputOf<typeof transferSchema>;
type TransferDetails = Omit<TransferRequest, 'confirmed'>;
type TransferReceipt = Extract<TransferOutcome, { status: 'confirmed' }>;

const accountNames = {
  [CHECKING_ACCOUNT_ID]: 'Checking',
  [SAVINGS_ACCOUNT_ID]: 'Savings',
} satisfies Record<AccountId, string>;
const transferComplete = 'Transfer complete';
const reviewTransfer = 'Review transfer';
const receiptSaveError =
  'Could not save the receipt. Select Done to try again.';
const transferErrors = {
  'invalid-accounts': 'Choose two different accounts.',
  'invalid-amount':
    'Enter an amount greater than $0 with no more than two decimal places.',
  'insufficient-funds': 'The source account does not have enough funds.',
  'balance-overflow':
    'That amount exceeds the destination account’s balance limit.',
  'confirmation-required': 'Review and confirm the transfer again.',
} satisfies Record<Extract<TransferResult, { ok: false }>['reason'], string>;
const fieldClassName =
  'w-full min-w-0 appearance-none rounded-md border border-muted-foreground bg-background px-3 py-2 pr-9 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const actionsClassName = 'flex flex-wrap justify-end gap-2';

function formatEditableAmount(amountCents: number | null): string {
  if (amountCents === null) return '';
  const digits = String(amountCents).padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

function parsePositiveCents(value: string): number | null {
  const cents = parseDollarsToCents(value);
  return cents !== null && cents > 0 ? cents : null;
}

function previewTransfer(
  accounts: readonly BankAccount[],
  { fromAccountId, toAccountId, amountCents }: TransferInput
) {
  const source = accounts.find(({ id }) => id === fromAccountId);
  const destination = accounts.find(({ id }) => id === toAccountId);
  if (!source || !destination || source.id === destination.id) {
    return { error: transferErrors['invalid-accounts'] };
  }
  if (amountCents === null) {
    return { error: transferErrors['invalid-amount'] };
  }
  if (amountCents > source.balanceCents) {
    return { error: transferErrors['insufficient-funds'] };
  }
  const destinationBalance = destination.balanceCents + amountCents;
  if (!Number.isSafeInteger(destinationBalance)) {
    return { error: transferErrors['balance-overflow'] };
  }
  return {
    details: {
      fromAccountId: source.id,
      toAccountId: destination.id,
      amountCents,
    },
    balances: accounts.map((account) => ({
      ...account,
      balanceCents:
        account.id === source.id
          ? source.balanceCents - amountCents
          : account.id === destination.id
            ? destinationBalance
            : account.balanceCents,
    })),
  };
}

function focusHeading(heading: HTMLHeadingElement | null) {
  heading?.focus();
}

function renderAccountSelect(
  label: string,
  value: AccountId | null,
  accounts: readonly BankAccount[],
  onChange: (value: AccountId | null) => void
) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="relative block">
        <select
          value={value ?? ''}
        onChange={(event) => {
          const selected = event.currentTarget.value;
          onChange(accounts.find(({ id }) => id === selected)?.id ?? null);
        }}
          className={fieldClassName}
        >
          <option value="">Select an account</option>
          {accounts.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
      </span>
    </label>
  );
}

function formatTransferSummary({
  fromAccountId,
  toAccountId,
  amountCents,
}: TransferInput) {
  return [
    amountCents === null ? '' : formatCurrency(amountCents),
    fromAccountId ? `from ${accountNames[fromAccountId]}` : '',
    toAccountId ? `to ${accountNames[toAccountId]}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export const transfer = defineComponent<typeof transferSchema>({
  componentSummary: function TransferComponentSummary({ componentInput }) {
    const details = formatTransferSummary(componentInput);
    return (
      <span>
        {details
          ? `${transferSchema.title} · ${details}`
          : transferSchema.title}
      </span>
    );
  },
  outputSummary: function TransferOutputSummary(output) {
    if (output.status === 'cancelled')
      return <span>Transfer cancelled</span>;
    return (
      <span>
        {transferComplete} · {formatTransferSummary(output)}
      </span>
    );
  },
  component: function Transfer({
    componentInput,
    componentOutput,
    setComponentInput,
    setComponentOutput,
    closeComponent,
  }) {
    const { accounts, confirmTransfer } = useBank();
    const headingId = useId();
    const { fromAccountId, toAccountId, amountCents } = componentInput;
    const [amountDraft, setAmountDraft] = useState<string>();
    const amount =
      amountDraft !== undefined &&
      parsePositiveCents(amountDraft) === amountCents
        ? amountDraft
        : formatEditableAmount(amountCents);
    const [reviewedTransfer, setReviewedTransfer] =
      useState<TransferDetails | null>(null);
    const [localReceipt, setLocalReceipt] = useState<TransferReceipt>();
    const committedReceipt = useRef<TransferReceipt>(undefined);
    const closing = useRef(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string>();
    const receipt =
      localReceipt ??
      (componentOutput?.status === 'confirmed' ? componentOutput : undefined);
    const preview = previewTransfer(
      accounts,
      reviewedTransfer ?? componentInput
    );

    function updateInput(changes: Partial<TransferInput>) {
      setError(undefined);
      setComponentInput((previous) => ({ ...previous, ...changes }));
    }

    function review(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (
        closing.current ||
        committedReceipt.current ||
        receipt ||
        reviewedTransfer
      )
        return;
      setError(preview.error);
      if (preview.details) setReviewedTransfer(preview.details);
    }

    function confirm() {
      if (
        closing.current ||
        committedReceipt.current ||
        receipt ||
        !reviewedTransfer
      )
        return;
      setError(undefined);
      const result = confirmTransfer({ ...reviewedTransfer, confirmed: true });
      if (!result.ok) {
        setError(transferErrors[result.reason]);
        return;
      }

      // Record the successful transfer before any render or chat sync can run.
      const output: TransferReceipt = {
        ...reviewedTransfer,
        status: 'confirmed',
      };
      committedReceipt.current = output;
      setLocalReceipt(output);
      try {
        setComponentOutput(output);
      } catch {
        setError(receiptSaveError);
      }
    }

    async function finish() {
      if (closing.current) return;
      closing.current = true;
      const output = committedReceipt.current ??
        receipt ?? { status: 'cancelled' };
      setPending(true);
      setError(undefined);
      try {
        await closeComponent({
          setComponentOutput: output,
          agentFollowUp: false,
        });
      } catch {
        setError(
          output.status === 'confirmed'
            ? receiptSaveError
            : 'Could not close the transfer. Select Cancel to try again.'
        );
      } finally {
        closing.current = false;
        setPending(false);
      }
    }

    const cancelButton = (
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => void finish()}
      >
        Cancel
      </Button>
    );

    return (
      <section
        aria-labelledby={headingId}
        aria-busy={pending}
        className="space-y-3 rounded-lg border bg-card p-4 text-foreground"
      >
        <h3
          id={headingId}
          key={receipt ? 'receipt' : reviewedTransfer ? 'review' : 'edit'}
          ref={focusHeading}
          tabIndex={-1}
          className="text-sm font-semibold"
        >
          {receipt
            ? transferComplete
            : reviewedTransfer
              ? reviewTransfer
              : transferSchema.title}
        </h3>

        {receipt ? (
          <>
            <p className="text-sm">{formatTransferSummary(receipt)}</p>
            <div className={actionsClassName}>
              <Button
                type="button"
                size="sm"
                disabled={pending}
                onClick={() => void finish()}
              >
                Done
              </Button>
            </div>
          </>
        ) : (
          <form onSubmit={review} className="space-y-3">
            {reviewedTransfer ? (
              <p className="text-sm">
                {formatTransferSummary(reviewedTransfer)}
              </p>
            ) : (
              <fieldset
                disabled={pending}
                className="grid min-w-0 gap-2 sm:grid-cols-2"
              >
                <legend className="sr-only">Transfer details</legend>
                {renderAccountSelect(
                  'From',
                  fromAccountId,
                  accounts,
                  (fromAccountId) => updateInput({ fromAccountId })
                )}
                {renderAccountSelect(
                  'To',
                  toAccountId,
                  accounts,
                  (toAccountId) => updateInput({ toAccountId })
                )}
                <label className="block min-w-0 space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Amount (USD)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) => {
                      const draft = event.currentTarget.value;
                      setAmountDraft(draft);
                      updateInput({ amountCents: parsePositiveCents(draft) });
                    }}
                    className={fieldClassName}
                  />
                </label>
              </fieldset>
            )}
            <div
              aria-live="polite"
              aria-atomic="true"
              className="space-y-1 rounded-md border bg-background p-3"
            >
              <p className="text-xs font-medium text-muted-foreground">
                {preview.balances
                  ? 'Balances after transfer'
                  : 'Current balances'}
              </p>
              <dl className="space-y-1 text-sm">
                {(preview.balances ?? accounts).map(
                  ({ id, name, balanceCents }) => (
                    <div
                      key={id}
                      className="flex flex-wrap justify-between gap-x-3"
                    >
                      <dt>{name}</dt>
                      <dd className="tabular-nums">
                        {formatCurrency(balanceCents)}
                      </dd>
                    </div>
                  )
                )}
              </dl>
            </div>
            <div className={actionsClassName}>
              {cancelButton}
              {reviewedTransfer ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => {
                      setReviewedTransfer(null);
                      setError(undefined);
                    }}
                  >
                    Keep editing
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={pending}
                    onClick={confirm}
                  >
                    Confirm transfer
                  </Button>
                </>
              ) : (
                <Button type="submit" size="sm" disabled={pending}>
                  {reviewTransfer}
                </Button>
              )}
            </div>
          </form>
        )}
        <p role="alert" className="text-sm text-destructive empty:m-0">
          {error}
        </p>
      </section>
    );
  },
});
