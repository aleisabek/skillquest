/* SQ-SOUND: the Velotile sound layer (brief 2026-11-28, §5.4 and §7.1). Every sound is made in code with the Web Audio
   API from two helpers, a gliding oscillator (tone) and filtered white noise (noise): no audio files, no downloads,
   the same sound every time. One mix bus: bus -> high-pass 35 Hz -> compressor (-16 dB, 4:1) -> limiter -> soft clip
   (never past 0.94) -> speakers. SFX only: no music bed, no voice.
   ON by default; the learner's choice is kept on this device (prefs key, `sound`). Calm or the system's reduced-motion
   setting keeps sound off, whatever the toggle says. The AudioContext is only made on the first user gesture, so
   nothing can play before it. */
import { motionOn } from './sq-motion';

const PREFS = 'skillquest-web:prefs';
const EVENT = 'sq-sound';
function prefs(): Record<string, unknown> {
  try { const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}'); return p && typeof p === 'object' ? p : {}; } catch { return {}; }
}
/** the learner's toggle: on unless they switched it off */
export const soundPref = () => prefs().sound !== 'off';
export function setSoundPref(on: boolean): void {
  try { localStorage.setItem(PREFS, JSON.stringify({ ...prefs(), sound: on ? 'on' : 'off' })); } catch { /* this visit only */ }
  memo = on;
  dispatchEvent(new Event(EVENT));
}
let memo: boolean | null = null;
/** what actually decides: the toggle AND full motion */
export const soundOn = () => (memo ??= soundPref()) && motionOn();
export const SOUND_EVENT = EVENT;

/* ── THE BUS ─────────────────────────────────────────────────────────────────────────────────────────────────── */
let ctx: AudioContext | null = null, bus: GainNode | null = null, white: AudioBuffer | null = null;
function build(): void {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  bus = ctx.createGain(); bus.gain.value = 0.55;
  const hpf = ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = 35;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4; comp.knee.value = 10; comp.attack.value = 0.004; comp.release.value = 0.2;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -2; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.001; lim.release.value = 0.05;
  const clip = ctx.createWaveShaper(), n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = 0.94 * Math.tanh(1.6 * x) / Math.tanh(1.6); }
  clip.curve = curve;
  bus.connect(hpf).connect(comp).connect(lim).connect(clip).connect(ctx.destination);
  white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = white.getChannelData(0);
  let seed = 7; for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }   // the same noise every time
}
/* the first gesture makes (or wakes) the context. Capture phase, so the click that started it can already sound. */
function unlock(e: Event): void {
  if (!e.isTrusted || !soundOn()) return;   // only a real person's press counts, never a scripted event
  if (!ctx) build();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}
for (const ev of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(ev, unlock, { capture: true, passive: true });

/* ── THE TWO HELPERS ─────────────────────────────────────────────────────────────────────────────────────────── */
type Wave = OscillatorType;
/** an oscillator gliding f0 -> f1 over dur, gain up in `attack` then down (exponential ramps never touch zero) */
function tone(type: Wave, f0: number, f1: number, dur: number, peak: number, at = 0, attack = 0.005): void {
  if (!ctx || !bus) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
/** white noise through a filter whose frequency glides f0 -> f1 over dur, the same envelope */
function noise(filter: BiquadFilterType, f0: number, f1: number, dur: number, peak: number, at = 0, attack = 0.005, q = 1): void {
  if (!ctx || !bus || !white) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = white; s.loop = true;
  f.type = filter; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

/* ── THE CUES (§5.3), one function each; the numbers are the brief's recipes ─────────────────────────────────── */
const CUES = {
  click: (at: number) => tone('square', 2400, 800, 0.06, 0.3, at),
  pop: (at: number) => { tone('sine', 600, 900, 0.09, 0.5, at); noise('bandpass', 3000, 2000, 0.03, 0.08, at, 0.002, 2); },
  tick: (at: number) => tone('square', 1800, 1800, 0.03, 0.25, at, 0.002),
  ding: (at: number) => { tone('sine', 1320, 880, 0.5, 0.4, at); tone('sine', 2640, 1760, 0.5, 0.1, at); },
  whoosh: (at: number) => noise('bandpass', 400, 2400, 0.35, 0.5, at, 0.35 * 0.55, 1.2),
  /* a riser must resolve into a hit or a silence; its gain builds across the whole sweep */
  riser: (at: number, dur = 1.5) => tone('sawtooth', 200, 1200, dur, 0.25, at, dur * 0.9),
  impact: (at: number) => { tone('sine', 120, 40, 0.4, 0.8, at); noise('lowpass', 6000, 600, 0.25, 0.4, at, 0.002); tone('square', 900, 300, 0.05, 0.18, at); },
  stamp: (at: number) => { tone('sine', 180, 60, 0.12, 0.5, at); noise('lowpass', 900, 200, 0.06, 0.25, at, 0.002); },
  /* the wrong answer's low thud: the stamp, lower and softer, so it never feels like a punishment */
  thud: (at: number) => { tone('sine', 140, 48, 0.14, 0.45, at); noise('lowpass', 500, 150, 0.06, 0.18, at, 0.002); },
  sparkle: (at: number) => { tone('sine', 3200, 4400, 0.18, 0.12, at); tone('sine', 4800, 6200, 0.14, 0.06, at + 0.04); },
  typewriter: (at: number) => { noise('highpass', 3500, 3500, 0.025, 0.2, at, 0.001); tone('square', 1100, 700, 0.02, 0.08, at, 0.001); },
  shutter: (at: number) => { noise('bandpass', 2500, 1200, 0.03, 0.35, at, 0.001, 3); noise('bandpass', 1800, 900, 0.04, 0.3, at + 0.06, 0.001, 3); },
} as const;
export type Cue = keyof typeof CUES;

/**
 * Plays one cue, `inMs` from now (scheduled on the audio clock, so it lands with the motion). Silent when sound is
 * off, in Calm, under reduced motion, or before the first gesture. `dur` stretches a riser.
 */
export function cue(name: Cue, inMs = 0, dur?: number): void {
  /* a context that is still waking from this same gesture plays the cue as soon as it is awake */
  if (!soundOn() || !ctx || ctx.state === 'closed') return;
  const at = Math.max(0, inMs) / 1000;
  if (name === 'riser') CUES.riser(at, dur); else CUES[name](at);
}
