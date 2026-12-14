// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { PURCHASE_MAP_COMPONENT_ID } from './purchase-map.component';
import { renderScenario } from '../../testing/render-scenario';

it('returns to the map after closing purchase details without starting a model turn', async () => {
  const { endpoint } = renderScenario(
    (scenarios) => scenarios[PURCHASE_MAP_COMPONENT_ID]['last-month-groceries']
  );

  const locations = await screen.findByRole('list', {
    name: 'Purchase locations',
  });
  const [firstPurchase] = within(locations).getAllByRole('button');
  fireEvent.click(firstPurchase);
  fireEvent.click(await screen.findByRole('button', { name: 'Close details' }));

  await screen.findByRole('heading', { name: 'Purchase map' });
  expect(screen.getByRole('combobox', { name: 'Category' })).toHaveProperty(
    'value',
    'groceries'
  );
  expect(screen.getByRole('combobox', { name: 'Month' })).toHaveProperty(
    'value',
    'lastMonth'
  );
  expect(endpoint.generationRequests).toEqual([]);
});

it('opens spending with the same filters without starting a model turn', async () => {
  const { endpoint } = renderScenario(
    (scenarios) => scenarios[PURCHASE_MAP_COMPONENT_ID]['last-month-groceries']
  );

  fireEvent.click(await screen.findByRole('button', { name: 'View spending' }));

  await screen.findByRole('heading', { name: 'Spending' });
  expect(screen.getByRole('combobox', { name: 'Category' })).toHaveProperty(
    'value',
    'groceries'
  );
  await waitFor(() => expect(endpoint.messageUpdates).not.toEqual([]));
  expect(endpoint.generationRequests).toEqual([]);
});
