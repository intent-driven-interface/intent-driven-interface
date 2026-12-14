// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';

import { PURCHASE_DETAILS_COMPONENT_ID } from './purchase-details.component';
import { renderScenario } from '../../testing/render-scenario';

it('closes the details without starting a model turn', async () => {
  const { endpoint, initialBank } = renderScenario(
    (scenarios) => scenarios[PURCHASE_DETAILS_COMPONENT_ID].known
  );

  await screen.findByText(initialBank.purchases[0].merchant);
  fireEvent.click(screen.getByRole('button', { name: 'Close details' }));

  await waitFor(() =>
    expect(endpoint.messageUpdates.at(-1)?.message.parts).toContainEqual(
      expect.objectContaining({
        type: `tool-${PURCHASE_DETAILS_COMPONENT_ID}`,
        toolMetadata: expect.objectContaining({ closedAt: expect.any(String) }),
      })
    )
  );
  expect(screen.queryByRole('button', { name: 'Close details' })).toBeNull();
  expect(endpoint.generationRequests).toEqual([]);
});

it('shows a missing purchase without sending requests', async () => {
  const { endpoint } = renderScenario(
    (scenarios) => scenarios[PURCHASE_DETAILS_COMPONENT_ID].missing
  );

  await screen.findByText('Purchase not found.');
  expect(endpoint.messageUpdates).toEqual([]);
  expect(endpoint.generationRequests).toEqual([]);
});
