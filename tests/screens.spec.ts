import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const OUT = 'docs/screens';
const JPEG = { type: 'jpeg' as const, quality: 82 };

mkdirSync(OUT, { recursive: true });

async function goToSection(page: Page, id: string, offset = 132) {
  await page.evaluate(
    ({ sectionId, top }) => {
      const node = document.getElementById(sectionId);
      if (!node) return;
      window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - top, behavior: 'instant' });
    },
    { sectionId: id, top: offset },
  );
}

async function waitForPhase(page: Page, phase: string, timeout = 12_000) {
  await expect
    .poll(async () => (await page.getByTestId('show-state').textContent()) ?? '', { timeout })
    .toContain(` ${phase} `);
}

test('capture the show screenshots for the repo', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const prefix = testInfo.project.name.startsWith('mobile') ? 'mobile' : 'desktop';
  await page.goto('./');
  await page.waitForSelector('.hero-stage.is-ready', { timeout: 25_000 });

  // Mid flight: the sleigh heading for the next city.
  await waitForPhase(page, 'drop').catch(() => undefined);
  await expect(page.getByTestId('show-state')).not.toHaveText('', { timeout: 5000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${prefix}-01-show.jpg`, ...JPEG });

  // Mid drop: presents falling on the town with the banner up.
  await page.getByTestId('for-input').fill('Mia');
  await waitForPhase(page, 'fly');
  await waitForPhase(page, 'drop');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${prefix}-02-drop.jpg`, ...JPEG });

  // Big controls in view, paused on a city.
  await page.getByTestId('play-toggle').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${prefix}-03-controls.jpg`, ...JPEG });

  // City card over the world.
  await page.getByTestId('city-row-tokyo').click();
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${OUT}/${prefix}-04-city.jpg`, ...JPEG });

  // Small see the city map card.
  await page.getByTestId('city-map-open').click();
  await page.waitForSelector('[data-testid="leaflet-map"]', { timeout: 15_000 });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${OUT}/${prefix}-05-map-card.jpg`, ...JPEG });
  await page.getByTestId('city-map-close').click();
  await page.getByRole('button', { name: 'Close city details' }).click();

  // Pick a city section.
  await goToSection(page, 'cities', 120);
  await page.getByTestId('add-city-input').fill('Reykjavik');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${prefix}-06-cities.jpg`, ...JPEG });

  // Letters section.
  await goToSection(page, 'wish', 120);
  await page.getByTestId('wish-input').fill('A red bicycle and snow for the whole street.');
  await page.getByTestId('wish-save').click();
  await expect(page.getByTestId('wish-item')).toHaveCount(1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${prefix}-07-letters.jpg`, ...JPEG });

  // Resume the show and take a full page shot.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTestId('play-toggle').click();
  await page.waitForTimeout(800);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(80);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${prefix}-08-full.jpg`, fullPage: true, ...JPEG });
});

test('capture the phone first screen at 390 and 320 wide', async ({ page }) => {
  test.setTimeout(120_000);
  for (const size of [
    { width: 390, height: 844, name: 'phone-390' },
    { width: 320, height: 568, name: 'phone-320' },
  ]) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto('./');
    await page.waitForSelector('.hero-stage.is-ready', { timeout: 25_000 });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/${size.name}-first-screen.jpg`, ...JPEG });
  }
});

test.describe('reduced motion screenshot', () => {
  test.use({ reducedMotion: 'reduce' });

  test('capture the calm still world', async ({ page }, testInfo) => {
    const prefix = testInfo.project.name.startsWith('mobile') ? 'mobile' : 'desktop';
    await page.goto('./');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/${prefix}-09-reduced-motion.jpg`, ...JPEG });
  });
});
