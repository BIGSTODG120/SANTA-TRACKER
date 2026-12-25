import { useEffect, useRef, useState, type FormEvent } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Overview } from '../lib/tracker';
import { TILE_SOURCES, buildPins, parseNominatimResult, routePolyline, type MapPin } from '../lib/leafletData';

interface LeafletMapProps {
  overview: Overview;
  onSelect: (id: string) => void;
  /** Optional city to frame when the map opens. */
  focus?: { lat: number; lon: number };
}

function pinIcon(status: string, stop?: number): L.DivIcon {
  return L.divIcon({
    className: `santa-pin santa-pin--${status}${stop ? ' santa-pin--num' : ''}`,
    html: `<span class="santa-pin-dot">${stop ?? ''}</span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -15],
  });
}

function textPopup(title: string, text: string): HTMLElement {
  const root = document.createElement('div');
  root.className = 'santa-popup';
  const strong = document.createElement('strong');
  strong.textContent = title;
  const span = document.createElement('span');
  span.textContent = text;
  root.append(strong, span);
  return root;
}

function popupFor(pin: MapPin): HTMLElement {
  return textPopup(pin.popupTitle, pin.popupText);
}

/**
 * Road map built on Leaflet directly, based on the Advanced Map example pattern
 * by scott clayton on 21st.dev: OSM tiles, satellite toggle through Esri World
 * Imagery, search through Nominatim, Locate Me, markers with popups and the
 * route polyline. The Traffic toggle from the example is removed because it
 * had no working layer behind it. Clustering is not used: 20 route cities
 * spread across the world stay readable without it.
 *
 * Requests to OpenStreetMap, Esri and Nominatim happen only while this
 * component is mounted. This file is its own lazy chunk.
 */
export default function LeafletMap({ overview, onSelect, focus }: LeafletMapProps) {
  const focusRef = useRef(focus);
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const osmRef = useRef<L.TileLayer | null>(null);
  const esriRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const lastPopupKey = useRef(new Map<string, string>());
  const resultMarker = useRef<L.Marker | null>(null);
  const userMarker = useRef<L.Marker | null>(null);
  const userCircle = useRef<L.Circle | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const overviewRef = useRef(overview);
  const onSelectRef = useRef(onSelect);

  const [satellite, setSatellite] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [query, setQuery] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [mapMsg, setMapMsg] = useState('');

  useEffect(() => {
    overviewRef.current = overview;
    onSelectRef.current = onSelect;
  });

  // Build the map once.
  useEffect(() => {
    const container = mapRef.current;
    if (!container) return;

    const markers = markersRef.current;
    const popupKeys = lastPopupKey.current;
    const start = focusRef.current;
    const map = L.map(container, {
      center: start ? [start.lat, start.lon] : [28, 10],
      zoom: start ? 6 : 2,
      minZoom: 2,
      maxZoom: 18,
      worldCopyJump: true,
      scrollWheelZoom: false,
      zoomControl: true,
      attributionControl: true,
    });
    map.attributionControl.setPrefix(false);
    mapInstance.current = map;

    // The OpenStreetMap tile usage policy asks for a referrer, so the page sends its
    // origin to the tile servers. The site sets the same policy in its meta tag.
    const osm = L.tileLayer(TILE_SOURCES.osm.url, {
      attribution: TILE_SOURCES.osm.attribution,
      maxZoom: TILE_SOURCES.osm.maxZoom,
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
    const esri = L.tileLayer(TILE_SOURCES.esri.url, {
      attribution: TILE_SOURCES.esri.attribution,
      maxZoom: TILE_SOURCES.esri.maxZoom,
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
    let failures = 0;
    for (const layer of [osm, esri]) {
      layer.on('tileerror', () => {
        failures += 1;
        setTileError(true);
      });
      layer.on('load', () => {
        if (failures > 0) {
          failures = 0;
          setTileError(false);
        }
      });
    }
    osm.addTo(map);
    osmRef.current = osm;
    esriRef.current = esri;

    L.polyline(routePolyline(overviewRef.current.states.map((state) => state.city)), {
      color: '#f4c86a',
      weight: 2.5,
      opacity: 0.9,
      dashArray: '6 8',
      interactive: false,
    }).addTo(map);

    const pins = buildPins(overviewRef.current);
    for (const pin of pins) {
      const marker = L.marker(pin.position, {
        icon: pinIcon(pin.status, pin.stop),
        title: pin.name,
        alt: pin.name,
        keyboard: true,
      })
        .addTo(map)
        .bindPopup(popupFor(pin), { closeButton: true, autoPan: true });
      marker.on('click', () => onSelectRef.current(pin.id));
      markers.set(pin.id, marker);
      popupKeys.set(pin.id, `${pin.status}|${pin.localClock}`);
    }

    return () => {
      abortRef.current?.abort();
      map.remove();
      mapInstance.current = null;
      osmRef.current = null;
      esriRef.current = null;
      markers.clear();
      popupKeys.clear();
      resultMarker.current = null;
      userMarker.current = null;
      userCircle.current = null;
    };
  }, []);

  // Satellite toggle swaps the real Esri World Imagery layer in and out.
  useEffect(() => {
    const map = mapInstance.current;
    const osm = osmRef.current;
    const esri = esriRef.current;
    if (!map || !osm || !esri) return;
    if (satellite) {
      if (map.hasLayer(osm)) map.removeLayer(osm);
      if (!map.hasLayer(esri)) esri.addTo(map);
    } else {
      if (map.hasLayer(esri)) map.removeLayer(esri);
      if (!map.hasLayer(osm)) osm.addTo(map);
    }
  }, [satellite]);

  // Keep popups and marker colours in step with the real clocks.
  useEffect(() => {
    for (const pin of buildPins(overview)) {
      const marker = markersRef.current.get(pin.id);
      if (!marker) continue;
              const key = `${pin.status}|${pin.localClock}|${pin.stop}`;
      if (lastPopupKey.current.get(pin.id) === key) continue;
      lastPopupKey.current.set(pin.id, key);
      marker.setPopupContent(popupFor(pin));
      if (lastPopupKey.current.get(`${pin.id}:icon`) !== pin.status) {
        lastPopupKey.current.set(`${pin.id}:icon`, pin.status);
        marker.setIcon(pinIcon(pin.status, pin.stop));
      }
    }
  }, [overview]);

  const handleSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = query.trim();
    if (q.length < 2) {
      setMapMsg('Type a place name first.');
      return;
    }
    setSearchBusy(true);
    setMapMsg('Searching Nominatim...');
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
        { signal: controller.signal, headers: { Accept: 'application/json' } },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = parseNominatimResult(await response.json());
      if (!result) {
        setMapMsg(`No place found for "${q}".`);
        return;
      }
      const map = mapInstance.current;
      if (map) {
        resultMarker.current?.remove();
        const marker = L.marker([result.lat, result.lon], {
          icon: pinIcon('search'),
          title: 'Search result',
          alt: 'Search result',
        })
          .addTo(map)
          .bindPopup(textPopup('Search result', result.name), { closeButton: true });
        marker.openPopup();
        resultMarker.current = marker;
        map.flyTo([result.lat, result.lon], 9, { duration: 1.2 });
      }
      setMapMsg(`Found: ${result.name}`);
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
      setMapMsg('Search failed. Check your connection and try again.');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setSearchBusy(false);
      }
    }
  };

  const handleLocate = () => {
    if (!('geolocation' in navigator)) {
      setMapMsg('This browser does not share location. Search or pick a city instead.');
      return;
    }
    setMapMsg('Asking your browser for your location...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const map = mapInstance.current;
        if (!map) return;
        const latlng: L.LatLngTuple = [position.coords.latitude, position.coords.longitude];
        userCircle.current?.remove();
        userCircle.current = L.circle(latlng, {
          radius: Math.max(120, position.coords.accuracy),
          color: '#4fe3c1',
          weight: 1,
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(map);
        userMarker.current?.remove();
        userMarker.current = L.marker(latlng, { icon: pinIcon('me'), title: 'Your location', alt: 'Your location' })
          .addTo(map)
          .bindPopup(textPopup('Your location', 'Shown only in this browser tab.'), { closeButton: true });
        map.flyTo(latlng, 9, { duration: 1.2 });
        setMapMsg('Location found. It stays in this browser tab.');
      },
      (error) => {
        setMapMsg(
          error.code === error.PERMISSION_DENIED
            ? 'Location is blocked. You can still search or pick a city.'
            : 'Location is not available right now. You can still search or pick a city.',
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };

  return (
    <div className="map-embed" data-testid="leaflet-map">
      <div className="map-toolbar">
        <form className="map-search" onSubmit={handleSearch} noValidate>
          <label className="sr-only" htmlFor="map-search-input">
            Search a place on the road map
          </label>
          <input
            id="map-search-input"
            className="text-input map-search-input"
            data-testid="map-search-input"
            type="text"
            placeholder="Search a place, for example Paris"
            value={query}
            onChange={(event) => setQuery(event.target.value.slice(0, 80))}
            maxLength={80}
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary btn-small" disabled={searchBusy} data-testid="map-search-button">
            {searchBusy ? 'Searching' : 'Search'}
          </button>
        </form>
        <div className="map-tools">
          <button
            type="button"
            className={`btn btn-ghost btn-small${satellite ? ' is-on' : ''}`}
            aria-pressed={satellite}
            onClick={() => setSatellite((value) => !value)}
            data-testid="map-satellite"
          >
            {satellite ? 'Satellite on' : 'Satellite off'}
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={handleLocate} data-testid="map-locate">
            Locate me
          </button>
        </div>
      </div>

      {mapMsg && (
        <p className="map-msg" role="status" aria-live="polite" data-testid="map-message">
          {mapMsg}
        </p>
      )}
      {tileError && (
        <p className="map-warn" role="alert" data-testid="map-tile-error">
          Map tiles did not load. Check your connection. The city list and the 3D tracker still work.
        </p>
      )}

      <div className="leaflet-map" ref={mapRef} role="region" aria-label="Map for the chosen city" data-testid="map-canvas" />

      <p className="map-credit">
        Tiles: OpenStreetMap contributors and Esri World Imagery. Search: Nominatim. Requests go to those
        services only while this map is open. The Traffic toggle from the example is removed because it had
        no working layer behind it.
      </p>
    </div>
  );
}
