import { expect, test } from '@playwright/test';

const demoPath = '/demo';

test('the deployed landing CTA opens the ready Flowdock demo', async ({
  context,
  page,
}) => {
  await page.goto('/');
  const cta = page.getByRole('link', { name: /^Try the live demo/ });
  await expect(cta).toHaveAttribute('href', demoPath);

  // Watch for the new tab at the context level because the CTA uses noopener.
  const [popup] = await Promise.all([
    context.waitForEvent('page'),
    cta.click(),
  ]);
  await expect(popup).toHaveURL(demoPath);

  // Unlike the heading, the welcome message only renders after chat history loads.
  const messages = popup.getByRole('region', { name: 'Messages', exact: true });
  await expect(messages.getByText('Welcome to Flowdock.')).toBeVisible();
});
