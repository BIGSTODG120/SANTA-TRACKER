<div align="center">

# SANTA TRACKER

**Santa is already over the first city.**

A living Christmas Eve world for the whole family. Real cities. Real local clocks. Falling snow. Presents dropping all night.

[![Open the live show](https://img.shields.io/badge/OPEN_THE_LIVE_SHOW-bigstodg120.github.io%2FSANTA--TRACKER-C8102E?style=for-the-badge)](https://bigstodg120.github.io/SANTA-TRACKER/)

![Santa flies over Auckland in the live show](docs/screens/live-desktop-show.jpg)

![Santa never stops](https://img.shields.io/badge/SANTA_NEVER_STOPS-C8102E?style=flat-square) ![Real cities and real clocks](https://img.shields.io/badge/REAL_CITIES_%C2%B7_REAL_CLOCKS-0F766E?style=flat-square) ![Works offline at home](https://img.shields.io/badge/WORKS_OFFLINE_AT_HOME-1D4ED8?style=flat-square)

</div>

Live link: https://bigstodg120.github.io/SANTA-TRACKER/

## He does not wait for you to press play

Open the page and Santa is already flying. He banks over the first city, drops three presents on the town below, rings a bell and moves on to the next stop. Leave it running on the living room TV all evening. The show loops until you close the page.

No splash screen. No countdown. No sign in. The first present drops in the time it takes to sit down.

## Every city keeps its own clock

![Santa drops presents over Sydney while the show calls out a name](docs/screens/desktop-02-drop.jpg)

The route runs east to west, from North Pole and Auckland to Honolulu. Every city shows its real local time and its own line about Christmas morning. When midnight reaches a city, the page says Santa is there now.

The clocks are real. The sleigh is a story, and the page says so.

## There is a town under every city

Each stop on the globe has its own tiny snowy town. Houses with lit windows. Chimney smoke. Trees, a small crowd and a pile of presents that grows with every drop.

Drag the globe to look around. The camera follows the sleigh by itself. Press Reset view to fall back in.

## Controls sized for small hands

The buttons are big, gold and close to the thumb. On a phone they fit on the first screen without a scroll, and nothing moves when you tap.

- **Play and Pause** stop and start the show.
- **Make it snow** sends snow across the whole scene.
- **Who gets a present?** Type a name. Each drop calls it out in big gold letters.
- **Drop a present** sends one down right now.
- **Sound** plays the bells. Most browsers start quiet, so tap once for bells and the top bar chip goes away.
- **Presents dropped** climbs all day and keeps its count after a reload.

## A sky that belongs to the city

The sky tracks the city Santa is over. The stars are real bright stars, turned by the city's local sidereal time. The moon shows its real phase for right now. Aurora light moves above, and snow falls below.

## Fly anywhere on Earth

Type any city over 50,000 people and Santa flies there. That city joins the route with its real local clock. Press Find my city and the page picks the nearest city from the list, with no network call. A city card shows the local time and a small map when you ask for it.

Three routes are on deck:

- **Around the world** (default): 20 stops from North Pole to Honolulu.
- **United States**: 20 stops east to west, across 18 states and Washington, DC.
- **Top 40 worldwide**: the largest city in each time zone offset, then the largest cities left, 40 in all.

## Letters to Santa

Children can write a wish, a toy or a thank you. Letters stay in the browser on that device and never leave it. Export them as JSON to keep them, import them on another device, or delete them any time.

## Big screen, tablet, phone

<p align="center">
  <img src="docs/screens/live-phone-390-first-screen.jpg" alt="SANTA TRACKER on a phone with the city, present counter, globe and big buttons on the first screen" width="250">
  <img src="docs/screens/live-phone-320-first-screen.jpg" alt="SANTA TRACKER on a small phone with the route, city, counter and buttons still on the first screen" width="215">
</p>

The same show fits a TV, a tablet and a small phone. The layout holds steady when you tap: the hint goes away and nothing shifts.

<p align="center">
  <img src="docs/screens/desktop-05-map-card.jpg" alt="City card for Tokyo with a local map and a Drop a present here button" width="49%">
  <img src="docs/screens/desktop-07-letters.jpg" alt="Letters to Santa saved on this device" width="49%">
</p>

## Take the show home

The best seat is the biggest screen in the house. The launcher serves the built site from your PC and shares it on home Wi-Fi, with no internet and no GitHub login.

One time setup, and again after any code change:

```bash
npm install
npm run build
```

Then pick one:

- Double-click `scripts\start-santa.bat` in File Explorer.
- Or open a terminal in this folder and run `npm run santa:local`.

The launcher window prints the links and opens the browser:

```text
On this PC:      http://localhost:8080/santa-tracker/
On home Wi-Fi:   http://192.168.x.x:8080/santa-tracker/
```

- On this PC: use the On this PC link. It opens by itself.
- On a tablet or phone: connect to the same home Wi-Fi, open the browser and type the On home Wi-Fi link.
- Keep the launcher window open while the show runs. Press Ctrl+C or close the window to stop.
- If Windows asks whether Node.js may talk on private networks, press Allow so the tablet or phone can connect.
- Another port: `scripts\start-santa.bat --port 8090`, or set `SANTA_PORT=8090` before `npm run santa:local`.
- Skip the browser: add `--no-open`.
- Check the launcher: `npm run santa:check` starts the server on a free port, requests the page and a built script, and prints PASS.

GitHub Pages note: the live link works while this repo is public. On the free plan, GitHub Pages stops when the repo goes private. After that, the launcher is the way to show it at home. Once `dist` is built, it needs no network and no GitHub login.

## For builders

<details>
<summary>Run the site, checks and source map</summary>

Dev server and preview:

```bash
npm install
npm run dev
npm run build
npm run preview
```

The preview serves the built site at http://127.0.0.1:4173/santa-tracker/.

Checks:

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

`npm test` runs the unit tests, including the show loop, route rules, real clocks, city list, great-circle math and sky math. `npx playwright test` runs the browser suite at desktop and phone width. `npm run santa:check` proves the local launcher serves the built page with HTTP 200. `npm run check:live` opens the live Pages URL in Chromium with a real GPU and saves live screenshots.

Where things live:

- `src/lib/show.ts`: the show loop as a pure state machine. Fly, drop, cheer, next city.
- `src/App.tsx`: the single page. Runs the show clock, holds the present counter, wires the controls.
- `src/three/`: the 3D world. Globe, towns, sleigh, stars, moon and sky.
- `src/components/`: the deck, hero stage, city list, city card, map card and letters.
- `src/data/cities.ts`: the two curated routes.
- `scripts/build-data.mjs`: builds the city list and star list from `data/`.
- `scripts/start-santa.bat`, `scripts/serve-local.mjs`: the home launcher for this PC and home Wi-Fi.
- `scripts/check-local-server.mjs`, `scripts/check-live.mjs`: the launcher self test and the live Pages check.

City data comes from GeoNames cities15000 (CC BY 4.0). Stars come from the Yale Bright Star Catalogue subset. See THIRD_PARTY_NOTICES.md for licenses. Source code is MIT, see LICENSE.

</details>

<div align="center">

**Merry Christmas from BIGSTODG.**

</div>
