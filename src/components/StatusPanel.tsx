import type { Overview } from '../lib/tracker';
import { formatClock, formatPreviewUtc } from '../lib/format';
import { placeName, seasonEndUtc, seasonStartUtc, wherePhrase } from '../lib/tracker';

interface StatusPanelProps {
  overview: Overview;
  gifts: number;
  cheer: number;
  previewMs: number | null;
  onPreviewStart: () => void;
  onPreviewChange: (ms: number) => void;
  onPreviewExit: () => void;
}

export function cheerWord(cheer: number): string {
  if (cheer >= 100) return 'Full sleigh of cheer';
  if (cheer >= 85) return 'Gleaming';
  if (cheer >= 60) return 'Bright';
  if (cheer >= 35) return 'Warming up';
  return 'Quiet night';
}

export default function StatusPanel({
  overview,
  gifts,
  cheer,
  previewMs,
  onPreviewStart,
  onPreviewChange,
  onPreviewExit,
}: StatusPanelProps) {
  const inSeason = overview.season.inSeason;
  // Keep the slider on one year while a visitor scrubs, even at the last minute of the season.
  const year = previewMs !== null ? new Date(previewMs).getUTCFullYear() : overview.season.seasonYear;
  const hereNow = overview.hereNow;
  const nextStop = overview.nextStop;

  return (
    <aside className="status-panel" aria-labelledby="santa-now-title">
      <div className="panel now-card">
        <p className="panel-eyebrow">Santa right now</p>
        <h2 id="santa-now-title" className="now-title" data-testid="now-title">
          {!inSeason && 'Santa is resting.'}
          {inSeason && hereNow.length > 0 && (
            <>
              Santa is <span className="gold">{wherePhrase(hereNow[0].city)}</span>
              {hereNow.length > 1 ? ` and ${hereNow.length - 1} more` : ''}.
            </>
          )}
          {inSeason && hereNow.length === 0 && overview.current && (
            <>
              Santa is flying to <span className="gold">{placeName(overview.current.city)}</span>.
            </>
          )}
          {inSeason && hereNow.length === 0 && !overview.current && 'Santa finished the whole route.'}
        </h2>

        {inSeason && hereNow.length > 0 && (
          <ul className="now-list" aria-label="Cities where Santa is here now">
            {hereNow.map((state) => (
              <li key={state.city.id}>
                <span className="now-city">{state.city.name}</span>
                <span className="now-clock">{formatClock(overview.now, state.city.timeZone)} local</span>
              </li>
            ))}
          </ul>
        )}

        {inSeason && nextStop && (
          <p className="now-next">
            Next stop: <strong>{nextStop.city.name}</strong>. Santa is due there at 10:00 PM local time.
          </p>
        )}

        {!inSeason && (
          <p className="now-next">
            Christmas Eve is not here yet. Use the time machine below to watch the whole night.
          </p>
        )}

        <div className="stat-row">
          <div className="stat">
            <span className="stat-label">Gifts delivered by Santa</span>
            <span className="stat-value" data-testid="delivered-count">
              {overview.deliveredCount}
              <span className="stat-of"> / {overview.totalCount}</span>
            </span>
            <span className="stat-note">cities on the route</span>
          </div>
          <div className="stat">
            <span className="stat-label">Gifts you sent</span>
            <span className="stat-value" data-testid="gift-count">
              {gifts}
            </span>
            <span className="stat-note">tap a city and send one</span>
          </div>
        </div>

        <div className="cheer">
          <div className="cheer-head">
            <span className="stat-label">Cheer meter</span>
            <span className="cheer-value" data-testid="cheer-word">
              {cheerWord(cheer)} · {cheer}
            </span>
          </div>
          <div
            className="cheer-track"
            role="progressbar"
            aria-label="Cheer meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={cheer}
            aria-valuetext={`${cheer} of 100, ${cheerWord(cheer)}`}
            data-testid="cheer-bar"
          >
            <span className="cheer-fill" style={{ width: `${cheer}%` }} />
          </div>
          <p className="cheer-note">You raise the cheer with every gift, stop and letter.</p>
        </div>
      </div>

      <div className="panel travel-card">
        <p className="panel-eyebrow">Time machine</p>
        {previewMs === null ? (
          <>
            <p className="travel-note">
              {inSeason
                ? 'Want to see the whole night again? Jump to any minute of Christmas Eve.'
                : 'Christmas is months away. Jump into Christmas Eve and watch Santa cross the world.'}
            </p>
            <button type="button" className="btn btn-soft" onClick={onPreviewStart} data-testid="preview-start">
              Preview Christmas Eve
            </button>
          </>
        ) : (
          <>
            <label className="travel-label" htmlFor="preview-slider">
              Preview time: <strong data-testid="preview-time">{formatPreviewUtc(previewMs)}</strong>
            </label>
            <input
              id="preview-slider"
              className="travel-slider"
              data-testid="preview-slider"
              type="range"
              min={seasonStartUtc(year).getTime()}
              max={seasonEndUtc(year).getTime() - 15 * 60 * 1000}
              step={15 * 60 * 1000}
              value={previewMs}
              onChange={(event) => onPreviewChange(Number(event.target.value))}
            />
            <div className="travel-scale" aria-hidden="true">
              <span>Dec 24, 00:00 in the east</span>
              <span>Dec 26 in the west</span>
            </div>
            <button type="button" className="btn btn-ghost btn-small" onClick={onPreviewExit} data-testid="preview-exit">
              Back to real time
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
