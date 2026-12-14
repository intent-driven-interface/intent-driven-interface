import { expect, test, type Locator, type Page } from '@playwright/test';

const narrowPhoneWidth = 320;

test.use({ reducedMotion: 'reduce' });

function showcase(page: Page) {
  return page.getByRole('region', { name: 'Workspace demo' });
}

async function expectUnclipped(target: Locator) {
  await expect(target).toBeVisible();
  // Scroll only the page so a clipped ancestor cannot scroll to reveal the target.
  await target.evaluate((element) => {
    const { top, height } = element.getBoundingClientRect();
    window.scrollBy(0, top + (height - window.innerHeight) / 2);
  });
  await expect(target).toBeInViewport({ ratio: 0.99 });
}

async function expectResponsiveLayout(page: Page, viewportWidth: number) {
  await expect
    .poll(() =>
      page.evaluate(() => ({
        viewportWidth: window.innerWidth,
        horizontalOverflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      }))
    )
    .toEqual({ viewportWidth, horizontalOverflow: 0 });

  const navigation = page.getByRole('navigation', { name: 'Page sections' });
  const main = page.getByRole('main');
  const conversation = showcase(page).getByRole('list', {
    name: 'Conversation',
  });
  const appointments = conversation.getByRole('list').getByRole('listitem');
  await expect(appointments).toHaveCount(5);

  for (const target of [
    navigation.getByRole('link', { name: 'How it works' }),
    navigation.getByRole('link', { name: 'Principles' }),
    navigation.getByRole('link', { name: 'For developers' }),
    main.getByRole('heading', { level: 1 }),
    main.getByRole('link', { name: /Try the live demo/ }),
    ...(await main.getByRole('link', { name: 'Get started' }).all()),
    ...(await appointments.all()),
    conversation.getByRole('heading', { name: 'Maintenance campaign' }),
    conversation.getByText('Customers due for maintenance', { exact: true }),
    conversation.getByText('Nov 24, 2026', { exact: true }),
    conversation.getByText('Save draft', { exact: true }),
  ]) {
    await expectUnclipped(target);
  }
}

test('landing controls and showcase content fit the configured viewport', async ({
  page,
  viewport,
}) => {
  if (!viewport) throw new Error('The landing project must set a viewport.');
  await page.goto('/');
  await expectResponsiveLayout(page, viewport.width);
});

test('320px phone layout keeps page content in view and code scrolls locally', async ({
  page,
  viewport,
}) => {
  test.skip(
    !viewport || viewport.width >= 768,
    'Only repeat at 320px on phones.'
  );
  await page.setViewportSize({ width: narrowPhoneWidth, height: 800 });
  await page.goto('/');
  await expectResponsiveLayout(page, narrowPhoneWidth);

  for (const filename of ['bookings.component.ts', 'bookings.graphic.tsx']) {
    const code = page.getByRole('region', { name: filename });
    await expectUnclipped(code);
    const scrollArea = await code.evaluate((element) => ({
      overflowX: getComputedStyle(element).overflowX,
      overflowWidth: element.scrollWidth - element.clientWidth,
    }));
    expect(['auto', 'scroll']).toContain(scrollArea.overflowX);
    expect(scrollArea.overflowWidth).toBeGreaterThan(0);
  }
});

test('phone rotation switches the pinned sidebar without losing the preview', async ({
  page,
  viewport,
  hasTouch,
}) => {
  if (!viewport) throw new Error('The landing project must set a viewport.');
  test.skip(!hasTouch || viewport.width >= 768, 'Rotate phone layouts only.');
  await page.goto('/');
  await page.getByRole('link', { name: 'How it works' }).tap();
  const demo = showcase(page);
  const sidebar = demo.getByRole('complementary', { name: 'Pinned' });
  const campaign = demo
    .getByRole('list', { name: 'Conversation' })
    .getByRole('heading', { name: 'Maintenance campaign' });
  await expect(sidebar).toBeHidden();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(
    sidebar.getByRole('heading', { name: 'Bookings' })
  ).toBeVisible();
  await expectUnclipped(campaign);
  await page.setViewportSize(viewport);
  await expect(sidebar).toBeHidden();
  await expectUnclipped(campaign);
});

test('showcase screenshot of the reduced-motion workspace preview', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium' || process.platform !== 'darwin',
    'System-font screenshots are baselined on macOS Chromium; geometry checks run everywhere.'
  );
  await page.goto('/#how-it-works');
  const demo = showcase(page);
  const conversation = demo.getByRole('list', { name: 'Conversation' });
  await expect(conversation.getByText('Annual inspection')).toBeVisible();
  await expect(
    conversation.getByRole('heading', { name: 'Maintenance campaign' })
  ).toBeVisible();
  await expect(demo).toHaveScreenshot('workspace-preview.png', {
    animations: 'disabled',
    scale: 'css',
  });
});
