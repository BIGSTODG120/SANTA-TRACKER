# SANTA TRACKER

A living Christmas Eve world for BIGSTODG and family. Private project.

## What it does

- Santa never stops. The page opens and he is flying. A small director loop picks the next city on the route, flies the sleigh there, drops three presents on the town below, plays a sparkle and a bell, then flies on. It loops for as long as the page is open.
- Each city has a tiny snowy town on the globe: houses with lit windows, chimney smoke, trees, a little crowd and a pile of presents that grows with every drop.
- The camera follows the sleigh by itself. Drag to look around, press Reset view to fall back in.
- Real local clocks for every city. Real route order, east to west. One small line says the sleigh is a story.
- The 3D sky shows real bright stars for the current city, turned by local sidereal time, the moon with its real phase, moving aurora art and falling snow.
- Big kid controls: Play and Pause, Make it snow, Who is this for? (the next drops call out the name), Drop a present, Sound on and off, and a present counter that climbs all day and survives a reload.
- Tap a city on the globe or in the list and Santa flies there right now. Tap the town to drop a present. A city card shows the clock and a small Leaflet map when you ask for it.
- Search any city over 50,000 people, or press Find my city to pick the nearest city from the list with no network call. Cities join the route with their real clock.
- Letters to Santa save in the browser and export or import as JSON.
- Three routes: Around the world (default), United States, and Top 40 worldwide from the city list.

## Run it

```bash
npm install
npm run dev
npm run build
npm run preview
```

The preview serves the built site at http://127.0.0.1:4173/santa-tracker/.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run check:copy
npx playwright test
npm run build
```

`npm test` runs the unit tests, including the show loop. `npx playwright test` runs the browser suite at desktop and phone width.

The unit tests cover the show state machine (never dead ends, never repeats a city twice in a row, never stops dropping), the route rules and real clocks, the city list, great-circle math and the sky math.

## Where things live

- `src/lib/show.ts`: the show loop as a pure state machine. Fly, drop, cheer, next city.
- `src/App.tsx`: the single page. Runs the show clock, holds the present counter, wires the controls.
- `src/three/`: the 3D world. `Globe.tsx` has the beacons, towns, chimneys, crowds, gift piles and falling presents. `Sky.tsx` has the real stars and the moon phase. `SantaSleigh.tsx` has Santa and the reindeer.
- `src/components/`: the deck, hero stage, city list, city card, map card and letters.
- `src/data/cities.ts`: the two curated routes. `scripts/build-data.mjs` builds the city list and star list from `data/`.

## Data

City data comes from GeoNames cities15000 (CC BY 4.0). Stars come from the Yale Bright Star Catalogue subset. See THIRD_PARTY_NOTICES.md for licenses. Source code is MIT, see LICENSE.
