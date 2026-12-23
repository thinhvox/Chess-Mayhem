import { audioContext } from './sound.js';

/**
 * Background music for the lobby, composed as it plays with Web Audio: an original melodic trap
 * tune with a calm intro, a build-up and a drop. Nothing to download, no license to track. It has
 * its own switch and volume.
 */
export interface MusicSettings {
  /** 0–100. */
  readonly volume: number;
  readonly on: boolean;
}

const KEY = 'chess-mayhem.music';
const DEFAULTS: MusicSettings = { volume: 30, on: true };

function load(): MusicSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<MusicSettings> | null;
    return {
      volume:
        typeof raw?.volume === 'number' && raw.volume >= 0 && raw.volume <= 100
          ? raw.volume
          : DEFAULTS.volume,
      on: raw?.on !== false,
    };
  } catch {
    return DEFAULTS;
  }
}

let settings = load();
const listeners = new Set<() => void>();

/** 127.5 beats a minute, felt as half that: the snare falls on the third beat. */
export const BAR_SECONDS = (4 * 60) / 127.5;
const BEAT = BAR_SECONDS / 4;
const STEP = BEAT / 4;

export type Voice = 'pluck' | 'pad' | 'lead' | 'sub' | 'kick' | 'snare' | 'hat' | 'crash' | 'riser';
export interface MusicNote {
  /** Seconds from the start of the bar. */
  readonly at: number;
  readonly hz: number;
  readonly length: number;
  readonly gain: number;
  readonly voice: Voice;
  /** The pitch it slides in from. */
  readonly from?: number;
}

/** The tune is 32 bars long: 8 of intro, 8 of build-up, 16 of drop; then from the start. */
export const FORM = { intro: 8, build: 16, end: 32 } as const;
/** Four chords, in semitones above F: IV, V, vi, I. */
const CHORDS = [
  [5, 9, 12, 16],
  [7, 11, 14, 17],
  [9, 12, 16, 19],
  [0, 7, 12, 16],
] as const;
/** The drop uses the plain triads: a seventh would rub against the tune. */
const TRIADS = [
  [5, 9, 12],
  [7, 11, 14],
  [9, 12, 16],
  [7, 12, 16],
] as const;
const ROOTS = [-19, -17, -15, -24] as const;
/** Tune, chords, bass and kick all land together on these steps, held for so many steps. */
const HITS = [
  [0, 6],
  [6, 6],
  [12, 4],
] as const;
/** One note of the tune for each hit; two phrases of four bars. */
const DROP = [
  [9, 12, 14],
  [14, 11, 7],
  [12, 16, 14],
  [16, 12, 7],
  [9, 12, 14],
  [14, 19, 14],
  [16, 12, 16],
  [12, 12, 12],
] as const;
const ARP = [0, 2, 1, 3, 2, 1, 3, 2] as const;
/** Semitones above F4. */
const hz = (semitones: number) => 349.23 * 2 ** (semitones / 12);

/** The notes of bar `n`. The drums fill in differently every time round. */
export function barNotes(n: number, random: () => number = Math.random): MusicNote[] {
  const bar = n % FORM.end;
  const chord = CHORDS[bar % 4]!;
  const drop = bar >= FORM.build;
  const building = !drop && bar >= FORM.intro;
  const notes: MusicNote[] = [];
  const add = (step: number, note: Omit<MusicNote, 'at'>) =>
    notes.push({ at: step * STEP, ...note });
  const hat = (step: number, gain: number) =>
    add(step, { hz: 8_000, length: 0.04, gain, voice: 'hat' });

  if (!drop) {
    // Intro and build-up: a glittering arpeggio over held chords.
    ARP.forEach((i, q) =>
      add(q * 2, { hz: hz(chord[i]! + 12), length: 0.32, gain: 0.3, voice: 'pluck' }),
    );
    for (const s of chord.slice(0, 3)) {
      add(0, { hz: hz(s - 12), length: BAR_SECONDS, gain: 0.05, voice: 'pad' });
    }
    if (!building) {
      if (bar >= 4) for (let step = 2; step < 16; step += 4) hat(step, 0.12);
      return notes;
    }
    // The snare comes twice as often every two bars, and the last bar holds its breath.
    const every = ([8, 4, 2, 1] as const)[Math.floor((bar - FORM.intro) / 2)]!;
    const last = bar === FORM.build - 1;
    for (let step = 0; step < (last ? 12 : 16); step += every) {
      const loud = 0.15 + ((bar - FORM.intro) * 16 + step) / 400;
      add(step, { hz: 1_700, length: 0.09, gain: loud, voice: 'snare' });
    }
    if (bar >= FORM.build - 4) {
      const part = bar - (FORM.build - 4);
      add(0, {
        from: 500 * 2 ** part,
        hz: 1_000 * 2 ** part,
        length: last ? STEP * 12 : BAR_SECONDS,
        gain: 0.2 + part * 0.12,
        voice: 'riser',
      });
    }
    return notes;
  }

  // The drop.
  if (bar % 8 === 0) add(0, { hz: 5_000, length: 1.5, gain: 0.2, voice: 'crash' });
  const louder = bar >= FORM.build + 8;
  HITS.forEach(([step, held], i) => {
    const length = held * STEP * 0.92;
    add(step, { hz: 46, from: 190, length: 0.18, gain: 0.6, voice: 'kick' });
    add(step, { hz: hz(ROOTS[bar % 4]!), length, gain: 0.4, voice: 'sub' });
    for (const s of TRIADS[bar % 4]!) {
      add(step, { hz: hz(s - 12), length, gain: 0.06, voice: 'pad' });
    }
    const note = DROP[bar % 8]![i]!;
    add(step, { hz: hz(note), length, gain: 0.17, voice: 'lead' });
    // The second time round the tune is doubled an octave higher.
    if (louder) add(step, { hz: hz(note + 12), length, gain: 0.05, voice: 'lead' });
  });
  add(8, { hz: 1_700, length: 0.2, gain: 0.6, voice: 'snare' });
  for (let step = 0; step < 16; step += 2) hat(step, step % 4 === 0 ? 0.1 : 0.15);
  // A short roll on the hats, now and then, at the end of a bar.
  if (random() < 0.4) [13, 15].forEach((step) => hat(step, 0.1));
  return notes;
}

let wanted = false;
let gesture = false;
let playing: { out: GainNode; timer: ReturnType<typeof setInterval> } | null = null;

let noise: AudioBuffer | null = null;

function drumNoise(ctx: BaseAudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.2), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

export function playNote(ctx: BaseAudioContext, out: AudioNode, start: number, n: MusicNote): void {
  const end = start + n.length;
  const env = ctx.createGain();
  env.connect(out);
  // A new gain is 1: without this the first instant of a note would click.
  env.gain.value = 0;
  env.gain.setValueAtTime(0.0001, start);
  if (n.voice === 'riser') env.gain.exponentialRampToValueAtTime(n.gain, end);
  else if (n.voice === 'pad' || n.voice === 'lead') {
    const attack = n.voice === 'pad' ? Math.min(0.12, n.length / 3) : 0.008;
    env.gain.linearRampToValueAtTime(n.gain, start + attack);
    env.gain.setValueAtTime(n.gain, start + n.length * 0.75);
    env.gain.linearRampToValueAtTime(0.0001, end);
  } else {
    env.gain.exponentialRampToValueAtTime(n.gain, start + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
  }

  if (['snare', 'hat', 'crash', 'riser'].includes(n.voice)) {
    const source = ctx.createBufferSource();
    source.buffer = drumNoise(ctx);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = n.voice === 'hat' || n.voice === 'crash' ? 'highpass' : 'bandpass';
    filter.frequency.setValueAtTime(n.from ?? n.hz, start);
    if (n.from) filter.frequency.exponentialRampToValueAtTime(n.hz, end);
    source.connect(filter).connect(env);
    source.start(start);
    source.stop(end);
    if (n.voice !== 'snare') return;
  }

  const tone = (type: OscillatorType, detune: number, to: AudioNode, pitch = n.hz) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(n.from ?? pitch, start);
    if (n.from) osc.frequency.exponentialRampToValueAtTime(pitch, start + 0.06);
    osc.connect(to);
    osc.start(start);
    osc.stop(end + 0.02);
  };
  if (n.voice === 'snare') tone('triangle', 0, env, 190);
  else if (n.voice === 'kick') tone('sine', 0, env);
  else if (n.voice === 'sub') {
    // A little triangle on top, so that a phone's small speaker has something to play.
    tone('sine', 0, env);
    tone('triangle', 0, env);
  } else {
    // Saws a little out of tune with each other: the wide sound of the style.
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    const bright = n.voice === 'pluck' ? 3_500 : n.voice === 'lead' ? 5_000 : 1_800;
    soft.frequency.setValueAtTime(bright, start);
    if (n.voice === 'pluck') soft.frequency.exponentialRampToValueAtTime(500, end);
    soft.connect(env);
    for (const cents of n.voice === 'pluck' ? [-6, 6] : [-15, -5, 6, 14]) {
      tone('sawtooth', cents, soft);
    }
  }
}

/** The band peaks at about 1.9, so full volume stays below the point where it would distort. */
const level = () => (settings.volume / 100) * 0.5;

function start(): void {
  const ctx = audioContext();
  if (!ctx) return;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, ctx.currentTime);
  out.gain.linearRampToValueAtTime(level(), ctx.currentTime + 0.3);
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 6_500;
  out.connect(soft).connect(ctx.destination);
  let bar = 0;
  let next = ctx.currentTime + 0.1;
  const fill = () => {
    // A tab that slept must not play all the bars it missed at once.
    if (next < ctx.currentTime) next = ctx.currentTime + 0.1;
    while (next < ctx.currentTime + 2) {
      for (const n of barNotes(bar)) playNote(ctx, out, next + n.at, n);
      bar++;
      next += BAR_SECONDS;
    }
  };
  fill();
  playing = { out, timer: setInterval(fill, 500) };
}

function stop(): void {
  if (!playing) return;
  const { out, timer } = playing;
  playing = null;
  clearInterval(timer);
  const at = out.context.currentTime;
  out.gain.cancelScheduledValues(at);
  out.gain.setValueAtTime(out.gain.value, at);
  out.gain.linearRampToValueAtTime(0, at + 0.6);
  setTimeout(() => out.disconnect(), 800);
}

function update(): void {
  const should = wanted && gesture && settings.on && settings.volume > 0 && !document.hidden;
  if (should && !playing) start();
  else if (!should) stop();
}

/** Browsers allow audio only after the first click or key on the page. */
const onGesture = () => {
  gesture = true;
  window.removeEventListener('pointerdown', onGesture);
  window.removeEventListener('keydown', onGesture);
  update();
};
window.addEventListener('pointerdown', onGesture);
window.addEventListener('keydown', onGesture);
document.addEventListener('visibilitychange', update);

export const music = {
  get: (): MusicSettings => settings,
  isPlaying: (): boolean => playing !== null,
  /** Whether the page on screen is one with music. */
  want(on: boolean): void {
    wanted = on;
    update();
  },
  set(change: Partial<MusicSettings>): void {
    settings = { ...settings, ...change };
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Private mode: the choice lasts until the page is closed.
    }
    if (playing) {
      const { gain, context } = playing.out;
      gain.cancelScheduledValues(context.currentTime);
      gain.setTargetAtTime(level(), context.currentTime, 0.05);
    }
    update();
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
