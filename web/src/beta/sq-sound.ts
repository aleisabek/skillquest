/* SQ-SOUND: the sound layer (motion + sound brief, 2026-11-28, §5). Every sound is made in code with the Web Audio
   API: no audio files, no downloads, the same sound every time.
   THE CHAIN: each voice -> its stereo pan -> the bus, and a small share of it -> a short synthetic room (a convolver
   whose impulse is decaying noise made here, so the hard glassy sounds get the air of a holographic room) -> the bus.
   The bus -> high-pass 35 Hz -> compressor (-16 dB, 4:1) -> limiter -> soft clip (never past 0.94) -> speakers.
   SFX only: no music bed, no voice.
   AUDIO AIDS: a sound comes from where its action is (pan by the element's place across the screen); pitch says the
   direction (forward and down a list rise, back and up fall); each tab of a list has its own note, so a jump of three
   tabs is a run of three notes; right is a bright major chime, wrong a low soft thud, never a buzzer.
   ONE SOUND PER EVENT: a feedback sound (a ding, a thud, a select, a flip...) claims the moment; the plain click a
   press would also make is then dropped (playUi checks the claim).
   ON by default; the choice is kept on this device (prefs key, `sound`). The app's own Calm keeps sound off, whatever
   the toggle says. The system's reduced-motion setting does NOT (B10, Calm §B 1: they are separate preferences, and
   WCAG ties reduced motion to motion only), so with only the system asking, sound follows the toggle and the level.
   The AudioContext is made on the first real press, so nothing can play before it. */

import { resolveEdition } from '../edition';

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
/** what actually decides: the toggle AND not the app's own Calm (BetaApp sets html[data-calm-from="app"] for it) */
export const soundOn = () => (memo ??= soundPref()) && document.documentElement.dataset.calmFrom !== 'app';
export const SOUND_EVENT = EVENT;

/* B3 · VOLUME (design reference §10.6: "do not assume one"). The toggle is the on/off; the level (10-100%) sits under
   it in Look › Sound. A trial in B3, standard since B10 (Alei, Nov 28). */
const LEVEL_KEY = 'soundLevel';
export const soundLevel = (): number => {
  const v = Number(prefs()[LEVEL_KEY]);
  return Number.isFinite(v) && v >= 0.1 && v <= 1 ? v : 1;
};
export function setSoundLevel(v: number): void {
  const level = Math.max(0.1, Math.min(1, v));
  try { localStorage.setItem(PREFS, JSON.stringify({ ...prefs(), [LEVEL_KEY]: level })); } catch { /* this visit only */ }
  applyLevel();
  dispatchEvent(new Event(EVENT));
}
function applyLevel(): void { if (ctx && bus) bus.gain.setTargetAtTime(0.5 * soundLevel(), ctx.currentTime, 0.02); }

/* ── THE BUS ─────────────────────────────────────────────────────────────────────────────────────────────────── */
let ctx: AudioContext | null = null, bus: GainNode | null = null, room: GainNode | null = null, white: AudioBuffer | null = null;
function build(): void {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  bus = ctx.createGain(); bus.gain.value = 0.5 * soundLevel();
  const hpf = ctx.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = 35;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4; comp.knee.value = 10; comp.attack.value = 0.004; comp.release.value = 0.2;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -2; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.001; lim.release.value = 0.05;
  const clip = ctx.createWaveShaper(), n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = 0.94 * Math.tanh(1.6 * x) / Math.tanh(1.6); }
  clip.curve = curve;
  bus.connect(hpf).connect(comp).connect(lim).connect(clip).connect(ctx.destination);
  /* the same noise every time (a fixed seed), for the noise voices and the room */
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
  white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd();
  /* the room: 0.8 s of stereo noise falling away (cubed), softened by a running average; heard at about 16% */
  const len = Math.round(ctx.sampleRate * 0.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const ch = ir.getChannelData(c); let last = 0;
    for (let i = 0; i < len; i++) { const v = rnd() * Math.pow(1 - i / len, 3); last = last * 0.55 + v * 0.45; ch[i] = last; }
  }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  room = ctx.createGain(); room.gain.value = 0.16;
  room.connect(conv).connect(bus);
}
/* the first gesture makes (or wakes) the context. Capture phase, so the click that started it can already sound. */
function unlock(e: Event): void {
  if (!e.isTrusted || !soundOn()) return;   // only a real person's press counts, never a scripted event
  if (!ctx) build();
  if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) { wakingAt = performance.now(); void ctx.resume(); }
}
for (const ev of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(ev, unlock, { capture: true, passive: true });
/* FIX 6 (Alei, Nov 30): the intro's sound on the FIRST opening. Switching from Stable reloads the page, so the press that
   switched does not count here; the context is therefore made at once, as Beta loads (sound on and not the app's own
   Calm), and asked to run. A browser that allows sound now (it often does right after a press on the same site) plays
   the intro's cues from the start; one that does not keeps it suspended until the first press (unlock above), and the
   intro then starts over with sound rather than being skipped (BetaOpening reads audioLocked). Nothing is ever played
   while suspended. */
if (resolveEdition() === 'beta' && soundPref() && prefs().motion !== 'calm') {
  try { build(); const c = ctx as AudioContext | null; if (c && c.state === 'suspended' && !document.hidden) void c.resume(); } catch { /* no audio: the app stays silent */ }
}
/** sound is wanted (toggle on, not the app's Calm) but the browser has not let it start yet: it waits for a press */
export const audioLocked = (): boolean => soundOn() && (!ctx || ctx.state !== 'running') && performance.now() - wakingAt >= 250;
/* B3 · TAB HIDDEN (§10.6, G7.2): the context sleeps while the tab is hidden, so nothing queues up and plays late, and it
   wakes when the tab comes back (a browser that wants a fresh press for that, Safari, gets it from unlock above). */
let wakingAt = -Infinity;
document.addEventListener('visibilitychange', () => {
  if (!ctx || ctx.state === 'closed') return;
  if (document.hidden) { void ctx.suspend(); return; }
  if (soundOn()) { wakingAt = performance.now(); void ctx.resume(); }
});
/** a sound may play now: the context is running, or it is waking from a press made a moment ago (so that press's own
    sound still lands). Checked before EVERY sound, not once at the start (Safari re-suspends on focus loss). */
function ready(): boolean {
  if (!ctx || document.hidden) return false;
  if (ctx.state === 'running') return true;
  if (ctx.state === 'closed') return false;
  if (performance.now() - wakingAt < 250) return true;
  return false;   // suspended or interrupted with no press waking it: drop the sound rather than play it late
}

/* ── THE TWO HELPERS ─────────────────────────────────────────────────────────────────────────────────────────── */
interface Opt { at: number; pan: number; attack?: number; wet?: number; lp?: number; vol?: number }
/** the voice's way out: its pan, then the dry bus and a share into the room */
function out(node: AudioNode, o: Opt): void {
  if (!ctx || !bus) return;
  const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan));
  node.connect(p); p.connect(bus);
  if (room && (o.wet ?? 1) > 0) { const s = ctx.createGain(); s.gain.value = o.wet ?? 1; p.connect(s).connect(room); }
}
function env(g: GainNode, t: number, peak: number, attack: number, dur: number): void {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
/** an oscillator gliding f0 -> f1 over dur, gain up in `attack` then down (exponential ramps never touch zero) */
function tone(type: OscillatorType, f0: number, f1: number, dur: number, peak: number, o: Opt): void {
  if (!ctx) return;
  const t = ctx.currentTime + o.at, osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
  env(g, t, Math.max(0.0002, peak * (o.vol ?? 1)), o.attack ?? 0.005, dur);
  let last: AudioNode = osc.connect(g);
  if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; last = g.connect(f); }
  out(last, o); osc.start(t); osc.stop(t + dur + 0.05);
}
/** white noise through a filter whose frequency glides f0 -> f1 over dur, the same envelope */
function noise(filter: BiquadFilterType, f0: number, f1: number, dur: number, peak: number, o: Opt & { q?: number }): void {
  if (!ctx || !white) return;
  const t = ctx.currentTime + o.at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = white; s.loop = true;
  f.type = filter; f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
  env(g, t, Math.max(0.0002, peak * (o.vol ?? 1)), o.attack ?? 0.005, dur);
  out(s.connect(f).connect(g), o); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

/* ── THE CUES (§5.3) ─────────────────────────────────────────────────────────────────────────────────────────────
   The brief's recipes are the base (click, pop, tick, ding, whoosh, riser, impact, stamp, sparkle); they are kept,
   filtered and given the room so they sound like one glassy instrument, not a raw square wave. The rest are built
   the same way for the moments the app has. `step` tunes a tick to its place in a list. */
/* the list's notes: a pentatonic run (no clashing neighbours), low at the top of a list, high at the bottom */
const NOTES = [784, 880, 1047, 1175, 1319, 1568, 1760, 2093];
type Make = (o: Opt, step: number, dur: number) => void;
const CUES = {
  /* UI */
  click: (o) => { tone('triangle', 2400, 800, 0.05, 0.18, { ...o, lp: 5000, wet: 0.4 }); noise('highpass', 6000, 6000, 0.012, 0.05, { ...o, attack: 0.001, wet: 0 }); },
  tick: (o) => tone('square', 1800, 1800, 0.03, 0.12, { ...o, attack: 0.002, lp: 3800, wet: 0.5 }),
  /* a tab passed over: a tuned glass blip, its note set by the tab's place */
  nav: (o, step) => { const f = NOTES[Math.max(0, Math.min(NOTES.length - 1, step))] ?? 1047; tone('sine', f, f * 0.995, 0.06, 0.2, { ...o, attack: 0.002 }); tone('sine', f * 2, f * 2, 0.03, 0.05, { ...o, attack: 0.001, wet: 0.3 }); },
  select: (o) => { tone('sine', 1100, 1180, 0.06, 0.22, { ...o, attack: 0.003 }); tone('triangle', 2200, 2200, 0.03, 0.05, { ...o, attack: 0.001, lp: 6000 }); },
  /* the main button: a short rising two-step, a "go" */
  confirm: (o) => { tone('sine', 660, 990, 0.09, 0.3, o); tone('sine', 1320, 1980, 0.12, 0.08, { ...o, at: o.at + 0.03 }); },
  /* back: the same two-step falling */
  back: (o) => { tone('sine', 990, 990, 0.06, 0.22, o); tone('sine', 740, 740, 0.08, 0.22, { ...o, at: o.at + 0.065 }); },
  /* `step` lifts a pop a little per item down a list (a staggered stack rises as it fills) */
  pop: (o, step) => { const k = 1 + Math.min(7, step) * 0.06; tone('sine', 600 * k, 900 * k, 0.09, 0.4, o); noise('bandpass', 3000, 2000, 0.03, 0.06, { ...o, attack: 0.002, q: 2 }); },
  /* a panel opening: filtered air rising; closing: falling */
  open: (o) => noise('bandpass', 500, 2600, 0.24, 0.32, { ...o, attack: 0.12, q: 1.4 }),
  close: (o) => noise('bandpass', 2600, 500, 0.2, 0.26, { ...o, attack: 0.04, q: 1.4 }),
  whoosh: (o) => noise('bandpass', 400, 2400, 0.35, 0.45, { ...o, attack: 0.35 * 0.55, q: 1.2 }),
  /* a card turning over: a short sweep that lands on a tick */
  flip: (o) => { noise('bandpass', 900, 3200, 0.16, 0.3, { ...o, attack: 0.08, q: 1.6 }); tone('sine', 1600, 1600, 0.03, 0.12, { ...o, at: o.at + 0.22, attack: 0.002 }); },   // B3: the tick on the edge-on cut (the card's 220 ms turn-out)
  /* a hint: two soft high glints */
  hint: (o) => { tone('sine', 1760, 2350, 0.14, 0.12, o); tone('sine', 2640, 3520, 0.12, 0.06, { ...o, at: o.at + 0.06 }); },
  /* RIGHT: the brief's ding (1320 -> 880 with an octave above), plus a soft third under it: a major chord, bright */
  ding: (o) => { tone('sine', 1320, 880, 0.5, 0.34, { ...o, wet: 1.4 }); tone('sine', 2640, 1760, 0.5, 0.08, o); tone('sine', 1663, 1109, 0.4, 0.07, { ...o, at: o.at + 0.02 }); },
  /* B3 · the ding stepped down, for a right answer after the minute's hero moments are spent: one soft tone */
  chime: (o) => tone('sine', 1320, 990, 0.26, 0.16, { ...o, wet: 1.2 }),
  /* WRONG: low and soft, never a buzzer */
  thud: (o) => { tone('sine', 140, 48, 0.14, 0.42, { ...o, wet: 0.5 }); noise('lowpass', 500, 150, 0.06, 0.16, { ...o, attack: 0.002, wet: 0 }); },
  /* a refused code: the thud with a short low growl under it */
  error: (o) => { tone('sine', 150, 60, 0.16, 0.4, { ...o, wet: 0.4 }); tone('sawtooth', 110, 98, 0.14, 0.06, { ...o, lp: 600, wet: 0 }); },
  stamp: (o) => { tone('sine', 180, 60, 0.12, 0.45, o); noise('lowpass', 900, 200, 0.06, 0.22, { ...o, attack: 0.002 }); },
  /* a loop step or a milestone reached: the bright tail */
  sparkle: (o) => { tone('sine', 3200, 4400, 0.18, 0.1, { ...o, wet: 1.6 }); tone('sine', 4800, 6200, 0.14, 0.05, { ...o, at: o.at + 0.04, wet: 1.6 }); },
  riser: (o, _s, dur) => tone('sawtooth', 200, 1200, dur, 0.18, { ...o, attack: dur * 0.9, lp: 2600 }),
  impact: (o) => { tone('sine', 120, 40, 0.4, 0.75, o); noise('lowpass', 6000, 600, 0.25, 0.36, { ...o, attack: 0.002 }); tone('square', 900, 300, 0.05, 0.14, { ...o, lp: 3000 }); },
  /* one key of the code or the terminal: a dry, tiny key */
  type: (o) => { noise('highpass', 3500, 3500, 0.02, 0.1, { ...o, attack: 0.001, wet: 0 }); tone('square', 1100, 700, 0.018, 0.035, { ...o, attack: 0.001, lp: 3000, wet: 0 }); },
  shutter: (o) => { noise('bandpass', 2500, 1200, 0.03, 0.3, { ...o, attack: 0.001, q: 3 }); noise('bandpass', 1800, 900, 0.04, 0.26, { ...o, at: o.at + 0.06, attack: 0.001, q: 3 }); },
} satisfies Record<string, Make>;
export type Cue = keyof typeof CUES;
/* B3 · ONE RUN PER MOMENT: a run of small sounds (word ticks, stack pops, line ticks) claims the frame it starts in.
   A second run starting in the same moment (a lab switch brings a new title, a hint ladder and a terminal header at
   once) checks runClaimed() and stays silent; its motion still plays. */
const RUN = new Set<string>(['tick', 'pop']);
let runAt = -Infinity;
export const runClaimed = (withinMs = 50): boolean => performance.now() - runAt < withinMs;
/* the plain press sounds: dropped when a feedback sound has claimed the same moment */
const UI = new Set<Cue>(['click', 'confirm', 'nav', 'tick', 'type', 'open', 'close']);
let claimedAt = -1;

/* B3 · HERO MOMENTS ARE RARE (§4.4): impact, riser and ding are the big sounds; at most HERO_MAX big moments a minute.
   Cues that land within HERO_JOIN ms of each other are one moment (a riser and its impact, a lab's impact and ding).
   Past the limit a moment steps down, so the feedback is never lost: a ding becomes the soft chime, an impact the
   stamp, and a riser gives way to silence (the grammar allows a riser to resolve into silence). */
const HERO = new Set<Cue>(['impact', 'riser', 'ding']);
const HERO_MAX = 6, HERO_WINDOW = 60_000, HERO_JOIN = 1500;
const heroAt: number[] = [];
function heroGate(name: Cue, when: number): Cue | null {
  if (!HERO.has(name)) return name;
  while (heroAt.length && heroAt[0]! < when - HERO_WINDOW) heroAt.shift();
  const last = heroAt[heroAt.length - 1];
  if (last !== undefined && Math.abs(when - last) <= HERO_JOIN) return name;   // part of a moment already counted
  if (heroAt.length >= HERO_MAX) return name === 'ding' ? 'chime' : name === 'impact' ? 'stamp' : null;
  heroAt.push(when);
  return name;
}

/* development only: the last cues played, for the cue sheet and for checking sync (window.__sqCues) */
const LOG: { cue: string; asked: string; at: number; ms: number }[] | null = import.meta.env.DEV ? [] : null;
if (LOG) (window as unknown as { __sqCues: typeof LOG }).__sqCues = LOG;

export interface CueOpts { el?: Element | null; x?: number; dur?: number; step?: number; vol?: number }
/** pan from a screen x (px): the left edge -0.45, the right edge +0.45 */
const panOf = (o: CueOpts) => {
  const x = o.x ?? (o.el ? (() => { const r = o.el.getBoundingClientRect(); return r.left + r.width / 2; })() : innerWidth / 2);
  return (x / Math.max(1, innerWidth) * 2 - 1) * 0.45;
};

/**
 * Plays one cue, `inMs` from now (scheduled on the audio clock, so it lands with the motion). Silent when sound is
 * off, in Calm, under reduced motion, or before the first gesture. `el` (or `x`) places it in the stereo field,
 * `step` tunes a nav tick, `dur` stretches a riser.
 */
export function cue(name: Cue, inMs = 0, o: CueOpts = {}): void {
  /* a sound on this frame claims it, so the press's plain click is dropped (a sound landing later leaves the press its
     own sound); B3: that includes the first tick or pop of a run, which then is the press's sound */
  if ((!UI.has(name) || RUN.has(name)) && inMs < 60) claimedAt = performance.now();
  if (RUN.has(name)) runAt = performance.now();
  /* a context that is still waking from this same gesture plays the cue as soon as it is awake */
  if (!soundOn() || !ready()) return;
  const when = performance.now() + Math.max(0, inMs), play = heroGate(name, when);
  if (LOG) { LOG.push({ cue: play ?? '(silence)', asked: name, at: Math.round(performance.now()), ms: Math.round(inMs) }); if (LOG.length > 200) LOG.shift(); }
  if (!play) return;
  CUES[play]({ at: Math.max(0, inMs) / 1000, pan: panOf(o), vol: o.vol }, o.step ?? 0, o.dur ?? 1.5);
}
/** a plain press sound for something that happened at `since` (performance.now()): skipped if feedback claimed it */
/** true when a feedback sound claimed the moment at or after `since` */
export const claimedSince = (since: number): boolean => claimedAt >= since;
export function playUi(name: Cue, since: number, o: CueOpts = {}): void {
  if (claimedAt >= since) return;
  cue(name, 0, o);
}
