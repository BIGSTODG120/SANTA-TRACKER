interface ShowDeckProps {
  cityName: string | null;
  place: string;
  localClock: string;
  localDay: string;
  statusText: string;
  presentCount: number;
  playing: boolean;
  calm: boolean;
  onTogglePlay: () => void;
  onMakeSnow: () => void;
  snowHard: boolean;
  forName: string;
  onForName: (value: string) => void;
  onDropPresent: () => void;
}

/** Big friendly dashboard for small fingers: where Santa is, the time there, presents and play. */
export default function ShowDeck({
  cityName,
  place,
  localClock,
  localDay,
  statusText,
  presentCount,
  playing,
  calm,
  onTogglePlay,
  onMakeSnow,
  snowHard,
  forName,
  onForName,
  onDropPresent,
}: ShowDeckProps) {
  return (
    <div className="show-deck" data-testid="show-deck">
      <div className="deck-card deck-where">
        <p className="deck-label">Santa is at</p>
        <p className="deck-city" data-testid="show-city">
          {cityName ?? 'the North Pole'}
        </p>
        <p className="deck-place">{place}</p>
      </div>

      <div className="deck-card deck-when">
        <p className="deck-label">Local time</p>
        <p className="deck-clock" data-testid="show-clock">
          {localClock}
        </p>
        <p className="deck-place">
          {localDay} · <span data-testid="show-status">{statusText}</span>
        </p>
      </div>

      <div className="deck-card deck-presents">
        <p className="deck-label">Presents dropped</p>
        <p className="deck-count" data-testid="present-count">
          {presentCount.toLocaleString('en-US')}
        </p>
        <p className="deck-place">Every present Santa drops today</p>
      </div>

      <div className="deck-controls">
        <button
          type="button"
          className={`btn btn-primary deck-big${playing ? ' is-playing' : ''}`}
          onClick={onTogglePlay}
          aria-pressed={playing}
          data-testid="play-toggle"
        >
          <span aria-hidden="true">{playing ? '⏸' : '▶'}</span>
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>
        <button
          type="button"
          className={`btn deck-big deck-snow${snowHard ? ' is-on' : ''}`}
          onClick={onMakeSnow}
          aria-pressed={snowHard}
          data-testid="make-snow"
        >
          <span aria-hidden="true">❄</span>
          <span>{snowHard ? (calm ? 'Snow stays calm' : 'Snowing hard!') : 'Make it snow'}</span>
        </button>
        <button type="button" className="btn btn-ghost deck-big" onClick={onDropPresent} data-testid="drop-present">
          <span aria-hidden="true">🎁</span>
          <span>Drop a present</span>
        </button>
      </div>

      <div className="deck-for">
        <label className="deck-label" htmlFor="for-input">
          Who gets a present?
        </label>
        <input
          id="for-input"
          className="text-input"
          type="text"
          value={forName}
          onChange={(event) => onForName(event.target.value.slice(0, 20))}
          maxLength={20}
          placeholder="Type a name"
          autoComplete="off"
          data-testid="for-input"
          aria-describedby="for-hint"
        />
        <p id="for-hint" className="deck-place" data-testid="for-hint">
          {forName.trim() ? `Next drops say: For ${forName.trim()}!` : 'Type a name and each drop calls it out.'}
        </p>
      </div>
    </div>
  );
}
