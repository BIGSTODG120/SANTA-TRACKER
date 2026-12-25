import { describe, expect, it } from 'vitest';
import {
  altAzToScene,
  gmstDeg,
  localSiderealTimeDeg,
  moonPhaseAt,
  starAltAz,
  sunTimes,
} from './astro';

// Published reference instants from sunrise-sunset.org (NOAA algorithm) for 2026-12-24.
const REFERENCE = [
  { name: 'New York', lat: 40.7128, lon: -74.006, rise: '2026-12-24T12:17:52Z', set: '2026-12-24T21:33:29Z' },
  { name: 'London', lat: 51.5074, lon: -0.1278, rise: '2026-12-24T08:04:56Z', set: '2026-12-24T15:55:11Z' },
  { name: 'Sydney', lat: -33.8688, lon: 151.2093, rise: '2026-12-23T18:42:12Z', set: '2026-12-24T09:06:48Z' },
];

const minutes = (a: Date, b: string) => Math.abs(a.getTime() - Date.parse(b)) / 60000;

describe('NOAA sunrise and sunset', () => {
  it('matches published times for New York, London and Sydney on 2026-12-24 within two minutes', () => {
    for (const ref of REFERENCE) {
      const times = sunTimes(ref.lat, ref.lon, 2026, 12, 24);
      expect(times.polar).toBeNull();
      expect(times.sunrise).not.toBeNull();
      expect(times.sunset).not.toBeNull();
      const dRise = minutes(times.sunrise!, ref.rise);
      const dSet = minutes(times.sunset!, ref.set);
      console.log(`${ref.name} 2026-12-24: sunrise delta ${dRise.toFixed(2)} min, sunset delta ${dSet.toFixed(2)} min`);
      expect(dRise).toBeLessThan(2);
      expect(dSet).toBeLessThan(2);
    }
  });

  it('reports polar night north of the Arctic Circle in December and polar day in the far south', () => {
    const tromso = sunTimes(69.65, 18.96, 2026, 12, 24);
    expect(tromso.sunrise).toBeNull();
    expect(tromso.sunset).toBeNull();
    expect(tromso.polar).toBe('night');
    const mcmurdo = sunTimes(-77.85, 166.67, 2026, 12, 24);
    expect(mcmurdo.polar).toBe('day');
  });
});

describe('moon phase', () => {
  it('is dark at the known new moon of January 6, 2000 and bright half a lunation later', () => {
    const newMoon = moonPhaseAt(Date.UTC(2000, 0, 6, 18, 14));
    expect(newMoon.name).toBe('New Moon');
    expect(newMoon.illumination).toBeLessThan(0.001);
    const full = moonPhaseAt(Date.UTC(2000, 0, 21, 6, 0));
    expect(full.name).toBe('Full Moon');
    expect(full.illumination).toBeGreaterThan(0.999);
  });

  it('shows a near full moon on December 24, 2026 (published full moon on Christmas Eve)', () => {
    const phase = moonPhaseAt(Date.UTC(2026, 11, 24, 1, 28));
    console.log(
      `Moon 2026-12-24T01:28Z: ${phase.name}, illumination ${(phase.illumination * 100).toFixed(2)}%, age ${phase.ageDays.toFixed(2)} days`,
    );
    expect(phase.name).toBe('Full Moon');
    expect(phase.illumination).toBeGreaterThan(0.998);
    expect(phase.phase).toBeGreaterThan(0.48);
    expect(phase.phase).toBeLessThan(0.52);
    // Later on Christmas Eve the moon has just passed full and starts to wane.
    const evening = moonPhaseAt(Date.UTC(2026, 11, 24, 23, 0));
    expect(evening.name).toBe('Full Moon');
    expect(evening.waxing).toBe(false);
  });

  it('names the quarters and crescent phases in order', () => {
    const start = Date.UTC(2000, 0, 6, 18, 14);
    const at = (days: number) => moonPhaseAt(start + days * 86_400_000).name;
    expect(at(4)).toBe('Waxing Crescent');
    expect(at(7.4)).toBe('First Quarter');
    expect(at(11)).toBe('Waxing Gibbous');
    expect(at(14.8)).toBe('Full Moon');
    expect(at(18)).toBe('Waning Gibbous');
    expect(at(22.1)).toBe('Last Quarter');
    expect(at(26)).toBe('Waning Crescent');
  });
});

describe('sidereal time and star position', () => {
  it('matches the GMST at the J2000 epoch and moves about 360.9856 degrees a solar day', () => {
    const j2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
    expect(gmstDeg(j2000)).toBeCloseTo(280.4606, 3);
    const next = gmstDeg(j2000 + 86_400_000);
    expect((next - gmstDeg(j2000) + 360) % 360).toBeCloseTo(0.9856, 2);
    expect(localSiderealTimeDeg(j2000, 30)).toBeCloseTo((280.4606 + 30) % 360, 3);
  });

  it('places a star on the meridian south of a northern observer at upper transit', () => {
    const ms = Date.UTC(2026, 11, 24, 22, 0, 0);
    const lat = 40.71;
    const lon = -74.01;
    // Choose the star right ascension that is on the local meridian at this instant.
    const ra = localSiderealTimeDeg(ms, lon);
    const transit = starAltAz(ra, 0, lat, lon, ms);
    expect(transit.alt).toBeCloseTo(90 - lat, 6);
    expect(transit.az).toBeCloseTo(180, 6);
    // Six sidereal hours later the same star sits on the western horizon.
    const later = starAltAz(ra, 0, lat, lon, ms + 6 * 0.99726957 * 3600_000);
    expect(later.alt).toBeCloseTo(0, 3);
    expect(later.az).toBeGreaterThan(240);
    expect(later.az).toBeLessThan(300);
  });

  it('puts Polaris near the north celestial pole for a northern observer', () => {
    const ms = Date.UTC(2026, 11, 24, 22, 0, 0);
    const polaris = starAltAz(37.95, 89.26, 51.51, -0.13, ms);
    expect(polaris.alt).toBeGreaterThan(50);
    expect(polaris.alt).toBeLessThan(53);
    expect(polaris.az).toBeGreaterThan(355 - 5);
    expect(polaris.az < 5 || polaris.az > 355).toBe(true);
  });

  it('maps altitude and azimuth to a unit scene vector with the zenith on +Y', () => {
    const zenith = altAzToScene(90, 0);
    expect(zenith.y).toBeCloseTo(1, 6);
    const north = altAzToScene(0, 0);
    expect(north.z).toBeCloseTo(-1, 6);
    const east = altAzToScene(0, 90);
    expect(east.x).toBeCloseTo(1, 6);
    for (const [alt, az] of [
      [10, 45],
      [55, 200],
      [80, 300],
    ] as const) {
      const v = altAzToScene(alt, az);
      expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 6);
    }
  });
});
