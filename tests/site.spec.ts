import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

function collectThirdParty(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith('http') && !url.startsWith('http://127.0.0.1:4173')) requests.push(url);
  });
  return requests;
}

async function expectNoOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function presentCount(page: Page): Promise<number> {
  const text = (await page.getByTestId('present-count').textContent()) ?? '0';
  return Number(text.replace(/,/g, ''));
}

test.describe('SANTA TRACKER live show', () => {
  test('loads with no console errors, no third-party requests, real title and a small honest line', async ({ page }) => {
    const errors = collectErrors(page);
    const thirdParty = collectThirdParty(page);
    await page.goto('./');
    await expect(page).toHaveTitle('SANTA TRACKER by BIGSTODG');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Watch Santa cross a living Earth.');
    await expect(page.getByTestId('hero-headline')).toContainText('Christmas morning');
    await expect(page.getByTestId('honest-line')).toContainText('The sleigh is a story.');
    await expect(page.getByTestId('honest-line')).toContainText('Every clock here is the real local time.');
    await expect(page.locator('.topbar')).toContainText('SANTA TRACKER');
    await expect(page.locator('.topbar')).toContainText('by BIGSTODG');
    const footer = page.locator('footer');
    await expect(footer).toContainText('Made by BIGSTODG for family');
    await expect(footer).toContainText('MIT License');
    await expect(page.getByTestId('leaflet-map')).toHaveCount(0);
    await page.waitForTimeout(1200);
    expect(thirdParty).toEqual([]);
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('with no clicks at all, Santa moves, presents drop and the counter climbs', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });
    await expect(page.getByTestId('scene3d').locator('canvas')).toBeVisible();

    // The show opens in the drop phase, so a present lands in the first seconds.
    await expect.poll(() => presentCount(page), { timeout: 3000 }).toBeGreaterThan(0);

    const startState = (await page.getByTestId('show-state').textContent()) ?? '';
    const startCount = await presentCount(page);
    const frames0 = Number((await page.getByTestId('scene3d').getAttribute('data-frames')) ?? '0');
    expect(frames0).toBeGreaterThan(3);

    // Nobody touches the page. Presents keep falling and the counter keeps climbing.
    await expect.poll(() => presentCount(page), { timeout: 14_000 }).toBeGreaterThan(startCount + 1);

    // The sleigh moves on to another city by itself.
    await expect.poll(async () => (await page.getByTestId('show-state').textContent()) ?? '', { timeout: 16_000 }).not.toBe(startState);
    await expect(page.getByTestId('santa-position')).toContainText(/Sleigh is (flying to|over)/);

    // The counter keeps climbing after the city change too.
    const midCount = await presentCount(page);
    await expect.poll(() => presentCount(page), { timeout: 12_000 }).toBeGreaterThan(midCount);

    // Gifts stay on the globe: hotspots report presents dropped at the cities.
    const giftsText = await page.locator('.hotspots').textContent();
    expect(giftsText).toMatch(/\d+ gifts?/);

    // Keyboard and screen reader order: the show controls come before the globe beacons.
    const order = await page.evaluate(() => {
      const all = Array.from(document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea'));
      return {
        play: all.findIndex((el) => el.dataset.testid === 'play-toggle'),
        hotspot: all.findIndex((el) => el.classList.contains('hotspot')),
      };
    });
    expect(order.play).toBeGreaterThan(-1);
    expect(order.hotspot).toBeGreaterThan(order.play);
    expect(errors).toEqual([]);
  });

  test('tap a city and Santa flies there, drop a present, open the little map card', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });

    await page.getByTestId('city-row-new-york').click();
    await expect(page.getByTestId('city-card-name')).toHaveText('New York');
    await expect(page.getByTestId('santa-position')).toContainText('New York', { timeout: 8000 });
    await expect.poll(async () => (await page.getByTestId('show-state').textContent()) ?? '', { timeout: 6000 }).toContain('new-york');

    const before = await presentCount(page);
    await page.getByTestId('city-drop').click();
    await expect.poll(() => presentCount(page)).toBe(before + 1);

    // The small map card loads Leaflet only when asked.
    await page.getByTestId('city-map-open').click();
    await expect(page.getByTestId('leaflet-map')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.leaflet-map .leaflet-marker-icon')).not.toHaveCount(0, { timeout: 15_000 });
    await page.getByTestId('city-map-close').click();
    await expect(page.getByTestId('leaflet-map')).toHaveCount(0);

    await page.getByRole('button', { name: 'Close city details' }).click();
    await expect(page.getByTestId('city-card')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('big kid controls: Play and Pause, Make it snow, Who is this for, Drop a present, Sound', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });

    // The show starts running: the button offers Pause. Sound waits for the first tap.
    const play = page.getByTestId('play-toggle');
    await expect(play).toContainText('Pause');
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('tap-hint')).toContainText('Tap once for bells');

    // Pause freezes the world. The first tap also wakes the sound and clears the hint.
    await play.click();
    await expect(page.getByTestId('tap-hint')).toHaveCount(0);
    await expect(play).toContainText('Play');
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(500);
    const frozenState = await page.getByTestId('show-state').textContent();
    const frozenCount = await presentCount(page);
    await page.waitForTimeout(2200);
    expect(await page.getByTestId('show-state').textContent()).toBe(frozenState);
    expect(await presentCount(page)).toBe(frozenCount);

    // Drop a present by hand while paused: instant and obvious.
    await page.getByTestId('drop-present').click();
    await expect.poll(() => presentCount(page)).toBeGreaterThan(frozenCount);

    // Make it snow for a few seconds.
    const snow = page.getByTestId('make-snow');
    await snow.click();
    await expect(snow).toHaveAttribute('aria-pressed', 'true');
    await expect(snow).toContainText('Snowing hard!');
    await expect(snow).toHaveAttribute('aria-pressed', 'false', { timeout: 8000 });

    // Who is this for? Two word names keep their space, and the next drop calls out the name.
    await page.getByTestId('for-input').fill('Mary Jane');
    await expect(page.getByTestId('for-input')).toHaveValue('Mary Jane');
    await expect(page.getByTestId('for-hint')).toContainText('For Mary Jane!');
    await play.click();
    await expect(play).toContainText('Pause');
    await expect(page.getByTestId('for-banner')).toHaveText('For Mary Jane!', { timeout: 9000 });
    await expect(page.getByTestId('for-banner')).toHaveCount(0, { timeout: 5000 });

    // The show keeps running after the controls were used.
    const afterCount = await presentCount(page);
    await expect.poll(() => presentCount(page), { timeout: 10_000 }).toBeGreaterThan(afterCount);

    // Sound starts on and toggles with a real pressed state.
    const sound = page.getByTestId('sound-toggle');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await expect(sound).toContainText('Sound on');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(sound).toContainText('Sound off');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    expect(errors).toEqual([]);
  });

  test('find any city by search, by Find my city, and stay honest about unknown names', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });

    await page.getByTestId('add-city-input').fill('Zzzqqq');
    await page.getByTestId('add-city-button').click();
    await expect(page.getByTestId('add-city-feedback')).toContainText('No city over 50,000 people matches "Zzzqqq"');
    await expect(page.getByTestId('extra-city-count')).toHaveText('0');

    await page.getByTestId('add-city-input').fill('Ulaanbaatar');
    await expect(page.getByTestId('city-search-results')).toBeVisible();
    await page.locator('[data-testid^="city-result-"]').first().click();
    await expect(page.getByTestId('city-card-name')).toBeVisible();
    const pickedName = ((await page.getByTestId('city-card-name').textContent()) ?? '').trim();
    expect(pickedName.length).toBeGreaterThan(2);
    await expect(page.getByTestId('extra-city-count')).toHaveText('1');
    await expect(page.getByTestId('santa-position')).toContainText(pickedName, { timeout: 8000 });
    await expect(page.locator('.city-row', { hasText: pickedName })).toHaveCount(1);
    await page.getByRole('button', { name: 'Close city details' }).click();

    // Find my city uses the browser location and the local list, no network call.
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: 40.7128, longitude: -74.006 });
    await page.getByTestId('find-my-city').click();
    await expect(page.getByTestId('add-city-feedback')).toContainText('Nearest city: New York', { timeout: 8000 });
    await expect(page.getByTestId('city-card-name')).toHaveText('New York');
    await page.getByRole('button', { name: 'Close city details' }).click();
    expect(errors).toEqual([]);
  });

  test('route switch swaps the cities and the show follows the new route', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });

    await page.getByTestId('route-usa').click();
    await expect(page.getByTestId('route-usa')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.city-row')).toHaveCount(20);
    await expect(page.getByTestId('city-row-us-new-york')).toBeVisible();
    await expect(page.getByTestId('city-row-us-honolulu')).toBeVisible();
    await expect(page.getByTestId('city-row-tokyo')).toHaveCount(0);
    await expect.poll(async () => (await page.getByTestId('show-state').textContent()) ?? '', { timeout: 6000 }).toContain('us-new-york');

    await page.getByTestId('city-row-us-denver').click();
    await expect(page.getByTestId('city-card-name')).toHaveText('Denver');
    await expect(page.getByTestId('city-card-stop')).toHaveText('Stop 11 of 20');
    await expect(page.getByTestId('city-card-country')).toHaveText('CO · United States');
    await page.getByRole('button', { name: 'Close city details' }).click();

    await page.getByTestId('route-global').click();
    await expect(page.locator('.city-row')).toHaveCount(40, { timeout: 20_000 });
    await expect(page.getByTestId('city-row-auckland')).toBeVisible();
    await expect(page.getByTestId('city-row-us-denver')).toHaveCount(0);
    await expectNoOverflow(page);

    await page.getByTestId('route-world').click();
    await expect(page.getByTestId('city-row-tokyo')).toBeVisible();
    await expect(page.locator('.city-row')).toHaveCount(20);
    expect(errors).toEqual([]);
  });

  test('letters save in localStorage, survive reload, delete cleanly and export as JSON', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });
    await expect(page.getByTestId('wish-empty')).toBeVisible();

    await page.getByTestId('wish-save').click();
    await expect(page.getByTestId('wish-feedback')).toHaveText('Write a letter first, then save it.');

    await page.getByTestId('wish-input').fill('A red bicycle and snow for the whole street.');
    await page.getByTestId('wish-save').click();
    await expect(page.getByTestId('wish-feedback')).toContainText('Saved on this device');
    await expect(page.getByTestId('wish-item')).toHaveCount(1);
    await expect(page.getByTestId('wish-list')).toContainText('A red bicycle');
    await expect(page.getByTestId('wish-input')).toHaveValue('');

    await page.reload();
    await expect(page.getByTestId('wish-item')).toHaveCount(1);
    await expect(page.getByTestId('wish-list')).toContainText('A red bicycle');

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('wish-export').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('santa-tracker-letters.json');

    await page.getByTestId('wish-import-input').setInputFiles({
      name: 'letters.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          app: 'SANTA TRACKER',
          kind: 'letters',
          version: 1,
          wishes: [{ id: 'imp-1', text: 'A kite for the park.', savedAt: '2026-12-24T10:00:00.000Z' }],
        }),
      ),
    });
    await expect(page.getByTestId('wish-file-feedback')).toContainText('Imported 1 letter');
    await expect(page.getByTestId('wish-item')).toHaveCount(2);

    await page.getByTestId('wish-delete').first().click();
    await expect(page.getByTestId('wish-item')).toHaveCount(1);
    await page.getByTestId('wish-delete').click();
    await expect(page.getByTestId('wish-empty')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('3D scene waits in a hidden tab, starts when visible, pauses again when hidden or scrolled away', async ({ page }) => {
    const errors = collectErrors(page);
    await page.addInitScript(() => {
      let hidden = true;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
      const w = window as unknown as { __setHidden?: (value: boolean) => void };
      w.__setHidden = (value: boolean) => {
        hidden = value;
        document.dispatchEvent(new Event('visibilitychange'));
      };
    });
    const setHidden = (value: boolean) =>
      page.evaluate((next) => (window as unknown as { __setHidden: (value: boolean) => void }).__setHidden(next), value);
    const frameCount = async () => Number((await page.getByTestId('scene3d').getAttribute('data-frames')) ?? '0');

    await page.goto('./');
    await expect(page.getByTestId('hero-poster')).toBeVisible();
    await page.waitForTimeout(900);
    const hiddenA = await frameCount();
    await page.waitForTimeout(700);
    expect(await frameCount()).toBe(hiddenA);
    expect(hiddenA).toBe(0);
    await expect(page.locator('.hero-stage')).not.toHaveClass(/is-ready/);
    // The show clock also rests in a hidden tab.
    const hiddenShow = await page.getByTestId('show-state').textContent();
    await page.waitForTimeout(900);
    expect(await page.getByTestId('show-state').textContent()).toBe(hiddenShow);

    await setHidden(false);
    await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });
    const started = await frameCount();
    await expect.poll(frameCount, { timeout: 10_000 }).toBeGreaterThan(started);
    await expect(page.getByTestId('hero-poster')).toHaveCSS('opacity', '0', { timeout: 5000 });
    await expect(page.getByTestId('santa-position')).toBeVisible();

    await setHidden(true);
    await page.waitForTimeout(700);
    const paused = await frameCount();
    await page.waitForTimeout(800);
    expect(await frameCount()).toBe(paused);

    await setHidden(false);
    await expect.poll(frameCount, { timeout: 10_000 }).toBeGreaterThan(paused);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(700);
    const offscreen = await frameCount();
    await page.waitForTimeout(800);
    expect(await frameCount()).toBe(offscreen);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(frameCount, { timeout: 10_000 }).toBeGreaterThan(offscreen);
    expect(errors).toEqual([]);
  });

  test('keyboard: skip link, city rows, card and big controls work without a mouse', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });

    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#cities')).toBeInViewport();
    await expect(page.locator('#cities')).toBeFocused();

    await page.getByTestId('city-row-tokyo').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('city-card-name')).toHaveText('Tokyo');
    await expect(page.getByTestId('city-row-tokyo')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('city-card-dock')).toBeFocused();

    // The card is focused, so one Tab reaches its first button.
    await page.keyboard.press('Tab');
    await expect(page.locator('.city-card button').first()).toBeFocused();

    await page.getByTestId('play-toggle').focus();
    const before = await page.getByTestId('play-toggle').getAttribute('aria-pressed');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('play-toggle')).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('city-card')).toHaveCount(0);
    // Closing the card hands focus back to the city button that opened it.
    await expect(page.getByTestId('city-row-tokyo')).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('small phone width 320 has no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('show-city')).toBeVisible();
    await expectNoOverflow(page);
    await expect(page.getByTestId('play-toggle')).toBeVisible();
    await page.getByTestId('city-row-new-york').click();
    await expect(page.getByTestId('city-card-name')).toHaveText('New York');
    await expectNoOverflow(page);
  });

  test('phone first screen: big buttons, town and route fit above the fold at 390 and 320 wide', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    for (const size of [
      { width: 390, height: 844 },
      { width: 320, height: 568 },
    ]) {
      await page.setViewportSize(size);
      await page.goto('./');
      await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });
      const inFirstScreen = async (testId: string) => {
        const box = await page.getByTestId(testId).boundingBox();
        expect(box, testId).not.toBeNull();
        if (!box) return null;
        const where = `${testId} at ${size.width} wide`;
        expect(box.x, where).toBeGreaterThanOrEqual(-1);
        expect(box.y, where).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width, where).toBeLessThanOrEqual(size.width + 1);
        expect(box.y + box.height, where).toBeLessThanOrEqual(size.height + 1);
        return box;
      };
      const playBox = await inFirstScreen('play-toggle');
      const snowBox = await inFirstScreen('make-snow');
      const dropBox = await inFirstScreen('drop-present');
      await inFirstScreen('sound-toggle');
      await inFirstScreen('route-world');
      await inFirstScreen('show-city');
      await inFirstScreen('present-count');
      const sceneBox = await inFirstScreen('hero-scene');
      expect(playBox!.height).toBeGreaterThanOrEqual(48);
      expect(snowBox!.height).toBeGreaterThanOrEqual(48);
      expect(dropBox!.height).toBeGreaterThanOrEqual(48);
      expect(sceneBox!.height).toBeGreaterThanOrEqual(180);
      // The city name is big enough to read in the first seconds, and the count is climbing.
      const citySize = parseFloat((await page.getByTestId('show-city').evaluate((el) => getComputedStyle(el).fontSize)) ?? '0');
      expect(citySize).toBeGreaterThanOrEqual(19);
      await expect.poll(() => presentCount(page), { timeout: 3000 }).toBeGreaterThan(0);
      await expect(page.getByTestId('tap-hint')).toBeVisible();
      await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/);
      await expectNoOverflow(page);
      // The status pill sits above the scene buttons, never on top of them.
      const captionBox = await page.getByTestId('santa-position').boundingBox();
      const sceneButtonsBox = await page.getByTestId('scene-controls').boundingBox();
      expect(captionBox, `status pill at ${size.width} wide`).not.toBeNull();
      expect(sceneButtonsBox, `scene buttons at ${size.width} wide`).not.toBeNull();
      expect(
        captionBox!.y + captionBox!.height,
        `status pill clears the scene buttons at ${size.width} wide`,
      ).toBeLessThanOrEqual(sceneButtonsBox!.y + 0.5);
      const phoneAxe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const phoneSummary = phoneAxe.violations
        .map((v) => `${v.id} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`)
        .join(', ');
      expect(phoneSummary, `axe at ${size.width} wide with the sound hint`).toBe('');

      // Zero layout shift: record the top bar, the buttons and the scene before the first tap.
      const topbarBefore = await page.locator('.topbar').boundingBox();
      const routeBefore = await page.getByTestId('route-world').boundingBox();

      // One tap wakes the sound, and the hint goes away for good.
      await page.getByTestId('play-toggle').click();
      await expect(page.getByTestId('tap-hint')).toHaveCount(0);
      await expect(page.getByTestId('sound-toggle')).toHaveAttribute('aria-pressed', 'true');
      // Park the pointer off the buttons and return to the top, so only layout changes count.
      await page.mouse.move(2, 2);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);
      await expect(page.getByTestId('tap-hint')).toHaveCount(0);

      // The reserved hint slot keeps every pixel in place after the hint is gone.
      const topbarAfter = await page.locator('.topbar').boundingBox();
      const playAfter = await page.getByTestId('play-toggle').boundingBox();
      const snowAfter = await page.getByTestId('make-snow').boundingBox();
      const dropAfter = await page.getByTestId('drop-present').boundingBox();
      const routeAfter = await page.getByTestId('route-world').boundingBox();
      const sceneAfter = await page.getByTestId('hero-scene').boundingBox();
      const where = `zero shift at ${size.width} wide`;
      expect(Math.abs(topbarAfter!.height - topbarBefore!.height), `${where}: top bar height`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(playAfter!.y - playBox!.y), `${where}: Play button y`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(snowAfter!.y - snowBox!.y), `${where}: Snow button y`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(dropAfter!.y - dropBox!.y), `${where}: Drop button y`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(routeAfter!.y - routeBefore!.y), `${where}: route button y`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(sceneAfter!.y - sceneBox!.y), `${where}: scene y`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(sceneAfter!.height - sceneBox!.height), `${where}: scene height`).toBeLessThanOrEqual(0.5);
    }
    expect(errors).toEqual([]);
  });

  test('stays out of search engines: noindex meta and robots.txt', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    const robots = await page.request.get(new URL('robots.txt', page.url()).toString());
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain('Disallow: /');
  });

  test('axe accessibility scan: 0 violations on the main states', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.hero-stage')).toHaveClass(/is-ready/, { timeout: 25_000 });
    await page.getByTestId('city-row-tokyo').click();
    await expect(page.getByTestId('city-card-name')).toHaveText('Tokyo');
    await page.getByTestId('for-input').fill('Mia');
    await page.getByTestId('wish-input').fill('A red bicycle and snow for the whole street.');
    await page.getByTestId('wish-save').click();
    await expect(page.getByTestId('wish-item')).toHaveCount(1);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const summary = results.violations
      .map((v) => `${v.id} (${v.nodes.length} nodes: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`)
      .join(', ');
    expect(summary).toBe('');
    expect(results.violations).toHaveLength(0);
    console.log(
      `axe: ${results.violations.length} violations, ${results.passes.length} passes, ${results.incomplete.length} incomplete, ${results.inapplicable.length} inapplicable`,
    );
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('gives a calm still world with every control in HTML', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.getByTestId('hero-stage')).toHaveClass(/is-poster/);
    await expect(page.getByTestId('hero-stage')).not.toHaveClass(/is-ready/);
    await expect(page.getByTestId('poster-note')).toContainText('Reduced motion is on');
    await expect(page.getByTestId('scene3d')).toHaveCount(0);
    await expect(page.getByTestId('hero-scene')).toHaveCount(0);
    await expect(page.getByTestId('scene-controls')).toHaveCount(0);
    await expect(page.locator('.hero-snow')).toHaveCount(0);

    // The show rests until someone presses Play.
    await expect(page.getByTestId('play-toggle')).toContainText('Play');
    const still = await page.getByTestId('show-state').textContent();
    const stillCount = await presentCount(page);
    await page.waitForTimeout(1800);
    expect(await page.getByTestId('show-state').textContent()).toBe(still);
    expect(await presentCount(page)).toBe(stillCount);

    // Snow stays calm under reduced motion, and the button says so.
    await page.getByTestId('make-snow').click();
    await expect(page.getByTestId('make-snow')).toContainText('Snow stays calm');
    await expect(page.getByTestId('snow-layer')).toHaveCount(0);

    await page.getByTestId('play-toggle').click();
    await expect(page.getByTestId('play-toggle')).toContainText('Pause');
    await expect.poll(() => presentCount(page), { timeout: 12_000 }).toBeGreaterThan(stillCount);

    await page.getByTestId('city-row-tokyo').click();
    await expect(page.getByTestId('city-card-name')).toHaveText('Tokyo');
    await page.getByTestId('city-drop').click();
    await expect.poll(() => presentCount(page)).toBeGreaterThan(stillCount + 1);
    await expect(page.getByTestId('show-city')).toHaveText('Tokyo', { timeout: 6000 });
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const summary = axe.violations.map((v) => `${v.id} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`).join(', ');
    expect(summary, 'axe under reduced motion').toBe('');
    expect(errors).toEqual([]);
  });
});

test.describe('no WebGL', () => {
  test('falls back to the cover art and the show keeps running in HTML', async ({ page }) => {
    const errors = collectErrors(page);
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
        if (type.includes('webgl') || type.includes('webgl2')) return null;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (original as any).call(this, type, ...rest);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    await page.goto('./');
    await expect(page.getByTestId('hero-stage')).toHaveClass(/is-poster/);
    await expect(page.getByTestId('poster-note')).toContainText('3D needs WebGL');
    await expect(page.getByTestId('scene3d')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const posterOpacity = await page.getByTestId('hero-poster').evaluate((el) => getComputedStyle(el).opacity);
    expect(posterOpacity).toBe('1');

    // Even without WebGL the show runs: the counter climbs with no clicks.
    const startCount = await presentCount(page);
    await expect.poll(() => presentCount(page), { timeout: 14_000 }).toBeGreaterThan(startCount + 1);

    await page.getByTestId('play-toggle').click();
    await expect(page.getByTestId('play-toggle')).toContainText('Play');
    await page.getByTestId('city-row-tokyo').click();
    await expect(page.getByTestId('city-card-name')).toHaveText('Tokyo');
    await expectNoOverflow(page);
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const summary = axe.violations.map((v) => `${v.id} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`).join(', ');
    expect(summary, 'axe without WebGL').toBe('');
    expect(errors).toEqual([]);
  });
});
