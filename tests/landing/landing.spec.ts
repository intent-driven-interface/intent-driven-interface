import { expect, test, type Page } from '@playwright/test';

function workspace(page: Page) {
  const demo = page.getByRole('region', { name: 'Workspace demo' });
  const conversation = demo.getByRole('list', { name: 'Conversation' });
  return {
    conversation,
    campaign: conversation.getByRole('heading', {
      name: 'Maintenance campaign',
    }),
    pin: conversation.getByRole('button', {
      name: 'Pin Bookings',
      exact: true,
    }),
    sidebar: demo.getByRole('complementary', { name: 'Pinned views' }),
    replay: demo.getByRole('button', { name: 'Replay demo' }),
    stop: demo.getByRole('button', { name: 'Stop demo' }),
    status: demo.getByRole('status'),
  };
}

// Start below the showcase: taller viewports can already see it from the hero.
async function openOffscreenPreview(page: Page) {
  // Avoid triggering autoplay during the initial smooth scroll to the anchor.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/#developers');
  const demo = workspace(page);
  await expect(page.locator('#developers')).toBeInViewport();
  await expect(demo.conversation).not.toBeInViewport();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(demo.replay).toBeVisible();
  return demo;
}

// macOS WebKit uses Option+Tab to include links and buttons in keyboard navigation.
function nextControlKey(browserName: string) {
  return browserName === 'webkit' && process.platform === 'darwin'
    ? 'Alt+Tab'
    : 'Tab';
}

test('keyboard navigation and landing-page destinations', async ({
  page,
  browserName,
}) => {
  await page.goto('/');
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })
  );
  await page.keyboard.press(nextControlKey(browserName));
  const skipLink = page.getByRole('link', { name: 'Skip to content' });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();

  const liveDemo = page.getByRole('link', { name: /Try the live demo/ });
  await expect(liveDemo).toHaveAttribute('href', '/demo');
  await expect(liveDemo).toHaveAttribute('target', '_blank');
  const docsLinks = page.getByRole('link', { name: 'Get started' });
  await expect(docsLinks.first()).toBeVisible();
  for (const link of await docsLinks.all()) {
    await expect(link).toHaveAttribute(
      'href',
      'https://github.com/futuristic-digital/intent-driven-interface#set-up-idi'
    );
  }

  const navigation = page.getByRole('navigation', { name: 'Page sections' });
  for (const [label, id] of [
    ['How it works', 'how-it-works'],
    ['Principles', 'principles'],
    ['For developers', 'developers'],
  ]) {
    await navigation.getByRole('link', { name: label }).click();
    await expect(page).toHaveURL((url) => url.hash === `#${id}`);
    await expect(page.locator(`#${id}`)).toBeInViewport();
  }
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth
    )
  ).toBe(true);
});

test('scroll starts playback; stop holds the preview and replay finishes', async ({
  page,
}) => {
  const demo = await openOffscreenPreview(page);
  await page.clock.fastForward(10_000);
  await expect(demo.replay).toBeVisible();
  await expect(demo.campaign).toBeVisible();
  await demo.conversation.scrollIntoViewIfNeeded();
  await expect(demo.stop).toBeVisible();
  await expect(demo.campaign).toBeHidden();
  await demo.stop.click();
  await page.clock.fastForward(10_000);
  await expect(demo.status).toHaveText('Demo stopped.');
  await expect(demo.campaign).toBeVisible();

  await demo.replay.click();
  await expect(demo.conversation.getByRole('listitem')).toHaveCount(1);
  await expect(demo.conversation).toContainText(
    'Show me next week’s bookings.'
  );
  await expect(demo.pin).toBeVisible();
  await expect(demo.status).toHaveText('Demo complete.', { timeout: 15_000 });
  await expect(demo.campaign).toBeVisible();
  await expect(demo.replay).toBeVisible();
});

test('keyboard focus holds the calendar until the visitor pins it', async ({
  page,
  viewport,
  browserName,
}) => {
  const demo = await openOffscreenPreview(page);
  await demo.conversation.scrollIntoViewIfNeeded();
  await demo.stop.focus();
  await expect(demo.pin).toBeVisible();
  await page.keyboard.press(nextControlKey(browserName));
  await expect(demo.pin).toBeFocused();
  await page.clock.fastForward(10_000);
  await expect(demo.pin).toBeFocused();
  await expect(demo.pin).toBeEnabled();
  await page.keyboard.press('Enter');
  await expect(
    demo.sidebar.getByRole('heading', { name: 'Bookings' })
  ).toBeVisible();
  await expect(demo.status).toHaveText('Bookings pinned.');
  await expect(
    demo.conversation.getByRole('button', { name: 'Pinned Bookings' })
  ).toBeDisabled();
  if (viewport && viewport.width < 768) {
    await expect(demo.sidebar).toBeHidden();
  } else {
    await expect(demo.sidebar).toBeVisible();
  }
});

test('reduced motion keeps both calendar and campaign readable without playback', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/#how-it-works');
  const demo = workspace(page);
  await demo.conversation.scrollIntoViewIfNeeded();
  await page.clock.fastForward(10_000);
  await expect(demo.conversation.getByText('Annual inspection')).toBeVisible();
  await expect(demo.campaign).toBeVisible();
  await expect(demo.stop).toBeHidden();
  await expect(demo.replay).toBeHidden();
});
