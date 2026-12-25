// Self test for the local launcher. Starts the same server on a free port,
// asks for the page and one built script, and checks the status codes.
// Usage: node scripts/check-local-server.mjs
import { startServer } from './serve-local.mjs';

const fail = (message) => {
  console.error(`Local launcher check FAIL: ${message}`);
  process.exitCode = 1;
};

let handle;
try {
  handle = await startServer({ port: 0, host: '127.0.0.1', open: false, log: () => {} });
  const origin = `http://127.0.0.1:${handle.port}`;
  const pageUrl = `${origin}${handle.base}`;

  const page = await fetch(pageUrl);
  const html = await page.text();
  if (page.status !== 200) throw new Error(`page at ${handle.base} returned HTTP ${page.status}`);
  if (!html.includes('SANTA TRACKER')) throw new Error('page did not contain the SANTA TRACKER title');
  if (!/name="robots" content="noindex/.test(html)) throw new Error('page did not contain the noindex robots meta');

  const assetMatch = html.match(/(?:src|href)="(\/[^"]+\.(?:js|css))"/);
  if (!assetMatch) throw new Error('page did not link a built script or style');
  const assetPath = assetMatch[1];
  const asset = await fetch(`${origin}${assetPath}`);
  const assetBody = await asset.arrayBuffer();
  if (asset.status !== 200) throw new Error(`asset ${assetPath} returned HTTP ${asset.status}`);
  if (assetBody.byteLength < 500) throw new Error(`asset ${assetPath} was too small (${assetBody.byteLength} bytes)`);

  const missing = await fetch(`${origin}${handle.base}no-such-page.html`);
  if (missing.status !== 404) throw new Error(`missing page returned HTTP ${missing.status} instead of 404`);

  const traversal = await fetch(`${origin}${handle.base}..%2f..%2fpackage.json`);
  if (traversal.status !== 404) throw new Error(`path traversal returned HTTP ${traversal.status} instead of 404`);

  if (handle.base !== '/') {
    const root = await fetch(`${origin}/`, { redirect: 'manual' });
    if (root.status !== 302 || root.headers.get('location') !== handle.base) {
      throw new Error(`root path returned HTTP ${root.status} with location ${root.headers.get('location')}`);
    }
  }

  if (!process.exitCode) {
    console.log(
      `Local launcher check PASS: ${pageUrl} returned 200 with the noindex robots meta, asset ${assetPath} returned 200 (${assetBody.byteLength} bytes), missing page 404.`,
    );
  }
} catch (error) {
  fail(error.message);
} finally {
  if (handle) await handle.close();
}
