/**
 * Pure data helpers for the Leaflet road map. No Leaflet import here, so the
 * unit tests run in plain Node.
 */
import { ROUTE, type City } from '../data/cities';
import { statusLabel, type CityState, type Overview } from './tracker';
import { formatClock } from './format';

export type LatLngTuple = [number, number];

export interface MapPin {
  id: string;
  name: string;
  country: string;
  region?: string;
  /** 1 based stop number on the active route. */
  stop: number;
  total: number;
  position: LatLngTuple;
  status: string;
  statusLabel: string;
  localClock: string;
  popupTitle: string;
  popupText: string;
}

/** Leaflet order is latitude first, longitude second. */
export function cityToLatLng(city: City): LatLngTuple {
  return [city.lat, city.lon];
}

export function routePolyline(cities: readonly City[] = ROUTE): LatLngTuple[] {
  return cities.map(cityToLatLng);
}

export function buildPins(overview: Overview): MapPin[] {
  return overview.states.map((state, index) => pinFor(state, overview, index + 1));
}

export function pinFor(state: CityState, overview: Overview, stop = 1): MapPin {
  const { city } = state;
  const label = statusLabel(state.status, overview.season.inSeason);
  const clock = formatClock(overview.now, city.timeZone);
  const place = [city.name, city.region, city.country].filter(Boolean).join(', ');
  return {
    id: city.id,
    name: city.name,
    country: city.country,
    region: city.region,
    stop,
    total: overview.totalCount,
    position: cityToLatLng(city),
    status: overview.season.inSeason ? state.status : 'rest',
    statusLabel: label,
    localClock: clock,
    popupTitle: place,
    popupText: `Stop ${stop} of ${overview.totalCount}. ${label}. Local time ${clock}.`,
  };
}

export interface SearchResult {
  lat: number;
  lon: number;
  name: string;
}

/** Nominatim returns lat and lon as strings. Validate before use. */
export function parseNominatimResult(value: unknown): SearchResult | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const first = value[0] as Record<string, unknown> | undefined;
  if (!first) return null;
  const lat = Number(first.lat);
  const lon = Number(first.lon);
  const name = typeof first.display_name === 'string' ? first.display_name.slice(0, 160) : '';
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  if (!name) return null;
  return { lat, lon, name };
}

/** Tile sources used only while the road map panel is open. */
export const TILE_SOURCES = {
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  esri: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles © Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxZoom: 18,
  },
} as const;
