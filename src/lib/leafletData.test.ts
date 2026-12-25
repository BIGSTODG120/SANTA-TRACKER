import { describe, expect, it } from 'vitest';
import { ROUTE, US_ROUTE } from '../data/cities';
import { getOverview } from './tracker';
import {
  TILE_SOURCES,
  buildPins,
  cityToLatLng,
  parseNominatimResult,
  routePolyline,
} from './leafletData';

// December 24, 20:00 UTC: inside the season window.
const IN_SEASON = new Date('2026-12-24T20:00:00.000Z');
const OFF_SEASON = new Date('2026-07-01T12:00:00.000Z');

describe('map coordinates', () => {
  it('uses Leaflet order: latitude first, longitude second', () => {
    const tokyo = ROUTE.find((city) => city.id === 'tokyo');
    expect(tokyo).toBeDefined();
    expect(cityToLatLng(tokyo!)).toEqual([35.68, 139.65]);
  });

  it('builds the route polyline in route order with every city', () => {
    const line = routePolyline();
    expect(line).toHaveLength(ROUTE.length);
    expect(line[0]).toEqual([90, 0]);
    expect(line[line.length - 1]).toEqual([21.31, -157.86]);
  });

  it('accepts a custom city list', () => {
    expect(routePolyline(ROUTE.slice(0, 2))).toEqual([
      [90, 0],
      [-36.85, 174.76],
    ]);
  });
});

describe('tile sources', () => {
  it('uses OpenStreetMap for streets and Esri World Imagery for satellite', () => {
    expect(TILE_SOURCES.osm.url).toContain('tile.openstreetmap.org');
    expect(TILE_SOURCES.osm.attribution).toContain('OpenStreetMap');
    expect(TILE_SOURCES.esri.url).toContain('server.arcgisonline.com');
    expect(TILE_SOURCES.esri.url).toContain('World_Imagery');
    expect(TILE_SOURCES.esri.attribution).toContain('Esri');
  });
});

describe('parseNominatimResult', () => {
  it('reads the first result and rounds nothing away', () => {
    const result = parseNominatimResult([
      { lat: '48.8588897', lon: '2.3200410', display_name: 'Paris, Ile-de-France, France' },
      { lat: '1', lon: '2', display_name: 'Second result' },
    ]);
    expect(result).toEqual({ lat: 48.8588897, lon: 2.320041, name: 'Paris, Ile-de-France, France' });
  });

  it('trims long names to 160 characters', () => {
    const result = parseNominatimResult([{ lat: '1', lon: '2', display_name: 'x'.repeat(400) }]);
    expect(result?.name).toHaveLength(160);
  });

  it('rejects empty, malformed and out-of-range answers', () => {
    expect(parseNominatimResult([])).toBeNull();
    expect(parseNominatimResult(null)).toBeNull();
    expect(parseNominatimResult('Paris')).toBeNull();
    expect(parseNominatimResult([{ lat: 'abc', lon: '2', display_name: 'X' }])).toBeNull();
    expect(parseNominatimResult([{ lat: '91', lon: '2', display_name: 'X' }])).toBeNull();
    expect(parseNominatimResult([{ lat: '10', lon: '181', display_name: 'X' }])).toBeNull();
    expect(parseNominatimResult([{ lat: '10', lon: '20', display_name: '' }])).toBeNull();
    expect(parseNominatimResult([{ lat: '10', lon: '20' }])).toBeNull();
  });
});

describe('buildPins', () => {
  it('makes one pin per route city in order', () => {
    const pins = buildPins(getOverview(IN_SEASON, ROUTE));
    expect(pins).toHaveLength(ROUTE.length);
    expect(pins.map((pin) => pin.id)).toEqual(ROUTE.map((city) => city.id));
  });

  it('carries real local clocks and status labels in season', () => {
    const overview = getOverview(IN_SEASON, ROUTE);
    const pins = buildPins(overview);
    const tokyo = pins.find((pin) => pin.id === 'tokyo')!;
    const auckland = pins.find((pin) => pin.id === 'auckland')!;
    const honolulu = pins.find((pin) => pin.id === 'honolulu')!;

    expect(tokyo.status).toBe('here-now');
    expect(tokyo.statusLabel).toBe('Santa is here now');
    expect(tokyo.stop).toBe(4);
    expect(tokyo.total).toBe(20);
    expect(tokyo.popupTitle).toBe('Tokyo, Japan');
    expect(tokyo.popupText).toBe(`Stop 4 of 20. Santa is here now. Local time ${tokyo.localClock}.`);
    expect(tokyo.localClock).toMatch(/5:00\sAM/);

    expect(auckland.status).toBe('delivered');
    expect(auckland.statusLabel).toBe('Gifts delivered');
    expect(honolulu.status).toBe('on-the-way');
    expect(honolulu.statusLabel).toBe('On the way');
    expect(honolulu.position).toEqual([21.31, -157.86]);
  });

  it('marks every city as waiting off season', () => {
    const pins = buildPins(getOverview(OFF_SEASON, ROUTE));
    for (const pin of pins) {
      expect(pin.status).toBe('rest');
      expect(pin.statusLabel).toBe('Waiting for Christmas Eve');
    }
  });

  it('numbers each stop 1 to 20 and shows the state code on the United States route', () => {
    const pins = buildPins(getOverview(IN_SEASON, US_ROUTE));
    expect(pins.map((pin) => pin.stop)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    const denver = pins.find((pin) => pin.id === 'us-denver')!;
    expect(denver.stop).toBe(11);
    expect(denver.region).toBe('CO');
    expect(denver.popupTitle).toBe('Denver, CO, United States');
    expect(denver.popupText).toBe(`Stop 11 of 20. On the way. Local time ${denver.localClock}.`);
  });
});
