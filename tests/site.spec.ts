import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const SEASON_START_ISO = '2026-12-23T10:00:00.000Z';
const SEASON_END_ISO = '2026-12-26T18:00:00.000Z';
// Inside the season window: December 24, 20:00 UTC.
const PREVIEW_TARGET_ISO = '2026-12-24T20:00:00.000Z';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

async function expectNoOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function enterPreviewAt(page: Page, iso: string) {
  const startButton = page.getByTestId('preview-start');
  await expect(startButton).toBeVisible();
  await startButton.click();
  await expect(page.getByTestId('preview-banner')).toBeVisible();
  // The slider uses the year of the current season, so compute the value from the season span.
  const slider = page.getByTestId('preview-slider');
  await slider.fill(String(new Date(iso).getTime()));
}

test.describe('SANTA TRACKER', () => {
  test('loads with no console errors, real title and an honest footer', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page).toHaveTitle('SANTA TRACKER by BIGSTODG');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Follow Santa around the world tonight.');
    await expect(page.getByTestId('status-headline')).toBeVisible();
    await expect(page.locator('.topbar')).toContainText('SANTA TRACKER');
    await expect(page.locator('.topbar')).toContainText('by BIGSTODG');
    const footer = page.locator('footer');
    await expect(footer).toContainText('Made by BIGSTODG');
    await expect(footer.locator('a[href="https://github.com/BIGSTODG120"]')).toBeVisible();
    await expect(footer).toContainText('A Christmas Eve story powered by each city');
    await expect(footer).toContainText('PROJECT STANDARDS v1.0 by BIGSTODG');
    await expect(footer).toContainText('Universal Cinematic Studio Pack V3 by BIGSTODG');
    await expect(footer).toContainText('file.html prototype');
    await expect(footer).toContainText('React and React DOM, MIT License');
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });

  test('preview time machine drives the three statuses from real local clocks', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await enterPreviewAt(page, PREVIEW_TARGET_ISO);

    await expect(page.getByTestId('preview-time')).toHaveText('Dec 24, 20:00 UTC');
    await expect(page.getByTestId('now-title')).toHaveText('Santa is in Tokyo and 5 more.');
    await expect(page.getByTestId('status-headline')).toHaveText('Santa is in Tokyo and 5 more cities right now.');
    await expect(page.getByTestId('delivered-count')).toHaveText('2 / 20');
    await expect(page.getByTestId('city-row-auckland')).toHaveAttribute('data-status', 'delivered');
    await expect(page.getByTestId('city-row-sydney')).toHaveAttribute('data-status', 'delivered');
    await expect(page.getByTestId('city-row-tokyo')).toHaveAttribute('data-status', 'here-now');
    await expect(page.getByTestId('city-row-new-york')).toHaveAttribute('data-status', 'on-the-way');
    await expect(page.getByTestId('city-row-honolulu')).toHaveAttribute('data-status', 'on-the-way');

    const slider = page.getByTestId('preview-slider');
    const min = await slider.evaluate((el) => Number((el as HTMLInputElement).min));
    const max = await slider.evaluate((el) => Number((el as HTMLInputElement).max));
    expect(new Date(min).toISOString()).toBe(SEASON_START_ISO);
    // The slider stops one step before the season closes, so preview always stays inside the story.
    expect(new Date(max).toISOString()).toBe('2026-12-26T17:45:00.000Z');
    expect(max).toBeLessThan(new Date(SEASON_END_ISO).getTime());

    // At the very start of Christmas Eve on Earth, nothing is delivered yet.
    await slider.fill(String(new Date(SEASON_START_ISO).getTime()));
    await expect(page.getByTestId('delivered-count')).toHaveText('0 / 20');
    await expect(page.getByTestId('now-title')).toContainText('North Pole');

    // At the last preview step, every city has gifts.
    await slider.fill(String(max));
    await expect(page.getByTestId('delivered-count')).toHaveText('20 / 20');
    await expect(page.getByTestId('now-title')).toHaveText('Santa finished the whole route.');
    await expect(page.getByTestId('status-headline')).toHaveText('Santa delivered to every city on this route.');

    // Leaving preview returns to real time and hides the banner.
    await page.getByTestId('preview-exit').click();
    await expect(page.getByTestId('preview-banner')).toHaveCount(0);
    await expect(page.getByTestId('preview-start')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a city opens, sends a gift and raises the cheer meter', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await enterPreviewAt(page, PREVIEW_TARGET_ISO);

    await page.getByTestId('city-row-tokyo').click();
    await expect(page.getByTestId('city-card-name')).toHaveText('Tokyo');
    await expect(page.getByTestId('city-card-status')).toHaveText('Santa is here now');
    await expect(page.getByTestId('city-card')).toContainText('Local clock:');

    // The map marker selects the same city.
    await page.getByTestId('city-marker-london').click();
    await expect(page.getByTestId('city-card-name')).toHaveText('London');
    await expect(page.getByTestId('city-card-status')).toHaveText('On the way');

    await expect(page.getByTestId('gift-count')).toHaveText('0');
    const cheerBefore = Number(await page.getByTestId('cheer-bar').getAttribute('aria-valuenow'));
    await page.getByTestId('deliver-button').click();
    await expect(page.getByTestId('gift-count')).toHaveText('1');
    const cheerAfter = Number(await page.getByTestId('cheer-bar').getAttribute('aria-valuenow'));
    expect(cheerAfter).toBeGreaterThan(cheerBefore);
    await expect(page.getByTestId('deliver-button')).toContainText('Send another gift');
    await expect(page.locator('.gift-burst')).toHaveCount(1);

    // Close returns to the hint.
    await page.getByRole('button', { name: 'Close city details' }).click();
    await expect(page.getByTestId('city-card')).toHaveCount(0);
    await expect(page.locator('.map-hint')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('add a city is honest about route coverage', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');

    await page.getByTestId('add-city-input').fill('Atlantis');
    await page.getByTestId('add-city-button').click();
    await expect(page.getByTestId('add-city-feedback')).toContainText('Atlantis is not on the list yet');
    await expect(page.getByTestId('your-stops')).toHaveCount(0);

    await page.getByTestId('add-city-input').fill('reykjavik');
    await page.getByTestId('add-city-button').click();
    await expect(page.getByTestId('add-city-feedback')).toContainText('Reykjavik is now in your stops');
    await expect(page.getByTestId('your-stops')).toContainText('Reykjavik');
    await expect(page.getByTestId('add-city-input')).toHaveValue('');

    await page.reload();
    await expect(page.getByTestId('your-stops')).toContainText('Reykjavik');
    await page.getByRole('button', { name: 'Remove Reykjavik from your stops' }).click();
    await expect(page.getByTestId('your-stops')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('letters save in localStorage, survive reload and delete cleanly', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.getByTestId('wish-empty')).toBeVisible();

    await page.getByTestId('wish-save').click();
    await expect(page.getByTestId('wish-feedback')).toHaveText('Write a wish first, then save it.');

    await page.getByTestId('wish-input').fill('A red bicycle and snow for the whole street.');
    await page.getByTestId('wish-save').click();
    await expect(page.getByTestId('wish-feedback')).toContainText('Saved on this device');
    await expect(page.getByTestId('wish-item')).toHaveCount(1);
    await expect(page.getByTestId('wish-list')).toContainText('A red bicycle');
    await expect(page.getByTestId('wish-input')).toHaveValue('');

    await page.reload();
    await expect(page.getByTestId('wish-item')).toHaveCount(1);
    await expect(page.getByTestId('wish-list')).toContainText('A red bicycle');

    await page.getByTestId('wish-delete').click();
    await expect(page.getByTestId('wish-empty')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('wish-empty')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('sound starts muted and toggles with a real pressed state', async ({ page }) => {
    await page.goto('./');
    const toggle = page.getByTestId('sound-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toContainText('Sound off');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toContainText('Sound on');
  });

  test('keyboard: skip link, city rows and controls work without a mouse', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#tracker')).toBeInViewport();

    await page.getByTestId('city-row-tokyo').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('city-card-name')).toHaveText('Tokyo');
    await expect(page.getByTestId('city-row-tokyo')).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('deliver-button').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('gift-count')).toHaveText('1');

    await page.getByTestId('pin-button').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('your-stops')).toContainText('Tokyo');
    expect(errors).toEqual([]);
  });

  test('small phone width 320 has no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoOverflow(page);
    await enterPreviewAt(page, PREVIEW_TARGET_ISO);
    await page.getByTestId('city-row-new-york').click();
    await expect(page.getByTestId('city-card-name')).toHaveText('New York');
    await expectNoOverflow(page);
  });
  test('axe accessibility scan: 0 violations on the main states', async ({ page }) => {
    await page.goto('./');
    await enterPreviewAt(page, PREVIEW_TARGET_ISO);
    await page.getByTestId('city-row-tokyo').click();
    await page.getByTestId('deliver-button').click();
    await page.getByTestId('wish-input').fill('A red bicycle and snow for the whole street.');
    await page.getByTestId('wish-save').click();
    await expect(page.getByTestId('wish-item')).toHaveCount(1);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const summary = results.violations.map((v) => `${v.id} (${v.nodes.length} nodes)`).join(', ');
    expect(summary).toBe('');
    expect(results.violations).toHaveLength(0);
    console.log(
      `axe: ${results.violations.length} violations, ${results.passes.length} passes, ${results.incomplete.length} incomplete, ${results.inapplicable.length} inapplicable`,
    );
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('gives a static alternative and keeps every control working', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('./');
    await expect(page.locator('.hero-snow')).toBeHidden();
    const animation = await page.locator('.hero-art').evaluate((el) => getComputedStyle(el).animationName);
    expect(animation).toBe('none');
    const scrollBehavior = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
    expect(scrollBehavior).toBe('auto');

    await enterPreviewAt(page, PREVIEW_TARGET_ISO);
    await page.getByTestId('city-row-tokyo').click();
    await page.getByTestId('deliver-button').click();
    await expect(page.getByTestId('gift-count')).toHaveText('1');
    await expect(page.locator('.gift-burst')).toHaveCount(0);
    await expect(page.getByTestId('now-title')).toContainText('Tokyo');
    expect(errors).toEqual([]);
  });
});
