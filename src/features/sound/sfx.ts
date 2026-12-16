import type { SoundEvent } from './events';

type Ctor = typeof AudioContext;

interface Note {
  freq: number;
  at: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  slideTo?: number;
}

const RECIPES: Record<SoundEvent, Note[]> = {
  flip: [{ freq: 520, slideTo: 240, at: 0, dur: 0.07, type: 'triangle', gain: 0.12 }],
  match: [
    { freq: 660, at: 0, dur: 0.12, type: 'sine', gain: 0.18 },
    { freq: 990, at: 0.09, dur: 0.18, type: 'sine', gain: 0.18 },
  ],
  botMatch: [
    { freq: 392, at: 0, dur: 0.12, type: 'square', gain: 0.07 },
    { freq: 587, at: 0.09, dur: 0.18, type: 'square', gain: 0.07 },
  ],
  mismatch: [{ freq: 220, slideTo: 140, at: 0.05, dur: 0.22, type: 'sawtooth', gain: 0.07 }],
  win: [523, 659, 784, 1047].map((freq, i) => ({ freq, at: i * 0.13, dur: i === 3 ? 0.5 : 0.18, type: 'triangle' as const, gain: 0.2 })),
};

export function notesFor(event: SoundEvent): readonly Note[] {
  return RECIPES[event];
}

/** Synthesised sound effects. The AudioContext is created lazily and resumed on a user gesture (iOS). */
export class Sfx {
  private ctx: AudioContext | null = null;
  constructor(private readonly Ctx: Ctor | undefined = typeof window === 'undefined' ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext)) {}

  /** Call from a user gesture handler. */
  unlock(): void {
    if (!this.Ctx) return;
    try {
      this.ctx ??= new this.Ctx();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  play(event: SoundEvent): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime;
    for (const n of RECIPES[event]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = n.type ?? 'sine';
      const start = t0 + n.at;
      osc.frequency.setValueAtTime(n.freq, start);
      if (n.slideTo) osc.frequency.exponentialRampToValueAtTime(n.slideTo, start + n.dur);
      const peak = n.gain ?? 0.15;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + n.dur + 0.02);
    }
  }
}
