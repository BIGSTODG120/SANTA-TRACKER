# SANTA TRACKER

A living Christmas Eve world for BIGSTODG and family.

Live site while the repo is public: https://bigstodg120.github.io/SANTA-TRACKER/

## Show it at home (works offline, no GitHub login)

The local launcher serves the built site from this PC and shares it on home Wi-Fi.

One time setup, and again after any code change:

```bash
npm install
npm run build
```

Every time after that, pick one:

- Double-click `scripts\start-santa.bat` in File Explorer.
- Or open a terminal in this folder and run `npm run santa:local`.

The launcher window prints two links and opens the browser:

```text
On this PC:      http://localhost:8080/santa-tracker/
On home Wi-Fi:   http://192.168.x.x:8080/santa-tracker/
```

- On this PC, use the On this PC link. It opens by itself.
- On a tablet or phone, connect it to the same home Wi-Fi, open the browser and type the On home Wi-Fi link.
- Keep the launcher window open while the show runs. Press Ctrl+C in the window or close it to stop.
- If Windows asks whether Node.js may communicate on private networks, press Allow so the tablet or phone can connect.
- `scripts\start-santa.bat --port 8090` picks another port. `set SANTA_PORT=8090` does the same for `npm run santa:local`.
- `scripts\start-santa.bat --no-open` skips opening the browser.
- `npm run santa:check` starts the server on a free port, requests the page and a built script, and reports PASS.

GitHub Pages note: the link https://bigstodg120.github.io/SANTA-TRACKER/ works while the repo is public. On the free plan, GitHub Pages stops when the repo goes private. After that, the launcher above is the way to show it at home. It needs no network and no GitHub login once `dist` is built.

## What it does

- Santa never stops. The page opens and he is already dropping presents on the first city. A small director loop picks the next city on the route, flies the sleigh there, drops three presents on the town below, plays a sparkle and a bell, then flies on. It loops for as long as the page is open.
- Each city has a tiny snowy town on the globe: houses with lit windows, chimney smoke, trees, a little crowd and a pile of presents that grows with every drop.
- The camera follows the sleigh by itself. Drag to look around, press Reset view to fall back in.
- Real local clocks for every city. Real route order, east to west. One small line says the sleigh is a story.
- The 3D sky shows real bright stars for the current city, turned by local sidereal time, the moon with its real phase, moving aurora art and falling snow.
- Big kid controls: Play and Pause, Make it snow, Who gets a present? (the next drops call out the name), Drop a present, Sound on and off, and a present counter that climbs all day and survives a reload.
- Tap a city on the globe or in the list and Santa flies there right now. Tap the town to drop a present. A city card shows the clock and a small Leaflet map when you ask for it.
- Search any city over 50,000 people, or press Find my city to pick the nearest city from the list with no network call. Cities join the route with their real clock.
- Letters to Santa save in the browser and export or import as JSON.
- Three routes: Around the world (default), United States, and Top 40 worldwide from the city list.

## Run it for development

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
npm run check:copy
npm test
npm run build
npm run santa:check
npx playwright test
npm run check:live
```

`npm test` runs the unit tests, including the show loop. `npx playwright test` runs the browser suite at desktop and phone width. `npm run santa:check` proves the local launcher serves the built page with HTTP 200. `npm run check:live` opens the live Pages URL in Chromium with a real GPU and saves live screenshots.

The unit tests cover the show state machine (never dead ends, never repeats a city twice in a row, never stops dropping), the route rules and real clocks, the city list, great-circle math and the sky math.

## Where things live

- `src/lib/show.ts`: the show loop as a pure state machine. Fly, drop, cheer, next city.
- `src/App.tsx`: the single page. Runs the show clock, holds the present counter, wires the controls.
- `src/three/`: the 3D world. `Globe.tsx` has the beacons, towns, chimneys, crowds, gift piles and falling presents. `Sky.tsx` has the real stars and the moon phase. `SantaSleigh.tsx` has Santa and the reindeer.
- `src/components/`: the deck, hero stage, city list, city card, map card and letters.
- `src/data/cities.ts`: the two curated routes. `scripts/build-data.mjs` builds the city list and star list from `data/`.
- `scripts/start-santa.bat`, `scripts/serve-local.mjs`: the home launcher for this PC and home Wi-Fi.
- `scripts/check-local-server.mjs`, `scripts/check-live.mjs`: the launcher self test and the live Pages check.

## Data

City data comes from GeoNames cities15000 (CC BY 4.0). Stars come from the Yale Bright Star Catalogue subset. See THIRD_PARTY_NOTICES.md for licenses. Source code is MIT, see LICENSE.
