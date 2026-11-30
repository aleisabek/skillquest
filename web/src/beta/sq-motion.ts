/* SQ-MOTION: the Velotile motion layer (brief 2026-11-28, §4 and §7.1), plain DOM, no React.
   Every helper takes an element and an options object, animates transform and opacity only (WAAPI, so nothing is
   left behind on the element when it ends), and does nothing under Calm or the system's reduced-motion setting: the
   finished state is simply what is already on the page. Effects fire on learner events, never on a timeline.
   Colours come from the --fx-* tokens in beta.css (the brief's draft action-colour mapping, §6.2), read at the moment
   of the effect, so a recolour pass is a token change. */

export const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Beta sets html[data-motion] from Calm and the system setting together (BetaApp useCalm); either one stills all motion */
export const motionOn = () => document.documentElement.dataset.motion !== 'calm' && !reduced();
/* ONE EFFECT PER MOMENT: a hero beat (the dissolve, the hero word) marks when it ends; the next one waits for it */
let beatUntil = 0;
/** ms until the current hero beat is over (0 when none is running) */
export const beatFreeIn = () => Math.max(0, beatUntil - performance.now());
export const fx = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(`--fx-${name}`).trim() || fallback;

/* ── KINETIC TYPE (§4.1) ─────────────────────────────────────────────────────────────────────────────────────── */

/** Splits a line into words (the spaces are kept as their own pieces so the line wraps as before). */
export function splitText(text: string): string[] { return text.split(/(\s+)/).filter(Boolean); }

export interface Reveal { stagger?: number; dur?: number; budget?: number; onWord?: (i: number, atMs: number) => void }
/**
 * WORD-BY-WORD REVEAL, the default kinetic-type move: the first word lands alone, the rest follow in reading order,
 * then the line stays still. The words are the element's [data-w] children. Stagger at most 40 ms, and the whole
 * reveal inside `budget` (UI: under 300 ms). onWord says when each word lands, for its tick.
 * Returns the reveal's length in ms (0 when motion is off).
 */
export function staggerReveal(el: HTMLElement, { stagger = 40, dur = 180, budget = 280, onWord }: Reveal = {}): number {
  const words = [...el.querySelectorAll<HTMLElement>('[data-w]')];
  if (!words.length || !motionOn()) return 0;
  const gap = words.length > 1 ? Math.min(stagger, (budget - dur) / (words.length - 1)) : 0;
  words.forEach((w, i) => {
    const delay = Math.round(i * gap);
    w.animate([{ opacity: 0, transform: 'translateY(0.45em)' }, { opacity: 1, transform: 'none' }],
      { duration: dur, delay, easing: EASE_OUT, fill: 'backwards' });
    onWord?.(i, delay);
  });
  return Math.round((words.length - 1) * gap + dur);
}

/* ── RIPPLE OVALS (§4.4): the correct-answer confirmation ───────────────────────────────────────────────────── */

/** A layer fixed over the page for one effect: it never takes part in layout, and it removes itself. */
function overlay(tag: 'div' | 'canvas' = 'div'): HTMLElement {
  const o = document.createElement(tag);
  o.setAttribute('aria-hidden', 'true');
  o.style.cssText = 'position:fixed;pointer-events:none;z-index:60;left:0;top:0;';
  document.body.appendChild(o);
  return o;
}
const place = (o: HTMLElement, r: DOMRect) => Object.assign(o.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
/** keeps an overlay on its element while the page moves under it (a card gliding as its verdict opens) */
function follow(o: HTMLElement, el: Element): void {
  const step = () => { if (!o.isConnected) return; place(o, el.getBoundingClientRect()); requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/** One ring pair around the element: scale 0.9 to 1.4 and fade 0.7 to 0 over 600 ms, the second ring 120 ms later. */
export function ripple(el: Element, { color = fx('correct', '#39d98a'), dur = 600 }: { color?: string; dur?: number } = {}): void {
  if (!motionOn()) return;
  const r = el.getBoundingClientRect(), radius = getComputedStyle(el).borderRadius || '12px';
  [0, 120].forEach(delay => {
    const ring = overlay(); place(ring, r); follow(ring, el);
    Object.assign(ring.style, { border: `1.5px solid ${color}`, borderRadius: radius, boxShadow: `0 0 12px ${color}` });
    ring.animate([{ opacity: 0.7, transform: 'scale(0.9)' }, { opacity: 0, transform: 'scale(1.4)' }],
      { duration: dur, delay, easing: EASE_OUT, fill: 'backwards' }).finished.finally(() => ring.remove());
  });
}

/** The wrong-answer flash: a red wash over the pick, in and out in 200 ms. Standard feedback, kept small. */
export function flash(el: Element, { color = fx('wrong', '#fe726e'), dur = 200 }: { color?: string; dur?: number } = {}): void {
  if (!motionOn()) return;
  const r = el.getBoundingClientRect(), o = overlay(); place(o, r); follow(o, el);
  Object.assign(o.style, { background: color, borderRadius: getComputedStyle(el).borderRadius || '12px' });
  o.animate([{ opacity: 0 }, { opacity: 0.32, offset: 0.35 }, { opacity: 0 }], { duration: dur, easing: 'ease-out' })
    .finished.finally(() => o.remove());
}

/* ── HALFTONE DISSOLVE (§4.2): a transition beat of its own, for a lab passed ───────────────────────────────── */

/**
 * A canvas of dots over the element's box. The box is cut into equal cells; each cell has ONE threshold (a hash of
 * its place, pulled earlier toward the edges, where the field is densest), so the cells pop in a scattered order.
 * First half: the dots pop in. Second half: they pop out the same way, and the page is there again. Dot size
 * follows the tone (bigger at the edges). Under 500 ms; Holo Cyan on Void. onPeak fires as the field is full.
 */
export function halftoneDissolve(el: Element, { dur = 480, cell = 14, color = fx('practice', '#22d3ee'), onPeak }:
  { dur?: number; cell?: number; color?: string; onPeak?: () => void } = {}): number {
  if (!motionOn()) return 0;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return 0;
  const c = overlay('canvas') as HTMLCanvasElement; place(c, r);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  const g = c.getContext('2d');
  if (!g) { c.remove(); return 0; }
  g.scale(dpr, dpr); g.fillStyle = color;
  const cols = Math.ceil(r.width / cell), rows = Math.ceil(r.height / cell);
  const cells: { x: number; y: number; t: number; size: number }[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const cx = (i + 0.5) / cols, cy = (j + 0.5) / rows;
    const edge = Math.max(Math.abs(cx - 0.5), Math.abs(cy - 0.5)) * 2;       // 0 in the middle, 1 at the rim
    const h = Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1;  // one threshold per cell: floor(), not per pixel
    cells.push({ x: (i + 0.5) * cell, y: (j + 0.5) * cell, t: 0.55 * h + 0.45 * (1 - edge), size: (0.18 + 0.32 * edge) * cell });
  }
  const t0 = performance.now(); let peaked = false;
  beatUntil = t0 + dur;
  const frame = (now: number) => {
    const p = Math.min(1, (now - t0) / dur);
    g.clearRect(0, 0, r.width, r.height);
    const into = p < 0.5 ? p * 2 : 1, out = p < 0.5 ? 0 : (p - 0.5) * 2;
    if (!peaked && p >= 0.5) { peaked = true; onPeak?.(); }
    g.globalAlpha = 0.78;
    g.beginPath();
    for (const k of cells) if (k.t < into && k.t >= out) { g.moveTo(k.x + k.size, k.y); g.arc(k.x, k.y, k.size, 0, Math.PI * 2); }
    g.fill();
    if (p < 1) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
  return dur;
}

/* ── DRAW-ON LINE (§4.5): the skill track's connection, drawn as a lesson is finished ───────────────────────── */

/** A line that draws itself from one point to another (a bar grown with scaleX, 400-600 ms), holds, then fades. */
export function drawLine(from: Element, to: Element, { dur = 500, color = fx('practice', '#22d3ee'), hold = 500 }:
  { dur?: number; color?: string; hold?: number } = {}): number {
  if (!motionOn()) return 0;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (!a.width || !b.width) return 0;
  /* Codex 150 §1.4: a 2 px bar turned to the angle and grown along it with scaleX (transform only), not an SVG
     stroke-dashoffset */
  const x1 = a.left + a.width / 2, y1 = a.top + a.height / 2, x2 = b.left + b.width / 2, y2 = b.top + b.height / 2;
  const len = Math.hypot(x2 - x1, y2 - y1), turn = `rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
  const bar = document.createElement('div');
  bar.setAttribute('aria-hidden', 'true');
  bar.style.cssText = `position:fixed;left:${x1}px;top:${y1 - 1}px;width:${len}px;height:2px;border-radius:1px;background:${color};box-shadow:0 0 4px ${color};pointer-events:none;z-index:60;transform-origin:0 50%;`;
  document.body.appendChild(bar);
  bar.animate([{ transform: `${turn} scaleX(0)` }, { transform: `${turn} scaleX(1)` }], { duration: dur, easing: EASE_OUT, fill: 'both' });
  bar.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: dur + hold, fill: 'forwards' }).finished.finally(() => bar.remove());
  return dur;
}

/* ── FILMSTRIP (§4.3): a strip twice its window's height, looped upward ─────────────────────────────────────── */

/**
 * Runs the strip upward (translateY 0 to -50%: the strip holds its cards twice) at `loop` ms per full pass,
 * pausing while the window is hovered or holds focus. onCross fires once per card (by index) as it crosses the
 * window's centre line. Returns a stop function. Under reduced motion it never moves (the first cards stay in view).
 */
/* Codex 150 §1.4: no endless loops. The strip runs a few passes, then rests (its last frame shows the same cards as
   its first); only the nameplate shine may loop. */
const PASSES = 2;
export type Film = (() => void) & { hold: (on: boolean) => void };
const filmAt = new WeakMap<HTMLElement, number>();   // where each strip was when it last stopped
export function filmstrip(win: HTMLElement, strip: HTMLElement, { loop = 24000, onCross, held = false, axis = 'y' }: { loop?: number; onCross?: (i: number) => void; held?: boolean; axis?: 'x' | 'y' } = {}): Film {
  if (!motionOn()) return Object.assign(() => {}, { hold: () => {} });
  /* B4 · axis 'x': the strip runs sideways (A16, sideways achievements: a journey, not a vertical list) */
  const T = axis === 'x' ? 'translateX' : 'translateY';
  const anim = strip.animate([{ transform: `${T}(0)` }, { transform: `${T}(-50%)` }], { duration: loop, iterations: PASSES, easing: 'linear' });
  /* B10 · Calm §B 2: it picks up where it stopped (after Calm, or the sheet closing), with no catch-up run */
  const at = filmAt.get(strip); if (at) anim.currentTime = at;
  /* Codex 151: the crossing watch reads geometry only while the strip is running: it stops on pause, on finish and on
     stop, and starts again on play. Every listener is named, so stop removes them all (reopening adds no extra ones). */
  let raf = 0; const crossed = new Set<number>();
  const watch = () => {
    raf = 0;
    if (anim.playState !== 'running') return;
    const w = win.getBoundingClientRect(), mid = axis === 'x' ? w.left + w.width / 2 : w.top + w.height / 2;
    strip.querySelectorAll<HTMLElement>('[data-card]').forEach(card => {
      const k = Number(card.dataset.card); if (crossed.has(k)) return;
      const r = card.getBoundingClientRect();
      const [a, b] = axis === 'x' ? [r.left, r.right] : [r.top, r.bottom];
      if (a <= mid && b >= mid) { crossed.add(k); onCross?.(k); }
    });
    raf = requestAnimationFrame(watch);
  };
  const unwatch = () => { cancelAnimationFrame(raf); raf = 0; };
  const rewatch = () => { if (!raf) raf = requestAnimationFrame(watch); };
  /* the visible pause control (WCAG 2.2.2) holds it until it is pressed again; hover and focus only pause it a while */
  const pause = () => { anim.pause(); unwatch(); };
  const play = () => { if (anim.playState === 'finished') return; if (!held && !win.matches(':hover') && !win.contains(document.activeElement)) { anim.play(); rewatch(); } };
  let later = 0;
  const focusOut = () => { clearTimeout(later); later = window.setTimeout(play); };
  anim.finished.then(unwatch, () => {});
  if (held) anim.pause();
  win.addEventListener('pointerenter', pause); win.addEventListener('pointerleave', play);
  win.addEventListener('focusin', pause); win.addEventListener('focusout', focusOut);
  if (!held) rewatch();
  const stop = () => {
    const t = anim.currentTime; if (typeof t === 'number') filmAt.set(strip, t);
    anim.cancel(); unwatch(); clearTimeout(later);
    win.removeEventListener('pointerenter', pause); win.removeEventListener('pointerleave', play);
    win.removeEventListener('focusin', pause); win.removeEventListener('focusout', focusOut);
  };
  return Object.assign(stop, { hold: (on: boolean) => { held = on; if (on) pause(); else play(); } });
}

/* ── BLUR-TO-SHARP SCALE-UP (§4.1, beat 8): the one hero moment, a new rank ─────────────────────────────────── */

/**
 * The word starts tiny and soft in the centre and scales toward the viewer until sharp (no blur since Codex 150 §1.4: scale and opacity only;
 * the sharp landing is the beat), holds, and goes. Behind it a faint pixel scatter (under 15%), and one four-point
 * sparkle in Pulse Amber on the landing. All of it is aria-hidden: the app says the news in words elsewhere.
 * Up to 800 ms to the landing (after `delay`, which lets a running beat finish first). onLand fires on the landing
 * frame. Returns the time to the landing (0 when off).
 */
export function heroWord(word: string, kicker: string, { land = 620, hold = 900, delay = 0, onLand }: { land?: number; hold?: number; delay?: number; onLand?: () => void } = {}): number {
  if (!motionOn()) { staticHero(word, kicker, delay + land + hold); return 0; }
  beatUntil = performance.now() + delay + land + hold + 320;
  const box = overlay();
  box.className = 'b-heromoment';
  box.innerHTML = '<div class="b-hero-scatter"></div><div class="b-hero-text"><span class="b-hero-kicker"></span><b class="b-hero-word"></b><i class="b-hero-spark"></i></div>';
  box.querySelector('.b-hero-kicker')!.textContent = kicker;
  box.querySelector('.b-hero-word')!.textContent = word;
  const scatter = box.querySelector<HTMLElement>('.b-hero-scatter')!;
  for (let k = 0; k < 46; k++) {
    const s = document.createElement('i');
    s.style.cssText = `left:${(Math.abs(Math.sin(k * 91.7)) * 100).toFixed(1)}%;top:${(Math.abs(Math.cos(k * 37.3)) * 100).toFixed(1)}%;`;
    scatter.appendChild(s);
  }
  const text = box.querySelector<HTMLElement>('.b-hero-text')!, spark = box.querySelector<HTMLElement>('.b-hero-spark')!;
  scatter.animate([{ opacity: 0 }, { opacity: 1 }], { duration: land, delay, easing: 'ease-out', fill: 'both' });
  text.animate([{ opacity: 0, transform: 'scale(0.18)' }, { opacity: 1, transform: 'scale(1)' }],
    { duration: land, delay, easing: EASE_OUT, fill: 'both' });
  spark.animate([{ opacity: 0, transform: 'scale(0.2) rotate(0deg)' }, { opacity: 1, transform: 'scale(1.2) rotate(45deg)', offset: 0.4 }, { opacity: 0, transform: 'scale(0.6) rotate(90deg)' }],
    { duration: 260, delay: delay + land, easing: 'ease-out', fill: 'both' });
  const t = setTimeout(() => onLand?.(), delay + land);
  box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, delay: delay + land + hold, fill: 'forwards' })
    .finished.finally(() => { clearTimeout(t); box.remove(); });
  return delay + land;
}

/* B10 · Calm §B 6: under Calm the word still shows, sharp and still, with its glow (light, not motion): no scale,
   blur, scatter or sparkle. It is simply there, then simply gone. Still aria-hidden, and still silent (it returns 0). */
function staticHero(word: string, kicker: string, ms: number): void {
  const box = overlay();
  box.className = 'b-heromoment'; box.dataset.still = '';
  box.innerHTML = '<div class="b-hero-text"><span class="b-hero-kicker"></span><b class="b-hero-word"></b></div>';
  box.querySelector('.b-hero-kicker')!.textContent = kicker;
  box.querySelector('.b-hero-word')!.textContent = word;
  setTimeout(() => box.remove(), ms);
}

/* ── ROUND 2 (Nov 28, Alei: every reactive moment gets its motion and its sound) ─────────────────────────────── */

/** PRESS: a quick squash and spring back on whatever was pressed (the `scale` property, so the element's own transform
    and transitions are untouched). 170 ms, well inside the 150-250 ms pop budget. */
export function press(el: Element): void {
  if (!motionOn() || !(el instanceof HTMLElement)) return;
  el.animate([{ scale: '1' }, { scale: '0.955', offset: 0.35 }, { scale: '1' }], { duration: 170, easing: EASE_OUT });
}

/** POP-IN: a group arrives one after another (scale 0.94 and 6 px low to rest), stagger at most 30 ms, the whole group
    inside `budget`. onEach says when each lands. Returns the length in ms (0 when motion is off). */
export function popIn(els: Iterable<Element>, { stagger = 30, dur = 200, budget = 320, onEach, delay: at = 0 }: { stagger?: number; dur?: number; budget?: number; onEach?: (i: number, atMs: number) => void; delay?: number } = {}): number {
  const list = [...els].filter((e): e is HTMLElement => e instanceof HTMLElement);
  if (!list.length || !motionOn()) return 0;
  const gap = list.length > 1 ? Math.min(stagger, (budget - dur) / (list.length - 1)) : 0;
  list.forEach((e, i) => {
    const delay = at + Math.round(i * gap);
    e.animate([{ opacity: 0, transform: 'translateY(6px) scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: dur, delay, easing: EASE_OUT, fill: 'backwards' });
    onEach?.(i, delay);
  });
  return at + Math.round((list.length - 1) * gap + dur);
}

/** GLINT: one band of light sweeps across the element (a hint arriving, a code accepted): 520 ms, then gone. */
export function glint(el: Element, { color = fx('apply', '#e2e180'), dur = 520, delay = 0 }: { color?: string; dur?: number; delay?: number } = {}): void {
  if (!motionOn()) return;
  const o = overlay(); place(o, el.getBoundingClientRect()); follow(o, el);
  Object.assign(o.style, { overflow: 'hidden', borderRadius: getComputedStyle(el).borderRadius || '10px' });
  const band = document.createElement('i');
  band.style.cssText = `position:absolute;top:-10%;bottom:-10%;left:0;width:38%;background:linear-gradient(100deg,transparent,color-mix(in srgb, ${color} 34%, transparent),transparent);`;
  o.appendChild(band);
  band.animate([{ transform: 'translateX(-110%)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'translateX(290%)', opacity: 0 }],
    { duration: dur, delay, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'backwards' }).finished.finally(() => o.remove());
}

/** BURST: a few points of light leave the element's centre and fade (a loop step done, a session finished). */
export function burst(el: Element, { color = fx('review', '#39d98a'), n = 7, radius = 26, dur = 560, delay = 0 }: { color?: string; n?: number; radius?: number; dur?: number; delay?: number } = {}): void {
  if (!motionOn()) return;
  const r = el.getBoundingClientRect(), o = overlay();
  Object.assign(o.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px`, width: '0', height: '0' });
  let left = n;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.4, d = radius * (0.75 + ((k * 37) % 10) / 20), s = 2 + (k % 3);
    const p = document.createElement('i');
    p.style.cssText = `position:absolute;left:${-s / 2}px;top:${-s / 2}px;width:${s}px;height:${s}px;border-radius:50%;background:${color};box-shadow:0 0 6px ${color};`;
    o.appendChild(p);
    p.animate([{ transform: 'translate(0,0) scale(1.2)', opacity: 1 }, { transform: `translate(${(Math.cos(a) * d).toFixed(1)}px,${(Math.sin(a) * d).toFixed(1)}px) scale(0.3)`, opacity: 0 }],
      { duration: dur, delay: delay + k * 12, easing: EASE_OUT, fill: 'backwards' }).finished.finally(() => { if (--left === 0) o.remove(); });
  }
}

/**
 * B3 · SPARKLE (§4.4, "a landing that needs emphasis"): one four-point star in Pulse Amber at the element's top-right
 * corner, there for a beat and gone (240 ms, scale and opacity only). It is the mark the sparkle sound pairs with:
 * play `cue('sparkle', delay)` with it. aria-hidden by being a bare overlay; the news is said in words elsewhere.
 */
export function sparkMark(el: Element, { delay = 0, size = 14 }: { delay?: number; size?: number } = {}): void {
  if (!motionOn()) return;
  const r = el.getBoundingClientRect(), o = overlay(), color = fx('due', '#ffb000');
  Object.assign(o.style, { left: `${r.right - size * 0.4}px`, top: `${r.top - size * 0.6}px`, width: `${size}px`, height: `${size}px` });
  const s = document.createElement('i');
  s.style.cssText = `position:absolute;inset:0;background:${color};filter:drop-shadow(0 0 4px ${color});` +
    'clip-path:polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%);';
  o.appendChild(s);
  s.animate([{ transform: 'scale(0) rotate(-30deg)', opacity: 0 }, { transform: 'scale(1.15) rotate(0deg)', opacity: 1, offset: 0.35 }, { transform: 'scale(.6) rotate(20deg)', opacity: 0 }],
    { duration: 240, delay, easing: EASE_OUT, fill: 'both' }).finished.finally(() => o.remove());
}

/** SPLIT-FLAP: each changed character turns over on its top edge, one after another, like a departures board. */
export function flap(chars: readonly HTMLElement[], { stagger = 35, dur = 220, delay = 0 }: { stagger?: number; dur?: number; delay?: number } = {}): number {
  if (!chars.length || !motionOn()) return 0;
  chars.forEach((c, i) => c.animate(
    [{ transform: 'perspective(120px) rotateX(-90deg)', opacity: 0.2 }, { transform: 'perspective(120px) rotateX(12deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }],
    { duration: dur, delay: delay + i * stagger, easing: EASE_OUT, fill: 'backwards' }));
  return delay + (chars.length - 1) * stagger + dur;
}

/** SHIVER: a short sideways shake for a refused input, 4 px and settling, 260 ms (a "no" without a buzzer). */
export function shiver(el: Element): void {
  if (!motionOn() || !(el instanceof HTMLElement)) return;
  el.animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '-2px' }, { translate: '1px' }, { translate: '0' }], { duration: 260, easing: 'ease-out' });
}


/* ── B2 · MOTION GRAMMAR (night build, design reference §3.1-§3.3, §3.5, §10.5) ──────────────────────────────── */

/**
 * THE MOTION PARAMETERS (§10.5) in one place; beta.css carries the same values as --m-* tokens for CSS motion.
 * Settled budgets are marked; the rest are PROPOSALS (§3.3 / gaps G6: the files give budgets, not curves).
 */
export const M = {
  stagger: 50,          // staggered stack, 40-60 ms apart (settled)
  letter: 30,           // kinetic type, per letter (settled)
  pop: 200,             // pop, 150-250 ms (settled)
  toggle: 200,          // toggle flip, 150-250 ms (settled)
  flash: 200,           // wrong-answer flash (settled)
  ripple: 600, rippleGap: 120,   // correct-answer ripple pair (settled)
  hold: 180,            // the brief hold before a correction shows (PROPOSAL)
  knock: 4,             // knockback nudge, px (PROPOSAL: "a few pixels")
  shake: 3,             // one-cycle shake, px (PROPOSAL: "a few pixels")
  tiltSettle: 250,      // tilt settle on pointer leave (PROPOSAL; Beta's glass already eases back in 250 ms)
  tiltMax: 7,           // degrees, inside the settled 6-8°
  tiltLerp: 0.12,       // per-frame follow factor for a pointer-driven tilt (PROPOSAL, G6.1)
  bob: [6000, 7500, 9000] as const, bobAmp: 3,   // float bob periods (ms) and amplitude (px) per depth (PROPOSAL, G6.2)
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',   // easeOutBack, the press and pop overshoot (PROPOSAL, G6.4)
} as const;

/** KNOCKBACK (§3.2 step 4): the element nudges a few pixels the way the action went and springs back. The `translate`
    property, so the element's own transform (a glass card's lean) is untouched. */
export function knock(el: Element, { dx = M.knock, dy = 0, dur = 320 }: { dx?: number; dy?: number; dur?: number } = {}): void {
  if (!motionOn() || !(el instanceof HTMLElement)) return;
  el.animate([{ translate: '0 0' }, { translate: `${dx}px ${dy}px`, offset: 0.3 }, { translate: `${-dx * 0.25}px ${-dy * 0.25}px`, offset: 0.7 }, { translate: '0 0' }],
    { duration: dur, easing: 'ease-out' });
}

/** SHAKE (§3.2 step 5): one cycle, a few pixels, the answer card only (never the screen, never the terminal). */
export function shakeOnce(el: Element, { px = M.shake, dur = 180 }: { px?: number; dur?: number } = {}): void {
  if (!motionOn() || !(el instanceof HTMLElement)) return;
  el.animate([{ translate: '0' }, { translate: `${-px}px` }, { translate: `${px}px` }, { translate: '0' }], { duration: dur, easing: 'ease-in-out' });
}

/**
 * LINE-BY-LINE (kinetic type, beat 7): the lines arrive one after another (lift and fade, `stagger` apart), then stay
 * still. For terminal headers and multi-line feedback, never the terminal's own output. Returns the length in ms.
 */
export function lineReveal(lines: Iterable<Element>, { stagger = M.stagger, dur = 220, delay = 0 }: { stagger?: number; dur?: number; delay?: number } = {}): number {
  const list = [...lines].filter((e): e is HTMLElement => e instanceof HTMLElement);
  if (!list.length || !motionOn()) return 0;
  list.forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(0.6em)' }, { opacity: 1, transform: 'none' }],
    { duration: dur, delay: delay + i * stagger, easing: EASE_OUT, fill: 'backwards' }));
  return delay + (list.length - 1) * stagger + dur;
}

/** HOLD, then show (§3.2 step 5's freeze): the element waits faint for `hold` ms, then comes up. The terminal and
    typing are never held: this is for a correction (the right option, the verdict line) after a wrong pick. */
export function holdIn(el: Element | null | undefined, { hold = M.hold, dur = 160 }: { hold?: number; dur?: number } = {}): void {
  if (!el || !motionOn() || !(el instanceof HTMLElement)) return;
  el.animate([{ opacity: 0.25 }, { opacity: 0.25, offset: hold / (hold + dur) }, { opacity: 1 }], { duration: hold + dur, easing: 'ease-out' });
}
