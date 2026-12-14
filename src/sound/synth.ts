// Every sound in Dark Bowls, made in code with the Web Audio API. No audio files.
//
// Each sting is a recipe: given a context, a node to play into and a start
// time, it schedules its voices and returns how long it rings. Every voice
// fades in and out on its own envelope, so nothing ever starts or stops with a
// click. Recipes take a BaseAudioContext, so they can be rendered offline too.

import type { StingName } from './plan';

type Ctx = BaseAudioContext;

/** Near silence: exponential ramps cannot reach zero. */
const QUIET = 0.0001;

/** A gain that rises to `peak` over `attack`, then dies away over `decay`. Ends at true zero. */
function envelope(ctx: Ctx, out: AudioNode, t: number, peak: number, attack: number, decay: number, hold = 0): GainNode {
  const g = ctx.createGain();
  const end = t + attack + hold + decay;
  g.gain.setValueAtTime(QUIET, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  if (hold > 0) g.gain.setValueAtTime(peak, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(QUIET, end);
  g.gain.linearRampToValueAtTime(0, end + 0.05);
  g.connect(out);
  return g;
}

interface Voice {
  freq: number;
  type?: OscillatorType;
  peak: number;
  attack: number;
  decay: number;
  hold?: number;
  detune?: number;
  /** Glide to this frequency over the voice's life. */
  glideTo?: number;
}

function voice(ctx: Ctx, out: AudioNode, t: number, v: Voice): number {
  const life = v.attack + (v.hold ?? 0) + v.decay;
  const osc = ctx.createOscillator();
  osc.type = v.type ?? 'sine';
  osc.frequency.setValueAtTime(v.freq, t);
  if (v.glideTo) osc.frequency.exponentialRampToValueAtTime(v.glideTo, t + life);
  if (v.detune) osc.detune.value = v.detune;
  osc.connect(envelope(ctx, out, t, v.peak, v.attack, v.decay, v.hold));
  osc.start(t);
  osc.stop(t + life + 0.1);
  return life;
}

// Struck metal: inharmonic partials, the higher ones dying first.
const BELL_PARTIALS: [ratio: number, gain: number, decay: number][] = [
  [0.5, 0.35, 1.2],
  [1, 1, 1],
  [2.01, 0.45, 0.6],
  [2.76, 0.35, 0.45],
  [4.07, 0.18, 0.3],
  [5.43, 0.1, 0.2],
];

function bell(ctx: Ctx, out: AudioNode, t: number, freq: number, peak: number, decay: number): number {
  let life = 0;
  for (const [ratio, gain, d] of BELL_PARTIALS) {
    life = Math.max(life, voice(ctx, out, t, { freq: freq * ratio, peak: peak * gain, attack: 0.006, decay: decay * d }));
  }
  return life;
}

// A low gong: the same idea, broader and slower.
const GONG_PARTIALS: [ratio: number, gain: number, decay: number][] = [
  [1, 1, 1],
  [1.48, 0.6, 0.8],
  [2.03, 0.5, 0.7],
  [2.71, 0.35, 0.5],
  [3.56, 0.2, 0.35],
  [4.9, 0.12, 0.25],
];

function gong(ctx: Ctx, out: AudioNode, t: number, freq: number, peak: number, decay: number): number {
  let life = 0;
  for (const [ratio, gain, d] of GONG_PARTIALS) {
    life = Math.max(
      life,
      voice(ctx, out, t, { freq: freq * ratio, peak: peak * gain, attack: 0.02, decay: decay * d, detune: ratio * 3 }),
    );
  }
  return life;
}

const noiseCache = new WeakMap<Ctx, AudioBuffer>();

/** Two seconds of soft noise, the same every time (a fixed seed). */
function noise(ctx: Ctx): AudioBuffer {
  let buffer = noiseCache.get(ctx);
  if (buffer) return buffer;
  buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x2f6b1d;
  let brown = 0;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = seed / 0x80000000 - 1;
    // Mostly brown, a little white: a breath rather than a hiss.
    brown = (brown + 0.02 * white) / 1.02;
    data[i] = brown * 3 + white * 0.15;
  }
  noiseCache.set(ctx, buffer);
  return buffer;
}

interface Breath {
  peak: number;
  attack: number;
  decay: number;
  hold?: number;
  filter: BiquadFilterType;
  from: number;
  to?: number;
  q?: number;
}

/** Filtered noise: wind, fire, a scrape of metal. */
function breath(ctx: Ctx, out: AudioNode, t: number, b: Breath): number {
  const life = b.attack + (b.hold ?? 0) + b.decay;
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = b.filter;
  filter.Q.value = b.q ?? 1;
  filter.frequency.setValueAtTime(b.from, t);
  if (b.to) filter.frequency.exponentialRampToValueAtTime(b.to, t + life);
  src.connect(filter).connect(envelope(ctx, out, t, b.peak, b.attack, b.decay, b.hold));
  src.start(t, (t * 0.37) % 1.5);
  src.stop(t + life + 0.1);
  return life;
}

/** Several voices through one slowly opening low-pass: a choir of reeds or brass. */
function pad(
  ctx: Ctx,
  out: AudioNode,
  t: number,
  freqs: number[],
  p: { peak: number; attack: number; hold: number; decay: number; type?: OscillatorType; from: number; to: number },
): number {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.7;
  filter.frequency.setValueAtTime(p.from, t);
  filter.frequency.exponentialRampToValueAtTime(p.to, t + p.attack + p.hold);
  filter.frequency.exponentialRampToValueAtTime(p.from, t + p.attack + p.hold + p.decay);
  filter.connect(out);
  let life = 0;
  freqs.forEach((freq, i) => {
    for (const detune of [-6, 6]) {
      life = voice(ctx, filter, t, {
        freq,
        type: p.type ?? 'sawtooth',
        peak: p.peak / freqs.length,
        attack: p.attack,
        hold: p.hold,
        decay: p.decay,
        detune: detune + i,
      });
    }
  });
  return life;
}

// Pitches, in hertz.
const A1 = 55;
const D2 = 73.42;
const A2 = 110;
const D3 = 146.83;
const F3 = 174.61;
const Fs3 = 185;
const A3 = 220;
const D4 = 293.66;
const Fs4 = 369.99;
const A4 = 440;
const D5 = 587.33;
const Fs5 = 739.99;

/** The stings. Each returns how many seconds it rings. */
export const STINGS: Record<StingName, (ctx: Ctx, out: AudioNode, t: number) => number> = {
  // Kindling: a breath of flame catching, and a warm open fifth.
  pledge(ctx, out, t) {
    const a = breath(ctx, out, t, { peak: 0.16, attack: 0.5, decay: 1.2, filter: 'bandpass', from: 240, to: 1500, q: 0.8 });
    const b = pad(ctx, out, t + 0.15, [D3, A3, D4], { peak: 0.13, attack: 0.6, hold: 0.3, decay: 1.6, type: 'triangle', from: 500, to: 1800 });
    const c = bell(ctx, out, t + 0.45, D5, 0.05, 1.8);
    return Math.max(a, 0.15 + b, 0.45 + c);
  },

  // The kitchen sealed: a heavy latch falls, and a low bell answers.
  kitchen(ctx, out, t) {
    const a = voice(ctx, out, t, { freq: 90, glideTo: 42, peak: 0.42, attack: 0.008, decay: 0.45 });
    const b = breath(ctx, out, t, { peak: 0.22, attack: 0.005, decay: 0.18, filter: 'bandpass', from: 1400, to: 600, q: 2 });
    const c = bell(ctx, out, t + 0.12, A2, 0.12, 2.6);
    return Math.max(a, b, 0.12 + c);
  },

  // Bowl held: bells climb, and a major chord rises under them.
  held(ctx, out, t) {
    const a = bell(ctx, out, t, D4, 0.08, 2.4);
    const b = bell(ctx, out, t + 0.32, A4, 0.07, 2.4);
    const c = bell(ctx, out, t + 0.64, D5, 0.06, 2.8);
    const d = pad(ctx, out, t + 0.2, [D3, Fs3, A3, Fs4], { peak: 0.12, attack: 1.2, hold: 0.6, decay: 2.2, from: 300, to: 1600 });
    return Math.max(a, 0.32 + b, 0.64 + c, 0.2 + d);
  },

  // Overflowed: a low tone sinks, and a dark minor chord settles. Sombre, never harsh.
  overflow(ctx, out, t) {
    const a = voice(ctx, out, t, { freq: A2, glideTo: 73, type: 'triangle', peak: 0.16, attack: 0.3, decay: 2.6 });
    const b = pad(ctx, out, t + 0.1, [D2, A2, F3], { peak: 0.12, attack: 0.9, hold: 0.4, decay: 2.4, from: 180, to: 650 });
    const c = breath(ctx, out, t, { peak: 0.06, attack: 0.8, decay: 1.8, filter: 'lowpass', from: 500, to: 160 });
    return Math.max(a, 0.1 + b, c);
  },

  // Unfilled: one hollow toll, and air.
  under(ctx, out, t) {
    const a = bell(ctx, out, t, A2, 0.1, 3);
    const b = breath(ctx, out, t, { peak: 0.05, attack: 0.9, decay: 1.6, filter: 'bandpass', from: 700, to: 400, q: 0.6 });
    return Math.max(a, b);
  },

  // A boss felled: a great gong, and brass that opens and closes.
  boss(ctx, out, t) {
    const a = gong(ctx, out, t, A1, 0.2, 5.5);
    const b = pad(ctx, out, t + 0.25, [D2, A2, D3, Fs3, A3], { peak: 0.16, attack: 1.4, hold: 0.9, decay: 2.8, from: 260, to: 2200 });
    const c = bell(ctx, out, t + 1.3, D5, 0.05, 3);
    return Math.max(a, 0.25 + b, 1.3 + c);
  },

  // A level gained: three bells, rising.
  level(ctx, out, t) {
    const a = bell(ctx, out, t, A4, 0.06, 1.8);
    const b = bell(ctx, out, t + 0.24, D5, 0.06, 1.8);
    const c = bell(ctx, out, t + 0.48, Fs5, 0.055, 2.6);
    const d = breath(ctx, out, t + 0.4, { peak: 0.025, attack: 0.5, decay: 1.4, filter: 'highpass', from: 5000 });
    return Math.max(a, 0.24 + b, 0.48 + c, 0.4 + d);
  },

  // "I held" in the cell: chains settle, and a low bell for what was kept.
  resisted(ctx, out, t) {
    const a = breath(ctx, out, t, { peak: 0.14, attack: 0.004, decay: 0.12, filter: 'bandpass', from: 3200, q: 6 });
    const b = breath(ctx, out, t + 0.16, { peak: 0.1, attack: 0.004, decay: 0.16, filter: 'bandpass', from: 2600, q: 6 });
    const c = bell(ctx, out, t + 0.3, D3, 0.1, 2.6);
    return Math.max(a, 0.16 + b, 0.3 + c);
  },
};

export type Scene = 'hearth' | 'cell';

export interface Drone {
  /** Fades the drone in at its own gain. */
  output: GainNode;
  /** Stops every voice; call once the output has faded to nothing. */
  stop: () => void;
}

/**
 * The ambient drone. By the hearth: a low, wide hum with a breath of fire.
 * In the cell: a closer, drier tone, slowly beating, with water dripping on stone.
 */
export function makeDrone(ctx: Ctx, out: AudioNode, scene: Scene): Drone {
  const output = ctx.createGain();
  output.gain.value = 0;
  output.connect(out);
  const sources: AudioScheduledSourceNode[] = [];
  const timers: number[] = [];

  const osc = (freq: number, type: OscillatorType, gain: number, into: AudioNode, detune = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.value = gain;
    o.connect(g).connect(into);
    o.start();
    sources.push(o);
    return o;
  };

  const lfo = (rate: number, depth: number, target: AudioParam) => {
    const o = ctx.createOscillator();
    o.frequency.value = rate;
    const g = ctx.createGain();
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start();
    sources.push(o);
  };

  const air = (filter: BiquadFilterType, freq: number, q: number, gain: number) => {
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(output);
    src.start();
    sources.push(src);
    return g;
  };

  if (scene === 'hearth') {
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 420;
    low.Q.value = 0.5;
    low.connect(output);
    osc(A1, 'sine', 0.5, low);
    osc(A1 * 1.5, 'triangle', 0.16, low, -4);
    osc(A1 * 1.5, 'triangle', 0.16, low, 5);
    osc(A1 * 2, 'sawtooth', 0.05, low, 2);
    lfo(0.05, 110, low.frequency);
    // The fire breathes, slowly.
    const fire = air('lowpass', 520, 0.4, 0.35);
    lfo(0.11, 0.12, fire.gain);
  } else {
    const close = ctx.createBiquadFilter();
    close.type = 'lowpass';
    close.frequency.value = 700;
    close.Q.value = 0.9;
    close.connect(output);
    // Two tones a breath apart beat against each other, close to the ear.
    osc(D2, 'sine', 0.42, close);
    osc(D2 + 0.6, 'sine', 0.32, close);
    osc(D2 * 2, 'triangle', 0.1, close, 7);
    osc(D2 * 3, 'sine', 0.03, close);
    lfo(0.07, 160, close.frequency);
    air('bandpass', 900, 0.7, 0.06);

    // Water drips somewhere in the dark, with the stone throwing it back.
    const drips = ctx.createGain();
    drips.gain.value = 0.5;
    drips.connect(output);
    const echo = ctx.createDelay(1);
    echo.delayTime.value = 0.23;
    const fall = ctx.createGain();
    fall.gain.value = 0.3;
    drips.connect(echo).connect(fall).connect(output);
    fall.connect(echo);
    const drip = () => {
      if (ctx.state === 'running') {
        const f = 1100 + Math.random() * 700;
        voice(ctx, drips, ctx.currentTime + 0.05, { freq: f, glideTo: f * 0.55, peak: 0.12, attack: 0.004, decay: 0.09 });
      }
      timers.push(window.setTimeout(drip, 3500 + Math.random() * 6000));
    };
    if (typeof window !== 'undefined') timers.push(window.setTimeout(drip, 2500));
  }

  return {
    output,
    stop: () => {
      for (const timer of timers) window.clearTimeout(timer);
      for (const s of sources) {
        try {
          s.stop();
        } catch {
          // Already stopped.
        }
      }
      output.disconnect();
    },
  };
}
