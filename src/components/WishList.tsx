import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { Wish } from '../lib/storage';
import { WISH_MAX_LENGTH } from '../lib/storage';
import { formatSavedAt } from '../lib/format';

interface WishListProps {
  wishes: Wish[];
  onSave: (text: string) => { ok: boolean; message: string };
  onDelete: (id: string) => void;
  onClear: () => void;
  onImport: (text: string) => { ok: boolean; message: string };
}

function downloadJson(wishes: Wish[]): void {
  const payload = {
    app: 'SANTA TRACKER',
    kind: 'letters',
    version: 1,
    exportedAt: new Date().toISOString(),
    wishes,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'santa-tracker-letters.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function WishList({ wishes, onSave, onDelete, onClear, onImport }: WishListProps) {
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [fileMessage, setFileMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = onSave(text);
    setFeedback(result);
    if (result.ok) {
      setText('');
      inputRef.current?.focus();
    }
  };

  const handleExport = () => {
    downloadJson(wishes);
    setFileMessage({ ok: true, message: `Exported ${wishes.length} ${wishes.length === 1 ? 'letter' : 'letters'} to santa-tracker-letters.json.` });
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 200_000) {
      setFileMessage({ ok: false, message: 'That file is too large to be a letters export.' });
      return;
    }
    try {
      const result = onImport(await file.text());
      setFileMessage(result);
    } catch {
      setFileMessage({ ok: false, message: 'That file was not readable as a letters export.' });
    }
  };

  return (
    <div className="wish-layout">
      <div className="wish-write">
        <p className="panel-eyebrow">Your letters</p>
        <h2 className="section-title" id="wish-title">
          Letters to Santa
        </h2>
        <p className="section-text">
          Add a wish, a toy or a thank you. Your letters stay in this browser only. They never
          leave your device. Export them as JSON to keep them, or import a saved file.
        </p>
        <form className="wish-form" onSubmit={handleSubmit} noValidate>
          <label className="field-label" htmlFor="wish-input">
            Your letter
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
          <div className="wish-tools">
            <button type="button" className="text-btn" onClick={handleExport} data-testid="wish-export">
              Export JSON
            </button>
            <button type="button" className="text-btn" onClick={() => fileRef.current?.click()} data-testid="wish-import">
              Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleImport}
              tabIndex={-1}
              aria-label="Import letters from a JSON file"
              data-testid="wish-import-input"
            />
            {wishes.length > 0 && (
              <button type="button" className="text-btn" onClick={onClear} data-testid="wish-clear">
                Clear all letters
              </button>
            )}
          </div>
        </div>
        {fileMessage && (
          <p
            className={`form-feedback${fileMessage.ok ? ' is-ok' : ' is-warn'}`}
            role="status"
            aria-live="polite"
            data-testid="wish-file-feedback"
          >
            {fileMessage.message}
          </p>
        )}
        {wishes.length === 0 ? (
          <p className="empty-state" data-testid="wish-empty">
            No letters yet. Your saved letters will appear here and stay after you reload the page.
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
