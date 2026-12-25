import { describe, expect, it } from 'vitest';
import { cityHoverPosition } from './globeMath';
import { formatKm, formatMiles, haversineKm, pointToLatLon } from './geo';

describe('great-circle distance', () => {
  it('is about 5,570 km from New York to London and 0 for the same point', () => {
    const ny = { lat: 40.7128, lon: -74.006 };
    const london = { lat: 51.5074, lon: -0.1278 };
    const km = haversineKm(ny, london);
    expect(km).toBeGreaterThan(5550);
    expect(km).toBeLessThan(5600);
    expect(haversineKm(ny, ny)).toBe(0);
  });

  it('is half the circumference for two antipodal points on the equator', () => {
    const km = haversineKm({ lat: 0, lon: 0 }, { lat: 0, lon: 180 });
    expect(km).toBeCloseTo(Math.PI * 6371.0088, 3);
  });

  it('measures a known short hop: Sydney to Auckland is about 2,160 km', () => {
    const km = haversineKm({ lat: -33.8688, lon: 151.2093 }, { lat: -36.8485, lon: 174.7633 });
    expect(km).toBeGreaterThan(2100);
    expect(km).toBeLessThan(2220);
  });

  it('formats km and miles plainly', () => {
    expect(formatKm(1234.4)).toBe('1,234 km');
    expect(formatMiles(100)).toBe('62 mi');
    expect(formatKm(4.26)).toBe('4.3 km');
  });

  it('turns a 3D hover point back into real latitude and longitude', () => {
    const point = cityHoverPosition({ lat: 48.86, lon: 2.35 });
    const back = pointToLatLon(point);
    expect(back.lat).toBeCloseTo(48.86, 6);
    expect(back.lon).toBeCloseTo(2.35, 6);
    const tokyo = pointToLatLon(cityHoverPosition({ lat: 35.68, lon: 139.65 }));
    expect(tokyo.lat).toBeCloseTo(35.68, 6);
    expect(tokyo.lon).toBeCloseTo(139.65, 6);
  });
});
