import { expect, test, type Locator, type Page } from '@playwright/test';

const playbackWindowMs = 10_000;
const playbackStepMs = 100;

async function scrollToStart(target: Locator) {
  await target.evaluate((element) =>
    element.scrollIntoView({ block: 'start', behavior: 'instant' })
  );
}

async function advanceUntilVisible(page: Page, target: Locator) {
  await expect
    .poll(
      async () => {
        await page.clock.runFor(playbackStepMs);
        return target.isVisible();
      },
      { intervals: [25], timeout: playbackWindowMs }
    )
    .toBe(true);
}

async function openPlayingCalendar(page: Page) {
  const developers = page.getByRole('heading', {
    name: 'Bring your React components into the flow.',
  });
  const demo = page.getByRole('region', { name: 'Workspace demo' });
  const conversation = demo.getByRole('list', { name: 'Conversation' });
  const pin = conversation.getByRole('button', {
    name: 'Pin Bookings',
    exact: true,
  });
  const campaign = conversation.getByRole('heading', {
    name: 'Maintenance campaign',
  });

  // Start below the demo without playing during the initial anchor scroll.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/#developers');
  await expect(developers).toBeInViewport();
  await expect(demo).not.toBeInViewport();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(demo.getByRole('button', { name: 'Replay demo' })).toBeVisible();

  // Control playback timers without mocking viewport or media-query changes.
  await page.clock.pauseAt(Date.now() + playbackWindowMs);
  await scrollToStart(demo);
  await advanceUntilVisible(page, pin);
  await expect(pin).toBeInViewport();
  await expect(pin).toBeEnabled();

  return { developers, demo, conversation, pin, campaign };
}

test('autoplay pauses off-screen and resumes from the calendar', async ({
  page,
}) => {
  const { developers, demo, pin, campaign } = await openPlayingCalendar(page);

  await scrollToStart(developers);
  await expect(developers).toBeInViewport();
  await expect(demo).not.toBeInViewport();
  await page.clock.runFor(playbackWindowMs);
  await expect(pin).toBeEnabled();
  await expect(campaign).toBeHidden();

  await scrollToStart(demo);
  await expect(pin).toBeInViewport();
  await page.clock.runFor(playbackStepMs);
  await expect(pin).toBeEnabled();
  await page.clock.resume();
  await expect(campaign).toBeVisible({ timeout: playbackWindowMs });
});

test('enabling reduced motion during the automatic pin leaves a static preview', async ({
  page,
}) => {
  const { demo, conversation, campaign } = await openPlayingCalendar(page);
  const pinned = conversation.getByRole('button', { name: 'Pinned Bookings' });

  // Stop advancing the clock when the pin starts flying, before it settles.
  await advanceUntilVisible(page, pinned);
  await page.emulateMedia({ reducedMotion: 'reduce' });

  await expect(campaign).toBeVisible();
  expect(
    await demo.evaluate((element) =>
      element
        .getAnimations({ subtree: true })
        .map((animation) =>
          animation instanceof CSSTransition
            ? animation.transitionProperty
            : animation.constructor.name
        )
    ),
    'no demo animations remain after switching to reduced motion'
  ).toEqual([]);
  const staticConversation = await conversation.ariaSnapshot();
  await page.clock.runFor(playbackWindowMs);
  expect(await conversation.ariaSnapshot()).toBe(staticConversation);
  await expect(
    demo.getByRole('button', { name: /^(Stop|Replay) demo$/ })
  ).toBeHidden();
  await expect(pinned).toBeDisabled();

  const appointment = conversation.getByText('Annual inspection', {
    exact: true,
  });
  const audience = conversation.getByText('Customers due for maintenance', {
    exact: true,
  });
  for (const detail of [appointment, audience]) {
    await expect(detail).toBeVisible();
    await detail.scrollIntoViewIfNeeded();
    await expect(detail).toBeInViewport({ ratio: 1 });
  }
});
