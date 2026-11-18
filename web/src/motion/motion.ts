/* MOTION, the DOM side (DESIGN_AND_BUILD_SPEC.md, section 14). No React in this file.

   CSS does almost everything (styles/motion.css). JavaScript is only needed for three things CSS cannot do by itself:
     press   play the pressed look on a control when its KEYBOARD shortcut is used (CSS :active only sees the pointer)
     flip    glide an element from where it was to where the layout has just put it (First, Last, Invert, Play)
     ambient wake the two ambient layers for a few seconds, then let them go still

   Everything here uses the Web Animations API on the separate `translate` and `scale` properties, never `transform`.
   That matters twice: the compositor runs them, and they cannot fight a CSS entrance or a hover lift, which are
   written on `transform`. An animation made this way leaves nothing behind when it ends (no fill, no class to remove).
   Timings are read from the tokens in styles/tokens.css, so Calm (durations 0) and a retune apply here as well. */

const root = () => document.documentElement;

/** False in Calm, which the theme engine also sets when the OS asks for reduced motion. */
export const motionOn = () => root().dataset.motion !== 'calm';

const token = (name: string) => getComputedStyle(root()).getPropertyValue(name).trim();
/** A duration token in milliseconds ("280ms" or "9s"). */
const ms = (name: string) => { const v = token(name); return (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000) || 0; };

/** The pressed look, once: a button gives by --sq-press, a wide option row drops 1px, and the keycap inside goes down further. */
const capUp = new WeakMap<HTMLElement, number>();
export function press(el: Element | null | undefined): void {
  if (!el) return;
  /* the keycap: down 1px with an accent border for a moment (data-down, styles/shell.css), in Calm too, where it is a
     static state with no movement (the transition durations are 0 there) */
  const cap = el.querySelector('kbd, .sq-key');
  if (cap instanceof HTMLElement) {
    cap.dataset.down = '';
    window.clearTimeout(capUp.get(cap));
    capUp.set(cap, window.setTimeout(() => { delete cap.dataset.down; }, 140));
  }
  if (!motionOn()) return;
  const timing = { duration: ms('--sq-dur-2'), easing: token('--sq-ease-spring') };
  if (el.matches('.sq-opt')) el.animate({ translate: ['0 1px', '0 0'] }, timing);
  else el.animate({ scale: [token('--sq-press'), '1'] }, timing);
}

/** Draws the eye to what just changed in a picture (a Guide scene step): a short accent glow that fades out. Uses
 *  `filter`, which a scene's CSS transitions (opacity, fill, stroke, transform) never touch, so the two cannot fight. */
export function glow(els: Element[]): void {
  if (!els.length || !motionOn()) return;
  const c = token('--sq-accent') || 'currentColor', timing = { duration: ms('--sq-dur-5') || 600, easing: token('--sq-ease-out') };
  for (const el of els) el.animate({ filter: [`drop-shadow(0 0 5px ${c})`, 'drop-shadow(0 0 0 transparent)'] }, timing);
}

/** Presses the control that answers to a key. A control names its keys in data-key ("h", "enter", "space enter", "1"). */
export function pressKey(key: string): void {
  press(document.querySelector(`[data-key~="${key}"]:not(:disabled)`));
}

/**
 * FLIP: the element is already in its new place; play it there from `first`, the box it had before.
 * `size` also scales it from its old size (the element then needs `transform-origin: 0 0`, as .sq-m-glide has).
 * Without `size` only the centre moves, which is right for a card whose content also changed.
 */
export function flip(el: HTMLElement, first: DOMRect, size = false): void {
  if (!motionOn()) return;
  const last = el.getBoundingClientRect();
  if (!first.width || !last.width || !last.height) return;
  const dx = size ? first.left - last.left : first.left + first.width / 2 - (last.left + last.width / 2);
  const dy = size ? first.top - last.top : first.top + first.height / 2 - (last.top + last.height / 2);
  const sx = size ? first.width / last.width : 1, sy = size ? first.height / last.height : 1;
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
  el.animate({ translate: [`${dx}px ${dy}px`, '0 0'], scale: [`${sx} ${sy}`, '1 1'] }, { duration: ms('--sq-dur-3'), easing: token('--sq-ease-out') });
}

/* AMBIENT. The sky's drift and the Watchfloor scan line are the only things that loop, and they are paused in CSS
   unless <html data-ambient="awake">. Waking lasts this long from the latest call, then they stop where they are
   (and pick up from there next time, so waking never jumps). An untouched screen therefore asks nothing of the GPU. */
const AWAKE_MS = 4000;
let settle = 0;
export function wakeAmbient(): void {
  const h = root();
  window.clearTimeout(settle);
  if (!motionOn()) { h.dataset.ambient = 'settled'; return; }
  h.dataset.ambient = 'awake';
  settle = window.setTimeout(() => { h.dataset.ambient = 'settled'; }, AWAKE_MS);
}
