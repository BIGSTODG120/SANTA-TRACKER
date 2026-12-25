#!/usr/bin/env node
/**
 * Downloads the raw open data used to build the compact city index and star
 * catalogue. Raw files land in data/ and are NOT shipped in the bundle.
 *
 * Sources:
 * - GeoNames cities15000, admin1 codes and country info: CC BY 4.0
 *   https://www.geonames.org/
 * - Yale Bright Star Catalogue, 5th Revised Edition (public domain) as a JSON
 *   mirror: https://github.com/brettonw/YaleBrightStarCatalog
 */
import { createWriteStream, existsSync, mkdirSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const geo = path.join(root, 'data', 'geonames');
const stars = path.join(root, 'data', 'stars');
mkdirSync(geo, { recursive: true });
mkdirSync(stars, { recursive: true });

const files = [
  ['https://download.geonames.org/export/dump/cities15000.zip', path.join(geo, 'cities15000.zip')],
  ['https://download.geonames.org/export/dump/admin1CodesASCII.txt', path.join(geo, 'admin1CodesASCII.txt')],
  ['https://download.geonames.org/export/dump/countryInfo.txt', path.join(geo, 'countryInfo.txt')],
  ['https://download.geonames.org/export/dump/readme.txt', path.join(geo, 'readme.txt')],
  ['https://raw.githubusercontent.com/brettonw/YaleBrightStarCatalog/master/bsc5-short.json', path.join(stars, 'bsc5-short.json')],
];

for (const [url, dest] of files) {
  if (existsSync(dest) && !process.argv.includes('--force')) {
    console.log('have', path.relative(root, dest));
    continue;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  await pipeline(res.body, createWriteStream(dest));
  console.log('saved', path.relative(root, dest), res.headers.get('content-length') ?? '');
}

const txt = path.join(geo, 'cities15000.txt');
if (!existsSync(txt)) {
  execFileSync('unzip', ['-o', '-q', path.join(geo, 'cities15000.zip'), '-d', geo], { stdio: 'inherit' });
  console.log('unzipped cities15000.txt');
}
