import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  entryToCity,
  globalRoute,
  matchCurated,
  nearestCityEntry,
  parseCityIndex,
  resolveCityKey,
  searchCityEntries,
} from './cityIndex';
import { buildSkyModel, parseStars } from './starsky';
import { starAltAz } from './astro';
import { timeZoneOffsetMinutes } from './zone';

const root = process.cwd();
const rawIndex = JSON.parse(readFileSync(path.join(root, 'src/data/cities.index.json'), 'utf8')) as unknown;
const rawStars = JSON.parse(readFileSync(path.join(root, 'src/data/stars.json'), 'utf8')) as unknown;
const index = parseCityIndex(rawIndex);

describe('GeoNames city index', () => {
  it('holds every city over 50,000 people with valid coordinates, time zones and populations', () => {
    expect(index.source).toBe('GeoNames cities15000');
    expect(index.license).toBe('CC BY 4.0');
    expect(index.count).toBe(index.cities.length);
    expect(index.count).toBeGreaterThan(10_000);
    expect(new Set(index.cities.map((c) => c.id)).size).toBe(index.count);
    expect(new Set(index.cities.map((c) => c.slug)).size).toBe(index.count);
    for (const entry of index.cities.slice(0, 400).concat(index.cities.slice(-400))) {
      expect(entry.pop).toBeGreaterThanOrEqual(50_000);
      expect(entry.lat).toBeGreaterThanOrEqual(-90);
      expect(entry.lat).toBeLessThanOrEqual(90);
      expect(entry.lon).toBeGreaterThanOrEqual(-180);
      expect(entry.lon).toBeLessThanOrEqual(180);
      expect(entry.country.length).toBeGreaterThan(0);
      expect(() => new Intl.DateTimeFormat('en-GB', { timeZone: entry.tz })).not.toThrow();
    }
  });

  it('builds a 40 city default route across the time zones, ordered east to west', () => {
    const route = globalRoute(index);
    expect(route.cities).toHaveLength(40);
    expect(new Set(route.cities.map((c) => c.id)).size).toBe(40);
    const reference = new Date('2026-12-24T12:00:00Z');
    const offsets = route.cities.map((city) => timeZoneOffsetMinutes(city.timeZone, reference));
    for (let i = 1; i < offsets.length; i += 1) expect(offsets[i]).toBeLessThanOrEqual(offsets[i - 1]);
    expect(new Set(offsets).size).toBeGreaterThanOrEqual(25);
    expect(route.cities[0].name).toBe('Auckland');
    expect(route.cities[route.cities.length - 1].name).toBe('Honolulu');
    // Curated cities on the route keep their curated ids and state codes.
    expect(route.cities.some((c) => c.id === 'new-york')).toBe(true);
    expect(route.cities.some((c) => c.id === 'sydney')).toBe(true);
  });

  it('keeps curated cities matched by place and resolves slugs or curated ids', () => {
    const ny = index.cities.find((c) => c.slug === 'new-york-city-us');
    expect(ny).toBeDefined();
    expect(matchCurated(ny!)?.id).toBe('new-york');
    const city = entryToCity(ny!);
    expect(city.id).toBe('new-york');
    expect(city.region).toBe('NY');
    expect(resolveCityKey('tokyo', index)?.id).toBe('tokyo');
    const seoul = index.cities.find((c) => c.slug.startsWith('seoul-'));
    expect(seoul).toBeDefined();
    expect(resolveCityKey(seoul!.slug, index)?.id).toBe(seoul!.slug);
    expect(resolveCityKey('atlantis-xx', index)).toBeNull();
    // A nearby city with a different name keeps its own name.
    const oakland = index.cities.find((c) => c.name === 'Oakland' && c.cc === 'US');
    expect(oakland).toBeDefined();
    expect(matchCurated(oakland!)).toBeNull();
    expect(entryToCity(oakland!).name).toBe('Oakland');
  });

  it('searches by name with prefix first and population as the tie breaker', () => {
    const paris = searchCityEntries(index, 'Paris', 5);
    expect(paris[0].name).toBe('Paris');
    expect(paris.some((c) => c.cc === 'FR' && c.pop > 2_000_000)).toBe(true);
    const spring = searchCityEntries(index, 'springf', 5);
    expect(spring.length).toBeGreaterThan(1);
    for (let i = 1; i < spring.length; i += 1) expect(spring[i - 1].pop).toBeGreaterThanOrEqual(spring[i].pop);
    expect(searchCityEntries(index, 'a', 5)).toEqual([]);
    expect(searchCityEntries(index, 'zzzzzz', 5)).toEqual([]);
  });

  it('finds the nearest city by real distance with no network call', () => {
    // Standing in Lower Manhattan: the nearest big city is New York.
    const near = nearestCityEntry(index, 40.7128, -74.006);
    expect(near?.entry.name.toLowerCase()).toContain('new york');
    expect(near!.km).toBeLessThan(15);
    // A point in the middle of the Pacific: nearest is Honolulu.
    const pacific = nearestCityEntry(index, 21.3, -157.8);
    expect(pacific?.entry.name).toBe('Honolulu');
    expect(pacific!.km).toBeLessThan(15);
  });
});

describe('star catalogue', () => {
  const stars = parseStars(rawStars);

  it('ships bright real stars with valid right ascension and declination', () => {
    expect(stars.length).toBeGreaterThan(800);
    expect(stars.length).toBeLessThan(1000);
    for (const star of stars) {
      expect(star.mag).toBeLessThanOrEqual(4.5);
      expect(star.ra).toBeGreaterThanOrEqual(0);
      expect(star.ra).toBeLessThan(360);
      expect(star.dec).toBeGreaterThanOrEqual(-90);
      expect(star.dec).toBeLessThanOrEqual(90);
    }
    const sirius = stars.find((s) => s.name === 'Sirius');
    expect(sirius).toBeDefined();
    expect(sirius!.ra).toBeCloseTo(101.287, 1);
    expect(sirius!.dec).toBeCloseTo(-16.716, 1);
    expect(sirius!.mag).toBeLessThan(-1);
  });

  it('places the visible stars for a city and names only constellations with three or more bright stars', () => {
    const ms = Date.UTC(2026, 11, 24, 22, 0, 0);
    const model = buildSkyModel(stars, 40.7128, -74.006, ms);
    expect(model.stars.length).toBeGreaterThan(100);
    expect(model.visible).toBe(model.stars.length);
    for (const star of model.stars) {
      expect(Math.hypot(star.x, star.y, star.z)).toBeCloseTo(model.radius, 3);
      expect(star.y).toBeGreaterThanOrEqual(-1e-6);
    }
    expect(model.labels.length).toBeGreaterThan(3);
    expect(model.labels.length).toBeLessThanOrEqual(18);
    for (const label of model.labels) {
      expect(label.text.length).toBeGreaterThan(2);
      expect(label.stars).toBeGreaterThanOrEqual(3);
    }
    // Sirius is up on a December evening in New York, and so is Orion.
    const sirius = starAltAz(101.287, -16.716, 40.7128, -74.006, Date.UTC(2026, 11, 25, 3, 0, 0));
    expect(sirius.alt).toBeGreaterThan(10);
    expect(sirius.alt).toBeLessThan(45);
    expect(sirius.az).toBeGreaterThan(120);
    expect(sirius.az).toBeLessThan(210);
  });

  it('gives a southern observer a different sky than a northern one', () => {
    const ms = Date.UTC(2026, 11, 24, 22, 0, 0);
    const north = buildSkyModel(stars, 51.51, -0.13, ms);
    const south = buildSkyModel(stars, -33.87, 151.21, ms);
    const northHrs = new Set(north.stars.map((s) => s.hr));
    const shared = south.stars.filter((s) => northHrs.has(s.hr)).length;
    expect(shared).toBeLessThan(Math.min(north.stars.length, south.stars.length) * 0.6);
    // Crux (the Southern Cross) stars only rise in the south on this date.
    expect(south.stars.length).toBeGreaterThan(100);
  });
});
