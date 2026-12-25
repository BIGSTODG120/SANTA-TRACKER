// Live Pages check with a real GPU. Opens the live URL in Chromium with the
// D3D11 ANGLE backend, checks the page with no clicks, checks the phone first
// screen at 390 and 320 wide, and saves live screenshots into docs/screens.
// Usage: node scripts/check-live.mjs [url]
/* global document */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(HERE, '..');
const SHOTS = process.env.LIVE_SHOTS || path.join(PROJECT_ROOT, 'docs', 'screens');
const LIVE_URL = process.argv[2] || process.env.LIVE_URL || 'https://bigstodg120.github.io/SANTA-TRACKER/';
const JPEG = { type: 'jpeg', quality: 82 };

const problems = [];
const check = (ok, label) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) problems.push(label);
};

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});

function watch(page, bag) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') bag.console.push(msg.text());
  });
  page.on('pageerror', (error) => bag.console.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => bag.failed.push(`${request.method()} ${request.url()} ${request.failure()?.errorText ?? ''}`));
  page.on('response', (response) => {
    if (response.status() >= 400) bag.failed.push(`HTTP ${response.status()} ${response.url()}`);
  });
}

const count = async (page) => {
  const text = (await page.getByTestId('present-count').textContent()) ?? '0';
  return Number(text.replace(/[^0-9]/g, '')) || 0;
};

try {
  await fs.mkdir(SHOTS, { recursive: true });

  // Desktop.
  const desktopBag = { console: [], failed: [] };
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  watch(desktop, desktopBag);
  const response = await desktop.goto(LIVE_URL, { waitUntil: 'load', timeout: 60_000 });
  check(response?.status() === 200, `HTTP 200 on ${LIVE_URL} (got ${response?.status()})`);
  const robots = (await desktop.locator('meta[name="robots"]').getAttribute('content')) ?? '';
  check(robots.includes('noindex') && robots.includes('nofollow'), `robots meta is noindex, nofollow (got "${robots}")`);
  await desktop.waitForSelector('.hero-stage.is-ready', { timeout: 40_000 });
  check((await desktop.locator('.hero-stage').getAttribute('class'))?.includes('is-ready') === true, '3D stage is ready');
  const poster = await desktop.getByTestId('hero-poster').evaluate((img) => ({
    done: img.complete,
    width: img.naturalWidth,
    height: img.naturalHeight,
  }));
  check(poster.done && poster.width > 0, `hero cover loaded (${poster.width}x${poster.height})`);
  const frames0 = Number((await desktop.getByTestId('scene3d').getAttribute('data-frames')) ?? '0');
  await desktop.waitForTimeout(1500);
  const frames1 = Number((await desktop.getByTestId('scene3d').getAttribute('data-frames')) ?? '0');
  check(frames0 > 3 && frames1 > frames0, `3D canvas draws (frames ${frames0} -> ${frames1})`);
  const first = await count(desktop);
  let climbed = false;
  for (let i = 0; i < 24 && !climbed; i += 1) {
    await desktop.waitForTimeout(500);
    climbed = (await count(desktop)) > first;
  }
  const after = await count(desktop);
  check(climbed, `gift counter climbs with no clicks (${first} -> ${after})`);
  const renderer = await desktop.evaluate(() => {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return 'none';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  });
  console.log(`info WebGL renderer: ${renderer}`);
  check(desktopBag.console.length === 0, `0 console errors (got ${desktopBag.console.length})`);
  check(desktopBag.failed.length === 0, `0 failed requests (got ${desktopBag.failed.length})`);
  for (const line of [...desktopBag.console, ...desktopBag.failed]) console.log(`     ${line}`);
  await desktop.waitForTimeout(500);
  await desktop.screenshot({ path: path.join(SHOTS, 'live-desktop-show.jpg'), ...JPEG });
  console.log(`shot live-desktop-show.jpg`);
  await desktop.close();

  // Phone.
  for (const size of [
    { width: 390, height: 844, name: 'live-phone-390-first-screen.jpg' },
    { width: 320, height: 568, name: 'live-phone-320-first-screen.jpg' },
  ]) {
    const bag = { console: [], failed: [] };
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    const phone = await context.newPage();
    watch(phone, bag);
    const phoneResponse = await phone.goto(LIVE_URL, { waitUntil: 'load', timeout: 60_000 });
    check(phoneResponse?.status() === 200, `phone ${size.width}: HTTP 200`);
    await phone.waitForSelector('.hero-stage.is-ready', { timeout: 40_000 });
    const inside = async (testId) => {
      const box = await phone.getByTestId(testId).boundingBox();
      if (!box) return false;
      const ok =
        box.x >= -1 && box.y >= -1 && box.x + box.width <= size.width + 1 && box.y + box.height <= size.height + 1;
      if (!ok) console.log(`     ${testId} out of viewport: ${JSON.stringify(box)}`);
      return ok;
    };
    for (const testId of [
      'sound-toggle',
      'route-world',
      'show-city',
      'present-count',
      'hero-scene',
      'play-toggle',
      'make-snow',
      'drop-present',
    ]) {
      check(await inside(testId), `phone ${size.width}: ${testId} inside the first screen`);
    }
    const phoneFirst = await count(phone);
    await phone.waitForTimeout(1200);
    check((await count(phone)) > phoneFirst, `phone ${size.width}: counter climbs (${phoneFirst} -> ${await count(phone)})`);
    check(bag.console.length === 0, `phone ${size.width}: 0 console errors (got ${bag.console.length})`);
    check(bag.failed.length === 0, `phone ${size.width}: 0 failed requests (got ${bag.failed.length})`);
    for (const line of [...bag.console, ...bag.failed]) console.log(`     ${line}`);
    await phone.screenshot({ path: path.join(SHOTS, size.name), ...JPEG });
    console.log(`shot ${size.name}`);
    await context.close();
  }
} catch (error) {
  console.error(`Live check error: ${error.message}`);
  problems.push(error.message);
} finally {
  await browser.close();
}

if (problems.length > 0) {
  console.error(`\nLive check FAILED with ${problems.length} problem(s).`);
  process.exit(1);
}
console.log('\nLive check PASS.');
