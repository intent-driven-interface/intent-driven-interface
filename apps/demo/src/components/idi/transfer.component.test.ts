import { describe, expect, it } from 'vitest';

import { CHECKING_ACCOUNT_ID, SAVINGS_ACCOUNT_ID } from '../../domain/bank';
import { transferComponent } from './transfer.component';

const transferDetails = {
  fromAccountId: CHECKING_ACCOUNT_ID,
  toAccountId: SAVINGS_ACCOUNT_ID,
  amountCents: 1250,
};

describe('transferComponent', () => {
  it('accepts a transfer draft when none of the details are known', () => {
    const draft = { fromAccountId: null, toAccountId: null, amountCents: null };

    expect(transferComponent.schema.input.parse(draft)).toEqual(draft);
  });

  it.each([0, -1, 0.5, Number.MAX_SAFE_INTEGER + 1])(
    'rejects a draft when %s cents is not a positive safe integer',
    (amountCents) => {
      expect(
        transferComponent.schema.input.safeParse({
          ...transferDetails,
          amountCents,
        }).success
      ).toBe(false);
    }
  );

  it('accepts a confirmed result when it includes the transfer details', () => {
    const result = { status: 'confirmed', ...transferDetails };

    expect(transferComponent.schema.output.parse(result)).toEqual(result);
  });

  it('rejects a confirmed result when the transfer details are missing', () => {
    expect(
      transferComponent.schema.output.safeParse({ status: 'confirmed' })
        .success
    ).toBe(false);
  });

  it('accepts cancellation without any transfer details', () => {
    const result = { status: 'cancelled' };

    expect(transferComponent.schema.output.parse(result)).toEqual(result);
  });
});
