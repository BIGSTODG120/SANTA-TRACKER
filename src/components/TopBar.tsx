interface TopBarProps {
  soundOn: boolean;
  onToggleSound: () => void;
  showTapHint: boolean;
}

export default function TopBar({ soundOn, onToggleSound, showTapHint }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <a className="wordmark" href="#top">
          <span className="wordmark-star" aria-hidden="true">
            ✦
          </span>
          <span className="wordmark-text">SANTA TRACKER</span>
          <span className="wordmark-by">by BIGSTODG</span>
        </a>
        <div className="topbar-actions">
          {/* The slot keeps its height on phones, so the hint can vanish without moving the page. */}
          <div className="hint-slot" data-testid="tap-hint-slot">
            {showTapHint && (
              <span className="tap-hint" id="tap-hint" data-testid="tap-hint">
                <span aria-hidden="true">👆</span> Tap once for bells
              </span>
            )}
          </div>
          <button
            type="button"
            className="sound-toggle"
            onClick={onToggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Sound on. Press to mute.' : 'Sound off. Press for music and bells.'}
            aria-describedby={showTapHint ? 'tap-hint' : undefined}
            data-testid="sound-toggle"
          >
            <span aria-hidden="true">{soundOn ? '🔔' : '🔇'}</span>
            <span>{soundOn ? 'Sound on' : 'Sound off'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
