// Real GPU probe: opens the built site in headless Chromium with the D3D11
// ANGLE backend and measures requestAnimationFrame timing of the running show.
// Usage: node scripts/gpu-probe.cjs
const { chromium } = require('@playwright/test');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4173/santa-tracker/', { waitUntil: 'load' });
  await page.waitForSelector('.hero-stage.is-ready', { timeout: 30000 });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    let renderer = 'none';
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    }
    return { renderer };
  });
  const frames = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const times = [];
        let last = performance.now();
        const start = last;
        function tick(now) {
          times.push(now - last);
          last = now;
          if (now - start < 5000) {
            requestAnimationFrame(tick);
            return;
          }
          const sorted = [...times].sort((a, b) => a - b);
          resolve({
            count: times.length,
            avg: Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(2)),
            p95: Number((sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(2)),
            max: Number((sorted[sorted.length - 1] ?? 0).toFixed(2)),
          });
        }
        requestAnimationFrame(tick);
      }),
  );
  const state = await page.getByTestId('show-state').textContent();
  const count = await page.getByTestId('present-count').textContent();
  const software = /swiftshader|llvmpipe|software/i.test(info.renderer);
  console.log(`GPU probe renderer: ${info.renderer} (${software ? 'SOFTWARE' : 'GPU path'})`);
  console.log(`frames ${frames.count} over 5 s, avg ${frames.avg} ms, p95 ${frames.p95} ms, max ${frames.max} ms (~${(1000 / frames.avg).toFixed(1)} fps)`);
  console.log(`show state after probe: ${state}, presents dropped: ${count}`);
  console.log(`page errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  await browser.close();
  if (software) process.exitCode = 2;
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
