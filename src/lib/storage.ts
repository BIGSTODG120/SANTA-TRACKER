/**
 * Safe localStorage access. Every read validates shape, type and length, and
 * every write is wrapped so a blocked or full storage never breaks the page.
 * The app stores only the wish list and pinned cities. Nothing leaves the browser.
 */

export const WISHLIST_KEY = 'santa-tracker:wishlist:v1';
export const PINNED_KEY = 'santa-tracker:pinned:v1';
export const WISH_MAX_LENGTH = 280;
export const WISH_MAX_ITEMS = 20;

export interface Wish {
  id: string;
  text: string;
  savedAt: string;
}

function storage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson(key: string): unknown {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function sanitizeWishes(value: unknown): Wish[] {
  if (!Array.isArray(value)) return [];
  const clean: Wish[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const { id, text, savedAt } = item;
    if (typeof id !== 'string' || typeof text !== 'string' || typeof savedAt !== 'string') continue;
    const trimmed = text.trim().slice(0, WISH_MAX_LENGTH);
    if (!trimmed || id.length > 64) continue;
    if (Number.isNaN(new Date(savedAt).getTime())) continue;
    clean.push({ id, text: trimmed, savedAt });
    if (clean.length >= WISH_MAX_ITEMS) break;
  }
  return clean;
}

export function sanitizePinned(value: unknown, validIds: readonly string[]): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(validIds);
  const clean: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    if (!allowed.has(item) || clean.includes(item)) continue;
    clean.push(item);
  }
  return clean;
}

export function loadWishes(): Wish[] {
  return sanitizeWishes(readJson(WISHLIST_KEY));
}

export function saveWishes(wishes: Wish[]): boolean {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(WISHLIST_KEY, JSON.stringify(wishes.slice(0, WISH_MAX_ITEMS)));
    return true;
  } catch {
    return false;
  }
}

export function loadPinned(validIds: readonly string[]): string[] {
  return sanitizePinned(readJson(PINNED_KEY), validIds);
}

export function savePinned(pinned: string[]): boolean {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(PINNED_KEY, JSON.stringify(pinned));
    return true;
  } catch {
    return false;
  }
}

export function makeId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through to the simple id below
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
