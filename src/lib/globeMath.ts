/**
 * Pure 3D math for the globe, the route and the sleigh path.
 * No Three.js import here, so the unit tests run in plain Node.
 *
 * Axis convention, chosen to line up with the equirectangular Earth texture
 * on a Three.js SphereGeometry:
 * - longitude 0 sits on +X
 * - longitude +90 sits on -Z
 * - latitude +90 sits on +Y
 */

import type { City } from '../data/cities';
import { sleighSpotFor, type Overview } from './tracker';

export const GLOBE_RADIUS = 1.6;
/** Height of the sleigh path above the globe surface at the cities. */
export const SLEIGH_ALTITUDE = 0.16;
/** Extra lift while the sleigh hovers over a city. */
export const SLEIGH_HOVER_LIFT = 0.06;
/** Extra height the sleigh gains in the middle of a long hop. Short hops scale it down. */
export const SLEIGH_ARC = 0.34;
/** A hop this wide (in radians) or wider gets the full arc height. */
export const SLEIGH_ARC_FULL_ANGLE = 1.2;
export const ROUTE_SAMPLES_PER_HOP = 20;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface RouteSample extends Vec3 {
  /** Index of the hop this sample belongs to. */
  hop: number;
  /** 0 to 1 progress through the hop. */
  t: number;
}

export interface SleighPose {
  position: Vec3;
  forward: Vec3;
  up: Vec3;
  roll: number;
}

export interface LatLon {
  lat: number;
  lon: number;
}

export function vec(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(a: Vec3, k: number): Vec3 {
  return { x: a.x * k, y: a.y * k, z: a.z * k };
}

export function length(a: Vec3): number {
  return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
}

export function normalize(a: Vec3): Vec3 {
  const len = length(a);
  if (len < 1e-9) return { x: 0, y: 0, z: 0 };
  return { x: a.x / len, y: a.y / len, z: a.z / len };
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function lerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Real latitude and longitude to a point on a sphere of the given radius. */
export function latLonToVector3(lat: number, lon: number, radius: number = GLOBE_RADIUS): Vec3 {
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  return {
    x: radius * cosPhi * Math.cos(lambda),
    y: radius * Math.sin(phi),
    z: -radius * cosPhi * Math.sin(lambda),
  };
}

/** Shortest arc between two directions on the unit sphere. */
export function slerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  const na = normalize(a);
  const nb = normalize(b);
  const cosine = clamp(dot(na, nb), -1, 1);
  if (cosine > 0.9995) return normalize(lerpVec(na, nb, t));
  const theta = Math.acos(cosine);
  const sinTheta = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / sinTheta;
  const wb = Math.sin(t * theta) / sinTheta;
  return {
    x: na.x * wa + nb.x * wb,
    y: na.y * wa + nb.y * wb,
    z: na.z * wa + nb.z * wb,
  };
}

/**
 * The sleigh path: one great-circle arc per hop, with a rise in the middle of
 * each hop. Samples cover every hop plus the final city.
 */
export function buildRouteSamples(
  cities: ReadonlyArray<LatLon>,
  stepsPerHop: number = ROUTE_SAMPLES_PER_HOP,
  radius: number = GLOBE_RADIUS,
): RouteSample[] {
  if (cities.length === 0) return [];
  const out: RouteSample[] = [];
  for (let i = 0; i < cities.length - 1; i += 1) {
    const a = latLonToVector3(cities[i].lat, cities[i].lon, 1);
    const b = latLonToVector3(cities[i + 1].lat, cities[i + 1].lon, 1);
    // Short hops between close cities get a smaller arc, so the sleigh keeps a
    // steady climb instead of pitching straight up between neighbors.
    const angle = Math.acos(clamp(dot(a, b), -1, 1));
    const arc = SLEIGH_ARC * Math.min(1, angle / SLEIGH_ARC_FULL_ANGLE);
    for (let s = 0; s < stepsPerHop; s += 1) {
      const t = s / stepsPerHop;
      const dir = slerpVec(a, b, t);
      const r = radius + SLEIGH_ALTITUDE + Math.sin(Math.PI * t) * arc;
      out.push({ x: dir.x * r, y: dir.y * r, z: dir.z * r, hop: i, t });
    }
  }
  const last = cities[cities.length - 1];
  const dir = normalize(latLonToVector3(last.lat, last.lon, 1));
  const r = radius + SLEIGH_ALTITUDE;
  out.push({ x: dir.x * r, y: dir.y * r, z: dir.z * r, hop: cities.length - 1, t: 0 });
  return out;
}

/** Position along the sampled path. `u` runs from 0 to 1 over the whole route. */
export function pointAtFraction(samples: ReadonlyArray<RouteSample>, u: number): Vec3 {
  if (samples.length === 0) return vec(0, 0, 0);
  if (samples.length === 1) return vec(samples[0].x, samples[0].y, samples[0].z);
  const f = clamp(u, 0, 1) * (samples.length - 1);
  const i = Math.min(samples.length - 2, Math.floor(f));
  const t = f - i;
  return lerpVec(samples[i], samples[i + 1], t);
}

/**
 * Full sleigh pose at a route progress value from 0 to routeLength - 1
 * (route steps, the same unit the tracker logic uses).
 */
export function sleighPoseAt(
  samples: ReadonlyArray<RouteSample>,
  progress: number,
  routeLength: number,
): SleighPose {
  const spans = Math.max(1, routeLength - 1);
  const u = clamp(progress / spans, 0, 1);
  const position = pointAtFraction(samples, u);
  const before = pointAtFraction(samples, Math.max(0, u - 0.004));
  const after = pointAtFraction(samples, Math.min(1, u + 0.004));
  const forward = normalize(sub(after, before));
  const up = normalize(position);
  const right = normalize(cross(up, forward));
  // Bank into the turn. The heading change across the sleigh tells us which way it leans.
  const turn = dot(sub(forward, normalize(sub(position, before))), right);
  const roll = clamp(turn * 9, -0.55, 0.55);
  return { position, forward, up, roll };
}

/** Hover point a little above a city, on the sleigh's flight lane. */
export function cityHoverPosition(city: LatLon, radius: number = GLOBE_RADIUS): Vec3 {
  const dir = normalize(latLonToVector3(city.lat, city.lon, 1));
  const r = radius + SLEIGH_ALTITUDE + SLEIGH_HOVER_LIFT;
  return { x: dir.x * r, y: dir.y * r, z: dir.z * r };
}

/**
 * Where the sleigh should be for the current overview. It sits over the city
 * the hero names, sits over a city the visitor picks, or rides the route path
 * when there is no here-now city yet.
 */
export function sleighTargetFor(
  overview: Overview,
  cities: ReadonlyArray<City>,
  selectedId: string | null,
  samples: ReadonlyArray<RouteSample>,
): Vec3 {
  const selected = selectedId ? cities.find((city) => city.id === selectedId) ?? null : null;
  const spot = sleighSpotFor(overview, selected);
  if (spot.kind === 'flying') {
    return sleighPoseAt(samples, overview.progress, cities.length).position;
  }
  const city = spot.city ?? cities[0];
  return city ? cityHoverPosition(city) : vec(0, GLOBE_RADIUS + SLEIGH_ALTITUDE + SLEIGH_HOVER_LIFT, 0);
}
