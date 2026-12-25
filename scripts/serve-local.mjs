// Local launcher for SANTA TRACKER. Serves the built dist folder on this PC
// and on home Wi-Fi, with no GitHub login and no internet needed.
// Usage: node scripts/serve-local.mjs [--port 8080] [--host 0.0.0.0] [--no-open]
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(HERE, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
};

/** Reads the base path from the built index.html, for example /SANTA-TRACKER/ or /. */
export function detectBase(html) {
  const match = html.match(/(?:href|src)="(\/[^"]*?)\/?assets\//);
  if (match) {
    const base = match[1].endsWith('/') ? match[1] : `${match[1]}/`;
    return base.startsWith('/') ? base : `/${base}`;
  }
  return '/';
}

function lanAddresses() {
  const found = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list ?? []) {
      if (item.internal || item.family !== 'IPv4' || item.address.startsWith('169.254.')) continue;
      found.push(item.address);
    }
  }
  const score = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
  return [...new Set(found)].sort((a, b) => score(a) - score(b));
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // The links are printed, so the browser step is a convenience only.
  }
}

export async function startServer({
  port = Number(process.env.SANTA_PORT) || 8080,
  host = process.env.SANTA_HOST || '0.0.0.0',
  root = path.join(PROJECT_ROOT, 'dist'),
  open = !(process.env.SANTA_NO_OPEN === '1'),
  log = console.log,
} = {}) {
  const indexPath = path.join(root, 'index.html');
  let indexHtml;
  try {
    indexHtml = await fs.readFile(indexPath, 'utf8');
  } catch {
    throw new Error(`No built site found in ${root}. Run "npm install" once, then "npm run build" once, then start again.`);
  }
  const base = detectBase(indexHtml);

  const send = (res, status, headers, body, method) => {
    res.writeHead(status, headers);
    if (method === 'HEAD') res.end();
    else res.end(body);
  };
  const notFound = (res, method) =>
    send(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not found', method);

  const server = http.createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    try {
      if (method !== 'GET' && method !== 'HEAD') {
        send(res, 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }, 'Method not allowed', method);
        return;
      }
      const url = new URL(req.url ?? '/', 'http://localhost');
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        notFound(res, method);
        return;
      }
      if (base !== '/' && (pathname === '/' || pathname === base.slice(0, -1))) {
        send(res, 302, { Location: base }, '', method);
        return;
      }
      if (!pathname.startsWith(base)) {
        notFound(res, method);
        return;
      }
      let rel = pathname.slice(base.length);
      if (rel === '' || rel.endsWith('/')) rel += 'index.html';
      const filePath = path.resolve(root, rel);
      const inside = path.relative(root, filePath);
      if (inside.startsWith('..') || path.isAbsolute(inside)) {
        notFound(res, method);
        return;
      }
      let data;
      try {
        data = await fs.readFile(filePath);
      } catch {
        notFound(res, method);
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const headers = {
        'Content-Type': MIME[ext] ?? 'application/octet-stream',
        'Content-Length': String(data.length),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      };
      send(res, 200, headers, data, method);
    } catch {
      send(res, 500, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Server error', method);
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', (error) => {
      reject(
        error.code === 'EADDRINUSE'
          ? new Error(`Port ${port} is already in use. Close the other SANTA TRACKER window or pick another port with --port 8090.`)
          : error,
      );
    });
    server.listen(port, host, resolve);
  });

  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  const localUrl = `http://localhost:${actualPort}${base}`;
  const lan = lanAddresses();
  const lanUrls = lan.map((ip) => `http://${ip}:${actualPort}${base}`);

  log('');
  log('  SANTA TRACKER is ready.');
  log('');
  log(`  On this PC:      ${localUrl}`);
  if (lanUrls.length > 0) {
    for (const [index, link] of lanUrls.entries()) {
      log(`  ${index === 0 ? 'On home Wi-Fi:  ' : '                 '}${link}`);
    }
    log('');
    log('  Open the home Wi-Fi link on a tablet or phone connected to the same Wi-Fi.');
  } else {
    log('  No home Wi-Fi address was found. This PC can still open the link above.');
  }
  log('');
  log('  Keep this window open while the show runs. Press Ctrl+C or close it to stop.');
  log('');

  if (open) openBrowser(localUrl);

  const close = () =>
    new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections?.();
    });

  return { server, port: actualPort, base, root, localUrl, lanUrls, close };
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--no-open') options.open = false;
    else if (arg === '--port' || arg.startsWith('--port=')) {
      const value = arg.includes('=') ? arg.split('=')[1] : args[++i];
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
        console.error(`Bad port: ${value ?? '(missing)'}. Try --port 8080.`);
        process.exit(1);
      }
      options.port = parsed;
    } else if (arg === '--host' || arg.startsWith('--host=')) {
      options.host = arg.includes('=') ? arg.split('=')[1] : args[++i];
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/serve-local.mjs [--port 8080] [--host 0.0.0.0] [--no-open]');
      process.exit(0);
    }
  }
  let handle;
  try {
    handle = await startServer(options);
  } catch (error) {
    console.error('');
    console.error(`  ${error.message}`);
    console.error('');
    process.exit(1);
  }
  const stop = async () => {
    await handle.close();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
