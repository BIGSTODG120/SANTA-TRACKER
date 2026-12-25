# THIRD PARTY NOTICES

SANTA TRACKER is Copyright 2026 BIGSTODG and released under the MIT License (see `LICENSE`).
This file lists the third party work that ships with the site or shaped it, with the license
and credit each piece needs.

## 1. Star Trails by ham7a311 (21st.dev)

- What it is: an animated long exposure star trail sky drawn on a 2D canvas. The arcs drift toward the pointer.
- Where it is used: the hero sky behind the 3D Earth, and the "The sky above the North Pole" section.
- Source: https://21st.dev/@ham7a311/components/star-trails
- File: `src/components/StarTrails.tsx`. The component code is kept as provided, with no logic changes. A header comment names the author, the source and the license.
- License: MIT. Copyright (c) ham7a311.

```
MIT License

Copyright (c) ham7a311

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 2. Advanced Map example by scott clayton (21st.dev)

- What it is: a map panel pattern with a place search box, Locate Me, a satellite toggle, route markers with popups and a Traffic toggle.
- Where it shaped the work: the road map panel (`src/components/MapPanel.tsx`, `src/components/LeafletMap.tsx`).
- Source: 21st.dev, Advanced Map example by scott clayton. The example was uploaded as a reference image and prompt, so no code from the example is copied into this repo. The panel is a fresh build on plain Leaflet directly.
- Changes from the example:
  - The Traffic toggle is removed. It had no working layer behind it, and a button that does nothing is not shipped.
  - Map clustering is left out. The 20 route cities spread across the world stay readable without it.
  - The example stack (react-leaflet and react-leaflet-cluster) is not used. The current react-leaflet releases are licensed under the Hippocratic License 2.1, which is not an OSI approved open source license and ships no LICENSE file in the package. This project uses Leaflet 1.9.4 (BSD-2-Clause) directly inside a small React wrapper.
- Behavior kept from the example: OpenStreetMap street tiles, an Esri World Imagery satellite toggle, Nominatim place search, Locate Me, markers with popups and a route line.

## 3. Leaflet 1.9.4

- Where it is used: the road map panel, loaded as its own lazy chunk only when a visitor opens the panel.
- Source: https://leafletjs.com
- License: BSD-2-Clause. Copyright (c) 2010-2026 Volodymyr Agafonkin. Copyright (c) 2010-2011 CloudMade.

```
BSD 2-Clause License

Copyright (c) 2010-2026, Volodymyr Agafonkin
Copyright (c) 2010-2011, CloudMade
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES, LOSS OF USE, DATA, OR PROFITS, OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

Types for Leaflet come from `@types/leaflet` (DefinitelyTyped, MIT License).

## 4. Map services the browser contacts only while the road map is open

The tracker itself sends nothing to any third party. These services are contacted by the
visitor's browser only after the road map panel opens. The panel and the page footer say so.

- OpenStreetMap tile servers, `https://*.tile.openstreetmap.org`. Map data © OpenStreetMap
  contributors, available under the Open Database License (ODbL), https://www.openstreetmap.org/copyright.
  Tiles are used under the OpenStreetMap tile usage policy: https://operations.osmfoundation.org/policies/tiles/.
  The page sends its origin as the referrer, as that policy asks, and requests stop when the panel closes.
- Esri World Imagery, `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`.
  Tiles © Esri, Maxar, Earthstar Geographics, and the GIS User Community. Used under the
  Esri World Imagery attribution terms. Attribution is shown on the map at all times.
- Nominatim, `https://nominatim.openstreetmap.org/search`. Search results come from OpenStreetMap
  data © OpenStreetMap contributors (ODbL). One request is sent per search button press. No
  autocomplete, no background calls. Used under the Nominatim usage policy: https://operations.osmfoundation.org/policies/nominatim/.
- Locate Me and your browser: the location is requested from the browser geolocation API only
  after a click on "Locate me". The coordinates stay in the browser tab and are never sent to
  this site or to any map service.

## 5. NASA Earth Observatory Black Marble texture

- File: `src/assets/textures/earth-night.jpg`.
- Source: NASA Earth Observatory, Earth at Night (Black Marble) image record 79765, `dnb_land_ocean_ice.2012.3600x1800.jpg`.
  https://earthobservatory.nasa.gov/images/79765/
- Credit: NASA Earth Observatory. NASA content is generally not copyrighted and is in the public domain.
- Changes: resized to 2048 pixels wide and re-encoded as JPEG for the web.

## 6. Three.js and the React Three Fiber family

All MIT License unless noted. Copyright their respective authors.

- three 0.187.0, https://threejs.org, MIT. Copyright © 2010-2026 three.js authors.
- @react-three/fiber 9.8.2, https://github.com/pmndrs/react-three-fiber, MIT. Copyright © 2022 Paul Henschel.
- @react-three/drei 10.7.9, https://github.com/pmndrs/drei, MIT. Copyright © 2020 pmndrs.
- three-stdlib 2.36.1, https://github.com/pmndrs/three-stdlib, MIT. Copyright © 2020 pmndrs.
- @react-three/postprocessing 3.2.2, https://github.com/pmndrs/react-postprocessing, MIT. Copyright © 2020 pmndrs.
- postprocessing 6.39.6, https://github.com/pmndrs/postprocessing, Zlib License. Copyright © 2015 Raoul van Rüschen.

```
Zlib License for postprocessing

Copyright (c) 2015 Raoul van Rüschen

This software is provided 'as-is', without any express or implied warranty. In
no event will the authors be held liable for any damages arising from the use
of this software.

Permission is granted to anyone to use this software for any purpose,
including commercial applications, and to alter it and redistribute it freely,
subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not claim
   that you wrote the original software. If you use this software in a product,
   an acknowledgment in the product documentation would be appreciated but is
   not required.

2. Altered source versions must be plainly marked as such, and must not be
   misrepresented as being the original software.

3. This notice may not be removed or altered from any source distribution.
```

MIT License text for the MIT packages above (and for every other MIT package named below):

```
MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 7. Other runtime and build packages

- React 19.2.0 and React DOM 19.2.0, MIT License. Copyright © Meta Platforms, Inc. and affiliates.
- Vite 7, MIT License. Copyright © 2019-present VoidZero Inc. and Vite contributors.
- TypeScript 5.9, Apache License 2.0. Copyright © Microsoft Corporation.
- Vitest 4, MIT License. Copyright © 2021-present VoidZero Inc. and Vitest contributors.
- Playwright 1.57, Apache License 2.0. Copyright © Microsoft Corporation.
- axe-core 4.14 and @axe-core/playwright, Mozilla Public License 2.0. Copyright © Deque Systems, Inc.
- ESLint 9, MIT License. Copyright © OpenJS Foundation and contributors.
- eslint-plugin-react-hooks 7, MIT License. Copyright © Meta Platforms, Inc.
- typescript-eslint 8, MIT License. Copyright © typescript-eslint contributors.
- @vitejs/plugin-react 5, MIT License. Copyright © Evan You and Vite contributors.
- @types/react, @types/react-dom, @types/node, @types/leaflet, @types/three, globals, MIT License. Copyright their respective authors.

Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0
Mozilla Public License 2.0: https://www.mozilla.org/MPL/2.0/

## 8. Data and project material

- Route data: city names, countries and rounded coordinates compiled by BIGSTODG for this project. Time zones come from the IANA Time Zone Database, read through the browser `Intl` API. Nothing is bundled.
- Cover painting (`src/assets/hero-art.jpg`): BIGSTODG artwork made for this project. It is the cover, the loading poster and the fallback for reduced motion and missing WebGL.
- PROJECT STANDARDS v1.0 and Universal Cinematic Studio Pack V3 by BIGSTODG.
- No fonts are loaded from a third party. The site uses system font stacks.
- No other 21st.dev component is used beyond Star Trails and the Advanced Map pattern credited above.
