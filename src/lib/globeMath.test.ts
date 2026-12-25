import { describe, expect, it } from 'vitest';
import { ROUTE, US_ROUTE } from '../data/cities';
import { getOverview } from './tracker';
import {
  GLOBE_RADIUS,
  ROUTE_SAMPLES_PER_HOP,
  SLEIGH_ALTITUDE,
  SLEIGH_ARC,
  SLEIGH_HOVER_LIFT,
  add,
  buildRouteSamples,
  cityHoverPosition,
  clamp,
  cross,
  dot,
  latLonToVector3,
  length,
  lerpVec,
  normalize,
  pointAtFraction,
  scale,
  slerpVec,
  sleighPoseAt,
  sleighTargetFor,
  sub,
  vec,
} from './globeMath';

const close = (value: number, target: number, tolerance = 1e-6) => {
  expect(Math.abs(value - target)).toBeLessThanOrEqual(tolerance);
};

describe('vector helpers', () => {
  it('adds, subtracts, scales and takes lengths', () => {
    const a = vec(1, 2, 3);
    const b = vec(4, -1, 0.5);
    expect(add(a, b)).toEqual({ x: 5, y: 1, z: 3.5 });
    expect(sub(a, b)).toEqual({ x: -3, y: 3, z: 2.5 });
    expect(scale(a, 2)).toEqual({ x: 2, y: 4, z: 6 });
    close(length(vec(3, 4, 0)), 5);
  });

  it('normalizes and handles a zero vector', () => {
    close(length(normalize(vec(3, 4, 12))), 1);
    expect(normalize(vec(0, 0, 0))).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('computes dot, cross and lerp', () => {
    expect(dot(vec(1, 0, 0), vec(0, 1, 0))).toBe(0);
    expect(cross(vec(1, 0, 0), vec(0, 1, 0))).toEqual({ x: 0, y: 0, z: 1 });
    expect(lerpVec(vec(0, 0, 0), vec(10, 20, 30), 0.25)).toEqual({ x: 2.5, y: 5, z: 7.5 });
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
  });
});

describe('latLonToVector3', () => {
  it('puts latitude 0 and longitude 0 on +X', () => {
    const p = latLonToVector3(0, 0);
    close(p.x, GLOBE_RADIUS);
    close(p.y, 0);
    close(p.z, 0);
  });

  it('puts longitude 90 west of +X on -Z and matches SphereGeometry UV order', () => {
    const p = latLonToVector3(0, 90);
    close(p.x, 0, 1e-9);
    close(p.z, -GLOBE_RADIUS);
  });

  it('puts the North Pole on +Y', () => {
    const p = latLonToVector3(90, 0);
    close(p.x, 0, 1e-9);
    close(p.y, GLOBE_RADIUS);
    close(p.z, 0, 1e-9);
  });

  it('accepts a custom radius and keeps real cities on the sphere', () => {
    for (const city of ROUTE) {
      const p = latLonToVector3(city.lat, city.lon);
      close(length(p), GLOBE_RADIUS, 1e-6);
      close(p.y, GLOBE_RADIUS * Math.sin((city.lat * Math.PI) / 180), 1e-6);
    }
    const unit = latLonToVector3(51.51, -0.13, 1);
    close(length(unit), 1, 1e-9);
  });
});

describe('slerpVec', () => {
  it('returns the end points at 0 and 1', () => {
    const a = normalize(vec(1, 0, 0));
    const b = normalize(vec(0, 1, 0));
    const start = slerpVec(a, b, 0);
    const end = slerpVec(a, b, 1);
    close(start.x, 1);
    close(end.y, 1);
  });

  it('keeps every interpolated direction on the unit sphere', () => {
    const a = normalize(latLonToVector3(90, 0, 1));
    const b = normalize(latLonToVector3(-36.85, 174.76, 1));
    const mid = slerpVec(a, b, 0.5);
    close(length(mid), 1, 1e-9);
    // The midpoint is the normalized sum of the two directions.
    const diff = sub(mid, normalize(add(a, b)));
    close(length(diff), 0, 1e-6);
  });

  it('handles near-identical directions', () => {
    const a = vec(1, 0, 0);
    const b = vec(1, 0.0001, 0);
    const mid = slerpVec(a, b, 0.5);
    close(length(mid), 1, 1e-6);
  });
});

describe('buildRouteSamples', () => {
  it('covers every hop plus the final city', () => {
    const samples = buildRouteSamples(ROUTE);
    expect(samples).toHaveLength((ROUTE.length - 1) * ROUTE_SAMPLES_PER_HOP + 1);
  });

  it('returns an empty list for an empty route', () => {
    expect(buildRouteSamples([])).toEqual([]);
  });

  it('starts above the North Pole and ends above Honolulu', () => {
    const samples = buildRouteSamples(ROUTE);
    const first = samples[0];
    close(first.x, 0, 1e-6);
    close(first.y, GLOBE_RADIUS + SLEIGH_ALTITUDE, 1e-6);
    close(first.z, 0, 1e-6);

    const last = samples[samples.length - 1];
    const honolulu = normalize(latLonToVector3(21.31, -157.86, 1));
    const r = GLOBE_RADIUS + SLEIGH_ALTITUDE;
    close(last.x, honolulu.x * r, 1e-6);
    close(last.y, honolulu.y * r, 1e-6);
    close(last.z, honolulu.z * r, 1e-6);
    expect(last.hop).toBe(ROUTE.length - 1);
  });

  it('rises in the middle of a hop and stays above the surface everywhere', () => {
    const samples = buildRouteSamples(ROUTE);
    const base = GLOBE_RADIUS + SLEIGH_ALTITUDE;
    const mid = samples[ROUTE_SAMPLES_PER_HOP / 2];
    close(mid.t, 0.5);
    close(length(mid), base + SLEIGH_ARC, 1e-6);
    for (const sample of samples) {
      expect(length(sample)).toBeGreaterThanOrEqual(base - 1e-9);
      expect(length(sample)).toBeLessThanOrEqual(base + SLEIGH_ARC + 1e-9);
    }
  });

  it('respects a custom step count', () => {
    const samples = buildRouteSamples(ROUTE.slice(0, 3), 5);
    expect(samples).toHaveLength(2 * 5 + 1);
    expect(samples[4].hop).toBe(0);
    expect(samples[5].hop).toBe(1);
    expect(samples[10].hop).toBe(2);
  });

  it('scales the arc down on short hops between close cities', () => {
    const base = GLOBE_RADIUS + SLEIGH_ALTITUDE;
    // Auckland to Sydney is a short hop. North Pole to Auckland is a long one.
    const shortHop = buildRouteSamples(ROUTE.slice(1, 3), 20);
    const longHop = buildRouteSamples(ROUTE.slice(0, 2), 20);
    const shortMid = length(shortHop[10]) - base;
    const longMid = length(longHop[10]) - base;
    expect(shortMid).toBeGreaterThan(0.05);
    expect(shortMid).toBeLessThan(0.12);
    close(longMid, SLEIGH_ARC, 1e-6);
    expect(shortMid).toBeLessThan(longMid / 3);
  });
});

describe('pointAtFraction', () => {
  it('returns the end points and clamps outside 0 to 1', () => {
    const samples = buildRouteSamples(ROUTE.slice(0, 3), 4);
    expect(pointAtFraction(samples, 0)).toEqual(vec(samples[0].x, samples[0].y, samples[0].z));
    const end = samples[samples.length - 1];
    expect(pointAtFraction(samples, 1)).toEqual(vec(end.x, end.y, end.z));
    expect(pointAtFraction(samples, -2)).toEqual(vec(samples[0].x, samples[0].y, samples[0].z));
    expect(pointAtFraction(samples, 9)).toEqual(vec(end.x, end.y, end.z));
  });

  it('handles empty and single-sample paths', () => {
    expect(pointAtFraction([], 0.5)).toEqual({ x: 0, y: 0, z: 0 });
    const one = [{ x: 1, y: 2, z: 3, hop: 0, t: 0 }];
    expect(pointAtFraction(one, 0.5)).toEqual({ x: 1, y: 2, z: 3 });
  });
});

describe('sleighPoseAt', () => {
  const samples = buildRouteSamples(ROUTE);
  const spans = ROUTE.length - 1;

  it('starts at the North Pole with unit forward and up vectors', () => {
    const pose = sleighPoseAt(samples, 0, ROUTE.length);
    close(pose.position.y, GLOBE_RADIUS + SLEIGH_ALTITUDE, 1e-6);
    close(length(pose.forward), 1, 1e-6);
    close(length(pose.up), 1, 1e-6);
    close(dot(pose.up, normalize(pose.position)), 1, 1e-6);
    // The sleigh climbs out of the first hop, so forward leans away from the surface a little.
    expect(Math.abs(dot(pose.forward, pose.up))).toBeLessThan(0.35);
  });

  it('ends over Honolulu', () => {
    const pose = sleighPoseAt(samples, spans, ROUTE.length);
    const honolulu = normalize(latLonToVector3(21.31, -157.86, 1));
    close(pose.up.x, honolulu.x, 1e-6);
    close(pose.up.y, honolulu.y, 1e-6);
    close(pose.up.z, honolulu.z, 1e-6);
  });

  it('keeps unit forward and up vectors and a bounded bank for every route step', () => {
    for (let progress = 0; progress <= spans; progress += 0.25) {
      const pose = sleighPoseAt(samples, progress, ROUTE.length);
      close(length(pose.forward), 1, 1e-6);
      close(length(pose.up), 1, 1e-6);
      // Forward can lean into a climb or dip, but it never flips against the surface normal.
      expect(Math.abs(dot(pose.forward, pose.up))).toBeLessThan(0.55);
      expect(Math.abs(pose.roll)).toBeLessThanOrEqual(0.55);
      expect(length(pose.position)).toBeGreaterThanOrEqual(GLOBE_RADIUS + SLEIGH_ALTITUDE - 1e-6);
    }
  });

  it('clamps progress outside the route', () => {
    const before = sleighPoseAt(samples, -5, ROUTE.length);
    const atStart = sleighPoseAt(samples, 0, ROUTE.length);
    close(length(sub(before.position, atStart.position)), 0, 1e-9);
    const after = sleighPoseAt(samples, 500, ROUTE.length);
    const atEnd = sleighPoseAt(samples, spans, ROUTE.length);
    close(length(sub(after.position, atEnd.position)), 0, 1e-9);
  });
});

describe('sleighTargetFor', () => {
  const samples = buildRouteSamples(ROUTE);
  const hover = GLOBE_RADIUS + SLEIGH_ALTITUDE + SLEIGH_HOVER_LIFT;
  const tokyo = ROUTE.find((city) => city.id === 'tokyo')!;
  const berlin = ROUTE.find((city) => city.id === 'berlin')!;

  it('hovers over Tokyo at 20:00 UTC on December 24, the city the headline names', () => {
    const overview = getOverview(new Date(Date.UTC(2026, 11, 24, 20, 0)), ROUTE);
    const target = sleighTargetFor(overview, ROUTE, null, samples);
    const expected = cityHoverPosition(tokyo);
    close(length(sub(target, expected)), 0, 1e-9);
    close(length(target), hover, 1e-6);
    const dir = normalize(latLonToVector3(tokyo.lat, tokyo.lon, 1));
    close(dot(normalize(target), dir), 1, 1e-6);
  });

  it('moves over the city the visitor picks', () => {
    const overview = getOverview(new Date(Date.UTC(2026, 11, 24, 20, 0)), ROUTE);
    const target = sleighTargetFor(overview, ROUTE, 'berlin', samples);
    close(length(sub(target, cityHoverPosition(berlin))), 0, 1e-9);
  });

  it('rests at the first stop off season and follows the route path before any city is here now', () => {
    const july = getOverview(new Date(Date.UTC(2026, 6, 1, 12, 0)), ROUTE);
    const off = sleighTargetFor(july, ROUTE, null, samples);
    close(off.x, 0, 1e-6);
    close(off.y, hover, 1e-6);
    close(off.z, 0, 1e-6);

    const early = getOverview(new Date(Date.UTC(2026, 11, 23, 20, 0)), ROUTE);
    const flying = sleighTargetFor(early, ROUTE, null, samples);
    const onPath = sleighPoseAt(samples, early.progress, ROUTE.length).position;
    close(length(sub(flying, onPath)), 0, 1e-9);
  });

  it('follows the United States route and hovers over New York at 04:00 UTC on December 25', () => {
    const usSamples = buildRouteSamples(US_ROUTE);
    const ny = US_ROUTE.find((city) => city.id === 'us-new-york')!;
    const overview = getOverview(new Date(Date.UTC(2026, 11, 25, 4, 0)), US_ROUTE);
    const target = sleighTargetFor(overview, US_ROUTE, null, usSamples);
    close(length(sub(target, cityHoverPosition(ny))), 0, 1e-9);
    // Earlier in the day the route has no here-now city yet, so the sleigh rides the path.
    const early = getOverview(new Date(Date.UTC(2026, 11, 24, 20, 0)), US_ROUTE);
    const onPath = sleighPoseAt(usSamples, early.progress, US_ROUTE.length).position;
    close(length(sub(sleighTargetFor(early, US_ROUTE, null, usSamples), onPath)), 0, 1e-9);
  });
});
