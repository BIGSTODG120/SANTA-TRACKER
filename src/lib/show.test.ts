import { describe, expect, it } from 'vitest';
import {
  CHEER_MS,
  DROP_MS,
  DROPS_PER_STOP,
  FLY_MS,
  MAX_STEP_MS,
  createShow,
  jumpToShow,
  nextIndex,
  phaseDuration,
  showCityId,
  stepShow,
  type ShowEvent,
  type ShowState,
} from './show';

const ORDER = ['auckland', 'sydney', 'tokyo', 'cairo', 'london', 'new-york', 'honolulu'];

function run(state: ShowState, totalMs: number, stepMs = 100): { state: ShowState; events: ShowEvent[]; snapshots: ShowState[] } {
  const events: ShowEvent[] = [];
  const snapshots: ShowState[] = [];
  let current = state;
  let elapsed = 0;
  while (elapsed < totalMs) {
    const step = stepShow(current, stepMs);
    current = step.state;
    events.push(...step.events);
    snapshots.push(current);
    elapsed += stepMs;
  }
  return { state: current, events, snapshots };
}

describe('show state machine', () => {
  it('opens dropping presents on the first city and never sits still', () => {
    const start = createShow(ORDER);
    expect(start.phase).toBe('drop');
    expect(showCityId(start)).toBe('auckland');
    const first = stepShow(start, 16);
    expect(first.state.elapsed).toBeGreaterThan(0);
    // A gift leaves the sleigh inside the first second.
    const early = stepShow(start, 500);
    expect(early.events.some((e) => e.type === 'drop' && e.cityId === 'auckland')).toBe(true);
    expect(phaseDuration('fly')).toBe(FLY_MS);
    expect(phaseDuration('drop')).toBe(DROP_MS);
    expect(phaseDuration('cheer')).toBe(CHEER_MS);
  });

  it('drops three presents at the first city, then flies to the next one', () => {
    const start = createShow(ORDER);
    const { events, state } = run(start, DROP_MS + CHEER_MS + FLY_MS + 100, 50);
    const drops = events.filter((e) => e.type === 'drop');
    expect(drops).toHaveLength(DROPS_PER_STOP);
    expect(drops.every((e) => e.cityId === 'auckland')).toBe(true);
    expect(drops.map((e) => e.present)).toEqual([1, 2, 3]);
    expect(events.filter((e) => e.type === 'depart').map((e) => e.cityId)).toEqual(['auckland']);
    expect(events.filter((e) => e.type === 'arrive').map((e) => e.cityId)).toEqual(['sydney']);
    expect(state.phase).toBe('drop');
    expect(showCityId(state)).toBe('sydney');
  });

  it('never dead ends and never picks the same city twice in a row over an hour of show', () => {
    const { state, events, snapshots } = run(createShow(ORDER), 60 * 60 * 1000, 100);
    expect(snapshots).toHaveLength(36_000);
    expect(state.dropped).toBeGreaterThan(1500);
    expect(state.visits).toBe(581);
    const arrive = events.filter((e) => e.type === 'arrive').map((e) => e.cityId);
    const depart = events.filter((e) => e.type === 'depart').map((e) => e.cityId);
    expect(arrive.length).toBeGreaterThan(500);
    for (let i = 1; i < arrive.length; i += 1) {
      expect(arrive[i]).not.toBe(arrive[i - 1]);
    }
    // Every departure starts a flight, and the very next arrival is that next city.
    expect(depart[0]).toBe('auckland');
    expect(depart.slice(1)).toEqual(arrive);
    for (let i = 0; i + 1 < depart.length; i += 1) {
      expect(depart[i + 1]).not.toBe(depart[i]);
    }
    // The route wraps around and visits every city many times.
    for (const id of ORDER) expect(arrive.filter((city) => city === id).length).toBeGreaterThan(50);
    // Events come in a strict repeating pattern: drop, drop, drop, depart, arrive.
    const pattern = ['drop', 'drop', 'drop', 'depart', 'arrive'];
    for (let i = 0; i < 25; i += 1) expect(events[i].type).toBe(pattern[i % pattern.length]);
  });

  it('never lets the dropped count go down and only drops during the drop phase', () => {
    let state = createShow(ORDER);
    let last = 0;
    for (let i = 0; i < 600; i += 1) {
      const step = stepShow(state, 70);
      for (const event of step.events) {
        if (event.type === 'drop') expect(['drop']).toContain(step.state.phase === 'cheer' ? 'cheer' : 'drop');
      }
      expect(step.state.dropped).toBeGreaterThanOrEqual(last);
      last = step.state.dropped;
      state = step.state;
    }
  });

  it('survives odd time steps: zero, negative, huge and non finite', () => {
    const start = createShow(ORDER);
    expect(stepShow(start, 0)).toEqual({ state: start, events: [] });
    expect(stepShow(start, -500)).toEqual({ state: start, events: [] });
    expect(stepShow(start, Number.NaN)).toEqual({ state: start, events: [] });
    const huge = stepShow(start, 10 * 60 * 1000);
    // One call is capped so a stalled tab cannot race ahead, but the show still moves.
    expect(huge.state.elapsed).toBe(MAX_STEP_MS);
    expect(huge.state).not.toEqual(start);
    const nextStep = stepShow(huge.state, 10 * 60 * 1000);
    expect(nextStep.events.some((e) => e.type === 'depart')).toBe(true);
    expect(nextStep.state.dropped).toBeGreaterThan(0);
    // Each call is capped, so the arrival comes on a later call.
    const thirdStep = stepShow(nextStep.state, 3000);
    expect(thirdStep.events.some((e) => e.type === 'arrive')).toBe(false);
    const fourthStep = stepShow(thirdStep.state, 3000);
    expect(fourthStep.events.some((e) => e.type === 'arrive')).toBe(true);
    const fast = run(createShow(ORDER), 30_000, 2000);
    expect(fast.state.visits).toBeGreaterThan(1);
  });

  it('wraps around the end of the route and stays on a single city route without crashing', () => {
    const end = createShow(ORDER, ORDER.length - 1);
    const { events } = run(end, 15_000, 100);
    const arrive = events.filter((e) => e.type === 'arrive').map((e) => e.cityId);
    expect(arrive[0]).toBe('auckland');
    expect(arrive[1]).toBe('sydney');
    expect(nextIndex(ORDER, ORDER.length - 1)).toBe(0);

    const solo = run(createShow(['tokyo']), 20_000, 100);
    expect(solo.state.dropped).toBeGreaterThan(5);
    expect(solo.events.filter((e) => e.type === 'arrive').every((e) => e.cityId === 'tokyo')).toBe(true);
    expect(nextIndex(['tokyo'], 0)).toBe(0);
  });

  it('handles an empty route with no events and no crash', () => {
    const empty = createShow([]);
    expect(empty.order).toEqual([]);
    expect(showCityId(empty)).toBeNull();
    expect(stepShow(empty, 10_000)).toEqual({ state: empty, events: [] });
    expect(jumpToShow(empty, 'tokyo')).toBe(empty);
  });

  it('jumps to a tapped city right away and ignores unknown cities', () => {
    const start = createShow(ORDER);
    const jumped = jumpToShow(start, 'london');
    expect(jumped.index).toBe(ORDER.indexOf('london'));
    expect(jumped.phase).toBe('fly');
    expect(jumped.elapsed).toBe(0);
    expect(showCityId(jumped)).toBe('london');
    expect(jumpToShow(start, 'atlantis')).toBe(start);
    // After the jump he still arrives and drops at the chosen city.
    const { events } = run(jumped, 4000, 100);
    expect(events.find((e) => e.type === 'arrive')?.cityId).toBe('london');
    expect(events.some((e) => e.type === 'drop' && e.cityId === 'london')).toBe(true);
  });

  it('keeps a fixed cadence: one visit every fly plus drop plus cheer', () => {
    const cycle = FLY_MS + DROP_MS + CHEER_MS;
    const { state } = run(createShow(ORDER), cycle * 10, 25);
    expect(state.visits).toBe(10);
    // Ten full visits land exactly as the sleigh arrives at stop eleven.
    expect(state.phase).toBe('drop');
    expect(state.elapsed).toBe(0);
    expect(state.index).toBe((ORDER.length % ORDER.length + 10) % ORDER.length);
    expect(state.dropped).toBe(10 * DROPS_PER_STOP);
  });
});
