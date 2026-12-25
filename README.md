# SANTA TRACKER

A small, fast Christmas Eve web app for kids. It answers two questions at a glance: where is Santa right now, and where has he already delivered gifts.

Built by **BIGSTODG** · [github.com/BIGSTODG120](https://github.com/BIGSTODG120) · MIT License

Live site: [bigstodg120.github.io/santa-tracker](https://bigstodg120.github.io/santa-tracker/)
Source: [github.com/BIGSTODG120/santa-tracker](https://github.com/BIGSTODG120/santa-tracker)

![Desktop hero](docs/screens/desktop-01-hero.jpg)

## What it is

SANTA TRACKER follows Santa's sleigh west across 20 real cities, from Auckland to Honolulu. Each city runs on its real local clock. You see the route on a storybook world map, tap a city for its status, send gifts, add cities to your stops and write a letter to Santa that stays on your device.

It is a static site. No backend, no database, no accounts, no API keys, no analytics, no third party requests.

## What is real and what is make-believe

Read this before you show it to a child.

**Real:**

- The current time. The app reads the real clock on your device.
- Each city's local time and date, computed from its real IANA time zone with the browser `Intl` API.
- The day and night over the route. Christmas morning reaches the east first, so Santa moves west.
- The three rules below, applied to every city at this moment.

**Make-believe:**

- Santa, the sleigh, the reindeer, the gift animation and the sleigh bell sounds.
- The claim that Santa is in a city. The app is a story powered by local clocks. It does not watch a real sleigh.
- There is no NORAD feed, no satellite data, no live signal and no real Santa position. The app never says it has one.
- The gift counter and the cheer meter count only what you do on the page.

Every rule and count in the interface comes from the data and the code in this repo. No numbers are invented.

## Quick start

You need Node.js 20 or newer. Built and tested on Node 26.15.1.

```bash
npm install
npm run dev
```

Open the local address Vite prints (normally http://localhost:5173/santa-tracker/).

Production build:

```bash
npm run build
npm run preview
```

The build writes static files to `dist/`. The base path defaults to `/santa-tracker/` for GitHub Pages. For a root domain, run the build with `BASE_PATH=/`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local dev server. |
| `npm run build` | Typecheck and build static files to `dist/`. |
| `npm run preview` | Serve the built files locally on port 4173. |
| `npm run typecheck` | Run the TypeScript compiler with no output. |
| `npm run lint` | Run ESLint on the project. |
| `npm test` | Run the unit tests with Vitest. |
| `npm run test:e2e` | Run the browser tests with Playwright against the built site. Run `npx playwright install chromium` first on a new machine. |
| `npm run check:copy` | Scan the UI copy and docs for em dashes, semicolons and the banned word list from PROJECT STANDARDS v1.0. |

## How the tracker works

The rules live in `src/lib/tracker.ts`. The two boundaries are named constants so you can change them in one place:

- `ARRIVAL_WINDOW_START_HOUR = 22` (10:00 PM local time on December 24)
- `DELIVERY_CUTOFF_HOUR = 6` (6:00 AM local time on December 25)

For each city, in its own local time:

1. Before 10:00 PM on December 24: **on the way**.
2. From 10:00 PM on December 24 to 5:59:59 AM on December 25: **Santa is here now**.
3. From 6:00 AM on December 25: **gifts delivered**.

The season runs from December 24, 00:00 at UTC+14 (the first Christmas Eve on Earth, `2026-12-23T10:00:00Z`) to December 26, 06:00 at UTC-12 (the last Christmas night, `2026-12-26T18:00:00Z`). Outside that window the app shows the honest off-season state: a live countdown to the next Christmas Eve and a "Preview Christmas Eve" time machine. The time machine replays the same real clocks at any 15 minute step inside the season, and a banner says it is a replay.

**Sleigh position.** Cities are ordered east to west. All delivered cities sit behind the sleigh. The first city that is not yet delivered is the target, and the sleigh closes the distance to it across the 8 hour arrival window. This value never moves backward. A unit test samples the whole season every 10 minutes to prove it.

**Next stop.** The first city on the way after the last city Santa is visiting now. The North Pole is the symbolic start and uses UTC, because the North Pole has no official time zone.

**Statuses at one instant.** At December 24, 20:00 UTC the app shows 2 delivered cities (Auckland, Sydney), 6 cities with Santa here now (Tokyo, Beijing, Mumbai, Dubai, Moscow, Cairo) and 12 cities on the way. The route list shows the same local clocks the hero headline uses.

**Add a city.** Type a name or pick one from the list. Matching ignores case, accents and punctuation and accepts a small alias list (for example NYC, Bombay, CDMX). A route city joins "Your stops" and gets a gold star on the map. Any other name gets a plain answer: the route covers 20 cities and that city is not on the list yet. The tracker does not guess.

**Saved data.** Letters to Santa and your stops are stored in `localStorage` under `santa-tracker:wishlist:v1` and `santa-tracker:pinned:v1`. Every read validates shape, type, length and date and drops bad entries. Nothing is sent anywhere. Delete a letter with its Delete button or clear all letters at once.

## Route data and sources

`src/data/cities.ts` is versioned. The current route is version 1.0.0 and holds 20 cities:

North Pole, Auckland, Sydney, Tokyo, Beijing, Mumbai, Dubai, Moscow, Cairo, Berlin, Paris, London, Reykjavik, Rio de Janeiro, New York, Chicago, Mexico City, Los Angeles, Anchorage, Honolulu.

- City names, countries and coordinates were compiled by BIGSTODG for this project. Coordinates are rounded city centers, good for this stylized map and not for navigation.
- Time zone names come from the IANA Time Zone Database and are read through the browser `Intl` API. Nothing is bundled.
- The six cities from the original prototype (North Pole, Reykjavik, London, New York, Tokyo, Sydney) are all still on the route.
- The world map in `src/data/worldMap.ts` is a hand drawn, stylized outline drawn for this project. It uses no third party map data or tiles.
- The hero painting in `src/assets/hero.jpg` is generated artwork made for this project. It is scenery, not a photo or a proof of a real event.

## 21st.dev prompt

No 21st.dev component is used in this build, so there is nothing from 21st.dev to credit. The hero, map and motion are original code in this repo. If you want to generate a replacement hero with 21st.dev later, paste this prompt:

```text
A full-screen hero section for a children's Christmas Eve storybook app called SANTA TRACKER. Midnight indigo night sky with soft teal and violet aurora ribbons, gentle falling snow, small twinkling stars, a warm lit snowy pine village below, and one small sleigh silhouette crossing the sky on a thin glowing golden trail. Editorial serif headline in warm ivory with one italic gold word, one pill shaped status line, one gold pill button and one dark ghost pill button. Premium cinematic, strong light and shadow contrast, mobile first layout, and a static fallback when reduced motion is on. Keep all text in HTML.
```

## Tests and real results

Run on the delivered revision on the owner's Windows machine (Node v26.15.1, npm 11.15.0, Chromium headless shell 161.0.8219.4 through Playwright 1.66.1).

| Command | Result |
| --- | --- |
| `npm run typecheck` | Pass, exit 0, no output. |
| `npm run lint` | Pass, exit 0, no output. |
| `npm test` | Pass, 1 test file, 29 tests, 29 passed. |
| `npm run check:copy` | Pass, 21 files, 1209 text segments, 0 issues. |
| `npm run build` | Pass. `index.html` 1.52 kB (gzip 0.70 kB), CSS 27.49 kB (gzip 6.70 kB), JS 266.27 kB (gzip 83.30 kB), hero image 109.82 kB. Build time 0.63 s. |
| `npm run test:e2e` | Pass, 24 tests, 24 passed (12 per viewport: 1280 by 900 desktop and Pixel 7 mobile). Includes 2 screenshot tests. |

What the unit tests cover: the named constants, route data validity (20 unique cities, coordinates in range, valid IANA time zones, the six original cities, east to west order), every boundary minute of the three rules, half hour and daylight saving time zones (Mumbai, Sydney, Honolulu, New York, London), the season window and countdown across a summer date and a year roll, sleigh progress at the start and end, monotonic progress across the whole season, the next stop rule, city matching, map projection, the route polyline and safe local storage parsing.

What the browser tests cover on both viewports: page load with no console errors, honest footer and credits, preview time machine at 20:00 UTC, start of season and last preview step, city selection from the list and from the map, gift counter and cheer meter, add a city for a real route city and for a name that is not on the route, letter save, reload, delete and empty state, sound toggle default and pressed state, keyboard path (skip link, city row, gift button, pin button), no horizontal overflow at 320 px, reduced motion static alternative, and an axe scan (WCAG 2.0 and 2.1 A and AA tags) with the city card open, a gift sent and a letter saved.

axe result on that state: 0 violations, 28 passes, 2 incomplete checks, 34 inapplicable rules. Axe marks 252 color contrast checks as incomplete because those elements sit on gradients or the hero image, where axe cannot compute a single background colour. Those checks need manual review and are listed below as not checked.

Screenshots from the Playwright run are in `docs/screens/`:
desktop and mobile hero, tracker, route, wish list, how it works, full page and reduced motion.

### What was not checked

- Screen readers (NVDA, JAWS, VoiceOver) were not run. Keyboard order and labels were checked, and axe passed with 0 violations, which is the floor and not full proof.
- Contrast of text on gradients and on the hero image was not measured by a tool. Axe reported 252 color contrast checks as incomplete for that reason. Text colour tokens were picked for a dark background (for example muted text #9aaaca on #070d1f is about 8:1), and every value still needs a manual pass with a contrast tool.
- Firefox and Safari were not run. Only Chromium was tested.
- Real phone hardware was not tested. Phone layout was checked in Chromium with a Pixel 7 viewport and a 320 px viewport.
- Sleigh bell audio was not judged by ear. The toggle, the Web Audio code and the error free console were checked. Audio still needs a human listen.
- Performance was not measured with Lighthouse or field data. The build sizes above are the only measured numbers.
- Field performance and Core Web Vitals were not measured on the live site. Local build sizes and a local Chromium run are the only numbers here.

The live GitHub Pages site was opened in Chromium after the deploy: HTTP 200, correct title, hero image 200 with 109,824 bytes, preview time machine, city card, gift button, 0 px horizontal overflow at 1280 px and 390 px, 0 console errors and 0 failed requests. Screenshots of the live site are in `docs/screens/live-desktop-hero.jpg` and `docs/screens/live-desktop-tracker.jpg`.

## Project structure

```text
santa-tracker/
  .github/workflows/deploy.yml   Build, test and deploy to GitHub Pages
  docs/screens/                  Browser screenshots from Playwright
  public/                        favicon.svg, LICENSE copy
  scripts/check-copy.mjs         Writing rules scanner
  src/
    App.tsx                      State, cheer meter, gifts, preview time
    main.tsx                     Entry point
    styles.css                   Design tokens, layout, motion, reduced motion
    assets/hero.jpg              Hero painting
    components/
      TopBar.tsx                 Wordmark and sound toggle
      Hero.tsx                   Full screen storybook hero, snow, countdown
      StatusPanel.tsx            Santa right now, stats, cheer, time machine
      TrackerMap.tsx             SVG world map, route trail, sleigh, markers
      CityCard.tsx               Selected city, gift button, stop button
      AddCity.tsx                Add a route city to your stops
      CityList.tsx               Route list, east to west, and your stops
      WishList.tsx               Letters to Santa with delete and clear
      HowItWorks.tsx             Plain truth rules and limits
      Footer.tsx                 Brand, credits, licenses
    data/
      cities.ts                  Versioned route data, 20 cities
      worldMap.ts                Hand drawn continents and map projection
    lib/
      tracker.ts                 Rules, season window, progress, matching
      format.ts                  Clock, day, countdown and preview labels
      storage.ts                 Safe localStorage parsing and saving
      sound.ts                   Web Audio sleigh bells
      tracker.test.ts            Unit tests
  tests/
    site.spec.ts                 Playwright flows, keyboard, axe, reduced motion
    screens.spec.ts              Screenshot capture
  index.html                     CSP meta, title, description
  LICENSE                        MIT, copyright BIGSTODG
```

## Accessibility and motion

- Semantic landmarks, one `h1`, ordered section headings and a skip link.
- Every control is a real button, link, input or textarea with a label. Map dots are buttons with a full label: city, country, status and local time.
- Visible focus ring on all controls. The city list gives a large target for every city, including the tight Europe cluster on the map.
- Status updates use small polite live regions.
- Motion has four behaviours: full motion, simple motion at phone size, a reduced motion path and a static fallback. With `prefers-reduced-motion: reduce`, snow, twinkles, the hero drift, the scroll cue and the gift fly animation stop or hide, and the trail and cheer bar change without transition. The content and every control still work.
- Snow and hero motion pause when the hero scrolls off screen.

## Security notes for this scope

- No secrets, keys or tokens. Nothing to leak.
- No `innerHTML`, no `dangerouslySetInnerHTML`. React escapes all text, including letters and typed city names.
- Letters and stops are validated on every read and capped (280 characters per letter, 20 letters).
- Content Security Policy meta tag in `index.html`: scripts from self only, no inline scripts, objects blocked, forms blocked, no external connections.
- No third party requests. Fonts are system fonts.
- No cookies, no analytics, no tracking, no accounts.

## Credits and licenses

Owner and author: **BIGSTODG** · [github.com/BIGSTODG120](https://github.com/BIGSTODG120)

- PROJECT STANDARDS v1.0 by BIGSTODG. Governs truth, writing, design, engineering, security, delivery and proof.
- Universal Cinematic Studio Pack V3 by BIGSTODG. The Universal Enhancement Layer set the visual bar: strong light, atmosphere, depth, composition and no flat or cluttered screens.
- The original `file.html` prototype, "Santa's Delivery Tracker", by BIGSTODG. Its current location, city list, delivered state and add a city features are all still here in a finished form.
- Route data: coordinates compiled by BIGSTODG. Time zone data from the IANA Time Zone Database.
- World map: hand drawn SVG by BIGSTODG. No third party map data.
- Hero painting: generated artwork made for this project. Scenery only.
- React 19 and React DOM, MIT License.
- Vite, MIT License. TypeScript, Apache License 2.0.
- Vitest, MIT License. Playwright, Apache License 2.0. axe-core, Mozilla Public License 2.0. ESLint, MIT License. @types/node, MIT License.
- No 21st.dev component or other UI kit is used.

This project is open source under the MIT License. Copyright 2026 BIGSTODG. See [LICENSE](LICENSE).

## Deploy on GitHub Pages and rollback

The workflow in `.github/workflows/deploy.yml` runs on every push to `main`. It installs with `npm ci`, lints, builds with base path `/santa-tracker/`, runs the unit tests and deploys `dist/` to GitHub Pages.

One time setup: in the repository, open Settings, then Pages, then set Source to GitHub Actions.

Rollback in one minute: open the repository Actions tab, open the last good "Deploy to GitHub Pages" run, and use "Re-run all jobs". For a code rollback, run `git revert <commit>` and push. Pages rebuilds from the revert.
