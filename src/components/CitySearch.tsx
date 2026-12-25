import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { City } from '../data/cities';
import {
  entryToCity,
  nearestCityEntry,
  searchCityEntries,
  type CityIndex,
  type CityIndexEntry,
} from '../lib/cityIndex';
import { formatKm } from '../lib/geo';

interface CitySearchProps {
  index: CityIndex | null;
  onPick: (city: City) => void;
  onNeedIndex: () => void;
  extraCount: number;
}

/**
 * Search every city over 50,000 people, or press Find my city to pick the
 * nearest one from the local index. The browser geolocation result stays in
 * this tab and no reverse geocode request is made. The city list loads the
 * first time someone searches or asks for a city, so the show starts light.
 */
export default function CitySearch({ index, onPick, onNeedIndex, extraCount }: CitySearchProps) {
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const geoToken = useRef(0);
  // A tap on Fly there or Find my city before the list arrives runs itself once the list loads.
  const pendingRef = useRef<'submit' | 'locate' | null>(null);
  const actionsRef = useRef({ submit: () => {}, locate: () => {} });
  const trimmed = query.trim();
  const results = useMemo(() => (index && trimmed.length >= 2 ? searchCityEntries(index, trimmed, 8) : []), [index, trimmed]);

  const pick = (entry: CityIndexEntry, message?: string) => {
    geoToken.current += 1;
    setBusy(false);
    const city = entryToCity(entry);
    onPick(city);
    setQuery('');
    setFeedback(message ?? `Santa is flying to ${city.name}, ${city.country}.`);
  };

  const submitQuery = () => {
    if (!index) {
      pendingRef.current = 'submit';
      onNeedIndex();
      setFeedback('Getting the city list ready. Searching as soon as it arrives.');
      return;
    }
    if (trimmed.length < 2) {
      setFeedback('Type at least two letters of a city name.');
      return;
    }
    if (results.length === 0) {
      setFeedback(`No city over 50,000 people matches "${trimmed}". Check the spelling or try a nearby larger city.`);
      return;
    }
    pick(results[0]);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitQuery();
  };

  const findMyCity = () => {
    if (!index) {
      pendingRef.current = 'locate';
      onNeedIndex();
      setFeedback('Getting the city list ready. Finding your city as soon as it arrives.');
      return;
    }
    if (!('geolocation' in navigator)) {
      setFeedback('This browser does not share location. Search for a city by name instead.');
      return;
    }
    const token = geoToken.current + 1;
    geoToken.current = token;
    setBusy(true);
    setFeedback('Asking your browser for your location...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (geoToken.current !== token) return;
        setBusy(false);
        const near = nearestCityEntry(index, position.coords.latitude, position.coords.longitude);
        if (!near) {
          setFeedback('No indexed city was found. Search for a city by name instead.');
          return;
        }
        pick(near.entry, `Nearest city: ${near.entry.name}, ${formatKm(near.km)} away. It joined the route with its real local clock.`);
      },
      (error) => {
        if (geoToken.current !== token) return;
        setBusy(false);
        setFeedback(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission was denied. Search for a city by name or pick one from the results.'
            : 'Location is not available right now. Search for a city by name or pick one from the results.',
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };

  // Keep the latest handlers in a ref so the list-arrived effect stays simple.
  useEffect(() => {
    actionsRef.current = { submit: submitQuery, locate: findMyCity };
  });

  useEffect(() => {
    if (!index || !pendingRef.current) return;
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending === 'locate') actionsRef.current.locate();
    else actionsRef.current.submit();
  }, [index]);

  return (
    <div className="panel add-card" data-testid="city-search">
      <p className="panel-eyebrow">Any city on Earth</p>
      <h3 className="panel-title">Find any city</h3>
      <p className="panel-text">
        Type a city and Santa flies there. The city joins the route with its real local clock. The
        list covers {index ? index.count.toLocaleString('en-US') : '12,000+'} cities. Find my city asks
        your browser where you are and picks the nearest city from the list. Cities added:{' '}
        <strong data-testid="extra-city-count">{extraCount}</strong>.
      </p>
      <form className="add-form" onSubmit={handleSubmit} noValidate>
        <label className="sr-only" htmlFor="add-city">
          Search a city by name
        </label>
        <input
          id="add-city"
          className="text-input"
          type="text"
          placeholder="Try Tokyo, Paris or your town"
          value={query}
          onFocus={onNeedIndex}
          onChange={(event) => {
            setQuery(event.target.value.slice(0, 40));
            onNeedIndex();
          }}
          maxLength={40}
          autoComplete="off"
          aria-describedby={results.length > 0 ? 'add-city-feedback city-search-results-label' : 'add-city-feedback'}
          data-testid="add-city-input"
        />
        <button type="submit" className="btn btn-primary" data-testid="add-city-button">
          Fly there
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={findMyCity}
          disabled={busy}
          data-testid="find-my-city"
        >
          {busy ? 'Finding...' : 'Find my city'}
        </button>
      </form>
      <p
        id="add-city-feedback"
        className={`form-feedback${feedback ? ' is-ok' : ''}`}
        role="status"
        aria-live="polite"
        data-testid="add-city-feedback"
      >
        {feedback}
      </p>
      {results.length > 0 && (
        <ul id="city-search-results" className="search-results" role="group" aria-labelledby="city-search-results-label" data-testid="city-search-results">
          <li id="city-search-results-label" className="sr-only">
            Matching cities. Pick one to fly there.
          </li>
          {results.map((entry) => (
            <li key={entry.slug}>
              <button
                type="button"
                className="search-result"
                onClick={() => pick(entry)}
                data-testid={`city-result-${entry.slug}`}
              >
                <span className="search-result-name">{entry.name}</span>
                <span className="search-result-meta">
                  {[entry.admin1, entry.country].filter(Boolean).join(', ')} · {entry.tz} ·{' '}
                  {entry.pop.toLocaleString('en-US')} people
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
