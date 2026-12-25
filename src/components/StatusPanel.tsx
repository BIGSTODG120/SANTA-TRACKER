import type { Overview } from '../lib/tracker';
import { formatClock, formatPreviewUtc } from '../lib/format';
import { placeName, seasonEndUtc, seasonStartUtc, wherePhrase } from '../lib/tracker';

interface StatusPanelProps {
  overview: Overview;
  previewMs: number | null;
  onPreviewStart: () => void;
  onPreviewChange: (ms: number) => void;
  onPreviewExit: () => void;
}

export default function StatusPanel({
  overview,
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
        <p className="panel-eyebrow">Status right now</p>
        <h2 id="santa-now-title" className="now-title" data-testid="now-title">
          {!inSeason && 'The big night is almost here.'}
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
            Next stop: <strong>{nextStop.city.name}</strong>. The arrival window opens there at 10:00 PM local time.
          </p>
        )}

        {!inSeason && (
          <p className="now-next">
            Christmas Eve is not here yet. Use the time controls below to replay the whole night.
          </p>
        )}

        <div className="stat-row">
          <div className="stat">
            <span className="stat-label">Delivered on this route</span>
            <span className="stat-value stat-value--pop" key={overview.deliveredCount} data-testid="delivered-count">
              {overview.deliveredCount}
              <span className="stat-of"> / {overview.totalCount}</span>
            </span>
            <span className="stat-note">cities past 6:00 AM local time</span>
          </div>
          <div className="stat">
            <span className="stat-label">Arrival window</span>
            <span className="stat-value stat-value--small">10:00 PM to 6:00 AM</span>
            <span className="stat-note">in each city&rsquo;s own time zone</span>
          </div>
        </div>

        <p className="status-honest">
          The sleigh is a story. Every clock on this page is the real local time in that city.
        </p>
      </div>

      <div className="panel travel-card">
        <p className="panel-eyebrow">Replay clock</p>
        {previewMs === null ? (
          <>
            <p className="travel-note">
              {inSeason
                ? 'Jump to any minute of Christmas Eve, or press Play in the hero and chase the sleigh.'
                : 'Christmas is months away. Jump into Christmas Eve and watch the clocks cross the world.'}
            </p>
            <button type="button" className="btn btn-soft" onClick={onPreviewStart} data-testid="preview-start">
              Preview Christmas Eve
            </button>
          </>
        ) : (
          <>
            <label className="travel-label" htmlFor="preview-slider">
              Replay time: <strong data-testid="preview-time">{formatPreviewUtc(previewMs)}</strong>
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
