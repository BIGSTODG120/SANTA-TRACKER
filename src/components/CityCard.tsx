import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import type { CityState, Overview } from '../lib/tracker';
import { placeName, statusLabel, wherePhrase } from '../lib/tracker';
import { formatClock, formatLocalDay } from '../lib/format';

const LeafletMap = lazy(() => import('./LeafletMap'));

interface BoundaryProps {
  children: ReactNode;
  onRetry: () => void;
}

class MapBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="map-fallback" role="alert">
          <p>The map needs a network. Santa and the presents still work.</p>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => {
              this.setState({ failed: false });
              this.props.onRetry();
            }}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface CityCardProps {
  state: CityState;
  overview: Overview;
  /** 1 based stop number on the active route. */
  stop: number;
  onDrop: (id: string) => void;
  onClose: () => void;
}

function ignoreCityPick(): void {
  // The map card belongs to one city. City picks happen on the globe and the route list.
}

export default function CityCard({ state, overview, stop, onDrop, onClose }: CityCardProps) {
  const { city, local, status } = state;
  const inSeason = overview.season.inSeason;
  const clock = formatClock(overview.now, city.timeZone);
  const day = formatLocalDay(overview.now, city.timeZone);
  const morning = local.month === 12 && local.day === 25;
  const [mapOpen, setMapOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);

  return (
    <div className="city-card" data-testid="city-card" aria-live="polite">
      <div className="city-card-head">
        <div>
          <p className="city-card-stop" data-testid="city-card-stop">
            Stop {stop} of {overview.totalCount}
          </p>
          <h3 className="city-card-title" data-testid="city-card-name">
            {city.name}
          </h3>
          <p className="city-card-country" data-testid="city-card-country">
            {[city.region, city.country].filter(Boolean).join(' · ')}
          </p>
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
          Christmas morning reached {placeName(city)}. The presents are under the tree.
        </p>
      )}
      {inSeason && status === 'here-now' && (
        <p className="city-card-line">
          {morning
            ? `It is Christmas morning ${wherePhrase(city)}. Santa is still close by.`
            : `It is Christmas Eve night ${wherePhrase(city)}. Look up, Santa is close by.`}
        </p>
      )}
      {inSeason && status === 'on-the-way' && (
        <p className="city-card-line">
          Santa is on his way {wherePhrase(city)}. He arrives at 10:00 PM local time.
        </p>
      )}
      {!inSeason && (
        <p className="city-card-line">
          Santa visits {placeName(city)} when Christmas Eve reaches 10:00 PM local time.
        </p>
      )}

      <div className="city-card-actions">
        <button type="button" className="btn btn-primary" onClick={() => onDrop(city.id)} data-testid="city-drop">
          <span aria-hidden="true">🎁</span> Drop a present here
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="city-map-card">
        {!mapOpen ? (
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setMapOpen(true)} data-testid="city-map-open">
            See the city on the map
          </button>
        ) : (
          <>
            <div className="city-map-head">
              <span className="panel-eyebrow">See the city</span>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setMapOpen(false)} data-testid="city-map-close">
                Hide map
              </button>
            </div>
            <MapBoundary onRetry={() => setAttempt((n) => n + 1)}>
              <Suspense
                key={`${city.id}-${attempt}`}
                fallback={
                  <p className="map-loading" role="status">
                    Loading the map...
                  </p>
                }
              >
                <LeafletMap key={city.id} overview={overview} onSelect={ignoreCityPick} focus={{ lat: city.lat, lon: city.lon }} />
              </Suspense>
            </MapBoundary>
            <p className="city-map-note">Map tiles need a network. They come from OpenStreetMap and Esri.</p>
          </>
        )}
      </div>
    </div>
  );
}
