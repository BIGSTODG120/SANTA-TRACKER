/**
 * Distance and slew helpers. Real great-circle math on a round Earth
 * (mean radius 6371.0088 km).
 */

export const EARTH_RADIUS_KM = 6371.0088;
export const KM_TO_MILES = 0.621371192;

export interface LatLonPoint {
  lat: number;
  lon: number;
}

const RAD = Math.PI / 180;

/** Great-circle distance in km between two points. */
export function haversineKm(a: LatLonPoint, b: LatLonPoint): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLon = (b.lon - a.lon) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Direction from the centre of the globe to a point on it, in globe coordinates. */
export function pointToLatLon(p: { x: number; y: number; z: number }): LatLonPoint {
  const len = Math.hypot(p.x, p.y, p.z) || 1;
  const lat = Math.asin(Math.max(-1, Math.min(1, p.y / len)));
  const lon = Math.atan2(-p.z, p.x);
  return { lat: lat / RAD, lon: lon / RAD };
}

export function formatKm(km: number): string {
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km).toLocaleString('en-US')} km`;
}

export function formatMiles(km: number): string {
  const miles = km * KM_TO_MILES;
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles).toLocaleString('en-US')} mi`;
}

export interface DistanceInfo {
  km: number;
  miles: number;
  label: string;
  /** Plain estimate note for the card. */
  note: string;
}

/** Distance from the sleigh's story position to a city, labelled as an estimate. */
export function distanceInfo(from: LatLonPoint, to: LatLonPoint): DistanceInfo {
  const km = haversineKm(from, to);
  return {
    km,
    miles: km * KM_TO_MILES,
    label: `${formatKm(km)} (${formatMiles(km)})`,
    note: 'Estimate from the story route. This is not live tracking data.',
  };
}
