import { expect, test } from '@playwright/test';

// Phone in landscape.
test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

type GameWindow = Window & {
  __dsgReady?: boolean;
  __dsgGame?: { scene: { isActive(key: string): boolean } };
  __dsgAudio?: { ctx: { state: string } | null };
};

const isActive = (key: string) => (window as GameWindow).__dsgGame?.scene.isActive(key) === true;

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

  // The menu screens open and close (second row of title buttons, then the Back button).
  // Taps land near each button's bottom-right corner, not its centre, so the whole button must be live.
  const rowY = Math.round(390 * 0.5 + 78) + 18;
  for (const [x, key] of [
    [152, 'Stats'],
    [332, 'HighScores'],
    [512, 'HowToPlay'],
    [692, 'Settings'],
  ] as const) {
    await page.touchscreen.tap(x + 70, rowY);
    await page.waitForFunction(isActive, key, { timeout: 5_000 });
    await page.waitForTimeout(150);
    await page.touchscreen.tap(66 + 40, 34 + 18);
    await page.waitForFunction(isActive, 'Title', { timeout: 5_000 });
    await page.waitForTimeout(150);
  }

  // Tap "Play" (240x60 button in the centre of the screen), towards its bottom-right.
  const playY = Math.round(390 * 0.5);
  await page.touchscreen.tap(422 + 105, playY + 24);
  await page.waitForFunction(isActive, 'Game', { timeout: 10_000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/smoke-game.png' });

  // The black-screen watchdog stays quiet during normal play.
  await page.waitForTimeout(4500);
  expect(await page.locator('#diag').count()).toBe(0);

  // The first tap unlocked Web Audio.
  expect(await page.evaluate(() => (window as GameWindow).__dsgAudio?.ctx?.state)).toBe('running');
  expect(errors).toEqual([]);
});

test('falls back to the Canvas renderer when WebGL comes back already lost', async ({ page }) => {
  // Chromium hands out pre-lost WebGL contexts after GPU crashes; Phaser throws on those.
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      const gl = (orig as (...a: unknown[]) => RenderingContext | null).call(this, type, ...args);
      if (gl && /webgl/i.test(type)) (gl as WebGLRenderingContext).isContextLost = () => true;
      return gl;
    } as typeof orig;
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForFunction(() => (window as GameWindow).__dsgReady === true, null, { timeout: 20_000 });
  // Phaser.CANVAS === 1
  expect(await page.evaluate(() => (window as unknown as { __dsgGame: { config: { renderType: number } } }).__dsgGame.config.renderType)).toBe(1);
  expect(errors).toEqual([]);
});

test.describe('black-screen watchdog', () => {
  test('#diag opens the diagnostics panel with game details', async ({ page }) => {
    await page.goto('/#diag');
    await page.waitForFunction(() => (window as GameWindow).__dsgReady === true, null, { timeout: 20_000 });
    const text = await page.locator('#diag pre').innerText();
    expect(text).toContain('reason: opened with #diag');
    expect(text).toMatch(/renderer: (WebGL|Canvas)/);
    await page.getByRole('button', { name: 'Close' }).click();
    expect(await page.locator('#diag').count()).toBe(0);
  });

  test('a game file that fails to download shows the panel instead of a black page', async ({ page }) => {
    await page.route(/\/assets\/phaser-.*\.js$/, (r) => r.abort());
    await page.goto('/');
    await page.waitForSelector('#diag', { timeout: 15_000 });
    const text = await page.locator('#diag pre').innerText();
    expect(text).toContain('the game did not start');
    expect(text).toMatch(/failed to load .*phaser-/);
  });

  test('repairs a mis-sized canvas and a stopped frame loop by itself', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => (window as GameWindow).__dsgReady === true, null, { timeout: 20_000 });
    type G = { scale: { resize(w: number, h: number): void; width: number }; loop: { sleep(): void; running: boolean } };
    // Shrink the canvas behind the game's back.
    await page.evaluate(() => (window as unknown as { __dsgGame: G }).__dsgGame.scale.resize(120, 80));
    await page.waitForFunction(() => (window as unknown as { __dsgGame: G }).__dsgGame.scale.width > 500, null, { timeout: 6_000 });
    // Stop the frame loop.
    await page.evaluate(() => (window as unknown as { __dsgGame: G }).__dsgGame.loop.sleep());
    await page.waitForFunction(() => (window as unknown as { __dsgGame: G }).__dsgGame.loop.running, null, { timeout: 8_000 });
    await page.waitForTimeout(1500);
    expect(await page.locator('#diag').count()).toBe(0);
  });
});
