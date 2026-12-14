import {
  defineComponentGraphic,
  type ComponentInputOf,
} from '@intent-driven-interface/frontend';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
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
import { transferComponent, type TransferOutcome } from './transfer.component';

type TransferInput = ComponentInputOf<typeof transferComponent>;
type TransferDetails = Omit<TransferRequest, 'confirmed'>;
type TransferReceipt = Extract<TransferOutcome, { status: 'confirmed' }>;
type TransferRejection = Extract<TransferResult, { ok: false }>['reason'];
type TransferPreview =
  | { reason: TransferRejection; details?: never; balances?: never }
  | { reason?: never; details: TransferDetails; balances: BankAccount[] };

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
} satisfies Record<TransferRejection, string>;
const fieldClassName =
  'w-full min-w-0 appearance-none rounded-md border border-primary/65 bg-background px-3 py-2 pr-9 text-sm enabled:not-aria-invalid:hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive disabled:border-border disabled:bg-muted';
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
): TransferPreview {
  const source = accounts.find(({ id }) => id === fromAccountId);
  const destination = accounts.find(({ id }) => id === toAccountId);
  if (!source || !destination || source.id === destination.id) {
    return { reason: 'invalid-accounts' };
  }
  if (amountCents === null) {
    return { reason: 'invalid-amount' };
  }
  if (amountCents > source.balanceCents) {
    return { reason: 'insufficient-funds' };
  }
  const destinationBalance = destination.balanceCents + amountCents;
  if (!Number.isSafeInteger(destinationBalance)) {
    return { reason: 'balance-overflow' };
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

function renderAccountSelect(
  label: string,
  value: AccountId | null,
  accounts: readonly BankAccount[],
  onChange: (value: AccountId | null) => void,
  errorId?: string
) {
  return (
    <label className="block min-w-0 space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="relative block">
        <select
          value={value ?? ''}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId}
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

export const transferGraphic = defineComponentGraphic<
  typeof transferComponent
>({
  closed: function TransferClosed({ componentInput, componentOutput }) {
    const details = formatTransferSummary(componentInput);
    return (
      <>
        <span>
          {details
            ? `${transferComponent.title} · ${details}`
            : transferComponent.title}
        </span>
        {componentOutput && (
          <span className="mt-2 block text-muted-foreground">
            {componentOutput.status === 'cancelled'
              ? 'Transfer cancelled'
              : `${transferComplete} · ${formatTransferSummary(componentOutput)}`}
          </span>
        )}
      </>
    );
  },
  open: function Transfer({
    componentInput,
    componentOutput,
    setComponentInput,
    setComponentOutput,
    closeComponent,
  }) {
    const { accounts, confirmTransfer } = useBank();
    const headingId = useId();
    const errorId = useId();
    const headingRef = useRef<HTMLHeadingElement>(null);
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
    const [error, setError] = useState<
      { reason: TransferRejection } | { message: string }
    >();
    const receipt =
      localReceipt ??
      (componentOutput?.status === 'confirmed' ? componentOutput : undefined);
    const preview = previewTransfer(
      accounts,
      reviewedTransfer ?? componentInput
    );

    const phase = receipt ? 'receipt' : reviewedTransfer ? 'review' : 'edit';
    const previousPhase = useRef(phase);
    useLayoutEffect(() => {
      if (previousPhase.current === phase) return;
      previousPhase.current = phase;
      headingRef.current?.focus();
    }, [phase]);

    const rejection = error && 'reason' in error ? error.reason : undefined;
    const errorMessage =
      error &&
      ('message' in error ? error.message : transferErrors[error.reason]);
    const sameAccount = fromAccountId === toAccountId;
    const fromInvalid =
      rejection === 'invalid-accounts' && (!fromAccountId || sameAccount);
    const toInvalid =
      rejection === 'invalid-accounts' && (!toAccountId || sameAccount);
    const amountInvalid =
      rejection === 'invalid-amount' ||
      rejection === 'insufficient-funds' ||
      rejection === 'balance-overflow';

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
      if (preview.reason) {
        setError({ reason: preview.reason });
      } else {
        setError(undefined);
        setReviewedTransfer(preview.details);
      }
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
      const result = confirmTransfer({
        ...reviewedTransfer,
        confirmed: true,
      });
      if (!result.ok) {
        setError({ reason: result.reason });
        return;
      }

      // Keep the receipt even if chat sync fails; retrying must not move funds again.
      const output: TransferReceipt = {
        ...reviewedTransfer,
        status: 'confirmed',
      };
      committedReceipt.current = output;
      setLocalReceipt(output);
      try {
        setComponentOutput(output);
      } catch {
        setError({ message: receiptSaveError });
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
        setError({
          message:
            output.status === 'confirmed'
              ? receiptSaveError
              : 'Could not close the transfer. Select Cancel to try again.',
        });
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
        aria-disabled={pending}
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
          ref={headingRef}
          tabIndex={-1}
          className="text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {receipt
            ? transferComplete
            : reviewedTransfer
              ? reviewTransfer
              : transferComponent.title}
        </h3>

        {receipt ? (
          <>
            <p className="text-sm">{formatTransferSummary(receipt)}</p>
            <div className={actionsClassName}>
              <Button
                type="button"
                size="sm"
                aria-disabled={pending}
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
                  (fromAccountId) => updateInput({ fromAccountId }),
                  fromInvalid ? errorId : undefined
                )}
                {renderAccountSelect(
                  'To',
                  toAccountId,
                  accounts,
                  (toAccountId) => updateInput({ toAccountId }),
                  toInvalid ? errorId : undefined
                )}
                <label className="block min-w-0 space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Amount (USD)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={amount}
                    aria-invalid={amountInvalid ? true : undefined}
                    aria-describedby={amountInvalid ? errorId : undefined}
                    onChange={(event) => {
                      const draft = event.currentTarget.value;
                      const nextAmountCents = parsePositiveCents(draft);
                      setAmountDraft(draft);
                      if (nextAmountCents === amountCents)
                        setError(undefined);
                      else updateInput({ amountCents: nextAmountCents });
                    }}
                    className={fieldClassName}
                  />
                </label>
              </fieldset>
            )}
            <div className="space-y-1 rounded-md border bg-background p-3">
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
        <p
          id={errorId}
          role="alert"
          className="text-sm text-destructive empty:m-0"
        >
          {errorMessage}
        </p>
      </section>
    );
  },
});
