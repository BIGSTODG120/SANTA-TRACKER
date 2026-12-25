/**
 * The GeoNames city index, loaded as its own chunk only where it is needed
 * (the Top 40 route, city search and the directory). Data: GeoNames
 * cities15000, CC BY 4.0. See THIRD_PARTY_NOTICES.md.
 */
import { ROUTE, ROUTES, US_ROUTE, type City, type RouteInfo } from '../data/cities';
import { haversineKm } from './geo';
import { normalizeQuery } from './tracker';

export interface CityIndexEntry {
  id: number;
  name: string;
  ascii: string;
  cc: string;
  admin1: string;
  lat: number;
  lon: number;
  tz: string;
  pop: number;
  slug: string;
  country: string;
}

export interface CityIndex {
  source: string;
  license: string;
  count: number;
  countries: Record<string, string>;
  top40: string[];
  cities: CityIndexEntry[];
  bySlug: Map<string, CityIndexEntry>;
}

interface RawIndex {
  source?: string;
  license?: string;
  count?: number;
  countries?: Record<string, string>;
  top40?: string[];
  cities?: Array<[number, string, string, string, string, number, number, string, number, string]>;
}

export function parseCityIndex(raw: unknown): CityIndex {
  const data = (raw ?? {}) as RawIndex;
  const countries = data.countries ?? {};
  const cities: CityIndexEntry[] = [];
  for (const row of data.cities ?? []) {
    if (!Array.isArray(row) || row.length < 10) continue;
    const [id, name, ascii, cc, admin1, lat, lon, tz, pop, slug] = row;
    if (typeof id !== 'number' || typeof name !== 'string' || typeof slug !== 'string' || typeof tz !== 'string') continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(pop)) continue;
    cities.push({
      id,
      name,
      ascii: typeof ascii === 'string' && ascii ? ascii : name,
      cc: String(cc),
      admin1: typeof admin1 === 'string' ? admin1 : '',
      lat,
      lon,
      tz,
      pop,
      slug,
      country: countries[cc] ?? String(cc),
    });
  }
  const bySlug = new Map<string, CityIndexEntry>();
  for (const entry of cities) bySlug.set(entry.slug, entry);
  const top40 = Array.isArray(data.top40) ? data.top40.filter((slug): slug is string => typeof slug === 'string' && bySlug.has(slug)) : [];
  return {
    source: data.source ?? 'GeoNames cities15000',
    license: data.license ?? 'CC BY 4.0',
    count: cities.length,
    countries,
    top40,
    cities,
    bySlug,
  };
}

let cached: Promise<CityIndex> | null = null;

/** Load the compact city index chunk once. */
export function loadCityIndex(): Promise<CityIndex> {
  if (!cached) {
    cached = import('../data/cities.index.json').then((mod) => parseCityIndex(mod.default as unknown));
  }
  return cached;
}

const curated: readonly City[] = [...ROUTE, ...US_ROUTE];

/**
 * A curated route city with the same name at the same place (within 30 km and
 * the same country). Nearby cities with other names stay their own city, so
 * Oakland never becomes San Francisco.
 */
export function matchCurated(entry: CityIndexEntry): City | null {
  const entryNames = [normalizeQuery(entry.name), normalizeQuery(entry.ascii)];
  for (const city of curated) {
    if (city.country !== entry.country) continue;
    const curatedNames = [normalizeQuery(city.name), ...city.aliases.map((alias) => normalizeQuery(alias))];
    if (!entryNames.some((name) => curatedNames.includes(name))) continue;
    if (haversineKm({ lat: city.lat, lon: city.lon }, { lat: entry.lat, lon: entry.lon }) <= 30) return city;
  }
  return null;
}

/** Trackable city from an index row. Curated cities keep their curated id and name. */
export function entryToCity(entry: CityIndexEntry): City {
  const known = matchCurated(entry);
  if (known) return known;
  const aliases = entry.ascii.toLowerCase() === entry.name.toLowerCase() ? [] : [entry.ascii.toLowerCase()];
  return {
    id: entry.slug,
    name: entry.name,
    country: entry.country,
    ...(entry.admin1 ? { region: entry.admin1 } : {}),
    lat: entry.lat,
    lon: entry.lon,
    timeZone: entry.tz,
    aliases,
  };
}

const curatedById = new Map<string, City>(curated.map((city) => [city.id, city]));

export function curatedCityByKey(key: string): City | null {
  return curatedById.get(key) ?? null;
}

/** Resolve a curated id or an index slug to a trackable city. */
export function resolveCityKey(key: string, index: CityIndex | null): City | null {
  const known = curatedCityByKey(key);
  if (known) return known;
  if (!index) return null;
  const entry = index.bySlug.get(key);
  return entry ? entryToCity(entry) : null;
}

/** City object for a curated id or an index slug (used for shared links). */
export function cityForSlugOrId(slug: string, index: CityIndex | null): City | null {
  return resolveCityKey(slug, index);
}

/** The Top 40 worldwide route, built from the index in route order. */
export function globalRoute(index: CityIndex): RouteInfo {
  const cities: City[] = [];
  const seen = new Set<string>();
  for (const slug of index.top40) {
    const entry = index.bySlug.get(slug);
    if (!entry) continue;
    const city = entryToCity(entry);
    if (seen.has(city.id)) continue;
    seen.add(city.id);
    cities.push(city);
  }
  return { ...ROUTES.global, cities, version: `${index.source}` };
}

/** Ranked city search: prefix matches first, then word starts, then contains, by population. */
export function searchCityEntries(index: CityIndex, query: string, limit = 8): CityIndexEntry[] {
  const q = normalizeQuery(query);
  if (q.length < 2) return [];
  const ranked: Array<{ entry: CityIndexEntry; rank: number }> = [];
  for (const entry of index.cities) {
    const name = entry.name.toLowerCase();
    const ascii = entry.ascii.toLowerCase();
    const state = entry.admin1.toLowerCase();
    let rank = -1;
    if (name.startsWith(q) || ascii.startsWith(q)) rank = 0;
    else if (name.split(/[\s-]+/).some((word) => word.startsWith(q)) || ascii.split(/[\s-]+/).some((word) => word.startsWith(q))) rank = 1;
    else if (name.includes(q) || ascii.includes(q)) rank = 2;
    else if (state === q || `${name} ${state}`.includes(q)) rank = 3;
    if (rank >= 0) ranked.push({ entry, rank });
  }
  ranked.sort((a, b) => a.rank - b.rank || b.entry.pop - a.entry.pop);
  return ranked.slice(0, limit).map((item) => item.entry);
}

/** Nearest indexed city to a point, by real great-circle distance. */
export function nearestCityEntry(
  index: CityIndex,
  lat: number,
  lon: number,
): { entry: CityIndexEntry; km: number } | null {
  let best: { entry: CityIndexEntry; km: number } | null = null;
  for (const entry of index.cities) {
    const km = haversineKm({ lat, lon }, { lat: entry.lat, lon: entry.lon });
    if (!best || km < best.km) best = { entry, km };
  }
  return best;
}
