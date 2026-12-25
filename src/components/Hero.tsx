import { useEffect, useRef, useState } from 'react';
import heroUrl from '../assets/hero.jpg';
import type { Overview } from '../lib/tracker';
import { formatCountdown } from '../lib/format';

interface HeroProps {
  overview: Overview;
  headline: string;
  onStartPreview: () => void;
}

const FLAKE_COUNT = 34;

/** Fixed pseudo random numbers so snow looks the same on every load. */
function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export default function Hero({ overview, headline, onStartPreview }: HeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const [onScreen, setOnScreen] = useState(true);

  useEffect(() => {
    const node = heroRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setOnScreen(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const inSeason = overview.season.inSeason;
  const year = overview.season.seasonYear;

  return (
    <section
      id="top"
      className={`hero${onScreen ? '' : ' is-paused'}`}
      ref={heroRef}
      aria-labelledby="hero-title"
    >
      <div className="hero-art" style={{ backgroundImage: `url(${heroUrl})` }} aria-hidden="true" />
      <div className="hero-shade" aria-hidden="true" />
      <div className="hero-twinkles" aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => (
          <span
            key={i}
            className="twinkle"
            style={{
              left: `${Math.round(seeded(i, 1) * 96) + 2}%`,
              top: `${Math.round(seeded(i, 2) * 46) + 4}%`,
              animationDelay: `${(seeded(i, 3) * 5).toFixed(2)}s`,
              animationDuration: `${(2.6 + seeded(i, 4) * 3.4).toFixed(2)}s`,
            }}
          />
        ))}
      </div>
      <div className="hero-snow" aria-hidden="true">
        {Array.from({ length: FLAKE_COUNT }, (_, i) => (
          <span
            key={i}
            className="flake"
            style={{
              left: `${Math.round(seeded(i, 5) * 100)}%`,
              width: `${(2 + seeded(i, 6) * 4).toFixed(1)}px`,
              height: `${(2 + seeded(i, 6) * 4).toFixed(1)}px`,
              opacity: `${(0.35 + seeded(i, 7) * 0.55).toFixed(2)}`,
              animationDuration: `${(9 + seeded(i, 8) * 12).toFixed(1)}s`,
              animationDelay: `${(-seeded(i, 9) * 18).toFixed(1)}s`,
              '--drift': `${Math.round((seeded(i, 10) - 0.5) * 140)}px`,
            } as React.CSSProperties}
          />
        ))}
      </div>

      <div className="hero-content">
        <p className="kicker">
          <span className="kicker-line" aria-hidden="true" />
          Christmas Eve {year} · A story powered by real local clocks
        </p>
        <h1 id="hero-title" className="hero-title">
          Follow <em>Santa</em> around the world tonight.
        </h1>
        <p className="hero-now" data-testid="status-headline" aria-live="polite">
          <span className={`now-dot${inSeason ? ' is-bright' : ''}`} aria-hidden="true" />
          {headline}
        </p>
        <p className="hero-sub">
          See where Santa is right now and where gifts are already delivered. Every city on the
          route runs on its own real clock.
        </p>

        {!inSeason && (
          <div className="countdown-card" data-testid="countdown">
            <span className="countdown-label">Christmas Eve begins in</span>
            <span className="countdown-value" data-testid="countdown-value">
              {formatCountdown(overview.season.countdownMs)}
            </span>
            <button type="button" className="btn btn-primary" onClick={onStartPreview}>
              Preview Christmas Eve
            </button>
          </div>
        )}

        <div className="hero-actions">
          <a className="btn btn-primary btn-lg" href="#tracker">
            Follow the sleigh
            <span aria-hidden="true"> ↓</span>
          </a>
          <a className="btn btn-ghost btn-lg" href="#route">
            See the city route
          </a>
        </div>
      </div>

      <a className="scroll-cue" href="#tracker" aria-label="Scroll to the tracker map">
        <span aria-hidden="true">⌄</span>
      </a>
    </section>
  );
}
