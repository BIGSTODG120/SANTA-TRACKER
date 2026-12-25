/**
 * Core rules for SANTA TRACKER.
 *
 * Truth rule: this is a story powered by real local clocks. It reads each
 * city's real local time at a chosen instant and applies three named rules.
 * It does not track a real sleigh.
 *
 * Rules, in each city's own local time:
 * 1. Local time is before December 24, 22:00: Santa is on the way.
 * 2. Local time is December 24, 22:00 to December 25, 05:59:59: Santa is here now.
 * 3. Local time is December 25, 06:00 or later: gifts are delivered.
 *
 * The season runs from the first Christmas Eve anywhere on Earth
 * (December 24, 00:00 at UTC+14) to the moment the last time zone reaches
 * December 26, 06:00 (UTC-12).
 */

import type { City } from '../data/cities';
import { getLocalParts, zonedTimeToUtc, type LocalParts } from './zone';

export { getLocalParts };
export type { LocalParts };

/** Local hour on December 25 when a city counts as delivered. */
export const DELIVERY_CUTOFF_HOUR = 6;
/** Local hour on December 24 when Santa arrives in a city. */
export const ARRIVAL_WINDOW_START_HOUR = 22;
/** The arrival window lasts from December 24, 22:00 to December 25, 06:00 local time. */
export const ARRIVAL_WINDOW_HOURS = 24 - ARRIVAL_WINDOW_START_HOUR + DELIVERY_CUTOFF_HOUR;

/** December 24, 00:00 at UTC+14, the first Christmas Eve on Earth. */
export function seasonStartUtc(year: number): Date {
  return new Date(Date.UTC(year, 11, 23, 10, 0, 0));
}

/** December 26, 06:00 at UTC-12, when the last time zone finishes Christmas night. */
export function seasonEndUtc(year: number): Date {
  return new Date(Date.UTC(year, 11, 26, 18, 0, 0));
}

export type CityStatus = 'delivered' | 'here-now' | 'on-the-way';

export interface SeasonState {
  inSeason: boolean;
  seasonYear: number;
  /** Start of the next Christmas Eve window when off season. */
  nextStart: Date;
  /** Milliseconds until the next Christmas Eve window starts. Zero in season. */
  countdownMs: number;
}

export interface CityState {
  city: City;
  local: LocalParts;
  /** Local minutes since January 1 of the city's local year. */
  localMinutes: number;
  status: CityStatus;
  /** Minutes until Santa is due in this city, negative when his visit passed. 0 while here. */
  minutesToArrival: number;
}

export interface Overview {
  now: Date;
  season: SeasonState;
  states: CityState[];
  delivered: CityState[];
  hereNow: CityState[];
  onTheWay: CityState[];
  /** First city that is here now or on the way, in route order. Null when all are delivered. */
  current: CityState | null;
  nextStop: CityState | null;
  deliveredCount: number;
  totalCount: number;
  /** Sleigh position on the route, from 0 (first city) to totalCount - 1 (last city). */
  progress: number;
}

/** Minutes since January 1 00:00 of the local year, for wall clock comparisons. */
export function localMinutesOfYear(local: LocalParts): number {
  const startOfYear = Date.UTC(local.year, 0, 1);
  const startOfDay = Date.UTC(local.year, local.month - 1, local.day);
  const dayIndex = Math.round((startOfDay - startOfYear) / 86_400_000);
  return dayIndex * 1440 + local.hour * 60 + local.minute;
}

function localMinute(year: number, monthIndex: number, day: number, hour: number): number {
  const startOfYear = Date.UTC(year, 0, 1);
  const target = Date.UTC(year, monthIndex, day);
  return Math.round((target - startOfYear) / 86_400_000) * 1440 + hour * 60;
}

/** Apply the three rules to one city's local clock. */
export function statusForLocal(local: LocalParts): CityStatus {
  const minutes = localMinutesOfYear(local);
  const arrival = localMinute(local.year, 11, 24, ARRIVAL_WINDOW_START_HOUR);
  const cutoff = localMinute(local.year, 11, 25, DELIVERY_CUTOFF_HOUR);
  if (minutes >= cutoff) return 'delivered';
  if (minutes >= arrival) return 'here-now';
  return 'on-the-way';
}

export function getCityState(city: City, now: Date): CityState {
  const local = getLocalParts(now, city.timeZone);
  const minutes = localMinutesOfYear(local);
  const arrival = localMinute(local.year, 11, 24, ARRIVAL_WINDOW_START_HOUR);
  return {
    city,
    local,
    localMinutes: minutes,
    status: statusForLocal(local),
    minutesToArrival: arrival - minutes,
  };
}

export function getSeasonState(now: Date): SeasonState {
  const year = now.getUTCFullYear();
  const start = seasonStartUtc(year);
  const end = seasonEndUtc(year);
  if (now.getTime() >= start.getTime() && now.getTime() < end.getTime()) {
    return { inSeason: true, seasonYear: year, nextStart: start, countdownMs: 0 };
  }
  const nextYear = now.getTime() < start.getTime() ? year : year + 1;
  const nextStart = seasonStartUtc(nextYear);
  return {
    inSeason: false,
    seasonYear: nextYear,
    nextStart,
    countdownMs: Math.max(0, nextStart.getTime() - now.getTime()),
  };
}

/**
 * Sleigh position along the route, measured in route steps.
 * All delivered cities sit behind the sleigh. The first city that is not yet
 * delivered is the target, and the sleigh closes in on it across the 8 hour
 * arrival window. The value never decreases as time moves forward.
 */
export function getRouteProgress(states: CityState[]): number {
  const count = states.length;
  if (count === 0) return 0;
  const index = states.findIndex((s) => s.status !== 'delivered');
  if (index === -1) return count - 1;
  const target = states[index];
  const windowStart = localMinute(target.local.year, 11, 24, ARRIVAL_WINDOW_START_HOUR);
  const windowMinutes = ARRIVAL_WINDOW_HOURS * 60;
  const fraction = Math.min(1, Math.max(0, (target.localMinutes - windowStart) / windowMinutes));
  return Math.min(count - 1, Math.max(0, index - 1 + fraction));
}

export function getOverview(now: Date, cities: readonly City[]): Overview {
  const season = getSeasonState(now);
  const states = cities.map((city) => getCityState(city, now));
  const delivered = states.filter((s) => s.status === 'delivered');
  const hereNow = states.filter((s) => s.status === 'here-now');
  const onTheWay = states.filter((s) => s.status === 'on-the-way');
  const current = states.find((s) => s.status !== 'delivered') ?? null;
  // The next stop is the first city on the way after the last city Santa is visiting now.
  const lastHereIndex = states.reduce((acc, s, index) => (s.status === 'here-now' ? index : acc), -1);
  const nextOnTheWay =
    lastHereIndex === -1
      ? null
      : states.find((s, index) => index > lastHereIndex && s.status === 'on-the-way') ?? null;
  const nextStop = hereNow.length > 0 ? nextOnTheWay : current;
  const progress = getRouteProgress(states);
  return {
    now,
    season,
    states,
    delivered,
    hereNow,
    onTheWay,
    current,
    nextStop,
    deliveredCount: delivered.length,
    totalCount: states.length,
    progress,
  };
}

/**
 * The real arrival window for one city in a season year, in UTC: 10:00 PM on
 * December 24 local time to 6:00 AM on December 25 local time.
 */
export function arrivalWindowUtc(city: City, year: number): { start: Date; end: Date } {
  return {
    start: zonedTimeToUtc(year, 12, 24, ARRIVAL_WINDOW_START_HOUR, 0, city.timeZone),
    end: zonedTimeToUtc(year, 12, 25, DELIVERY_CUTOFF_HOUR, 0, city.timeZone),
  };
}

/** "Tokyo" stays "Tokyo". The North Pole reads as "the North Pole". */
export function placeName(city: City): string {
  return city.id === 'north-pole' ? 'the North Pole' : city.name;
}

/** "in Tokyo" and "at the North Pole", for sentences like "Santa is in Tokyo". */
export function wherePhrase(city: City): string {
  return city.id === 'north-pole' ? 'at the North Pole' : `in ${city.name}`;
}

/** One plain sentence for the hero, driven only by the data. */
export function headlineFor(overview: Overview): string {
  if (!overview.season.inSeason) {
    return 'Christmas morning is on its way. The clocks here are real.';
  }
  if (overview.hereNow.length > 0) {
    const first = overview.hereNow[0];
    if (overview.hereNow.length === 1) return `Christmas morning is already ${wherePhrase(first.city)}.`;
    const others = overview.hereNow.length - 1;
    return `Christmas morning is already ${wherePhrase(first.city)} and in ${others} more ${others === 1 ? 'city' : 'cities'}.`;
  }
  if (overview.current === null) {
    return 'Christmas morning has reached every city on this route.';
  }
  return `Christmas morning is heading to ${placeName(overview.current.city)}.`;
}

export type SleighSpotKind = 'selected' | 'here' | 'flying' | 'rest' | 'done';

export interface SleighSpot {
  kind: SleighSpotKind;
  /** City the sleigh sits over, or is flying to. */
  city: City | null;
  /** Plain caption for the 3D stage. */
  caption: string;
}

/**
 * Where the sleigh is in the story right now. Without a pick it follows the
 * same facts as the headline: the first here-now city, the next city on the
 * way, the rest stop off season, or the last city when the route is done.
 * A picked city sends the sleigh there until the card closes.
 */
export function sleighSpotFor(overview: Overview, selectedCity: City | null): SleighSpot {
  if (selectedCity) {
    return { kind: 'selected', city: selectedCity, caption: `Sleigh flew to ${placeName(selectedCity)} for you` };
  }
  if (!overview.season.inSeason) {
    const first = overview.states[0]?.city ?? null;
    return { kind: 'rest', city: first, caption: first ? `Sleigh resting at ${placeName(first)}` : 'Sleigh resting' };
  }
  if (overview.hereNow.length > 0) {
    const city = overview.hereNow[0].city;
    return { kind: 'here', city, caption: `Sleigh is over ${placeName(city)}` };
  }
  if (overview.current) {
    const city = overview.current.city;
    return { kind: 'flying', city, caption: `Sleigh is flying to ${placeName(city)}` };
  }
  const last = overview.states[overview.states.length - 1]?.city ?? null;
  return { kind: 'done', city: last, caption: last ? `Sleigh finished in ${placeName(last)}` : 'Sleigh finished' };
}

/** Plain status label for kids. */
export function statusLabel(status: CityStatus, inSeason: boolean): string {
  if (!inSeason) return 'Christmas is coming';
  if (status === 'delivered') return 'Gifts delivered';
  if (status === 'here-now') return 'Santa is here now';
  return 'On the way';
}

/** Normalise typed text for matching a route city. */
export function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Find a route city from kid input. Returns null when the city is not on the route. */
export function findCityByQuery(query: string, cities: readonly City[]): City | null {
  const q = normalizeQuery(query);
  if (q.length < 2) return null;
  for (const city of cities) {
    if (normalizeQuery(city.name) === q) return city;
    if (normalizeQuery(`${city.name} ${city.country}`) === q) return city;
    if (normalizeQuery(city.country) === q) return city;
    if (city.aliases.some((alias) => normalizeQuery(alias) === q)) return city;
  }
  return null;
}
