#!/usr/bin/env node
/**
 * Builds the compact, versioned data files shipped with the app.
 *
 * Input (raw, not shipped):
 * - data/geonames/cities15000.txt, admin1CodesASCII.txt, countryInfo.txt
 * - data/stars/bsc5-short.json
 *
 * Output (shipped):
 * - src/data/cities.index.json  every city over 50,000 people, plus the Top 40
 *   route (largest city in each UTC offset, then the largest remaining cities)
 * - src/data/stars.json         bright stars from the Yale Bright Star
 *   Catalogue (magnitude 4.5 and brighter) with real RA and Dec
 *
 * Run: npm run data:build
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');
const MIN_POPULATION = 50_000;
const ROUTE_SIZE = 40;
const REFERENCE_INSTANT = new Date('2026-12-24T12:00:00Z');

const admin1 = new Map();
for (const line of read('data/geonames/admin1CodesASCII.txt').split('\n')) {
  if (!line.trim()) continue;
  const [key, name] = line.split('\t');
  if (key && name) admin1.set(key, name);
}

const countries = new Map();
for (const line of read('data/geonames/countryInfo.txt').split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const f = line.split('\t');
  if (f[0] && f[4]) countries.set(f[0], f[4]);
}

function slugify(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

const offsetCache = new Map();
function decemberOffsetMinutes(timeZone) {
  if (offsetCache.has(timeZone)) return offsetCache.get(timeZone);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(REFERENCE_INSTANT);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  const minutes = Math.round((asUtc - Math.floor(REFERENCE_INSTANT.getTime() / 60000) * 60000) / 60000);
  offsetCache.set(timeZone, minutes);
  return minutes;
}

const usedSlugs = new Set();
const rows = [];
for (const line of read('data/geonames/cities15000.txt').split('\n')) {
  if (!line.trim()) continue;
  const f = line.split('\t');
  const id = Number(f[0]);
  const name = f[1];
  const ascii = f[2] || name;
  const lat = Number(f[4]);
  const lon = Number(f[5]);
  const cc = f[8];
  const admin1Code = f[10];
  const population = Number(f[14]) || 0;
  const timeZone = f[17];
  if (!id || !name || !cc || !timeZone || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  if (f[7] !== 'PPL' && !f[7]?.startsWith('PPL')) continue;
  if (population < MIN_POPULATION) continue;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone });
  } catch {
    continue;
  }
  const stateName = admin1.get(`${cc}.${admin1Code}`) || admin1Code || '';
  let slug = `${slugify(ascii)}-${cc.toLowerCase()}`;
  if (usedSlugs.has(slug)) slug = `${slug}-${id}`;
  usedSlugs.add(slug);
  rows.push({
    id,
    name,
    ascii,
    cc,
    admin1: stateName,
    lat: Number(lat.toFixed(4)),
    lon: Number(lon.toFixed(4)),
    tz: timeZone,
    pop: population,
    slug,
    offset: decemberOffsetMinutes(timeZone),
  });
}

rows.sort((a, b) => b.pop - a.pop || a.id - b.id);

// Top 40 route: the largest city in every UTC offset present in December,
// then the largest remaining cities, ordered east to west.
const byOffset = new Map();
for (const row of rows) {
  if (!byOffset.has(row.offset)) byOffset.set(row.offset, row);
}
const chosen = new Map();
for (const row of byOffset.values()) chosen.set(row.id, row);
for (const row of rows) {
  if (chosen.size >= ROUTE_SIZE) break;
  chosen.set(row.id, row);
}
const top40 = [...chosen.values()]
  .sort((a, b) => b.offset - a.offset || b.lon - a.lon || b.pop - a.pop)
  .slice(0, ROUTE_SIZE)
  .map((row) => row.slug);

const usedCountries = {};
for (const row of rows) usedCountries[row.cc] = countries.get(row.cc) || row.cc;

const index = {
  source: 'GeoNames cities15000',
  license: 'CC BY 4.0',
  url: 'https://www.geonames.org/',
  builtFrom: 'cities15000.txt, admin1CodesASCII.txt, countryInfo.txt',
  minPopulation: MIN_POPULATION,
  count: rows.length,
  offsetTable: 'December UTC offset of each city time zone at 2026-12-24T12:00:00Z',
  countries: usedCountries,
  top40,
  cities: rows.map((r) => [r.id, r.name, r.ascii, r.cc, r.admin1, r.lat, r.lon, r.tz, r.pop, r.slug]),
};
writeFileSync(path.join(root, 'src/data/cities.index.json'), JSON.stringify(index));
const indexBytes = JSON.stringify(index).length;

// Bright stars: magnitude 4.5 and brighter from the Yale Bright Star Catalogue.
function parseRa(text) {
  const m = /(\d+)h\s*(\d+)m\s*([\d.]+)s/.exec(text || '');
  if (!m) return null;
  return (Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600) * 15;
}
function parseDec(text) {
  const m = /([+-])\s*(\d+)[°\u00b0]\s*(\d+)[′']\s*([\d.]+)[″"]/.exec(text || '');
  if (!m) return null;
  const value = Number(m[2]) + Number(m[3]) / 60 + Number(m[4]) / 3600;
  return m[1] === '-' ? -value : value;
}
const rawStars = JSON.parse(read('data/stars/bsc5-short.json'));
const starRows = [];
for (const star of rawStars) {
  const mag = Number(star.V);
  const ra = parseRa(star.RA);
  const dec = parseDec(star.Dec);
  if (!Number.isFinite(mag) || ra === null || dec === null) continue;
  if (mag > 4.5) continue;
  starRows.push([Number(star.HR), Number(ra.toFixed(4)), Number(dec.toFixed(4)), Number(mag.toFixed(2)), star.C || '', star.N || '']);
}
starRows.sort((a, b) => a[3] - b[3] || a[0] - b[0]);
const stars = {
  source: 'Yale Bright Star Catalogue, 5th Revised Edition (Hoffleit and Warren, 1991)',
  license: 'Public domain',
  limitMagnitude: 4.5,
  count: starRows.length,
  stars: starRows,
};
writeFileSync(path.join(root, 'src/data/stars.json'), JSON.stringify(stars));

const offsets = [...new Set(rows.map((r) => r.offset))].sort((a, b) => b - a);
console.log(`cities: ${rows.length} over ${MIN_POPULATION} people, ${usedCountries && Object.keys(usedCountries).length} countries, ${offsets.length} UTC offsets in December`);
console.log(`index: ${(indexBytes / 1024).toFixed(0)} kB raw, top40: ${top40.length} cities (${top40[0]} .. ${top40[top40.length - 1]})`);
console.log(`stars: ${starRows.length} at magnitude 4.5 and brighter, ${new Set(starRows.map((s) => s[4])).size} constellations`);
console.log('top40:', chosen.size, [...chosen.values()].sort((a, b) => b.offset - a.offset || b.lon - a.lon || b.pop - a.pop).map((r) => `${r.ascii} (${r.cc}, ${r.offset / 60 >= 0 ? '+' : ''}${r.offset / 60})`).join(', '));
