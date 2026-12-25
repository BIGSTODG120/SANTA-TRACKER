/**
 * The autonomous show: a tiny loop that never stops.
 *
 * One visit is three phases:
 *   fly   the sleigh heads to the next city on the route
 *   drop  presents fall to the town below the city, three per visit
 *   cheer the town celebrates, then the sleigh moves on
 *
 * stepShow is pure. It takes a state and a time step and returns the next
 * state plus the events that happened in between. It never dead ends: every
 * phase has a fixed length, every visit moves to the next city, and the route
 * wraps around forever.
 */

export type ShowPhase = 'fly' | 'drop' | 'cheer';

export const FLY_MS = 2600;
export const DROP_MS = 2600;
export const CHEER_MS = 1000;
export const DROPS_PER_STOP = 3;
/** Points inside the drop phase where a present leaves the sleigh. */
export const DROP_AT: readonly number[] = [0.14, 0.5, 0.84];
/** Largest step one call will process, so a stalled tab cannot fast forward forever. */
export const MAX_STEP_MS = 2000;

export interface ShowState {
  order: readonly string[];
  index: number;
  phase: ShowPhase;
  /** Milliseconds elapsed inside the current phase. */
  elapsed: number;
  /** Presents that left the sleigh during the current drop phase. */
  phaseDrops: number;
  /** Presents dropped since the show started. */
  dropped: number;
  /** City the sleigh left on its last departure. */
  lastCityId: string | null;
  /** Full visits completed. */
  visits: number;
}

export type ShowEventType = 'arrive' | 'drop' | 'depart';

export interface ShowEvent {
  type: ShowEventType;
  cityId: string;
  /** Present number since the show started, for drop events. */
  present?: number;
}

export interface ShowStep {
  state: ShowState;
  events: ShowEvent[];
}

export function phaseDuration(phase: ShowPhase): number {
  if (phase === 'fly') return FLY_MS;
  if (phase === 'drop') return DROP_MS;
  return CHEER_MS;
}

/**
 * Start the show dropping presents on the first city. A kid sees a gift fall
 * within the first second instead of waiting for the first flight.
 */
export function createShow(order: readonly string[], startIndex = 0): ShowState {
  const clean = order.filter((id) => typeof id === 'string' && id.length > 0);
  if (clean.length === 0) {
    return { order: [], index: 0, phase: 'fly', elapsed: 0, phaseDrops: 0, dropped: 0, lastCityId: null, visits: 0 };
  }
  const start = ((Math.floor(startIndex) % clean.length) + clean.length) % clean.length;
  return { order: clean, index: start, phase: 'drop', elapsed: 0, phaseDrops: 0, dropped: 0, lastCityId: null, visits: 0 };
}

/** The city the sleigh is heading to, dropping on or leaving right now. */
export function showCityId(state: ShowState): string | null {
  return state.order[state.index] ?? null;
}

/** Pick the city after the current one. It never picks the same city twice in a row. */
export function nextIndex(order: readonly string[], index: number): number {
  const len = order.length;
  if (len <= 1) return 0;
  let next = (index + 1) % len;
  if (next === index) next = (next + 1) % len;
  return next;
}

/** Send the sleigh to a city right now. Unknown cities leave the state untouched. */
export function jumpToShow(state: ShowState, cityId: string): ShowState {
  const index = state.order.indexOf(cityId);
  if (index < 0) return state;
  if (index === state.index && state.phase === 'fly') return state;
  return { ...state, index, phase: 'fly', elapsed: 0, phaseDrops: 0 };
}

/**
 * Advance the show by dtMs. Returns the new state and the events in order.
 * Non positive steps do nothing, large steps are capped at MAX_STEP_MS.
 */
export function stepShow(state: ShowState, dtMs: number): ShowStep {
  const events: ShowEvent[] = [];
  if (state.order.length === 0 || !Number.isFinite(dtMs) || dtMs <= 0) return { state, events };
  let next: ShowState = { ...state };
  let remaining = Math.min(dtMs, MAX_STEP_MS);
  let guard = 0;

  while (remaining > 0 && guard < 40) {
    guard += 1;
    const phase = next.phase;
    const duration = phaseDuration(phase);

    if (phase === 'drop') {
      // Emit every present whose moment has come inside this drop phase.
      while (next.phaseDrops < DROPS_PER_STOP) {
        const at = DROP_AT[next.phaseDrops] * DROP_MS;
        if (next.elapsed + remaining < at) break;
        const stepToDrop = Math.max(0, at - next.elapsed);
        next.elapsed += stepToDrop;
        remaining -= stepToDrop;
        next.phaseDrops += 1;
        next.dropped += 1;
        events.push({ type: 'drop', cityId: next.order[next.index], present: next.dropped });
      }
    }

    const left = duration - next.elapsed;
    if (remaining < left) {
      next.elapsed += remaining;
      remaining = 0;
      break;
    }

    // This phase finishes inside the step.
    remaining -= left;
    const cityId = next.order[next.index];
    if (phase === 'fly') {
      next = { ...next, phase: 'drop', elapsed: 0, phaseDrops: 0 };
      events.push({ type: 'arrive', cityId });
    } else if (phase === 'drop') {
      // Make sure no present is skipped when a short phase ends early.
      while (next.phaseDrops < DROPS_PER_STOP) {
        next.phaseDrops += 1;
        next.dropped += 1;
        events.push({ type: 'drop', cityId, present: next.dropped });
      }
      next = { ...next, phase: 'cheer', elapsed: 0, phaseDrops: 0 };
    } else {
      const fromIndex = next.index;
      const up = nextIndex(next.order, fromIndex);
      next = {
        ...next,
        index: up,
        phase: 'fly',
        elapsed: 0,
        phaseDrops: 0,
        lastCityId: cityId,
        visits: next.visits + 1,
      };
      events.push({ type: 'depart', cityId });
    }
  }

  return { state: next, events };
}
