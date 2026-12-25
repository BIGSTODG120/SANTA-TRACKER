import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { City, RouteId } from './data/cities';
import { ROUTES } from './data/cities';
import {
  getCityState,
  getOverview,
  headlineFor,
  placeName,
  statusLabel,
} from './lib/tracker';
import { globalRoute, loadCityIndex, type CityIndex } from './lib/cityIndex';
import {
  createShow,
  jumpToShow,
  showCityId,
  stepShow,
  type ShowEvent,
  type ShowState,
} from './lib/show';
import {
  WISH_MAX_ITEMS,
  loadWishes,
  makeId,
  sanitizeWishes,
  saveWishes,
  type Wish,
} from './lib/storage';
import { playBells, startMusic, stopMusic, unlockAudio } from './lib/sound';
import { formatClock, formatLocalDay } from './lib/format';
import TopBar from './components/TopBar';
import HeroStage from './components/HeroStage';
import ShowDeck from './components/ShowDeck';
import CitySearch from './components/CitySearch';
import CityList from './components/CityList';
import CityCard from './components/CityCard';
import Reveal from './components/Reveal';
import WishList from './components/WishList';
import type { GlobeDrop } from './three/Globe';

const TICK_MS = 120;
const PRESENTS_KEY = 'santa-tracker:presents:v1';
const FOR_KEY = 'santa-tracker:for:v1';
const DROP_FX_MS = 1700;
const SNOW_MS = 4200;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

function canUseWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function dayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function loadPresentCount(): number {
  try {
    const raw = JSON.parse(window.localStorage.getItem(PRESENTS_KEY) ?? 'null') as unknown;
    if (!raw || typeof raw !== 'object') return 0;
    const record = raw as { day?: unknown; count?: unknown };
    if (record.day !== dayKey(new Date())) return 0;
    if (typeof record.count !== 'number' || !Number.isFinite(record.count)) return 0;
    return Math.min(99_999_999, Math.max(0, Math.floor(record.count)));
  } catch {
    return 0;
  }
}

function savePresentCount(count: number): void {
  try {
    window.localStorage.setItem(PRESENTS_KEY, JSON.stringify({ day: dayKey(new Date()), count }));
  } catch {
    // The counter still climbs for this visit.
  }
}

function cleanName(value: unknown): string {
  if (typeof value !== 'string') return '';
  let out = '';
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (code >= 32 && code !== 127) out += ch;
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, 20);
}

/** While someone types, keep interior spaces so two word names work. */
function typingName(value: string): string {
  let out = '';
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (code >= 32 && code !== 127) out += ch;
  }
  return out.slice(0, 20);
}

function loadForName(): string {
  try {
    return cleanName(window.localStorage.getItem(FOR_KEY) ?? '');
  } catch {
    return '';
  }
}

function saveForName(name: string): void {
  try {
    window.localStorage.setItem(FOR_KEY, name);
  } catch {
    // Optional storage. The name still works for this visit.
  }
}

export default function App() {
  const [realNow, setRealNow] = useState<number>(() => Date.now());
  const [routeId, setRouteId] = useState<RouteId>('world');
  const [index, setIndex] = useState<CityIndex | null>(null);
  const [floatIndexFailed, setFloatIndexFailed] = useState(false);
  const [extras, setExtras] = useState<City[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wishes, setWishes] = useState<Wish[]>(() => loadWishes());
  const [presentCount, setPresentCount] = useState<number>(() => loadPresentCount());
  const [gifts, setGifts] = useState<Record<string, number>>({});
  const [drops, setDrops] = useState<GlobeDrop[]>([]);
  const [forName, setForName] = useState<string>(() => loadForName());
  const [forBanner, setForBanner] = useState<{ key: number; name: string } | null>(null);

  const [reduced, setReduced] = useState(prefersReducedMotion);
  const [webgl] = useState(canUseWebGL);
  const [sceneReady, setSceneReady] = useState(false);
  const [playing, setPlaying] = useState<boolean>(() => !prefersReducedMotion());
  const [chase, setChase] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [snowHard, setSnowHard] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [audioAwake, setAudioAwake] = useState(false);

  // Refs the show tick reads without restarting the interval.
  const showLiveRef = useRef<ShowState>(createShow([]));
  const presentRef = useRef(presentCount);
  const forNameRef = useRef(forName);
  const soundOnRef = useRef(soundOn);
  const cityNameRef = useRef<Map<string, string>>(new Map());
  const dropKeyRef = useRef(0);
  const bannerKeyRef = useRef(0);
  const bannerTimer = useRef<number | null>(null);
  const snowTimer = useRef<number | null>(null);
  const lastTickRef = useRef(0);
  const presentDayRef = useRef(dayKey(new Date()));
  const dropTimers = useRef<Set<number>>(new Set());
  const indexRef = useRef<CityIndex | null>(null);
  const indexPromiseRef = useRef<Promise<CityIndex> | null>(null);
  const cardDockRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const prevSelectedRef = useRef<string | null>(null);

  const use3D = webgl && !reduced;

  useEffect(() => {
    const id = window.setInterval(() => setRealNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // The big city list loads only when someone searches, finds a city or picks Top 40.
  const loadIndexOnce = useCallback((): Promise<CityIndex> => {
    if (indexRef.current) return Promise.resolve(indexRef.current);
    if (!indexPromiseRef.current) {
      setFloatIndexFailed(false);
      indexPromiseRef.current = loadCityIndex()
        .then((loaded) => {
          indexRef.current = loaded;
          setIndex(loaded);
          return loaded;
        })
        .catch((error: unknown) => {
          indexPromiseRef.current = null;
          setFloatIndexFailed(true);
          throw error;
        });
    }
    return indexPromiseRef.current;
  }, []);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      const next = query.matches;
      setReduced(next);
      if (next) {
        setPlaying(false);
        setSnowHard(false);
      }
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(
    () => () => {
      dropTimers.current.forEach((id) => window.clearTimeout(id));
      dropTimers.current.clear();
      if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
      if (snowTimer.current !== null) window.clearTimeout(snowTimer.current);
    },
    [],
  );

  // The first tap or key press lets the browser start audio. Until then everything stays quiet.
  // The hint hides after the gesture finishes, so the first tap never misses its button.
  useEffect(() => {
    const settle = () => {
      setAudioAwake(true);
      window.removeEventListener('click', settle);
      window.removeEventListener('keyup', settle);
    };
    const wake = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key === 'Tab') return;
      unlockAudio();
      if (soundOnRef.current) startMusic(true);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      window.addEventListener('click', settle);
      window.addEventListener('keyup', settle);
    };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      window.removeEventListener('click', settle);
      window.removeEventListener('keyup', settle);
      stopMusic();
    };
  }, []);

  const baseCities = useMemo<readonly City[]>(() => {
    if (routeId === 'global') return index ? globalRoute(index).cities : [];
    return ROUTES[routeId].cities;
  }, [routeId, index]);

  const cities = useMemo<readonly City[]>(() => {
    const known = new Set(baseCities.map((city) => city.id));
    const extraList = extras.filter((city) => !known.has(city.id));
    if (extraList.length === 0) return baseCities;
    return [...baseCities, ...extraList];
  }, [baseCities, extras]);

  const [show, setShow] = useState<ShowState>(() => createShow(ROUTES.world.cities.map((city) => city.id)));

  const activeShow = useMemo<ShowState>(() => {
    const ids = cities.map((city) => city.id);
    if (show.order.length === ids.length && show.order.every((id, i) => id === ids[i])) return show;
    return createShow(ids, 0);
  }, [show, cities]);

  // Simple name lookup for the hot path.
  const nameMap = useMemo(() => new Map(cities.map((city) => [city.id, city.name])), [cities]);
  useEffect(() => {
    cityNameRef.current = nameMap;
  }, [nameMap]);
  useEffect(() => {
    showLiveRef.current = activeShow;
  }, [activeShow]);
  useEffect(() => {
    presentRef.current = presentCount;
  }, [presentCount]);
  useEffect(() => {
    forNameRef.current = forName;
  }, [forName]);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const applyDrop = useCallback((cityId: string) => {
    const today = dayKey(new Date());
    let base = presentRef.current;
    if (today !== presentDayRef.current) {
      // A new local day starts the counter fresh, even if the page stayed open.
      presentDayRef.current = today;
      base = 0;
    }
    const nextCount = base + 1;
    presentRef.current = nextCount;
    setPresentCount(nextCount);
    savePresentCount(nextCount);
    setGifts((prev) => ({ ...prev, [cityId]: (prev[cityId] ?? 0) + 1 }));
    dropKeyRef.current += 1;
    const key = dropKeyRef.current;
    setDrops((prev) => [...prev.slice(-11), { key, cityId }]);
    const dropTimer = window.setTimeout(() => {
      dropTimers.current.delete(dropTimer);
      setDrops((prev) => prev.filter((drop) => drop.key !== key));
    }, DROP_FX_MS);
    dropTimers.current.add(dropTimer);
    const name = forNameRef.current.trim();
    if (name) {
      bannerKeyRef.current += 1;
      setForBanner({ key: bannerKeyRef.current, name });
      if (bannerTimer.current !== null) window.clearTimeout(bannerTimer.current);
      bannerTimer.current = window.setTimeout(() => setForBanner(null), DROP_FX_MS);
    }
    playBells('gift', soundOnRef.current);
  }, []);

  const applyEvents = useCallback(
    (events: ShowEvent[]) => {
      for (const event of events) {
        if (event.type === 'drop') applyDrop(event.cityId);
        if (event.type === 'arrive') playBells('select', soundOnRef.current);
      }
    },
    [applyDrop],
  );

  // The show clock: steps the state machine while playing. Pauses in a hidden tab.
  useEffect(() => {
    if (!playing) return;
    lastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      if (document.hidden) {
        lastTickRef.current = performance.now();
        return;
      }
      const now = performance.now();
      const dt = now - lastTickRef.current;
      lastTickRef.current = now;
      const prev = showLiveRef.current;
      const step = stepShow(prev, dt);
      showLiveRef.current = step.state;
      // Only re-render when something the page shows has changed, not every tick.
      if (
        step.state.phase !== prev.phase ||
        step.state.index !== prev.index ||
        step.state.dropped !== prev.dropped ||
        step.state.order.length !== prev.order.length
      ) {
        setShow(step.state);
      }
      if (step.events.length > 0) applyEvents(step.events);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [playing, applyEvents]);

  // Escape closes the city card.
  useEffect(() => {
    if (!selectedId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId]);

  const ready = cities.length > 0;
  const overview = useMemo(() => (ready ? getOverview(new Date(realNow), cities) : null), [ready, realNow, cities]);
  const headline = overview ? headlineFor(overview) : '';
  const inSeason = overview?.season.inSeason ?? false;
  const selectedCity = useMemo(
    () => (selectedId ? cities.find((city) => city.id === selectedId) ?? null : null),
    [selectedId, cities],
  );
  const selectedState = useMemo(
    () => (overview && selectedCity ? overview.states.find((state) => state.city.id === selectedCity.id) ?? null : null),
    [overview, selectedCity],
  );
  const cityById = useMemo(() => new Map(cities.map((city) => [city.id, city])), [cities]);
  const currentCityId = showCityId(activeShow);
  const currentCity = (currentCityId ? cityById.get(currentCityId) : null) ?? cities[0] ?? null;

  const selectCity = useCallback(
    (id: string) => {
      if (!cityById.has(id)) return;
      setSelectedId(id);
      setShow(jumpToShow(showLiveRef.current, id));
      showLiveRef.current = jumpToShow(showLiveRef.current, id);
      playBells('select', soundOn);
    },
    [cityById, soundOn],
  );

  const pickCity = useCallback(
    (city: City) => {
      if (!cityById.has(city.id)) {
        setExtras((prev) => (prev.some((item) => item.id === city.id) ? prev : [...prev, city]));
        const nextOrder = [...cities.map((item) => item.id), city.id];
        const jumped = jumpToShow(createShow(nextOrder), city.id);
        setShow(jumped);
        showLiveRef.current = jumped;
      } else {
        const jumped = jumpToShow(showLiveRef.current, city.id);
        setShow(jumped);
        showLiveRef.current = jumped;
      }
      setSelectedId(city.id);
      playBells('select', soundOn);
    },
    [cityById, cities, soundOn],
  );

  const switchRoute = useCallback(
    (id: RouteId) => {
      if (id === routeId) return;
      setRouteId(id);
      setSelectedId(null);
      setChase(true);
      setResetSignal((value) => value + 1);
      if (id === 'global' && !indexRef.current) {
        void loadIndexOnce().catch(() => undefined);
      }
      const nextCities = id === 'global' ? (indexRef.current ? globalRoute(indexRef.current).cities : []) : ROUTES[id].cities;
      const fresh = createShow(nextCities.map((city) => city.id));
      setShow(fresh);
      showLiveRef.current = fresh;
      playBells('toggle', soundOn);
    },
    [routeId, loadIndexOnce, soundOn],
  );

  const togglePlay = useCallback(() => {
    setPlaying((value) => {
      const next = !value;
      if (!next) playBells('toggle', soundOnRef.current);
      return next;
    });
  }, []);

  const makeSnow = useCallback(() => {
    setSnowHard(true);
    if (snowTimer.current !== null) window.clearTimeout(snowTimer.current);
    snowTimer.current = window.setTimeout(() => setSnowHard(false), SNOW_MS);
    playBells('wish', soundOnRef.current);
  }, []);

  const changeForName = useCallback((value: string) => {
    const clean = typingName(value);
    forNameRef.current = clean;
    setForName(clean);
    saveForName(clean);
  }, []);

  const dropHere = useCallback(() => {
    if (currentCityId) applyDrop(currentCityId);
  }, [applyDrop, currentCityId]);

  const dropAtCity = useCallback(
    (cityId: string) => {
      applyDrop(cityId);
    },
    [applyDrop],
  );

  const toggleSound = useCallback(() => {
    const next = !soundOnRef.current;
    soundOnRef.current = next;
    setSoundOn(next);
    if (next) {
      unlockAudio();
      startMusic(true);
      playBells('toggle', true);
    } else {
      stopMusic();
    }
  }, []);

  // Move focus to the city card when it opens, and back to the button that opened it on close.
  useEffect(() => {
    const previous = prevSelectedRef.current;
    prevSelectedRef.current = selectedId;
    if (selectedId) {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== document.body && !cardDockRef.current?.contains(active)) {
        returnFocusRef.current = active;
      }
      cardDockRef.current?.focus({ preventScroll: true });
    } else if (previous) {
      const target = returnFocusRef.current;
      returnFocusRef.current = null;
      if (target && document.contains(target)) target.focus({ preventScroll: true });
    }
  }, [selectedId]);

  const toggleChase = useCallback(() => setChase((value) => !value), []);
  const resetView = useCallback(() => {
    setChase(true);
    setResetSignal((value) => value + 1);
  }, []);
  const handleSceneReady = useCallback(() => setSceneReady(true), []);
  const closeCard = useCallback(() => setSelectedId(null), []);

  const saveWish = useCallback(
    (text: string): { ok: boolean; message: string } => {
      const trimmed = text.trim();
      if (!trimmed) return { ok: false, message: 'Write a letter first, then save it.' };
      if (wishes.length >= WISH_MAX_ITEMS) {
        return { ok: false, message: `You reached ${WISH_MAX_ITEMS} saved letters. Delete one to make room.` };
      }
      const wish: Wish = { id: makeId(), text: trimmed, savedAt: new Date().toISOString() };
      const next = [wish, ...wishes];
      setWishes(next);
      const stored = saveWishes(next);
      playBells('wish', soundOn);
      return {
        ok: true,
        message: stored
          ? 'Saved on this device. The letter stays until you delete it.'
          : 'Saved for this visit. Your browser blocked local storage, so the letter clears when you reload.',
      };
    },
    [wishes, soundOn],
  );

  const deleteWish = useCallback(
    (id: string) => {
      const next = wishes.filter((wish) => wish.id !== id);
      setWishes(next);
      saveWishes(next);
    },
    [wishes],
  );

  const clearWishes = useCallback(() => {
    setWishes([]);
    saveWishes([]);
  }, []);

  const importWishes = useCallback(
    (text: string): { ok: boolean; message: string } => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        return { ok: false, message: 'That file is not valid JSON.' };
      }
      const raw: unknown[] | null = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { wishes?: unknown }).wishes)
          ? ((parsed as { wishes: unknown[] }).wishes)
          : null;
      if (!raw) return { ok: false, message: 'That file is not a letters export from SANTA TRACKER.' };
      const clean = sanitizeWishes(raw);
      if (clean.length === 0) return { ok: false, message: 'No valid letters were found in that file.' };
      const next = [...wishes];
      let added = 0;
      for (const wish of clean) {
        if (next.length >= WISH_MAX_ITEMS) break;
        if (next.some((item) => item.id === wish.id || item.text === wish.text)) continue;
        next.push(wish);
        added += 1;
      }
      if (added === 0) return { ok: false, message: 'Every letter in that file is already saved here.' };
      setWishes(next);
      saveWishes(next);
      return { ok: true, message: `Imported ${added} ${added === 1 ? 'letter' : 'letters'} from the file.` };
    },
    [wishes],
  );

  if (!ready || !overview || !currentCity) {
    return (
      <div className="app">
        <div className="sticky-shell">
          <TopBar soundOn={soundOn} onToggleSound={toggleSound} showTapHint={!audioAwake} />
        </div>
        <main id="main-content" className="section tracker-missing" data-testid="tracker-loading">
          {routeId === 'global' && floatIndexFailed ? (
            <>
              <h1 className="section-title">The city list did not load</h1>
              <p className="section-text">
                The Top 40 route needs the city list. Check your connection and reload, or pick another
                route.
              </p>
              <button type="button" className="btn btn-primary" onClick={() => switchRoute('world')}>
                Around the world
              </button>
            </>
          ) : (
            <>
              <h1 className="section-title">Waking up the sleigh...</h1>
              <p className="section-text" role="status">
                Loading the cities.
              </p>
            </>
          )}
        </main>
      </div>
    );
  }

  const nowDate = new Date(realNow);
  const currentState = getCityState(currentCity, nowDate);
  const clock = formatClock(nowDate, currentCity.timeZone);
  const day = formatLocalDay(nowDate, currentCity.timeZone);
  const spotCaption =
    !playing && activeShow.phase !== 'drop'
      ? `Sleigh is resting over ${placeName(currentCity)}`
      : activeShow.phase === 'fly'
        ? `Sleigh is flying to ${placeName(currentCity)}`
        : `Sleigh is over ${placeName(currentCity)}`;
  const moving = playing;

  const deck = (
    <ShowDeck
      cityName={currentCity.name}
      place={[currentCity.region, currentCity.country].filter(Boolean).join(' · ')}
      localClock={clock}
      localDay={day}
      statusText={activeShow.phase === 'drop' ? 'Dropping presents!' : statusLabel(currentState.status, inSeason)}
      presentCount={presentCount}
      playing={playing}
      calm={reduced}
      onTogglePlay={togglePlay}
      onMakeSnow={makeSnow}
      snowHard={snowHard}
      forName={forName}
      onForName={changeForName}
      onDropPresent={dropHere}
    />
  );

  return (
    <div className="app">
      <a className="skip-link" href="#cities">
        Skip to the cities
      </a>
      <div className="sticky-shell">
        <TopBar soundOn={soundOn} onToggleSound={toggleSound} showTapHint={!audioAwake} />
      </div>

      <main id="main-content">
        <p className="sr-only" data-testid="show-state" aria-live="off">
          {`${currentCityId ?? ''} ${activeShow.phase} ${activeShow.dropped}`}
        </p>

        <HeroStage
          overview={overview}
          cities={cities}
          routeId={routeId}
          spotCaption={spotCaption}
          headline={headline}
          use3D={use3D}
          reduced={reduced}
          sceneReady={sceneReady}
          selectedId={selectedId}
          currentCityId={currentCityId}
          phase={activeShow.phase}
          gifts={gifts}
          drops={drops}
          skyCity={currentCity}
          nowMs={realNow}
          snowHard={snowHard}
          forBanner={forBanner}
          chase={chase}
          moving={moving}
          resetSignal={resetSignal}
          onSelect={selectCity}
          onDropHere={dropHere}
          onReady={handleSceneReady}
          onToggleChase={toggleChase}
          onResetView={resetView}
          onRouteChange={switchRoute}
        >
          {deck}
        </HeroStage>

        <section id="cities" className="section" aria-labelledby="cities-title" tabIndex={-1}>
          <Reveal>
            <div className="section-head">
              <span className="stage-no" aria-hidden="true">
                01
              </span>
              <div>
                <h2 id="cities-title" className="section-title">
                  Pick a city or find your own
                </h2>
                <p className="section-text">
                  Every city runs on its real local clock. Tap a city on the list and Santa flies there
                  right now, drops presents on the town and moves on.
                </p>
              </div>
            </div>
            <div className="tracker-deck">
              <CityList overview={overview} selectedId={selectedId} currentId={currentCityId} onSelect={selectCity} />
              <CitySearch
                index={index}
                onPick={pickCity}
                onNeedIndex={() => {
                  void loadIndexOnce().catch(() => undefined);
                }}
                extraCount={cities.length - baseCities.length}
              />
            </div>
          </Reveal>
        </section>

        <section id="wish" className="section" aria-labelledby="wish-title">
          <Reveal>
            <WishList
              wishes={wishes}
              onSave={saveWish}
              onDelete={deleteWish}
              onClear={clearWishes}
              onImport={importWishes}
            />
          </Reveal>
        </section>
      </main>

      {selectedState && (
        <div
          className="city-card-dock"
          data-testid="city-card-dock"
          ref={cardDockRef}
          tabIndex={-1}
          role="region"
          aria-label="Chosen city"
        >
          <CityCard
            state={selectedState}
            overview={overview}
            stop={overview.states.findIndex((state) => state.city.id === selectedState.city.id) + 1}
            onDrop={dropAtCity}
            onClose={closeCard}
          />
        </div>
      )}

      <footer className="footer footer-slim" aria-label="About SANTA TRACKER">
        <p className="footer-truth">
          SANTA TRACKER. Made by BIGSTODG for family. The sleigh is a story. Every clock, the sun and
          the stars are real.
        </p>
        <p className="footer-small">
          Source code under the MIT License. Copyright BIGSTODG. <a href="./LICENSE">Read the license</a>.
        </p>
      </footer>
    </div>
  );
}
