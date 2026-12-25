import type { CityState, Overview } from '../lib/tracker';
import { placeName, statusLabel, wherePhrase } from '../lib/tracker';
import { formatClock, formatLocalDay } from '../lib/format';

interface CityCardProps {
  state: CityState;
  overview: Overview;
  pinned: boolean;
  giftedBefore: boolean;
  onDeliver: (id: string) => void;
  onTogglePin: (id: string) => void;
  onClose: () => void;
}

export default function CityCard({
  state,
  overview,
  pinned,
  giftedBefore,
  onDeliver,
  onTogglePin,
  onClose,
}: CityCardProps) {
  const { city, local, status } = state;
  const inSeason = overview.season.inSeason;
  const clock = formatClock(overview.now, city.timeZone);
  const day = formatLocalDay(overview.now, city.timeZone);
  const morning = local.month === 12 && local.day === 25;

  return (
    <div className="city-card" data-testid="city-card" aria-live="polite">
      <div className="city-card-head">
        <div>
          <h3 className="city-card-title" data-testid="city-card-name">
            {city.name}
          </h3>
          <p className="city-card-country">{city.country}</p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close city details">
          ✕
        </button>
      </div>

      <p className={`badge badge--${status}${inSeason ? '' : ' badge--rest'}`} data-testid="city-card-status">
        {statusLabel(status, inSeason)}
      </p>

      <p className="city-card-line">
        Local clock: <strong>{clock}</strong>, {day}.
      </p>

      {inSeason && status === 'delivered' && (
        <p className="city-card-line">
          Christmas morning reached {placeName(city)} at 6:00 AM local time. The gifts are under the tree.
        </p>
      )}
      {inSeason && status === 'here-now' && (
        <p className="city-card-line">
          {morning
            ? `It is the first hour of Christmas morning ${wherePhrase(city)}. Santa is still in the neighborhood.`
            : `It is Christmas Eve night ${wherePhrase(city)}. Look up, Santa is in the neighborhood.`}
        </p>
      )}
      {inSeason && status === 'on-the-way' && (
        <p className="city-card-line">
          Santa is due {wherePhrase(city)} at 10:00 PM local time, then the gift cutoff is 6:00 AM on
          December 25.
        </p>
      )}
      {!inSeason && (
        <p className="city-card-line">
          Santa visits {placeName(city)} once Christmas Eve reaches 10:00 PM local time on December 24.
        </p>
      )}
      {city.note && <p className="city-card-note">{city.note}</p>}

      <div className="city-card-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onDeliver(city.id)}
          data-testid="deliver-button"
        >
          <span aria-hidden="true">🎁</span> {giftedBefore ? 'Send another gift' : 'Deliver a gift here'}
        </button>
        <button
          type="button"
          className={`btn btn-ghost${pinned ? ' is-on' : ''}`}
          onClick={() => onTogglePin(city.id)}
          aria-pressed={pinned}
          data-testid="pin-button"
        >
          <span aria-hidden="true">{pinned ? '★' : '☆'}</span> {pinned ? 'In your stops' : 'Add to your stops'}
        </button>
      </div>
    </div>
  );
}
