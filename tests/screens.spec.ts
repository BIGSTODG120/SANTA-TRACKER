import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const OUT = 'docs/screens';
const PREVIEW_TARGET_ISO = '2026-12-24T20:00:00.000Z';
const JPEG = { type: 'jpeg' as const, quality: 80 };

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
  await page.waitForTimeout(350);
}

test('capture screenshots for the repo', async ({ page }, testInfo) => {
  const prefix = testInfo.project.name.startsWith('mobile') ? 'mobile' : 'desktop';
  await page.goto('./');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${prefix}-01-hero.jpg`, ...JPEG });

  await goToSection(page, 'tracker');
  await page.getByTestId('preview-start').click();
  await expect(page.getByTestId('preview-banner')).toBeVisible();
  const slider = page.getByTestId('preview-slider');
  await slider.fill(String(new Date(PREVIEW_TARGET_ISO).getTime()));
  await page.getByTestId('city-row-tokyo').click();
  await page.getByTestId('deliver-button').click();
  await expect(page.getByTestId('gift-count')).toHaveText('1');
  await page.waitForTimeout(500);
  await goToSection(page, 'tracker');
  await page.screenshot({ path: `${OUT}/${prefix}-02-tracker.jpg`, ...JPEG });

  await goToSection(page, 'route');
  await page.screenshot({ path: `${OUT}/${prefix}-03-route.jpg`, ...JPEG });

  await goToSection(page, 'wish');
  await page.getByTestId('wish-input').fill('A red bicycle and snow for the whole street.');
  await page.getByTestId('wish-save').click();
  await expect(page.getByTestId('wish-item')).toHaveCount(1);
  await goToSection(page, 'wish');
  await page.screenshot({ path: `${OUT}/${prefix}-04-wish.jpg`, ...JPEG });

  await goToSection(page, 'how');
  await page.screenshot({ path: `${OUT}/${prefix}-05-how.jpg`, ...JPEG });

  await page.getByTestId('preview-exit').click({ force: true }).catch(() => undefined);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${prefix}-06-full.jpg`, fullPage: true, ...JPEG });
});

test.describe('reduced motion screenshot', () => {
  test.use({ reducedMotion: 'reduce' });

  test('capture the static alternative', async ({ page }, testInfo) => {
    const prefix = testInfo.project.name.startsWith('mobile') ? 'mobile' : 'desktop';
    await page.goto('./');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${prefix}-07-reduced-motion.jpg`, ...JPEG });
  });
});
