/**
 * Sleigh bell sounds made with the Web Audio API. No audio files are loaded.
 * Sound stays off until the visitor turns it on. Every call fails quietly.
 */

type BellKind = 'select' | 'gift' | 'wish' | 'toggle';

let context: AudioContext | null = null;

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
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    return context;
  } catch {
    return null;
  }
}

function chime(ctx: AudioContext, frequency: number, startAt: number, duration: number, peak: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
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
  if (!ctx) return;
  try {
    const now = ctx.currentTime + 0.01;
    for (const bell of BELLS[kind]) {
      chime(ctx, bell.f, now + bell.gap, 0.5, bell.peak);
    }
  } catch {
    // Sound is a nice extra. Never block the page for it.
  }
}
