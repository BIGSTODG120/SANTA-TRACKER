/**
 * Pure astronomy for the tracker.
 * - Sunrise and sunset: NOAA solar position algorithm (equations from the NOAA
 *   Solar Calculator spreadsheet, public domain).
 * - Moon phase and illumination: mean synodic month from a known new moon.
 * - Sidereal time and star altitude and azimuth: standard spherical astronomy.
 * No third-party library and no network call.
 */

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const SYNODIC_MONTH = 29.530588853;
/** Known new moon: January 6, 2000, 18:14 UTC. */
const NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export function julianDay(ms: number): number {
  return ms / 86_400_000 + 2440587.5;
}

function mod(value: number, base: number): number {
  return ((value % base) + base) % base;
}

interface SolarState {
  eqTimeMin: number;
  declRad: number;
}

/** NOAA equations for the equation of time and the sun's declination. */
function solarState(ms: number): SolarState {
  const t = (julianDay(ms) - 2451545) / 36525;
  const l0 = mod(280.46646 + t * (36000.76983 + 0.0003032 * t), 360);
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const omega = 125.04 - 1934.136 * t;
  const eps = eps0 + 0.00256 * Math.cos(RAD * omega);
  const y = Math.tan((RAD * eps) / 2) ** 2;
  const eqTime =
    (4 * DEG) *
    (y * Math.sin(2 * RAD * l0) -
      2 * e * Math.sin(RAD * m) +
      4 * e * y * Math.sin(RAD * m) * Math.cos(2 * RAD * l0) -
      0.5 * y * y * Math.sin(4 * RAD * l0) -
      1.25 * e * e * Math.sin(2 * RAD * m));
  const eqCentre =
    Math.sin(RAD * m) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * RAD * m) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * RAD * m) * 0.000289;
  const appLong = l0 + eqCentre - 0.00569 - 0.00478 * Math.sin(RAD * omega);
  const declRad = Math.asin(Math.sin(RAD * eps) * Math.sin(RAD * appLong));
  return { eqTimeMin: eqTime, declRad };
}

export interface SunTimes {
  /** UTC instant of sunrise, or null at polar night or midnight sun. */
  sunrise: Date | null;
  sunset: Date | null;
  /** No sunrise or sunset at this latitude and date. */
  polar: 'night' | 'day' | null;
  /** Solar noon in UTC. */
  solarNoon: Date;
}

/**
 * Sunrise and sunset in UTC for a calendar date (year, month 1 to 12, day) at
 * a latitude and longitude (east positive).
 */
export function sunTimes(lat: number, lon: number, year: number, month: number, day: number): SunTimes {
  const midnight = Date.UTC(year, month - 1, day, 0, 0, 0);
  let state = solarState(midnight + 12 * 3600_000);
  let noonMin = 720 - 4 * lon - state.eqTimeMin;
  state = solarState(midnight + noonMin * 60000);
  noonMin = 720 - 4 * lon - state.eqTimeMin;
  const solarNoon = new Date(midnight + noonMin * 60000);
  const cosHa =
    Math.cos(RAD * 90.833) / (Math.cos(RAD * lat) * Math.cos(state.declRad)) -
    Math.tan(RAD * lat) * Math.tan(state.declRad);
  if (cosHa > 1) return { sunrise: null, sunset: null, polar: 'night', solarNoon };
  if (cosHa < -1) return { sunrise: null, sunset: null, polar: 'day', solarNoon };
  const ha = Math.acos(cosHa) * DEG;
  return {
    sunrise: new Date(midnight + (noonMin - 4 * ha) * 60000),
    sunset: new Date(midnight + (noonMin + 4 * ha) * 60000),
    polar: null,
    solarNoon,
  };
}

export type MoonPhaseName =
  | 'New Moon'
  | 'Waxing Crescent'
  | 'First Quarter'
  | 'Waxing Gibbous'
  | 'Full Moon'
  | 'Waning Gibbous'
  | 'Last Quarter'
  | 'Waning Crescent';

export interface MoonPhase {
  /** Days since the last new moon. */
  ageDays: number;
  /** 0 at new moon, 0.5 at full moon, 1 just before the next new moon. */
  phase: number;
  /** Fraction of the visible disk lit, 0 to 1. */
  illumination: number;
  waxing: boolean;
  name: MoonPhaseName;
}

export function moonPhaseName(phase: number): MoonPhaseName {
  const p = mod(phase, 1);
  const near = (target: number, within: number) => Math.min(Math.abs(p - target), 1 - Math.abs(p - target)) <= within;
  if (near(0.5, 0.035)) return 'Full Moon';
  if (near(0, 0.035)) return 'New Moon';
  if (near(0.25, 0.035)) return 'First Quarter';
  if (near(0.75, 0.035)) return 'Last Quarter';
  if (p < 0.25) return 'Waxing Crescent';
  if (p < 0.5) return 'Waxing Gibbous';
  if (p < 0.75) return 'Waning Gibbous';
  return 'Waning Crescent';
}

export function moonPhaseAt(ms: number): MoonPhase {
  const ageDays = mod((ms - NEW_MOON_MS) / 86_400_000, SYNODIC_MONTH);
  const phase = ageDays / SYNODIC_MONTH;
  return {
    ageDays,
    phase,
    illumination: (1 - Math.cos(2 * Math.PI * phase)) / 2,
    waxing: phase < 0.5,
    name: moonPhaseName(phase),
  };
}

/** Greenwich mean sidereal time in degrees for an instant. */
export function gmstDeg(ms: number): number {
  const jd = julianDay(ms);
  const t = (jd - 2451545) / 36525;
  return mod(
    280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * t * t - (t * t * t) / 38710000,
    360,
  );
}

/** Local sidereal time in degrees (east longitude positive). */
export function localSiderealTimeDeg(ms: number, lon: number): number {
  return mod(gmstDeg(ms) + lon, 360);
}

export interface StarAltAz {
  /** Degrees above the horizon. */
  alt: number;
  /** Degrees clockwise from north, through east. */
  az: number;
}

/** Where a star at right ascension and declination (degrees) sits in the sky. */
export function starAltAz(raDeg: number, decDeg: number, lat: number, lon: number, ms: number): StarAltAz {
  const lst = localSiderealTimeDeg(ms, lon);
  const ha = (lst - raDeg) * RAD;
  const dec = decDeg * RAD;
  const phi = lat * RAD;
  const up = Math.sin(dec) * Math.sin(phi) + Math.cos(dec) * Math.cos(ha) * Math.cos(phi);
  const east = -Math.cos(dec) * Math.sin(ha);
  const north = Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.cos(ha) * Math.sin(phi);
  return { alt: Math.asin(Math.max(-1, Math.min(1, up))) * DEG, az: mod(Math.atan2(east, north) * DEG, 360) };
}

/** Unit vector in the scene sky frame: x east, y zenith, z south. */
export function altAzToScene(alt: number, az: number): { x: number; y: number; z: number } {
  const a = alt * RAD;
  const z = az * RAD;
  return {
    x: Math.cos(a) * Math.sin(z),
    y: Math.sin(a),
    z: -Math.cos(a) * Math.cos(z),
  };
}
