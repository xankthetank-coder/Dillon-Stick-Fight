import { expect, test } from '@playwright/test';

// Phone in landscape.
test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

type GameWindow = Window & {
  __dsgReady?: boolean;
  __dsgGame?: { scene: { isActive(key: string): boolean } };
};

test('boots to the title screen and starts a game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto('/');
  await expect(page).toHaveTitle("Dillon's Stick Game");
  await page.waitForFunction(() => (window as GameWindow).__dsgReady === true, null, { timeout: 20_000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/smoke-title.png' });

  // Tap "Play" (centre of the screen, first button).
  const playY = Math.round(390 * 0.5);
  await page.touchscreen.tap(422, playY);
  await page.waitForFunction(() => (window as GameWindow).__dsgGame?.scene.isActive('Game') === true, null, {
    timeout: 10_000,
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/smoke-game.png' });

  expect(errors).toEqual([]);
});
