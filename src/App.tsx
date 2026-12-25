import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ROUTE } from './data/cities';
import { findCityByQuery, getOverview, headlineFor } from './lib/tracker';
import {
  WISH_MAX_ITEMS,
  loadPinned,
  loadWishes,
  makeId,
  savePinned,
  saveWishes,
  type Wish,
} from './lib/storage';
import { playBells } from './lib/sound';
import { formatPreviewUtc } from './lib/format';
import TopBar from './components/TopBar';
import Hero from './components/Hero';
import StatusPanel from './components/StatusPanel';
import TrackerMap from './components/TrackerMap';
import CityCard from './components/CityCard';
import AddCity from './components/AddCity';
import CityList from './components/CityList';
import WishList from './components/WishList';
import HowItWorks from './components/HowItWorks';
import Footer from './components/Footer';

const CHEER_START = 25;
const ALL_IDS = ROUTE.map((city) => city.id);

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

export default function App() {
  const [realNow, setRealNow] = useState<number>(() => Date.now());
  const [previewMs, setPreviewMs] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string[]>(() => loadPinned(ALL_IDS));
  const [wishes, setWishes] = useState<Wish[]>(() => loadWishes());
  const [soundOn, setSoundOn] = useState(false);
  const [gifts, setGifts] = useState(0);
  const [giftedIds, setGiftedIds] = useState<string[]>([]);
  const [cheer, setCheer] = useState(CHEER_START);
  const [bursts, setBursts] = useState<Array<{ key: number; cityId: string }>>([]);
  const burstKey = useRef(0);

  useEffect(() => {
    const id = window.setInterval(() => setRealNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const nowMs = previewMs ?? realNow;
  const overview = useMemo(() => getOverview(new Date(nowMs), ROUTE), [nowMs]);
  const headline = useMemo(() => headlineFor(overview), [overview]);
  const selectedState = useMemo(
    () => overview.states.find((state) => state.city.id === selectedId) ?? null,
    [overview, selectedId],
  );

  const bumpCheer = useCallback((amount: number) => {
    setCheer((value) => Math.min(100, Math.max(0, value + amount)));
  }, []);

  const selectCity = useCallback(
    (id: string) => {
      setSelectedId(id);
      bumpCheer(2);
      playBells('select', soundOn);
    },
    [bumpCheer, soundOn],
  );

  const deliverGift = useCallback(
    (id: string) => {
      setGifts((value) => value + 1);
      setGiftedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      bumpCheer(6);
      playBells('gift', soundOn);
      burstKey.current += 1;
      const key = burstKey.current;
      setBursts((prev) => [...prev, { key, cityId: id }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((burst) => burst.key !== key));
      }, 1100);
    },
    [bumpCheer, soundOn],
  );

  const togglePin = useCallback(
    (id: string) => {
      const has = pinned.includes(id);
      const next = has ? pinned.filter((item) => item !== id) : [...pinned, id];
      setPinned(next);
      savePinned(next);
      bumpCheer(has ? -4 : 8);
      playBells('toggle', soundOn);
    },
    [pinned, bumpCheer, soundOn],
  );

  const unpin = useCallback(
    (id: string) => {
      const next = pinned.filter((item) => item !== id);
      setPinned(next);
      savePinned(next);
      bumpCheer(-4);
    },
    [pinned, bumpCheer],
  );

  const addCity = useCallback(
    (query: string): { ok: boolean; message: string } => {
      const trimmed = query.trim().replace(/\s+/g, ' ');
      if (!trimmed) return { ok: false, message: 'Type a city name first.' };
      const city = findCityByQuery(trimmed, ROUTE);
      if (!city) {
        return {
          ok: false,
          message: `The route covers ${ROUTE.length} cities. ${trimmed} is not on the list yet, so the tracker will not pretend to know it.`,
        };
      }
      if (pinned.includes(city.id)) {
        setSelectedId(city.id);
        return { ok: true, message: `${city.name} is already in your stops.` };
      }
      const next = [...pinned, city.id];
      setPinned(next);
      savePinned(next);
      setSelectedId(city.id);
      bumpCheer(8);
      playBells('toggle', soundOn);
      return { ok: true, message: `${city.name} is now in your stops. A gold star marks it on the map.` };
    },
    [pinned, bumpCheer, soundOn],
  );

  const saveWish = useCallback(
    (text: string): { ok: boolean; message: string } => {
      const trimmed = text.trim();
      if (!trimmed) return { ok: false, message: 'Write a wish first, then save it.' };
      if (wishes.length >= WISH_MAX_ITEMS) {
        return { ok: false, message: `You reached ${WISH_MAX_ITEMS} saved letters. Delete one to make room.` };
      }
      const wish: Wish = { id: makeId(), text: trimmed, savedAt: new Date().toISOString() };
      const next = [wish, ...wishes];
      setWishes(next);
      const stored = saveWishes(next);
      bumpCheer(10);
      playBells('wish', soundOn);
      return {
        ok: true,
        message: stored
          ? 'Saved on this device. The letter stays until you delete it.'
          : 'Saved for this visit. Your browser blocked local storage, so the letter clears when you reload.',
      };
    },
    [wishes, bumpCheer, soundOn],
  );

  const deleteWish = useCallback(
    (id: string) => {
      const next = wishes.filter((wish) => wish.id !== id);
      setWishes(next);
      saveWishes(next);
      bumpCheer(-3);
    },
    [wishes, bumpCheer],
  );

  const clearWishes = useCallback(() => {
    setWishes([]);
    saveWishes([]);
    bumpCheer(-5);
  }, [bumpCheer]);

  const toggleSound = useCallback(() => {
    const next = !soundOn;
    setSoundOn(next);
    if (next) {
      playBells('toggle', true);
      bumpCheer(4);
    }
  }, [soundOn, bumpCheer]);

  const startPreview = useCallback(() => {
    const year = overview.season.seasonYear;
    setPreviewMs(Date.UTC(year, 11, 24, 20, 0));
    window.requestAnimationFrame(() => {
      document.getElementById('tracker')?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }, [overview.season.seasonYear]);

  const exitPreview = useCallback(() => setPreviewMs(null), []);

  return (
    <div className="app">
      <a className="skip-link" href="#tracker">
        Skip to the tracker
      </a>
      <div className="sticky-shell">
        <TopBar soundOn={soundOn} onToggleSound={toggleSound} />
        {previewMs !== null && (
          <div className="preview-banner" role="status" data-testid="preview-banner">
            <span>
              Preview mode: {formatPreviewUtc(previewMs)}. This is a replay, not today.
            </span>
            <button type="button" className="btn btn-small btn-soft" onClick={exitPreview} data-testid="banner-exit">
              Back to real time
            </button>
          </div>
        )}
      </div>

      <main>
        <Hero overview={overview} headline={headline} onStartPreview={startPreview} />

        <section id="tracker" className="section" aria-labelledby="tracker-title">
          <div className="section-head">
            <span className="stage-no" aria-hidden="true">
              01
            </span>
            <div>
              <h2 id="tracker-title" className="section-title">
                Where is Santa right now?
              </h2>
              <p className="section-text">
                The gold trail shows the part of the route Santa finished. The sleigh glides west
                as Christmas morning reaches each city.
              </p>
            </div>
          </div>

          <div className="tracker-grid">
            <StatusPanel
              overview={overview}
              gifts={gifts}
              cheer={cheer}
              previewMs={previewMs}
              onPreviewStart={startPreview}
              onPreviewChange={setPreviewMs}
              onPreviewExit={exitPreview}
            />

            <div className="map-panel">
              <TrackerMap
                overview={overview}
                selectedId={selectedId}
                pinned={pinned}
                onSelect={selectCity}
                bursts={bursts}
              />

              <div className="map-legend" aria-hidden="true">
                <span className="legend-item">
                  <span className="legend-dot legend-dot--delivered" /> Gifts delivered
                </span>
                <span className="legend-item">
                  <span className="legend-dot legend-dot--here" /> Santa is here now
                </span>
                <span className="legend-item">
                  <span className="legend-dot legend-dot--way" /> On the way
                </span>
                <span className="legend-item">
                  <span className="legend-dot legend-dot--sleigh" /> Finished trail
                </span>
                <span className="legend-item">
                  <span aria-hidden="true">★</span> Your stop
                </span>
              </div>

              {selectedState ? (
                <CityCard
                  state={selectedState}
                  overview={overview}
                  pinned={pinned.includes(selectedState.city.id)}
                  giftedBefore={giftedIds.includes(selectedState.city.id)}
                  onDeliver={deliverGift}
                  onTogglePin={togglePin}
                  onClose={() => setSelectedId(null)}
                />
              ) : (
                <p className="map-hint">
                  Tap a glowing dot on the map or a city in the route below. Then send a gift and
                  watch the cheer meter climb.
                </p>
              )}
            </div>

            <AddCity onAdd={addCity} />
          </div>
        </section>

        <section id="route" className="section" aria-labelledby="route-title">
          <div className="section-head">
            <span className="stage-no" aria-hidden="true">
              02
            </span>
            <div>
              <h2 id="route-title" className="section-title">
                Santa&rsquo;s route, city by city
              </h2>
              <p className="section-text">
                Each city runs on its real local clock and its real time zone. A check means the
                gifts are delivered. A star means Santa is there right now.
              </p>
            </div>
          </div>
          <CityList
            overview={overview}
            selectedId={selectedId}
            pinned={pinned}
            onSelect={selectCity}
            onUnpin={unpin}
          />
        </section>

        <section id="wish" className="section" aria-labelledby="wish-title">
          <WishList wishes={wishes} onSave={saveWish} onDelete={deleteWish} onClear={clearWishes} />
        </section>

        <section id="how" className="section" aria-labelledby="how-title">
          <HowItWorks />
        </section>
      </main>

      <Footer />
    </div>
  );
}
