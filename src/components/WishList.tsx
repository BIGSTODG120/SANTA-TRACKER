import { useRef, useState, type FormEvent } from 'react';
import type { Wish } from '../lib/storage';
import { WISH_MAX_LENGTH } from '../lib/storage';
import { formatSavedAt } from '../lib/format';

interface WishListProps {
  wishes: Wish[];
  onSave: (text: string) => { ok: boolean; message: string };
  onDelete: (id: string) => void;
  onClear: () => void;
}

export default function WishList({ wishes, onSave, onDelete, onClear }: WishListProps) {
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = onSave(text);
    setFeedback(result);
    if (result.ok) {
      setText('');
      inputRef.current?.focus();
    }
  };

  return (
    <div className="wish-layout">
      <div className="wish-write">
        <p className="panel-eyebrow">03 · Your letter</p>
        <h2 className="section-title" id="wish-title">
          Write a wish for Santa
        </h2>
        <p className="section-text">
          Add a wish, a toy or a thank you. Your letters stay in this browser only. They never
          leave your device. Delete any letter with its Delete button.
        </p>
        <form className="wish-form" onSubmit={handleSubmit} noValidate>
          <label className="field-label" htmlFor="wish-input">
            Your wish
          </label>
          <textarea
            id="wish-input"
            ref={inputRef}
            className="wish-input"
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, WISH_MAX_LENGTH))}
            rows={4}
            maxLength={WISH_MAX_LENGTH}
            placeholder="Dear Santa, this year I wish for..."
            data-testid="wish-input"
            aria-describedby="wish-count wish-feedback"
          />
          <div className="wish-bar">
            <span id="wish-count" className="wish-count" data-testid="wish-count">
              {text.length} / {WISH_MAX_LENGTH}
            </span>
            <button type="submit" className="btn btn-primary" data-testid="wish-save">
              Save letter
            </button>
          </div>
        </form>
        <p
          id="wish-feedback"
          className={`form-feedback${feedback ? (feedback.ok ? ' is-ok' : ' is-warn') : ''}`}
          role="status"
          aria-live="polite"
          data-testid="wish-feedback"
        >
          {feedback?.message ?? ''}
        </p>
      </div>

      <div className="wish-list-wrap">
        <div className="wish-list-head">
          <h3 className="route-subtitle">
            Saved letters <span className="count-pill" data-testid="wish-count-total">{wishes.length}</span>
          </h3>
          {wishes.length > 0 && (
            <button type="button" className="text-btn" onClick={onClear} data-testid="wish-clear">
              Clear all letters
            </button>
          )}
        </div>
        {wishes.length === 0 ? (
          <p className="empty-state" data-testid="wish-empty">
            No letters yet. Your saved wishes will appear here and stay after you reload the page.
          </p>
        ) : (
          <ul className="wish-list" data-testid="wish-list">
            {wishes.map((wish) => (
              <li key={wish.id} className="wish-item" data-testid="wish-item">
                <p className="wish-text">{wish.text}</p>
                <div className="wish-item-foot">
                  <span className="wish-date">{formatSavedAt(wish.savedAt)}</span>
                  <button
                    type="button"
                    className="wish-delete"
                    onClick={() => onDelete(wish.id)}
                    aria-label={`Delete letter: ${wish.text.slice(0, 40)}`}
                    data-testid="wish-delete"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
