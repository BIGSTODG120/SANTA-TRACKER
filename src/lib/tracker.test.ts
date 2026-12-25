import { describe, expect, it } from 'vitest';
import { ROUTE } from '../data/cities';
import { project, pointAlong, polylineLength, MAP_WIDTH, MAP_HEIGHT, MAP_PAD } from '../data/worldMap';
import {
  ARRIVAL_WINDOW_HOURS,
  ARRIVAL_WINDOW_START_HOUR,
  DELIVERY_CUTOFF_HOUR,
  findCityByQuery,
  getCityState,
  getLocalParts,
  getOverview,
  getRouteProgress,
  getSeasonState,
  headlineFor,
  normalizeQuery,
  seasonEndUtc,
  seasonStartUtc,
  statusForLocal,
  statusLabel,
} from './tracker';
import { formatCountdown, formatHour, formatPreviewUtc } from './format';
import { sanitizePinned, sanitizeWishes } from './storage';

const city = (id: string) => {
  const found = ROUTE.find((c) => c.id === id);
  if (!found) throw new Error(`Missing city ${id}`);
  return found;
};

describe('named constants', () => {
  it('uses the documented cutoff and window hours', () => {
    expect(DELIVERY_CUTOFF_HOUR).toBe(6);
    expect(ARRIVAL_WINDOW_START_HOUR).toBe(22);
    expect(ARRIVAL_WINDOW_HOURS).toBe(8);
  });

  it('formats hours in 12 hour time', () => {
    expect(formatHour(22)).toBe('10:00 PM');
    expect(formatHour(6)).toBe('6:00 AM');
    expect(formatHour(0)).toBe('12:00 AM');
    expect(formatHour(12)).toBe('12:00 PM');
  });
});

describe('route data', () => {
  it('has 20 unique cities with valid coordinates and real IANA time zones', () => {
    expect(ROUTE.length).toBe(20);
    const ids = new Set(ROUTE.map((c) => c.id));
    expect(ids.size).toBe(ROUTE.length);
    for (const c of ROUTE) {
      expect(c.lat).toBeGreaterThanOrEqual(-90);
      expect(c.lat).toBeLessThanOrEqual(90);
      expect(c.lon).toBeGreaterThanOrEqual(-180);
      expect(c.lon).toBeLessThanOrEqual(180);
      expect(() => new Intl.DateTimeFormat('en-GB', { timeZone: c.timeZone })).not.toThrow();
    }
  });

  it('keeps every city from the original prototype', () => {
    const names = ROUTE.map((c) => c.name);
    for (const original of ['North Pole', 'Reykjavik', 'London', 'New York', 'Tokyo', 'Sydney']) {
      expect(names).toContain(original);
    }
  });

  it('runs east to west: December UTC offsets never increase along the route', () => {
    const sample = new Date(Date.UTC(2026, 11, 24, 12, 0));
    const offsets = ROUTE.map((c) => {
      const local = getLocalParts(sample, c.timeZone);
      return local.hour - sample.getUTCHours() + (local.day - sample.getUTCDate()) * 24;
    });
    // North Pole uses UTC, so start the comparison at Auckland.
    for (let i = 2; i < offsets.length; i += 1) {
      expect(offsets[i]).toBeLessThanOrEqual(offsets[i - 1]);
    }
  });
});

describe('local clock rules', () => {
  it('London in December runs on UTC, so the boundary instants are exact', () => {
    const london = city('london');
    expect(getCityState(london, new Date(Date.UTC(2026, 11, 24, 21, 59))).status).toBe('on-the-way');
    expect(getCityState(london, new Date(Date.UTC(2026, 11, 24, 22, 0))).status).toBe('here-now');
    expect(getCityState(london, new Date(Date.UTC(2026, 11, 25, 5, 59, 59))).status).toBe('here-now');
    expect(getCityState(london, new Date(Date.UTC(2026, 11, 25, 6, 0))).status).toBe('delivered');
    expect(getCityState(london, new Date(Date.UTC(2026, 11, 25, 23, 59))).status).toBe('delivered');
  });

  it('uses each city time zone, not the viewer time zone', () => {
    // 22:00 in New York on December 24 is 03:00 UTC on December 25.
    const newYork = city('new-york');
    expect(getCityState(newYork, new Date(Date.UTC(2026, 11, 25, 2, 59))).status).toBe('on-the-way');
    expect(getCityState(newYork, new Date(Date.UTC(2026, 11, 25, 3, 0))).status).toBe('here-now');
    expect(getCityState(newYork, new Date(Date.UTC(2026, 11, 25, 10, 59))).status).toBe('here-now');
    expect(getCityState(newYork, new Date(Date.UTC(2026, 11, 25, 11, 0))).status).toBe('delivered');
  });

  it('handles a half hour time zone: Mumbai is UTC+5:30 in December', () => {
    const mumbai = city('mumbai');
    // Local 22:00 in Mumbai is 16:30 UTC.
    expect(getCityState(mumbai, new Date(Date.UTC(2026, 11, 24, 16, 29))).status).toBe('on-the-way');
    expect(getCityState(mumbai, new Date(Date.UTC(2026, 11, 24, 16, 30))).status).toBe('here-now');
    // Local 06:00 on December 25 in Mumbai is 00:30 UTC.
    expect(getCityState(mumbai, new Date(Date.UTC(2026, 11, 25, 0, 29))).status).toBe('here-now');
    expect(getCityState(mumbai, new Date(Date.UTC(2026, 11, 25, 0, 30))).status).toBe('delivered');
  });

  it('honours daylight saving time: Sydney is UTC+11 and Honolulu is UTC-10 in December', () => {
    const sydney = city('sydney');
    const honolulu = city('honolulu');
    // Sydney local 06:00 on December 25 is 19:00 UTC on December 24.
    expect(getCityState(sydney, new Date(Date.UTC(2026, 11, 24, 18, 59))).status).toBe('here-now');
    expect(getCityState(sydney, new Date(Date.UTC(2026, 11, 24, 19, 0))).status).toBe('delivered');
    // Honolulu local 22:00 on December 24 is 08:00 UTC on December 25.
    expect(getCityState(honolulu, new Date(Date.UTC(2026, 11, 25, 7, 59))).status).toBe('on-the-way');
    expect(getCityState(honolulu, new Date(Date.UTC(2026, 11, 25, 8, 0))).status).toBe('here-now');
  });

  it('labels status in plain words', () => {
    expect(statusLabel('delivered', true)).toBe('Gifts delivered');
    expect(statusLabel('here-now', true)).toBe('Santa is here now');
    expect(statusLabel('on-the-way', true)).toBe('On the way');
    expect(statusLabel('delivered', false)).toBe('Waiting for Christmas Eve');
  });

  it('applies the rule on a local wall clock at every minute of the window edges', () => {
    const base = { year: 2026, month: 12, day: 24, second: 0 };
    expect(statusForLocal({ ...base, hour: 21, minute: 59 })).toBe('on-the-way');
    expect(statusForLocal({ ...base, hour: 22, minute: 0 })).toBe('here-now');
    expect(statusForLocal({ ...base, hour: 23, minute: 59 })).toBe('here-now');
    expect(statusForLocal({ year: 2026, month: 12, day: 25, hour: 0, minute: 0, second: 0 })).toBe('here-now');
    expect(statusForLocal({ year: 2026, month: 12, day: 25, hour: 5, minute: 59, second: 59 })).toBe('here-now');
    expect(statusForLocal({ year: 2026, month: 12, day: 25, hour: 6, minute: 0, second: 0 })).toBe('delivered');
    expect(statusForLocal({ year: 2026, month: 12, day: 23, hour: 23, minute: 0, second: 0 })).toBe('on-the-way');
  });
});

describe('season window and countdown', () => {
  it('opens at the first Christmas Eve on Earth and closes at the last Christmas night', () => {
    const start = seasonStartUtc(2026);
    const end = seasonEndUtc(2026);
    expect(start.toISOString()).toBe('2026-12-23T10:00:00.000Z');
    expect(end.toISOString()).toBe('2026-12-26T18:00:00.000Z');
    expect(getSeasonState(new Date(start.getTime() - 1)).inSeason).toBe(false);
    expect(getSeasonState(start).inSeason).toBe(true);
    expect(getSeasonState(new Date(end.getTime() - 1)).inSeason).toBe(true);
    expect(getSeasonState(end).inSeason).toBe(false);
  });

  it('counts down to the next Christmas Eve from a summer day', () => {
    const july = new Date(Date.UTC(2026, 6, 1, 0, 0, 0));
    const season = getSeasonState(july);
    expect(season.inSeason).toBe(false);
    expect(season.seasonYear).toBe(2026);
    expect(season.nextStart.toISOString()).toBe('2026-12-23T10:00:00.000Z');
    expect(season.countdownMs).toBe(season.nextStart.getTime() - july.getTime());
  });

  it('rolls to next year after the season ends', () => {
    const after = new Date(Date.UTC(2026, 11, 27, 0, 0, 0));
    const season = getSeasonState(after);
    expect(season.inSeason).toBe(false);
    expect(season.seasonYear).toBe(2027);
    expect(season.nextStart.toISOString()).toBe('2027-12-23T10:00:00.000Z');
  });

  it('formats the countdown and the preview clock', () => {
    expect(formatCountdown(90_061_000)).toBe('1 day, 01:01:01');
    expect(formatCountdown(3_661_000)).toBe('1 hour, 01:01');
    expect(formatCountdown(61_000)).toBe('1 minute, 01 seconds');
    expect(formatPreviewUtc(Date.UTC(2026, 11, 24, 20, 0))).toBe('Dec 24, 20:00 UTC');
  });
});

describe('overview and sleigh progress', () => {
  it('shows a full story in the middle of Christmas Eve', () => {
    // December 25, 03:00 UTC: New York is at 22:00 on Christmas Eve, Tokyo is past noon on December 25.
    const now = new Date(Date.UTC(2026, 11, 25, 3, 0));
    const overview = getOverview(now, ROUTE);
    expect(overview.season.inSeason).toBe(true);
    expect(overview.totalCount).toBe(20);
    expect(overview.deliveredCount + overview.hereNow.length + overview.onTheWay.length).toBe(20);
    expect(overview.hereNow.map((s) => s.city.id)).toContain('new-york');
    expect(overview.delivered.map((s) => s.city.id)).toContain('tokyo');
    expect(overview.onTheWay.map((s) => s.city.id)).toContain('honolulu');
    // At 03:00 UTC on December 25 the North Pole sits in the here-now window and leads the route.
    expect(headlineFor(overview)).toBe('Santa is at the North Pole and 7 more cities right now.');
    // A single here-now city reads as a plain sentence.
    const single = getOverview(new Date(Date.UTC(2026, 11, 23, 9, 0)), ROUTE);
    expect(single.season.inSeason).toBe(false);
    expect(headlineFor(single)).toBe('Santa is resting. Christmas Eve is on its way.');
    // Early on Christmas Eve, before any city reaches 22:00, the sleigh is still flying.
    expect(headlineFor(getOverview(new Date(Date.UTC(2026, 11, 23, 20, 0)), ROUTE))).toBe('Santa is flying to the North Pole.');
    // Grammar for a single companion city: December 24, 12:00 UTC has Auckland and Sydney here now.
    expect(headlineFor(getOverview(new Date(Date.UTC(2026, 11, 24, 12, 0)), ROUTE))).toBe(
      'Santa is in Auckland and 1 more city right now.',
    );
  });

  it('places the sleigh at the North Pole before the first delivery and at Honolulu after the last', () => {
    const start = getOverview(seasonStartUtc(2026), ROUTE);
    expect(start.progress).toBe(0);
    expect(start.deliveredCount).toBe(0);
    const end = getOverview(new Date(seasonEndUtc(2026).getTime() - 60_000), ROUTE);
    expect(end.deliveredCount).toBe(20);
    expect(end.progress).toBe(19);
    expect(headlineFor(end)).toBe('Santa delivered to every city on this route.');
  });

  it('moves the sleigh west with Christmas and never backward', () => {
    const start = seasonStartUtc(2026).getTime();
    const end = seasonEndUtc(2026).getTime();
    const step = 10 * 60 * 1000;
    let previous = -1;
    let previousDelivered = 0;
    for (let t = start; t <= end; t += step) {
      const overview = getOverview(new Date(t), ROUTE);
      expect(overview.progress).toBeGreaterThanOrEqual(previous);
      expect(overview.deliveredCount).toBeGreaterThanOrEqual(previousDelivered);
      expect(overview.progress).toBeGreaterThanOrEqual(0);
      expect(overview.progress).toBeLessThanOrEqual(19);
      previous = overview.progress;
      previousDelivered = overview.deliveredCount;
    }
    expect(previous).toBe(19);
    expect(previousDelivered).toBe(20);
  });

  it('delivers three UTC cities at 06:00 UTC on December 25 and moves the sleigh on', () => {
    // North Pole, London and Reykjavik all run on UTC in December, so all three reach 06:00 local at 06:00 UTC.
    const justBefore = getOverview(new Date(Date.UTC(2026, 11, 25, 5, 59)), ROUTE);
    const justAfter = getOverview(new Date(Date.UTC(2026, 11, 25, 6, 0)), ROUTE);
    for (const id of ['north-pole', 'london', 'reykjavik']) {
      expect(justBefore.delivered.map((s) => s.city.id)).not.toContain(id);
      expect(justAfter.delivered.map((s) => s.city.id)).toContain(id);
    }
    expect(justAfter.progress).toBeGreaterThan(justBefore.progress);
    expect(justAfter.deliveredCount).toBe(justBefore.deliveredCount + 3);
    // Chicago and Mexico City reach midnight on December 25 at the same instant and stay in the here-now window.
    expect(justAfter.hereNow.map((s) => s.city.id)).toEqual(expect.arrayContaining(['chicago', 'mexico-city']));
  });

  it('reports the first here-now city as current and the first future city as the next stop', () => {
    const now = new Date(Date.UTC(2026, 11, 25, 3, 0));
    const overview = getOverview(now, ROUTE);
    expect(overview.current?.status).toBe('here-now');
    const firstHereIndex = overview.states.findIndex((s) => s.status === 'here-now');
    expect(overview.current?.city.id).toBe(overview.states[firstHereIndex]?.city.id);
    // Chicago is at 21:00 local and comes after the here-now cities, so it is the next stop.
    expect(overview.nextStop?.city.id).toBe('chicago');
    expect(overview.nextStop?.status).toBe('on-the-way');
  });

  it('names the next stop after the current cluster, not the symbolic North Pole start', () => {
    const overview = getOverview(new Date(Date.UTC(2026, 11, 24, 20, 0)), ROUTE);
    expect(overview.hereNow[0]?.city.id).toBe('tokyo');
    expect(overview.nextStop?.city.id).toBe('berlin');
  });

  it('returns a static progress for an empty route', () => {
    expect(getRouteProgress([])).toBe(0);
  });
});

describe('city matching for add a city', () => {
  it('finds route cities by name, accent and alias', () => {
    expect(findCityByQuery('tokyo', ROUTE)?.id).toBe('tokyo');
    expect(findCityByQuery('  New   York ', ROUTE)?.id).toBe('new-york');
    expect(findCityByQuery('NYC', ROUTE)?.id).toBe('new-york');
    expect(findCityByQuery('Reykjavík', ROUTE)?.id).toBe('reykjavik');
    expect(findCityByQuery('london, uk', ROUTE)?.id).toBe('london');
    expect(findCityByQuery('bombay', ROUTE)?.id).toBe('mumbai');
    expect(normalizeQuery('Rio de Janeiro!')).toBe('rio de janeiro');
  });

  it('returns null for a city that is not on the route and never guesses', () => {
    expect(findCityByQuery('Atlantis', ROUTE)).toBeNull();
    expect(findCityByQuery('Springfield', ROUTE)).toBeNull();
    expect(findCityByQuery('a', ROUTE)).toBeNull();
    expect(findCityByQuery('', ROUTE)).toBeNull();
  });
});

describe('map projection', () => {
  it('keeps every marker inside the padded map box', () => {
    for (const c of ROUTE) {
      const p = project(c.lat, c.lon);
      expect(p.x).toBeGreaterThanOrEqual(MAP_PAD);
      expect(p.x).toBeLessThanOrEqual(MAP_WIDTH - MAP_PAD);
      expect(p.y).toBeGreaterThanOrEqual(MAP_PAD);
      expect(p.y).toBeLessThanOrEqual(MAP_HEIGHT - MAP_PAD);
    }
  });

  it('walks the route polyline from the first city to the last', () => {
    const points = ROUTE.map((c) => project(c.lat, c.lon));
    const total = polylineLength(points);
    expect(total).toBeGreaterThan(1000);
    const start = pointAlong(points, 0);
    expect(start.x).toBeCloseTo(points[0].x, 5);
    expect(start.y).toBeCloseTo(points[0].y, 5);
    const end = pointAlong(points, total);
    expect(end.x).toBeCloseTo(points[points.length - 1].x, 5);
    expect(end.y).toBeCloseTo(points[points.length - 1].y, 5);
    // Halfway along the line is halfway along the total length.
    let walked = 0;
    let half = 0;
    for (let i = 1; i < points.length; i += 1) {
      const seg = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      if (walked + seg >= total / 2) {
        const t = (total / 2 - walked) / seg;
        half = i;
        const mid = pointAlong(points, total / 2);
        expect(mid.x).toBeCloseTo(points[i - 1].x + (points[i].x - points[i - 1].x) * t, 4);
        expect(mid.y).toBeCloseTo(points[i - 1].y + (points[i].y - points[i - 1].y) * t, 4);
        break;
      }
      walked += seg;
    }
    expect(half).toBeGreaterThan(0);
  });
});

describe('safe local storage parsing', () => {
  it('drops malformed wish entries and keeps valid ones', () => {
    const valid = { id: 'a1', text: 'A telescope', savedAt: '2026-12-24T21:00:00.000Z' };
    const result = sanitizeWishes([
      valid,
      { id: 'b2', text: '', savedAt: '2026-12-24T21:00:00.000Z' },
      { id: 'c3', text: 'No date', savedAt: 'not a date' },
      { id: 'd4', text: 42, savedAt: '2026-12-24T21:00:00.000Z' },
      'plain string',
      null,
      { ...valid, text: 'x'.repeat(999) },
    ]);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual(valid);
    expect(result[1]?.text.length).toBe(280);
  });

  it('returns an empty list for anything that is not an array', () => {
    expect(sanitizeWishes(null)).toEqual([]);
    expect(sanitizeWishes({ id: 'a' })).toEqual([]);
    expect(sanitizeWishes('hello')).toEqual([]);
    expect(sanitizePinned('nope', ['tokyo'])).toEqual([]);
  });

  it('keeps only real city ids for pinned stops', () => {
    const ids = ROUTE.map((c) => c.id);
    expect(sanitizePinned(['tokyo', 'tokyo', 'atlantis', 7, 'london'], ids)).toEqual(['tokyo', 'london']);
  });
});
