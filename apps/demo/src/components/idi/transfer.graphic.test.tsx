// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';

import { TRANSFER_COMPONENT_ID } from './transfer.component';
import { renderScenario } from '../../testing/render-scenario';

const transferToolType = `tool-${TRANSFER_COMPONENT_ID}`;

async function reviewAndConfirm() {
  fireEvent.click(
    await screen.findByRole('button', { name: 'Review transfer' })
  );
  fireEvent.click(screen.getByRole('button', { name: 'Confirm transfer' }));
  await screen.findByRole('heading', { name: 'Transfer complete' });
}

it('records a confirmed receipt without starting a model turn', async () => {
  const { endpoint } = renderScenario(
    (scenarios) => scenarios[TRANSFER_COMPONENT_ID].prefilled
  );

  await reviewAndConfirm();
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));

  await waitFor(() =>
    expect(endpoint.messageUpdates.at(-1)?.message.parts).toContainEqual(
      expect.objectContaining({
        type: transferToolType,
        output: {
          status: 'confirmed',
          fromAccountId: 'checking',
          toAccountId: 'savings',
          amountCents: 1250,
        },
        toolMetadata: expect.objectContaining({ closedAt: expect.any(String) }),
      })
    )
  );
  expect(endpoint.generationRequests).toEqual([]);
});

it('records a cancelled transfer without starting a model turn', async () => {
  const { endpoint } = renderScenario(
    (scenarios) => scenarios[TRANSFER_COMPONENT_ID].prefilled
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

  await waitFor(() =>
    expect(endpoint.messageUpdates.at(-1)?.message.parts).toContainEqual(
      expect.objectContaining({
        type: transferToolType,
        output: { status: 'cancelled' },
      })
    )
  );
  expect(endpoint.generationRequests).toEqual([]);
});

it('blocks a review when the source account lacks funds', async () => {
  const { endpoint } = renderScenario(
    (scenarios) => scenarios[TRANSFER_COMPONENT_ID]['insufficient-funds']
  );

  fireEvent.click(
    await screen.findByRole('button', { name: 'Review transfer' })
  );

  screen.getByText('The source account does not have enough funds.');
  expect(screen.queryByRole('button', { name: 'Confirm transfer' })).toBeNull();
  expect(endpoint.messageUpdates).toEqual([]);
  expect(endpoint.generationRequests).toEqual([]);
});

it('keeps the receipt and retries when saving it fails', async () => {
  const { endpoint } = renderScenario(
    (scenarios) => scenarios[TRANSFER_COMPONENT_ID].prefilled
  );

  await reviewAndConfirm();
  endpoint.failNextMessageUpdate();
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));

  await screen.findByText(
    'Could not save the receipt. Select Done to try again.'
  );
  const failedUpdates = endpoint.messageUpdates.length;
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));

  await waitFor(() =>
    expect(endpoint.messageUpdates).toHaveLength(failedUpdates + 1)
  );
  expect(
    screen.queryByText('Could not save the receipt. Select Done to try again.')
  ).toBeNull();
  expect(endpoint.generationRequests).toEqual([]);
});
