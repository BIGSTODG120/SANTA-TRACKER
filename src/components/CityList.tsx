import type { Overview } from '../lib/tracker';
import { statusLabel } from '../lib/tracker';
import { formatClock, formatLocalDay } from '../lib/format';

interface CityListProps {
  overview: Overview;
  selectedId: string | null;
  currentId: string | null;
  onSelect: (id: string) => void;
}

export default function CityList({ overview, selectedId, currentId, onSelect }: CityListProps) {
  const inSeason = overview.season.inSeason;
  const firstCity = overview.states[0]?.city.name ?? 'the first stop';
  const lastCity = overview.states[overview.states.length - 1]?.city.name ?? 'the last stop';

  return (
    <div className="route-panel">
      <h3 className="route-subtitle">All the cities on this route</h3>
      <p className="route-hint">
        Christmas morning reaches {firstCity} before it reaches {lastCity}. Tap any city and Santa
        flies there right now. A star marks the city he is visiting.
      </p>
      <ol className="city-grid">
        {overview.states.map((state, index) => {
          const { city, status } = state;
          const isSelected = selectedId === city.id;
          const isCurrent = currentId === city.id;
          const label = statusLabel(status, inSeason);
          return (
            <li key={city.id}>
              <button
                type="button"
                className={`city-row city-row--${inSeason ? status : 'rest'}${isSelected ? ' is-selected' : ''}${isCurrent ? ' is-current' : ''}`}
                onClick={() => onSelect(city.id)}
                aria-pressed={isSelected}
                aria-current={isCurrent ? 'true' : undefined}
                data-testid={`city-row-${city.id}`}
                data-status={inSeason ? status : 'rest'}
                data-current={isCurrent ? 'true' : 'false'}
              >
                <span className="city-index" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className={`city-icon city-icon--${inSeason ? status : 'rest'}`} aria-hidden="true">
                  {isCurrent ? '★' : !inSeason ? '·' : status === 'delivered' ? '✓' : status === 'here-now' ? '★' : '·'}
                </span>
                <span className="city-main">
                  <span className="city-name">{city.name}</span>
                  <span className="city-country">
                    {city.region ? `${city.region} · ${city.country}` : city.country}
                  </span>
                </span>
                <span className="city-meta">
                  <span className="city-clock">{formatClock(overview.now, city.timeZone)}</span>
                  <span className="city-day">{formatLocalDay(overview.now, city.timeZone)}</span>
                  <span className={`city-status city-status--${inSeason ? status : 'rest'}`}>{label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
