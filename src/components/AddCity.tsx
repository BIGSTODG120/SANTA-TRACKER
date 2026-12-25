import { useState, type FormEvent } from 'react';
import { ROUTE } from '../data/cities';

interface AddCityProps {
  onAdd: (query: string) => { ok: boolean; message: string };
}

export default function AddCity({ onAdd }: AddCityProps) {
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = onAdd(query);
    setFeedback(result);
    if (result.ok) setQuery('');
  };

  return (
    <div className="panel add-card">
      <p className="panel-eyebrow">Add a city</p>
      <h3 className="panel-title">Follow a city close</h3>
      <p className="panel-text">
        Type a city on Santa&rsquo;s route and it joins your stops. The route covers {ROUTE.length}{' '}
        cities. If your town is not on the list, the tracker says so.
      </p>
      <form className="add-form" onSubmit={handleSubmit} noValidate>
        <label className="sr-only" htmlFor="add-city">
          City name
        </label>
        <input
          id="add-city"
          className="text-input"
          type="text"
          list="route-cities"
          placeholder="Try Reykjavik or Tokyo"
          value={query}
          onChange={(event) => setQuery(event.target.value.slice(0, 40))}
          maxLength={40}
          autoComplete="off"
          data-testid="add-city-input"
          aria-describedby="add-city-feedback"
        />
        <datalist id="route-cities">
          {ROUTE.map((city) => (
            <option key={city.id} value={city.name} />
          ))}
        </datalist>
        <button type="submit" className="btn btn-primary" data-testid="add-city-button">
          Add city
        </button>
      </form>
      <p
        id="add-city-feedback"
        className={`form-feedback${feedback ? (feedback.ok ? ' is-ok' : ' is-warn') : ''}`}
        role="status"
        aria-live="polite"
        data-testid="add-city-feedback"
      >
        {feedback?.message ?? ''}
      </p>
    </div>
  );
}
