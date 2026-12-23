import { lawKind, type LawKind } from './laws/art.js';

/**
 * Game sounds, synthesised with Web Audio: no files to download and no licenses to track.
 * Browsers only start audio after the user has clicked or typed something on the page; until
 * then the calls here are silent.
 */
export type GameSound =
  | 'move'
  | 'capture'
  | 'check'
  | 'premove'
  | 'premoveCancelled'
  | 'start'
  | 'invite'
  | 'vote'
  | 'voteCast'
  | 'lawExpired'
  | 'lowTime'
  | 'win'
  | 'lose'
  | 'draw';

export interface SoundSettings {
  /** 0–100. */
  readonly volume: number;
  readonly muted: boolean;
}

const KEY = 'chess-mayhem.sound';
const DEFAULTS: SoundSettings = { volume: 70, muted: false };

function load(): SoundSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<SoundSettings> | null;
    return {
      volume:
        typeof raw?.volume === 'number' && raw.volume >= 0 && raw.volume <= 100
          ? raw.volume
          : DEFAULTS.volume,
      muted: raw?.muted === true,
    };
  } catch {
    return DEFAULTS;
  }
}

let settings = load();
const listeners = new Set<() => void>();

export const soundSettings = {
  get: (): SoundSettings => settings,
  set(change: Partial<SoundSettings>): void {
    settings = { ...settings, ...change };
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Private mode: the choice lasts until the page is closed.
    }
    if (master) master.gain.value = settings.volume / 100;
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

let context: AudioContext | null = null;
let master: GainNode | null = null;

/** The one audio context of the page; null where the browser has none. */
export function audioContext(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
  return context;
}

function output(): { ctx: AudioContext; out: GainNode } | null {
  if (settings.muted || settings.volume === 0) return null;
  const ctx = audioContext();
  if (!ctx) return null;
  if (!master) {
    master = ctx.createGain();
    master.gain.value = settings.volume / 100;
    master.connect(ctx.destination);
  }
  return { ctx, out: master };
}

interface Note {
  /** Seconds from now. */
  readonly at: number;
  readonly hz: number;
  readonly length: number;
  readonly type?: OscillatorType;
  readonly gain?: number;
  /** Slide to this pitch. */
  readonly to?: number;
}

function tones(notes: readonly Note[]): void {
  const audio = output();
  if (!audio) return;
  const { ctx, out } = audio;
  for (const n of notes) {
    const start = ctx.currentTime + n.at;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = n.type ?? 'sine';
    osc.frequency.setValueAtTime(n.hz, start);
    if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, start + n.length);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(n.gain ?? 0.25, start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, start + n.length);
    osc.connect(env).connect(out);
    osc.start(start);
    osc.stop(start + n.length + 0.02);
  }
}

/** A short filtered burst of noise: wood on wood. */
function knock(at: number, hz: number, gain: number, length = 0.06): void {
  const audio = output();
  if (!audio) return;
  const { ctx, out } = audio;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = hz;
  filter.Q.value = 1.2;
  const env = ctx.createGain();
  env.gain.value = gain;
  source.connect(filter).connect(env).connect(out);
  source.start(ctx.currentTime + at);
}

const SOUNDS: Record<GameSound, () => void> = {
  move: () => {
    knock(0, 900, 1.1);
    tones([{ at: 0, hz: 210, to: 130, length: 0.07, gain: 0.3 }]);
  },
  capture: () => {
    knock(0, 1_700, 1.3);
    knock(0.055, 700, 1.4, 0.09);
    tones([{ at: 0.05, hz: 170, to: 80, length: 0.12, gain: 0.4 }]);
  },
  check: () => {
    knock(0, 1_100, 1);
    tones([
      { at: 0.03, hz: 740, length: 0.12, type: 'triangle' },
      { at: 0.13, hz: 988, length: 0.2, type: 'triangle' },
    ]);
  },
  premove: () => tones([{ at: 0, hz: 520, length: 0.05, type: 'triangle', gain: 0.15 }]),
  premoveCancelled: () => tones([{ at: 0, hz: 300, to: 190, length: 0.13, gain: 0.2 }]),
  start: () =>
    tones([
      { at: 0, hz: 392, length: 0.16, type: 'triangle' },
      { at: 0.12, hz: 587, length: 0.26, type: 'triangle' },
    ]),
  invite: () =>
    tones(
      [0, 0.12, 0.4, 0.52].map((at, i) => ({
        at,
        hz: i % 2 ? 988 : 784,
        length: 0.2,
        type: 'triangle',
      })),
    ),
  vote: () =>
    tones([
      { at: 0, hz: 523, length: 0.35, gain: 0.22 },
      { at: 0.14, hz: 659, length: 0.35, gain: 0.22 },
      { at: 0.28, hz: 523, length: 0.45, gain: 0.22 },
    ]),
  voteCast: () => tones([{ at: 0, hz: 660, to: 880, length: 0.09, type: 'triangle', gain: 0.2 }]),
  lawExpired: () =>
    tones([
      { at: 0, hz: 494, length: 0.18, gain: 0.16 },
      { at: 0.13, hz: 370, length: 0.3, gain: 0.16 },
    ]),
  lowTime: () =>
    tones(
      [0, 0.16, 0.32].map((at) => ({ at, hz: 1_046, length: 0.07, type: 'square', gain: 0.08 })),
    ),
  win: () =>
    tones(
      [523, 659, 784, 1_046].map((hz, i) => ({
        at: i * 0.13,
        hz,
        length: i === 3 ? 0.7 : 0.25,
        type: 'triangle',
      })),
    ),
  lose: () =>
    tones(
      [440, 392, 349, 262].map((hz, i) => ({
        at: i * 0.17,
        hz,
        length: i === 3 ? 0.7 : 0.28,
        type: 'triangle',
        gain: 0.2,
      })),
    ),
  draw: () =>
    tones([
      { at: 0, hz: 440, length: 0.3, type: 'triangle', gain: 0.2 },
      { at: 0.2, hz: 440, length: 0.5, type: 'triangle', gain: 0.2 },
    ]),
};

export function play(sound: GameSound): void {
  SOUNDS[sound]();
}

const TIMBRE: Record<
  LawKind,
  { type: OscillatorType; gain: number; length: number; root: number }
> = {
  move: { type: 'triangle', gain: 0.22, length: 0.22, root: 392 },
  attack: { type: 'sawtooth', gain: 0.09, length: 0.18, root: 294 },
  defense: { type: 'sine', gain: 0.28, length: 0.45, root: 262 },
  limit: { type: 'square', gain: 0.07, length: 0.2, root: 220 },
  win: { type: 'triangle', gain: 0.24, length: 0.4, root: 440 },
};
/** Pentatonic, so every tune sounds in key. */
const SCALE = [0, 2, 4, 7, 9];

/** The four notes of a law, in semitones above its root: a different tune for every law. */
export function lawTune(id: string): number[] {
  const n = Number(id.slice(2)) - 1;
  return [0, SCALE[n % 5]!, SCALE[Math.floor(n / 5) % 5]! + 5, 12 + SCALE[Math.floor(n / 25) % 5]!];
}

/** Each law has its own tune; the timbre says what kind of law it is. */
export function playLaw(id: string, delay = 0): void {
  const { type, gain, length, root } = TIMBRE[lawKind(id)];
  tones(
    lawTune(id).map((semitones, i) => ({
      at: delay + i * 0.12,
      hz: root * 2 ** (semitones / 12),
      length: i === 3 ? length * 2 : length,
      type,
      gain,
    })),
  );
}
