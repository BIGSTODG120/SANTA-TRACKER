import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { City } from '../data/cities';
import type { CityStatus, Overview } from '../lib/tracker';
import type { ShowPhase } from '../lib/show';
import {
  GLOBE_RADIUS,
  buildRouteSamples,
  latLonToVector3,
  sleighTargetFor,
  type RouteSample,
} from '../lib/globeMath';
import Globe, { type GlobeDrop } from './Globe';
import Sky from './Sky';
import SantaSleigh, { type SleighLive } from './SantaSleigh';

const STATUS_WORD: Record<CityStatus, string> = {
  delivered: 'Delivered',
  'here-now': 'Santa is here now',
  'on-the-way': 'Santa is on the way',
};

export interface Scene3DProps {
  overview: Overview;
  cities: readonly City[];
  selectedId: string | null;
  currentCityId: string | null;
  phase: ShowPhase;
  gifts: Record<string, number>;
  drops: GlobeDrop[];
  skyCity: City | null;
  nowMs: number;
  snowBoost: boolean;
  chase: boolean;
  moving: boolean;
  resetSignal: number;
  onSelect: (id: string) => void;
  onDropHere: () => void;
  onReady: () => void;
  /** Called when the browser loses the WebGL context, so the stage can show the poster. */
  onContextLost?: () => void;
}

function defaultView(distance: number, compact: boolean): THREE.Vector3 {
  return new THREE.Vector3(compact ? 0.32 : 0.2, 0.24, 0.95).normalize().multiplyScalar(distance);
}

/** Counts rendered frames for the stage and for tests, and reports when the scene is live. */
function FrameProbe({
  onReady,
  nodeRef,
  active,
}: {
  onReady: () => void;
  nodeRef: RefObject<HTMLDivElement | null>;
  active: boolean;
}) {
  const frames = useRef(0);
  const done = useRef(false);
  useFrame(() => {
    // A frame already in flight when the tab hides still runs once. It does not count.
    if (!active) return;
    frames.current += 1;
    if (nodeRef.current) nodeRef.current.dataset.frames = String(frames.current);
    if (!done.current && frames.current >= 4) {
      done.current = true;
      onReady();
    }
  });
  return null;
}

/** Requests a fresh frame whenever the scene wakes up from a pause. */
function ResumeKick({ active }: { active: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (active) invalidate();
  }, [active, invalidate]);
  return null;
}

/** Projects city beacons on the globe into screen space and moves the HTML hotspots. */
function HotspotSync({ hotspotRefs, cities }: { hotspotRefs: RefObject<Map<string, HTMLButtonElement>>; cities: readonly City[] }) {
  const { camera, size } = useThree();
  const work = useMemo(
    () => ({
      vec: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      camDir: new THREE.Vector3(),
      last: [] as string[],
      dirs: cities.map((city) => {
        const v = latLonToVector3(city.lat, city.lon, 1);
        return new THREE.Vector3(v.x, v.y, v.z).normalize();
      }),
    }),
    [cities],
  );
  useFrame(() => {
    const map = hotspotRefs.current;
    if (!map) return;
    for (let i = 0; i < cities.length; i += 1) {
      const el = map.get(cities[i].id);
      if (!el) continue;
      work.normal.copy(work.dirs[i]);
      work.vec.copy(work.normal).multiplyScalar(GLOBE_RADIUS + 0.02);
      work.camDir.copy(camera.position).sub(work.vec).normalize();
      const facing = work.normal.dot(work.camDir);
      work.vec.project(camera);
      const x = (work.vec.x * 0.5 + 0.5) * size.width;
      const y = (-work.vec.y * 0.5 + 0.5) * size.height;
      const visible = facing > 0.1;
      const key = `${x.toFixed(1)}|${y.toFixed(1)}|${visible ? '1' : '0'}`;
      if (work.last[i] === key) continue;
      work.last[i] = key;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.opacity = visible ? '1' : '0';
      el.style.pointerEvents = visible ? 'auto' : 'none';
      const tab = visible ? 0 : -1;
      if (el.tabIndex !== tab) el.tabIndex = tab;
    }
  });
  return null;
}

interface RigProps {
  cities: readonly City[];
  selectedId: string | null;
  chase: boolean;
  live: RefObject<SleighLive>;
  resetSignal: number;
}

/** Camera rig: fly in, slow orbit at rest, follow the sleigh, or look at the chosen city. */
function Rig({ cities, selectedId, chase, live, resetSignal }: RigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const compact = size.width < 760 || size.height > size.width * 1.15;
  const baseDistance = compact ? 8.6 : 6.5;
  const goal = useRef(new THREE.Vector3(0, 0, 6));
  const focus = useRef(false);
  const fly = useRef(0);
  const dragging = useRef(false);
  const lastTouch = useRef(-10000);
  const lastReset = useRef(resetSignal);
  const tmp = useMemo(
    () => ({
      chasePos: new THREE.Vector3(),
      origin: new THREE.Vector3(0, 0, 0),
      target: new THREE.Vector3(),
    }),
    [],
  );

  useEffect(() => {
    const isReset = resetSignal !== lastReset.current;
    lastReset.current = resetSignal;
    if (chase) {
      focus.current = false;
      return;
    }
    focus.current = true;
    if (!isReset && selectedId) {
      const city = cities.find((c) => c.id === selectedId);
      if (city) {
        const d = latLonToVector3(city.lat, city.lon, 1);
        goal.current
          .set(d.x, d.y, d.z)
          .normalize()
          .multiplyScalar(baseDistance)
          .add(new THREE.Vector3(0, baseDistance * 0.12, 0));
        return;
      }
    }
    goal.current.copy(defaultView(baseDistance, compact));
  }, [cities, selectedId, resetSignal, chase, baseDistance, compact]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const dt = Math.min(0.05, delta);
    fly.current += dt;
    const flyEase = 1 - Math.pow(1 - Math.min(1, fly.current / 2.8), 3);
    if (fly.current < 0.06) {
      camera.position.copy(defaultView(baseDistance, compact)).multiplyScalar(1.85);
      camera.position.y += baseDistance * 0.22;
    }
    if (chase) {
      controls.enabled = true;
      const src = live.current;
      if (src) {
        const dist = baseDistance * (compact ? 0.15 : 0.155);
        tmp.chasePos
          .copy(src.pos)
          .addScaledVector(src.up, dist * 0.62)
          .addScaledVector(src.forward, -dist * 1.35);
        const k = 1 - Math.exp(-dt * 2.2);
        camera.position.lerp(tmp.chasePos, k);
        controls.target.lerp(src.pos, k);
      }
      controls.autoRotate = false;
    } else {
      controls.enabled = true;
      if (focus.current) {
        const k = 1 - Math.exp(-dt * (2.1 + (1 - flyEase) * 3.4));
        camera.position.lerp(goal.current, k);
        controls.target.lerp(tmp.origin, 1 - Math.exp(-dt * 3));
        if (camera.position.distanceTo(goal.current) < 0.05) focus.current = false;
      } else {
        controls.target.lerp(tmp.origin, 1 - Math.exp(-dt * 2.2));
      }
      const idle = performance.now() - lastTouch.current > 2400;
      controls.autoRotate = fly.current > 3 && !selectedId && !focus.current && !dragging.current && idle;
      controls.autoRotateSpeed = 0.42;
    }
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={2.9}
      maxDistance={11}
      rotateSpeed={0.55}
      zoomSpeed={0.75}
      onStart={() => {
        dragging.current = true;
      }}
      onEnd={() => {
        dragging.current = false;
        lastTouch.current = performance.now();
      }}
    />
  );
}

interface SceneContentsProps extends Scene3DProps {
  hotspotRefs: RefObject<Map<string, HTMLButtonElement>>;
  stageRef: RefObject<HTMLDivElement | null>;
  active: boolean;
}

function SceneContents({
  overview,
  cities,
  selectedId,
  currentCityId,
  phase,
  gifts,
  drops,
  skyCity,
  nowMs,
  snowBoost,
  chase,
  moving,
  resetSignal,
  onDropHere,
  onReady,
  hotspotRefs,
  stageRef,
  active,
}: SceneContentsProps) {
  const samples: RouteSample[] = useMemo(() => buildRouteSamples(cities), [cities]);
  const targetCityId = selectedId ?? currentCityId;
  const target = useMemo(
    () => sleighTargetFor(overview, cities, targetCityId, samples),
    [overview, cities, targetCityId, samples],
  );
  const live = useRef<SleighLive>({
    pos: new THREE.Vector3(0, GLOBE_RADIUS + 0.16, 0),
    forward: new THREE.Vector3(0, 0, 1),
    up: new THREE.Vector3(0, 1, 0),
  });

  return (
    <>
      <ambientLight intensity={0.55} color="#5f7bd6" />
      <directionalLight position={[6, 4, 5]} intensity={1.15} color="#dfe8ff" />
      <directionalLight position={[-7, 2, -6]} intensity={0.4} color="#6f8dff" />
      <Sky city={skyCity} ms={nowMs} snowBoost={snowBoost} />
      <Globe
        overview={overview}
        selectedId={selectedId}
        currentCityId={currentCityId}
        phase={phase}
        gifts={gifts}
        drops={drops}
        onDropHere={onDropHere}
      />
      <SantaSleigh target={target} live={live} moving={moving} />
      <Rig cities={cities} selectedId={selectedId} chase={chase} live={live} resetSignal={resetSignal} />
      <HotspotSync hotspotRefs={hotspotRefs} cities={cities} />
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.36} luminanceThreshold={0.88} luminanceSmoothing={0.3} mipmapBlur radius={0.55} />
      </EffectComposer>
      <ResumeKick active={active} />
      <FrameProbe onReady={onReady} nodeRef={stageRef} active={active} />
    </>
  );
}

/**
 * The living 3D world: a real globe, real geometry for Santa, the sleigh and
 * four reindeer, a snow village, falling presents, a real star sky, the moon
 * and a camera that follows the sleigh. Loaded as its own chunk.
 */
export default function Scene3D({
  overview,
  cities,
  selectedId,
  currentCityId,
  phase,
  gifts,
  drops,
  skyCity,
  nowMs,
  snowBoost,
  chase,
  moving,
  resetSignal,
  onSelect,
  onDropHere,
  onReady,
  onContextLost,
}: Scene3DProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const hotspotRefs = useRef(new Map<string, HTMLButtonElement>());
  // Start paused in a hidden tab, then wake on the first visible frame.
  const [active, setActive] = useState(() => typeof document === 'undefined' || !document.hidden);

  // Pause the render loop when the canvas is off screen or the tab is hidden.
  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    let onScreen = true;
    const inViewport = () => {
      const rect = node.getBoundingClientRect();
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < window.innerHeight &&
        rect.right > 0 &&
        rect.left < window.innerWidth
      );
    };
    const update = () => setActive(!document.hidden && (onScreen || inViewport()));
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) onScreen = entry.isIntersecting;
          update();
        },
        { threshold: 0.04 },
      );
      observer.observe(node);
    }
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
    window.addEventListener('resize', update);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pageshow', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const registerHotspot = useCallback((id: string, el: HTMLButtonElement | null) => {
    if (el) hotspotRefs.current.set(id, el);
    else hotspotRefs.current.delete(id);
  }, []);

  return (
    <div className="scene3d" ref={wrapRef} data-testid="scene3d">
      <Canvas
        className="scene3d-canvas"
        data-testid="scene3d-canvas"
        dpr={[1, 1.75]}
        frameloop={active ? 'always' : 'never'}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [1.2, 1.4, 6], fov: 38, near: 0.1, far: 120 }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.12;
          gl.setClearColor(0x000000, 0);
          // Stop the default page error, then let the stage switch to the cover poster.
          gl.domElement.addEventListener(
            'webglcontextlost',
            (event) => {
              event.preventDefault();
              onContextLost?.();
            },
            false,
          );
        }}
      >
        <Suspense fallback={null}>
          <SceneContents
            overview={overview}
            cities={cities}
            selectedId={selectedId}
            currentCityId={currentCityId}
            phase={phase}
            gifts={gifts}
            drops={drops}
            skyCity={skyCity}
            nowMs={nowMs}
            snowBoost={snowBoost}
            chase={chase}
            moving={moving}
            resetSignal={resetSignal}
            onSelect={onSelect}
            onDropHere={onDropHere}
            onReady={onReady}
            hotspotRefs={hotspotRefs}
            stageRef={wrapRef}
            active={active}
          />
        </Suspense>
      </Canvas>

      <div className="hotspots" role="group" aria-label="Cities on the 3D globe">
        {overview.states.map((state) => {
          const city = state.city;
          const isSelected = selectedId === city.id;
          const isCurrent = currentCityId === city.id;
          const giftCount = gifts[city.id] ?? 0;
          const giftWord = `${giftCount} ${giftCount === 1 ? 'gift' : 'gifts'}`;
          const place = city.region ? `${city.name}, ${city.region}` : `${city.name}, ${city.country}`;
          return (
            <button
              key={city.id}
              type="button"
              ref={(el) => registerHotspot(city.id, el)}
              className={`hotspot hotspot--${state.status}${isSelected ? ' is-selected' : ''}${isCurrent ? ' is-current' : ''}`}
              onClick={() => onSelect(city.id)}
              aria-pressed={isSelected}
              aria-label={`${city.name}${giftCount > 0 ? ` · ${giftWord}` : ''}. ${place}. ${isCurrent ? 'Santa is here now.' : STATUS_WORD[state.status] + '.'} Tap to fly there.`}
              data-testid={`beacon-${city.id}`}
            >
              <span className="hotspot-dot" aria-hidden="true" />
              {isCurrent && (
                <span className="hotspot-star" aria-hidden="true">
                  ★
                </span>
              )}
              <span className="hotspot-label" aria-hidden="true">
                {city.name}
                {giftCount > 0 ? ` · ${giftWord}` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
