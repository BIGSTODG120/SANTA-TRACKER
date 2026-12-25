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
  it('opens flying toward the first city and never sits still', () => {
    const start = createShow(ORDER);
    expect(start.phase).toBe('fly');
    expect(showCityId(start)).toBe('auckland');
    const first = stepShow(start, 16);
    expect(first.state.elapsed).toBeGreaterThan(0);
    expect(phaseDuration('fly')).toBe(FLY_MS);
    expect(phaseDuration('drop')).toBe(DROP_MS);
    expect(phaseDuration('cheer')).toBe(CHEER_MS);
  });

  it('reaches the first city after the fly time and drops three presents', () => {
    const start = createShow(ORDER);
    let state = start;
    const events: ShowEvent[] = [];
    let t = 0;
    while (t < FLY_MS) {
      const step = stepShow(state, 50);
      state = step.state;
      events.push(...step.events);
      t += 50;
    }
    expect(events.filter((e) => e.type === 'arrive').map((e) => e.cityId)).toEqual(['auckland']);
    expect(state.phase).toBe('drop');
    let drops = events.filter((e) => e.type === 'drop');
    t = 0;
    while (t < DROP_MS) {
      const step = stepShow(state, 50);
      state = step.state;
      drops = drops.concat(step.events.filter((e) => e.type === 'drop'));
      t += 50;
    }
    expect(drops).toHaveLength(DROPS_PER_STOP);
    expect(drops.every((e) => e.cityId === 'auckland')).toBe(true);
    expect(drops.map((e) => e.present)).toEqual([1, 2, 3]);
    expect(state.phase).not.toBe('drop');
  });

  it('never dead ends and never picks the same city twice in a row over an hour of show', () => {
    const { state, events, snapshots } = run(createShow(ORDER), 60 * 60 * 1000, 100);
    expect(snapshots).toHaveLength(36_000);
    expect(state.dropped).toBeGreaterThan(1500);
    expect(state.visits).toBe(580);
    const arrive = events.filter((e) => e.type === 'arrive').map((e) => e.cityId);
    const depart = events.filter((e) => e.type === 'depart').map((e) => e.cityId);
    expect(arrive.length).toBeGreaterThan(500);
    for (let i = 1; i < arrive.length; i += 1) {
      expect(arrive[i]).not.toBe(arrive[i - 1]);
    }
    // Every departure matches the visit it ended, and the very next arrival is a different city.
    expect(depart).toEqual(arrive.slice(0, depart.length));
    for (let i = 0; i + 1 < arrive.length; i += 1) {
      expect(arrive[i + 1]).not.toBe(arrive[i]);
    }
    // The route wraps around and visits every city many times.
    for (const id of ORDER) expect(arrive.filter((city) => city === id).length).toBeGreaterThan(50);
    // Events come in a strict repeating pattern: arrive, drop, drop, drop, depart.
    const pattern = ['arrive', 'drop', 'drop', 'drop', 'depart'];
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
    expect(nextStep.events.some((e) => e.type === 'arrive')).toBe(true);
    expect(nextStep.state.dropped).toBeGreaterThan(0);
    const fast = run(createShow(ORDER), 30_000, 2000);
    expect(fast.state.visits).toBeGreaterThan(1);
  });

  it('wraps around the end of the route and stays on a single city route without crashing', () => {
    const end = createShow(ORDER, ORDER.length - 1);
    const { events } = run(end, 12_000, 100);
    const arrive = events.filter((e) => e.type === 'arrive').map((e) => e.cityId);
    expect(arrive[0]).toBe('honolulu');
    expect(arrive[1]).toBe('auckland');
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
    expect(state.phase).toBe('fly');
    expect(state.index).toBe((ORDER.length % ORDER.length + 10) % ORDER.length);
    expect(state.dropped).toBe(10 * DROPS_PER_STOP);
  });
});
