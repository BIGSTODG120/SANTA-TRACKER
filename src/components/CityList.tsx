import type { Overview } from '../lib/tracker';
import { statusLabel } from '../lib/tracker';
import { formatClock } from '../lib/format';

interface CityListProps {
  overview: Overview;
  selectedId: string | null;
  pinned: string[];
  onSelect: (id: string) => void;
  onUnpin: (id: string) => void;
}

export default function CityList({ overview, selectedId, pinned, onSelect, onUnpin }: CityListProps) {
  const inSeason = overview.season.inSeason;
  const pinnedStates = overview.states.filter((s) => pinned.includes(s.city.id));

  return (
    <div className="route-panel">
      {pinnedStates.length > 0 && (
        <div className="pinned-block" data-testid="your-stops">
          <h3 className="route-subtitle">
            <span aria-hidden="true">★</span> Your stops
          </h3>
          <ul className="pinned-list">
            {pinnedStates.map((state) => (
              <li key={state.city.id} className="pinned-item">
                <button
                  type="button"
                  className={`pinned-open${selectedId === state.city.id ? ' is-selected' : ''}`}
                  onClick={() => onSelect(state.city.id)}
                >
                  <span className="pinned-name">{state.city.name}</span>
                  <span className="pinned-clock">{formatClock(overview.now, state.city.timeZone)} local</span>
                </button>
                <button
                  type="button"
                  className="pinned-remove"
                  onClick={() => onUnpin(state.city.id)}
                  aria-label={`Remove ${state.city.name} from your stops`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3 className="route-subtitle">Santa&rsquo;s route, east to west</h3>
      <p className="route-hint">
        The sun rises in the east first, so Christmas morning reaches Auckland before it reaches
        Honolulu. Choose any city to see its clock and send a gift.
      </p>
      <ol className="city-grid">
        {overview.states.map((state, index) => {
          const { city, status } = state;
          const isSelected = selectedId === city.id;
          const isPinned = pinned.includes(city.id);
          const label = statusLabel(status, inSeason);
          return (
            <li key={city.id}>
              <button
                type="button"
                className={`city-row city-row--${inSeason ? status : 'rest'}${isSelected ? ' is-selected' : ''}`}
                onClick={() => onSelect(city.id)}
                aria-pressed={isSelected}
                data-testid={`city-row-${city.id}`}
                data-status={inSeason ? status : 'rest'}
              >
                <span className="city-index" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className={`city-icon city-icon--${inSeason ? status : 'rest'}`} aria-hidden="true">
                  {!inSeason && '·'}
                  {inSeason && status === 'delivered' && '✓'}
                  {inSeason && status === 'here-now' && '★'}
                  {inSeason && status === 'on-the-way' && '·'}
                </span>
                <span className="city-main">
                  <span className="city-name">
                    {city.name}
                    {isPinned && (
                      <span className="city-pin" aria-label="In your stops">
                        {' '}
                        ★
                      </span>
                    )}
                  </span>
                  <span className="city-country">{city.country}</span>
                </span>
                <span className="city-meta">
                  <span className="city-clock">{formatClock(overview.now, city.timeZone)}</span>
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
