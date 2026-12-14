import {
  defineComponent,
  schema,
} from '@intent-driven-interface/backend/component-definitions';
import { CHECKING_ACCOUNT_ID, SAVINGS_ACCOUNT_ID } from '../../domain/bank';

const accountId = schema.enum([CHECKING_ACCOUNT_ID, SAVINGS_ACCOUNT_ID]);
const amountCents = schema.int().positive();
const confirmedDetails = schema.strictObject({
  fromAccountId: accountId,
  toAccountId: accountId,
  amountCents,
});

const outputSchema = schema.discriminatedUnion('status', [
  confirmedDetails.extend({ status: schema.literal('confirmed') }),
  schema.strictObject({ status: schema.literal('cancelled') }),
]);

export type TransferOutcome = schema.infer<typeof outputSchema>;

export const TRANSFER_COMPONENT_ID = 'transfer';

export const transferComponent = defineComponent({
  title: 'Transfer',
  description:
    'Open an editable transfer between Checking and Savings. Prefill only details the user provided. Funds move only after the user reviews and confirms the transfer in the form.',
  schema: {
    input: schema.strictObject({
      fromAccountId: accountId
        .nullable()
        .describe('Source account if specified, otherwise null.'),
      toAccountId: accountId
        .nullable()
        .describe(
          'Destination account if specified, otherwise null. Must differ from the source.'
        ),
      amountCents: amountCents
        .nullable()
        .describe(
          'Positive whole US cents, not dollars: $12.50 is 1250. Use null if the amount or its unit is unclear; do not guess or round.'
        ),
    }),
    inputExamples: [
      {
        fromAccountId: CHECKING_ACCOUNT_ID,
        toAccountId: SAVINGS_ACCOUNT_ID,
        amountCents: 1250,
      },
      { fromAccountId: null, toAccountId: null, amountCents: null },
    ],
    output: outputSchema,
  },
});
