import { useMemo } from 'react';
import { ROUTE } from '../data/cities';
import { CONTINENTS, MAP_HEIGHT, MAP_WIDTH, pointAlong, polylineLength, project, ringToPoints } from '../data/worldMap';
import type { CityStatus, Overview } from '../lib/tracker';
import { formatClock } from '../lib/format';

interface TrackerMapProps {
  overview: Overview;
  selectedId: string | null;
  pinned: string[];
  onSelect: (id: string) => void;
  bursts: Array<{ key: number; cityId: string }>;
}

const STATUS_WORD: Record<CityStatus, string> = {
  delivered: 'gifts delivered',
  'here-now': 'Santa is here now',
  'on-the-way': 'Santa is on the way',
};

export default function TrackerMap({ overview, selectedId, pinned, onSelect, bursts }: TrackerMapProps) {
  const points = useMemo(() => ROUTE.map((city) => project(city.lat, city.lon)), []);
  const pathD = useMemo(
    () => points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
    [points],
  );
  const pathLength = useMemo(() => polylineLength(points), [points]);
  const ratio = Math.min(1, Math.max(0, overview.progressRatio));
  const trailLength = pathLength * ratio;
  const sleigh = useMemo(() => pointAlong(points, trailLength), [points, trailLength]);

  const stateById = useMemo(() => new Map(overview.states.map((s) => [s.city.id, s])), [overview]);

  return (
    <div
      className="map-wrap"
      data-testid="map"
      role="group"
      aria-label="Santa's route map. Choose a city dot or a city in the list to see its status."
    >
      <svg
        className="map-svg"
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <radialGradient id="ocean" cx="50%" cy="38%" r="80%">
            <stop offset="0%" stopColor="#122a5c" />
            <stop offset="55%" stopColor="#0a1736" />
            <stop offset="100%" stopColor="#050b1c" />
          </radialGradient>
          <linearGradient id="land" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d3a5f" />
            <stop offset="100%" stopColor="#12284a" />
          </linearGradient>
          <linearGradient id="trail" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffe6a6" />
            <stop offset="60%" stopColor="#f4c86a" />
            <stop offset="100%" stopColor="#ff9d5c" />
          </linearGradient>
          <radialGradient id="auroraWash" cx="50%" cy="20%" r="70%">
            <stop offset="0%" stopColor="#4fe3c1" stopOpacity="0.16" />
            <stop offset="45%" stopColor="#8f7bff" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#8f7bff" stopOpacity="0" />
          </radialGradient>
          <filter id="softGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#ocean)" />
        <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#auroraWash)" />

        <g className="map-grid" aria-hidden="true">
          {[30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((lon) => {
            const x = project(0, lon - 180).x;
            return <line key={`lon-${lon}`} x1={x} y1="0" x2={x} y2={MAP_HEIGHT} />;
          })}
          {[-60, -30, 0, 30, 60].map((lat) => {
            const y = project(lat, 0).y;
            return <line key={`lat-${lat}`} x1="0" y1={y} x2={MAP_WIDTH} y2={y} />;
          })}
        </g>

        <g className="map-land" aria-hidden="true">
          {CONTINENTS.map((continent) => (
            <polygon key={continent.id} points={ringToPoints(continent.ring)} />
          ))}
        </g>

        <path d={pathD} className="route-base" aria-hidden="true" />

        {trailLength > 0 && (
          <path
            d={pathD}
            className="route-trail"
            aria-hidden="true"
            strokeDasharray={`${trailLength.toFixed(1)} ${pathLength.toFixed(1)}`}
            filter="url(#softGlow)"
          />
        )}

        <g
          className="sleigh"
          data-testid="sleigh"
          transform={`translate(${sleigh.x.toFixed(1)} ${sleigh.y.toFixed(1)}) rotate(${sleigh.angle.toFixed(1)})`}
          aria-hidden="true"
        >
          <circle r="15" className="sleigh-halo" />
          <g className="sleigh-body">
            <path d="M-17 8 C -7 12, 7 12, 19 5" className="sleigh-runner" />
            <path d="M-11 1 C -7 -5, 3 -5, 9 -1 L 11 5 C 3 7, -5 7, -11 5 Z" className="sleigh-cart" />
            <circle cx="-7" cy="-3" r="3.4" className="sleigh-sack" />
            <circle cx="17" cy="-2" r="1.6" className="sleigh-lamp" />
          </g>
        </g>
      </svg>

      <div className="map-markers">
        {ROUTE.map((city, index) => {
          const state = stateById.get(city.id);
          const point = points[index];
          if (!state || !point) return null;
          const isSelected = selectedId === city.id;
          const isPinned = pinned.includes(city.id);
          const clock = formatClock(overview.now, city.timeZone);
          const percentX = (point.x / MAP_WIDTH) * 100;
          const labelSide = percentX > 82 ? ' label-left' : percentX < 12 ? ' label-right' : '';
          return (
            <button
              key={city.id}
              type="button"
              className={`marker marker--${state.status}${isSelected ? ' is-selected' : ''}${isPinned ? ' is-pinned' : ''}${labelSide}`}
              style={{ left: `${percentX}%`, top: `${(point.y / MAP_HEIGHT) * 100}%` }}
              onClick={() => onSelect(city.id)}
              aria-pressed={isSelected}
              aria-label={`${city.name}, ${city.country}. ${STATUS_WORD[state.status]}. Local time ${clock}.`}
              data-testid={`city-marker-${city.id}`}
            >
              <span className="marker-dot" aria-hidden="true" />
              {isPinned && (
                <span className="marker-star" aria-hidden="true">
                  ★
                </span>
              )}
              <span className="marker-label" aria-hidden="true">
                {city.name}
              </span>
            </button>
          );
        })}

        {bursts.map((burst) => {
          const index = ROUTE.findIndex((c) => c.id === burst.cityId);
          const point = points[index];
          if (!point) return null;
          return (
            <span
              key={burst.key}
              className="gift-burst"
              aria-hidden="true"
              style={{ left: `${(point.x / MAP_WIDTH) * 100}%`, top: `${(point.y / MAP_HEIGHT) * 100}%` }}
            >
              <svg viewBox="0 0 32 32" width="26" height="26" focusable="false">
                <rect x="5" y="13" width="22" height="15" rx="2" fill="#e0334c" />
                <rect x="3" y="10" width="26" height="6" rx="2" fill="#ff6b7d" />
                <rect x="14" y="10" width="4" height="18" fill="#f4c86a" />
                <path d="M16 10c-4-6-10-4-8 0 1 2 4 1 8 0zm0 0c4-6 10-4 8 0-1 2-4 1-8 0z" fill="#f4c86a" />
              </svg>
            </span>
          );
        })}
      </div>
    </div>
  );
}
