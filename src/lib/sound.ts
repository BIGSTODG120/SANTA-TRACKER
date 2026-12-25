/**
 * Bells, chimes and a soft sleigh tune made with the Web Audio API. No audio
 * files are loaded. Browsers block sound before the first tap or key press, so
 * unlockAudio is called from the first input and everything stays quiet until then.
 */

type BellKind = 'select' | 'gift' | 'wish' | 'toggle';

let context: AudioContext | null = null;
let musicTimer: number | null = null;
let unlocked = false;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!context) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (unlocked && context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    return context;
  } catch {
    return null;
  }
}

function chime(ctx: AudioContext, frequency: number, startAt: number, duration: number, peak: number, type: OscillatorType = 'triangle'): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

const BELLS: Record<BellKind, ReadonlyArray<{ f: number; gap: number; peak: number }>> = {
  select: [
    { f: 2093, gap: 0, peak: 0.06 },
    { f: 2637, gap: 0.07, peak: 0.05 },
  ],
  gift: [
    { f: 1568, gap: 0, peak: 0.09 },
    { f: 2093, gap: 0.08, peak: 0.08 },
    { f: 2637, gap: 0.16, peak: 0.07 },
    { f: 3136, gap: 0.24, peak: 0.06 },
  ],
  wish: [
    { f: 1760, gap: 0, peak: 0.07 },
    { f: 2349, gap: 0.1, peak: 0.06 },
    { f: 2637, gap: 0.2, peak: 0.05 },
  ],
  toggle: [{ f: 2637, gap: 0, peak: 0.05 }],
};

export function playBells(kind: BellKind, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx || ctx.state === 'suspended') return;
  try {
    const now = ctx.currentTime + 0.01;
    for (const bell of BELLS[kind]) {
      chime(ctx, bell.f, now + bell.gap, 0.5, bell.peak);
    }
  } catch {
    // Sound is a nice extra. Never block the page for it.
  }
}

/** Call from the first tap or key press so the browser lets audio start. */
export function unlockAudio(): void {
  if (unlocked) return;
  unlocked = true;
  const ctx = getContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
}

// A short public domain sleigh tune over a soft bell pattern, one loop at a time.
const LOOP_SECONDS = 4.8;
const MELODY: ReadonlyArray<readonly [number, number, number]> = [
  [659.25, 0.0, 0.24], [659.25, 0.3, 0.24], [659.25, 0.6, 0.24],
  [659.25, 1.2, 0.24], [659.25, 1.5, 0.24], [659.25, 1.8, 0.24],
  [659.25, 2.1, 0.24], [783.99, 2.4, 0.24], [523.25, 2.7, 0.24],
  [587.33, 3.0, 0.24], [659.25, 3.3, 0.5],
  [783.99, 0.75, 0.12], [783.99, 1.95, 0.12], [783.99, 2.55, 0.12], [1046.5, 4.05, 0.36],
];

function scheduleLoop(ctx: AudioContext, at: number): void {
  for (const [f, offset, length] of MELODY) {
    chime(ctx, f, at + offset, Math.max(0.2, length + 0.25), 0.028, 'sine');
  }
  for (let beat = 0; beat < 8; beat += 1) {
    chime(ctx, 2637, at + beat * (LOOP_SECONDS / 8), 0.16, 0.012, 'triangle');
  }
}

/** Start the soft background tune. Safe to call more than once. */
export function startMusic(enabled: boolean): void {
  if (!enabled || musicTimer !== null) return;
  const ctx = getContext();
  if (!ctx || ctx.state === 'suspended') return;
  try {
    scheduleLoop(ctx, ctx.currentTime + 0.15);
    musicTimer = window.setInterval(() => {
      const live = getContext();
      if (!live || live.state === 'suspended') return;
      try {
        scheduleLoop(live, live.currentTime + 0.15);
      } catch {
        // Keep the timer alive for the next loop.
      }
    }, LOOP_SECONDS * 1000 - 120);
  } catch {
    musicTimer = null;
  }
}

export function stopMusic(): void {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}
