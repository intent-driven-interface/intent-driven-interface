// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';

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
