import { Component, lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import heroArt from '../assets/hero-art.jpg';
import StarTrails from './StarTrails';
import { ROUTES, ROUTE_IDS, type City, type RouteId } from '../data/cities';
import type { Overview } from '../lib/tracker';
import type { ShowPhase } from '../lib/show';
import type { GlobeDrop } from '../three/Globe';

const Scene3D = lazy(() => import('../three/Scene3D'));

interface HeroStageProps {
  overview: Overview;
  cities: readonly City[];
  routeId: RouteId;
  spotCaption: string;
  headline: string;
  use3D: boolean;
  reduced: boolean;
  sceneReady: boolean;
  selectedId: string | null;
  currentCityId: string | null;
  phase: ShowPhase;
  gifts: Record<string, number>;
  drops: GlobeDrop[];
  skyCity: City | null;
  nowMs: number;
  snowHard: boolean;
  forBanner: { key: number; name: string } | null;
  chase: boolean;
  moving: boolean;
  resetSignal: number;
  onSelect: (id: string) => void;
  onDropHere: () => void;
  onReady: () => void;
  onToggleChase: () => void;
  onResetView: () => void;
  onRouteChange: (id: RouteId) => void;
  children?: ReactNode;
}

interface Flake {
  left: number;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
}

function makeFlakes(): Flake[] {
  return Array.from({ length: 26 }, (_, index) => {
    const a = (index * 37) % 97;
    const b = (index * 53) % 89;
    return {
      left: ((index * 41) % 100) + (a % 5) * 0.4,
      size: 2 + (a % 5),
      duration: 7 + (b % 9),
      delay: -(a % 12),
      drift: (b - 44) * 2,
      opacity: 0.4 + ((a % 5) / 10),
    };
  });
}

/**
 * If the 3D scene throws while loading or drawing, the stage falls back to the
 * cover poster and the HTML controls keep working.
 */
class SceneBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Full bleed stage. With WebGL and normal motion it shows the living 3D show
 * over Star Trails, with the BIGSTODG cover art as the loading poster. Without
 * WebGL, or with reduced motion, the cover art stays put and every control
 * still works.
 */
export default function HeroStage({
  overview,
  cities,
  routeId,
  spotCaption,
  headline,
  use3D,
  reduced,
  sceneReady,
  selectedId,
  currentCityId,
  phase,
  gifts,
  drops,
  skyCity,
  nowMs,
  snowHard,
  forBanner,
  chase,
  moving,
  resetSignal,
  onSelect,
  onDropHere,
  onReady,
  onToggleChase,
  onResetView,
  onRouteChange,
  children,
}: HeroStageProps) {
  const flakes = useMemo(() => makeFlakes(), []);
  const [sceneFailed, setSceneFailed] = useState(false);
  const inSeason = overview.season.inSeason;
  const mayLive = use3D && !reduced && !sceneFailed;
  const showScene = mayLive && sceneReady;

  return (
    <section
      id="top"
      className={`hero-stage${mayLive ? ' is-3d' : ' is-poster'}${showScene ? ' is-ready' : ''}${reduced ? ' is-reduced' : ''}`}
      aria-labelledby="hero-title"
      data-testid="hero-stage"
    >
      <div className="hero-bg" aria-hidden="true">
        <img
          className="hero-poster"
          src={heroArt}
          alt=""
          data-testid="hero-poster"
          decoding="async"
          fetchPriority="high"
        />
        {showScene && (
          <div className="hero-sky">
            <StarTrails hue={205} count={340} />
          </div>
        )}
        {!showScene && !reduced && (
          <div className={`hero-snow${snowHard ? ' is-hard' : ''}`} data-testid="snow-layer">
            {flakes.map((flake, index) => (
              <span
                key={index}
                className="flake"
                style={{
                  left: `${flake.left}%`,
                  width: flake.size,
                  height: flake.size,
                  opacity: flake.opacity,
                  animationDuration: `${snowHard ? flake.duration * 0.35 : flake.duration}s`,
                  animationDelay: `${flake.delay}s`,
                  ['--drift' as string]: `${flake.drift}px`,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {mayLive && <div className="hero-veil" aria-hidden="true" />}

      {showScene && (
        <p className="scene-caption" data-testid="santa-position">
          {spotCaption}
        </p>
      )}

      {forBanner && (
        <p className="for-banner" aria-hidden="true" data-testid="for-banner" key={forBanner.key}>
          For {forBanner.name}!
        </p>
      )}

      <div className="hero-copy">
        <p className="kicker">
          <span className="kicker-line" aria-hidden="true" />
          Live show · {cities.length} cities · one sleigh
        </p>
        <h1 id="hero-title" className="hero-title">
          Watch Santa cross a <em>living Earth.</em>
        </h1>
        <p className="hero-now" data-testid="hero-headline">
          <span className={`now-dot${inSeason && overview.hereNow.length > 0 ? ' is-bright' : ''}`} aria-hidden="true" />
          {headline}
        </p>
        <div className="route-switch" role="group" aria-label="Choose a route">
          <span className="route-switch-label">Route</span>
          {ROUTE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={`route-option${routeId === id ? ' is-on' : ''}`}
              aria-pressed={routeId === id}
              onClick={() => onRouteChange(id)}
              data-testid={`route-${id}`}
            >
              {ROUTES[id].label}
            </button>
          ))}
        </div>
        <p className="hero-sub">
          Santa never stops. Tap a city to fly there, or tap a town to drop a present.
        </p>
        <p className="hero-honest" data-testid="honest-line">
          The sleigh is a story. Every clock here is the real local time.
        </p>
        {mayLive ? (
          <p className="hero-note" data-testid="hero-note">
            {showScene
              ? 'Drag to look around. The camera follows the sleigh.'
              : 'Lighting the sky. The cover art holds the stage until the 3D world is ready.'}
          </p>
        ) : (
          <p className="hero-note" data-testid="poster-note">
            {reduced
              ? 'Reduced motion is on, so the world stays still. Press Play, pick a city or drop a present any time.'
              : sceneFailed
                ? 'The 3D world stopped, so the cover art holds the stage. The clocks, presents and letters still work.'
                : '3D needs WebGL. The cover art holds the stage. The clocks, presents and letters still work.'}
          </p>
        )}
      </div>

      {children}

      {mayLive && (
        <div className="hero-scene" data-testid="hero-scene">
          <SceneBoundary onFail={() => setSceneFailed(true)}>
            <Suspense fallback={null}>
              <Scene3D
                overview={overview}
                cities={cities}
                selectedId={selectedId}
                currentCityId={currentCityId}
                phase={phase}
                gifts={gifts}
                drops={drops}
                skyCity={skyCity}
                nowMs={nowMs}
                snowBoost={snowHard}
                chase={chase}
                moving={moving}
                resetSignal={resetSignal}
                onSelect={onSelect}
                onDropHere={onDropHere}
                onReady={onReady}
                onContextLost={() => setSceneFailed(true)}
              />
            </Suspense>
          </SceneBoundary>
        </div>
      )}

      {showScene && (
        <div className="scene-controls" role="group" aria-label="3D scene controls" data-testid="scene-controls">
          <button
            type="button"
            className={`btn btn-ghost btn-small${chase ? ' is-on' : ''}`}
            aria-pressed={chase}
            onClick={onToggleChase}
            data-testid="chase-toggle"
          >
            Follow the sleigh
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={onResetView} data-testid="view-reset">
            Reset view
          </button>
        </div>
      )}
    </section>
  );
}
