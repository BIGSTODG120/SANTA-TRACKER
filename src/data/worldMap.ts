/**
 * Stylized world map, hand drawn for this project by BIGSTODG.
 * Shapes are coarse polygons in [longitude, latitude] pairs. They describe
 * continents, not borders, and they are drawn for a storybook look.
 * No third party map data is used, so no third party map licence applies.
 */

export type Ring = ReadonlyArray<readonly [number, number]>;

export const CONTINENTS: ReadonlyArray<{ id: string; ring: Ring }> = [
  {
    id: 'north-america',
    ring: [
      [-168, 65], [-166, 68], [-156, 71], [-140, 70], [-125, 70], [-110, 69], [-95, 72], [-82, 74],
      [-70, 68], [-62, 60], [-55, 52], [-65, 47], [-71, 44], [-76, 39], [-80, 32], [-81, 25],
      [-84, 30], [-90, 29], [-97, 26], [-97, 21], [-91, 19], [-88, 16], [-83, 10], [-78, 8],
      [-82, 8], [-88, 14], [-96, 16], [-105, 20], [-110, 24], [-117, 32], [-122, 37], [-124, 45],
      [-130, 54], [-140, 60], [-152, 59], [-162, 56], [-166, 60],
    ],
  },
  {
    id: 'greenland',
    ring: [[-45, 83], [-20, 80], [-22, 70], [-42, 60], [-52, 64], [-58, 72], [-70, 78]],
  },
  {
    id: 'south-america',
    ring: [
      [-80, 10], [-72, 12], [-62, 10], [-52, 4], [-48, -1], [-35, -6], [-38, -14], [-48, -25],
      [-58, -35], [-63, -42], [-68, -52], [-73, -54], [-75, -46], [-72, -36], [-71, -20], [-80, -5],
      [-79, 2],
    ],
  },
  {
    id: 'eurasia',
    ring: [
      [-10, 36], [-9, 43], [-2, 44], [-2, 48], [4, 52], [8, 57], [12, 55], [18, 58], [22, 66],
      [28, 71], [40, 68], [55, 70], [70, 72], [90, 75], [110, 74], [130, 72], [160, 70], [178, 67],
      [170, 60], [160, 55], [155, 50], [142, 54], [135, 45], [130, 42], [128, 35], [122, 31],
      [121, 25], [110, 20], [105, 10], [100, 6], [98, 15], [95, 20], [90, 22], [80, 15], [77, 8],
      [72, 20], [66, 25], [57, 26], [50, 30], [44, 38], [36, 36], [28, 36], [24, 40], [19, 41],
      [14, 38], [12, 44], [6, 43], [0, 38], [-5, 36],
    ],
  },
  {
    id: 'britain',
    ring: [[-5, 50], [-3, 54], [-3, 58], [0, 58], [2, 53], [1, 51]],
  },
  {
    id: 'africa',
    ring: [
      [-17, 15], [-16, 28], [-6, 35], [10, 37], [20, 32], [32, 31], [35, 24], [43, 12], [51, 12],
      [42, -1], [40, -15], [35, -24], [28, -33], [18, -34], [12, -18], [9, -1], [0, 5], [-8, 4],
      [-14, 10],
    ],
  },
  {
    id: 'madagascar',
    ring: [[44, -16], [50, -15], [48, -25], [45, -25]],
  },
  {
    id: 'japan',
    ring: [[130, 31], [136, 34], [141, 40], [145, 44], [141, 38], [137, 35], [131, 33]],
  },
  {
    id: 'southeast-asia',
    ring: [[95, 5], [105, -6], [115, -8], [130, -5], [140, -3], [135, 0], [120, 0], [110, 2], [100, 5]],
  },
  {
    id: 'australia',
    ring: [
      [114, -22], [122, -18], [131, -12], [137, -12], [143, -11], [146, -19], [153, -25],
      [153, -33], [148, -38], [140, -38], [132, -32], [122, -34], [115, -34], [113, -26],
    ],
  },
  {
    id: 'new-zealand',
    ring: [[172, -34], [176, -38], [178, -38], [174, -42], [170, -46], [167, -46], [168, -42], [172, -40]],
  },
  {
    id: 'antarctica',
    ring: [
      [-180, -70], [-160, -78], [-120, -74], [-90, -72], [-60, -64], [-30, -70], [0, -70], [30, -68],
      [60, -67], [90, -66], [120, -66], [150, -70], [180, -72], [180, -86], [-180, -86],
    ],
  },
];

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 520;
export const MAP_PAD = 18;

/** Equirectangular projection with a small padding so markers never sit on the edge. */
export function project(lat: number, lon: number): { x: number; y: number } {
  const innerW = MAP_WIDTH - MAP_PAD * 2;
  const innerH = MAP_HEIGHT - MAP_PAD * 2;
  return {
    x: MAP_PAD + ((lon + 180) / 360) * innerW,
    y: MAP_PAD + ((90 - lat) / 180) * innerH,
  };
}

export interface MapPoint {
  x: number;
  y: number;
}

export interface PointOnLine extends MapPoint {
  /** Heading in degrees, from the previous point to the next one. */
  angle: number;
}

export function polylineLength(points: readonly MapPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

/** Point and heading at a distance along the route polyline. */
export function pointAlong(points: readonly MapPoint[], distance: number): PointOnLine {
  if (points.length === 0) return { x: 0, y: 0, angle: 0 };
  const first = points[0];
  if (points.length === 1) return { x: first.x, y: first.y, angle: 0 };
  const total = polylineLength(points);
  let left = Math.min(total, Math.max(0, distance));
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const segment = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= segment || i === points.length - 1) {
      const t = segment === 0 ? 0 : Math.min(1, left / segment);
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      };
    }
    left -= segment;
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y, angle: 0 };
}

export function ringToPoints(ring: Ring): string {
  return ring
    .map(([lon, lat]) => {
      const p = project(lat, lon);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');
}
