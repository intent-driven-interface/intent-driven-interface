// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';

import { PURCHASE_MAP_COMPONENT_ID } from './purchase-map.component';
import { SPENDING_COMPONENT_ID } from './spending.component';
import { renderScenario } from '../../testing/render-scenario';

it('records a filter edit without starting a model turn', async () => {
  const { endpoint } = renderScenario(
    (scenarios) => scenarios[SPENDING_COMPONENT_ID]['last-month-groceries']
  );

  await screen.findByRole('heading', { name: 'Spending' });
  fireEvent.change(screen.getByRole('combobox', { name: 'Category' }), {
    target: { value: 'dining' },
  });

  await waitFor(() =>
    expect(endpoint.messageUpdates.at(-1)?.message.parts).toContainEqual(
      expect.objectContaining({
        type: `tool-${SPENDING_COMPONENT_ID}`,
        toolMetadata: expect.objectContaining({
          componentInputState: { category: 'dining', month: 'lastMonth' },
        }),
      })
    )
  );
  expect(endpoint.generationRequests).toEqual([]);
});

it('opens the purchase map with the same filters without starting a model turn', async () => {
  const { endpoint } = renderScenario(
    (scenarios) => scenarios[SPENDING_COMPONENT_ID]['last-month-groceries']
  );

  fireEvent.click(
    await screen.findByRole('button', { name: 'View purchase map' })
  );

  await screen.findByRole('heading', { name: 'Purchase map' });
  expect(screen.getByRole('combobox', { name: 'Category' })).toHaveProperty(
    'value',
    'groceries'
  );
  expect(screen.getByRole('combobox', { name: 'Month' })).toHaveProperty(
    'value',
    'lastMonth'
  );
  await waitFor(() =>
    expect(endpoint.messageUpdates.at(-1)?.message.parts).toContainEqual(
      expect.objectContaining({
        type: `tool-${PURCHASE_MAP_COMPONENT_ID}`,
        input: { category: 'groceries', month: 'lastMonth' },
      })
    )
  );
  expect(endpoint.generationRequests).toEqual([]);
});
