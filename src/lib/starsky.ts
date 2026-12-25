/**
 * Real star dome built from the Yale Bright Star Catalogue subset.
 * Positions are computed for an observer's latitude and longitude at one
 * instant with local sidereal time, then placed on a large scene dome.
 */
import { altAzToScene, starAltAz } from './astro';

export interface RawStar {
  hr: number;
  ra: number;
  dec: number;
  mag: number;
  con: string;
  name: string;
}

export interface SkyStar {
  hr: number;
  x: number;
  y: number;
  z: number;
  mag: number;
  name: string;
}

export interface SkyLabel {
  text: string;
  x: number;
  y: number;
  z: number;
  stars: number;
}

export interface SkyModel {
  radius: number;
  stars: SkyStar[];
  labels: SkyLabel[];
  visible: number;
}

/** IAU three letter constellation abbreviations used by the Bright Star Catalogue. */
export const CONSTELLATION_NAMES: Record<string, string> = {
  And: 'Andromeda', Ant: 'Antlia', Aps: 'Apus', Aqr: 'Aquarius', Aql: 'Aquila', Ara: 'Ara', Ari: 'Aries',
  Aur: 'Auriga', Boo: 'Bootes', Cae: 'Caelum', Cam: 'Camelopardalis', Cnc: 'Cancer', CVn: 'Canes Venatici',
  CMa: 'Canis Major', CMi: 'Canis Minor', Cap: 'Capricornus', Car: 'Carina', Cas: 'Cassiopeia', Cen: 'Centaurus',
  Cep: 'Cepheus', Cet: 'Cetus', Cha: 'Chamaeleon', Cir: 'Circinus', Col: 'Columba', Com: 'Coma Berenices',
  CrA: 'Corona Australis', CrB: 'Corona Borealis', Crv: 'Corvus', Crt: 'Crater', Cru: 'Crux', Cyg: 'Cygnus',
  Del: 'Delphinus', Dor: 'Dorado', Dra: 'Draco', Equ: 'Equuleus', Eri: 'Eridanus', For: 'Fornax', Gem: 'Gemini',
  Gru: 'Grus', Her: 'Hercules', Hor: 'Horologium', Hya: 'Hydra', Hyi: 'Hydrus', Ind: 'Indus', Lac: 'Lacerta',
  Leo: 'Leo', LMi: 'Leo Minor', Lep: 'Lepus', Lib: 'Libra', Lup: 'Lupus', Lyn: 'Lynx', Lyr: 'Lyra', Men: 'Mensa',
  Mic: 'Microscopium', Mon: 'Monoceros', Mus: 'Musca', Nor: 'Norma', Oct: 'Octans', Oph: 'Ophiuchus', Ori: 'Orion',
  Pav: 'Pavo', Peg: 'Pegasus', Per: 'Perseus', Phe: 'Phoenix', Pic: 'Pictor', Psc: 'Pisces', PsA: 'Piscis Austrinus',
  Pup: 'Puppis', Pyx: 'Pyxis', Ret: 'Reticulum', Sge: 'Sagitta', Sgr: 'Sagittarius', Sco: 'Scorpius',
  Scl: 'Sculptor', Sct: 'Scutum', Ser: 'Serpens', Sex: 'Sextans', Tau: 'Taurus', Tel: 'Telescopium',
  Tri: 'Triangulum', TrA: 'Triangulum Australe', Tuc: 'Tucana', UMa: 'Ursa Major', UMi: 'Ursa Minor',
  Vel: 'Vela', Vir: 'Virgo', Vol: 'Volans', Vul: 'Vulpecula',
};

/** Read the shipped star rows: [hr, ra, dec, mag, constellation, name]. */
export function parseStars(raw: unknown): RawStar[] {
  const stars = (raw as { stars?: unknown[] } | null)?.stars;
  if (!Array.isArray(stars)) return [];
  const out: RawStar[] = [];
  for (const row of stars) {
    if (!Array.isArray(row) || row.length < 5) continue;
    const [hr, ra, dec, mag, con, name] = row;
    if (![hr, ra, dec, mag].every((value) => typeof value === 'number' && Number.isFinite(value))) continue;
    out.push({ hr, ra, dec, mag, con: typeof con === 'string' ? con : '', name: typeof name === 'string' ? name : '' });
  }
  return out;
}

export const SKY_RADIUS = 34;

/** Place every visible star and constellation label on the scene sky dome. */
export function buildSkyModel(
  stars: readonly RawStar[],
  lat: number,
  lon: number,
  ms: number,
  radius = SKY_RADIUS,
): SkyModel {
  const placed: SkyStar[] = [];
  const groups = new Map<string, { x: number; y: number; z: number; count: number; bright: number }>();
  let visible = 0;
  for (const star of stars) {
    const { alt, az } = starAltAz(star.ra, star.dec, lat, lon, ms);
    if (alt < 0) continue;
    visible += 1;
    const dir = altAzToScene(alt, az);
    placed.push({ hr: star.hr, x: dir.x * radius, y: dir.y * radius, z: dir.z * radius, mag: star.mag, name: star.name });
    if (star.con && star.mag <= 4.5) {
      const g = groups.get(star.con) ?? { x: 0, y: 0, z: 0, count: 0, bright: 9 };
      g.x += dir.x;
      g.y += dir.y;
      g.z += dir.z;
      g.count += 1;
      g.bright = Math.min(g.bright, star.mag);
      groups.set(star.con, g);
    }
  }
  const labels: SkyLabel[] = [];
  for (const [con, g] of groups) {
    if (g.count < 3) continue;
    const len = Math.hypot(g.x, g.y, g.z) || 1;
    const dir = { x: g.x / len, y: g.y / len, z: g.z / len };
    if (Math.asin(Math.max(-1, Math.min(1, dir.y))) < 0.14) continue; // label only above about 8 degrees
    labels.push({
      text: CONSTELLATION_NAMES[con] ?? con,
      x: dir.x * radius * 0.98,
      y: dir.y * radius * 0.98,
      z: dir.z * radius * 0.98,
      stars: g.count,
    });
  }
  // Keep the labels readable: the brightest constellations first, at most 18.
  const brightByCode = new Map<string, number>();
  for (const star of stars) {
    const current = brightByCode.get(star.con);
    if (current === undefined || star.mag < current) brightByCode.set(star.con, star.mag);
  }
  const ordered = labels
    .map((label) => ({ label, bright: brightByCode.get(Object.keys(CONSTELLATION_NAMES).find((k) => CONSTELLATION_NAMES[k] === label.text) ?? '') ?? 9 }))
    .sort((a, b) => a.bright - b.bright)
    .slice(0, 18)
    .map((item) => item.label);
  return { radius, stars: placed, labels: ordered, visible };
}
