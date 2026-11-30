/* BETA FX: the React side of the Velotile layer. sq-motion.ts and sq-sound.ts are plain DOM; this file only wires
   them to Beta's components. */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ElementType, type ReactNode, type RefObject } from 'react';
import { engine } from '../engine/engine';
import { beatFreeIn, burst, drawLine, EASE_OUT, filmstrip, flap, flash, fx, glint, halftoneDissolve, heroWord, type Film, holdIn, knock, lineReveal, M, popIn, motionOn, press, ripple, shakeOnce, shiver, sparkMark, splitText, staggerReveal } from './sq-motion';
import { claimedSince, cue, playUi, runClaimed, setSoundLevel, setSoundPref, soundLevel, soundPref, SOUND_EVENT, type Cue } from './sq-sound';
import type { Lab, Labs } from '../handson/labs';
import { PermInspector } from '../paths/perm';
import type { Session } from '../study/useSession';

/**
 * EVERY PRESS HAS A SOUND (one listener for the whole app). A tab in a row of tabs (rail pages, filters, section
 * tabs, Look swatches) plays one tuned tick per tab moved over: one tab is one click, three tabs are three, rising
 * when moving down or right, falling when moving up or left, spaced across the pill's 280 ms glide. A panel that
 * opens or closes sounds like air rising or falling; Back falls; the main button rises; anything else clicks.
 * The sound is chosen at the press and played on the next frame, so a feedback sound the press caused (a ding,
 * a select, a flip) takes the moment instead.
 */
const PRESSABLE = 'button, a[href], summary, [role="button"], [role="tab"]';
const isOn = (b: Element) => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true' || b.hasAttribute('aria-current');
export function useUiSound() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.(PRESSABLE);
      if (!el || el.closest('.b-open')) return;
      const since = performance.now();
      if (!(el as HTMLButtonElement).disabled) press(el);
      const sibs = el.parentElement ? [...el.parentElement.children].filter(c => c.matches(PRESSABLE)) : [];
      const from = sibs.findIndex(isOn), to = sibs.indexOf(el);
      let run = 0, name: Cue = 'click';
      if (sibs.length > 1 && from >= 0) { if (from === to) return; run = to - from; }
      else if (el.hasAttribute('popovertarget')) {
        const pop = document.getElementById(el.getAttribute('popovertarget') ?? '');
        name = pop?.matches(':popover-open') ? 'close' : 'open';
      } else if (el.hasAttribute('aria-expanded')) name = el.getAttribute('aria-expanded') === 'true' ? 'close' : 'open';
      else if (el.matches('.b-close, .b-backto')) name = el.matches('.b-backto') ? 'back' : 'close';
      else if (el.getAttribute('data-kind') === 'main') name = 'confirm';
      requestAnimationFrame(() => {
        if (!run) { playUi(name, since, { el }); return; }
        if (claimedSince(since)) return;   // the press made its own sound (an option's select): no run of ticks under it
        const n = Math.abs(run), dir = Math.sign(run), gap = Math.min(70, 280 / n);
        for (let k = 1; k <= n; k++) {
          const idx = from + dir * k;
          cue('nav', (k - 1) * gap, { el: sibs[idx], step: idx });
        }
      });
    };
    /* capture phase: React moves aria-current to the new tab inside its own click handler, so the old tab must be
       read before React sees the click */
    addEventListener('click', onClick, true);
    return () => removeEventListener('click', onClick, true);
  }, []);
}

/**
 * ORIGIN-AWARE POPOVERS (reference §3.1, tactic 7): a popover grows from the button that opened it, never out of thin
 * air. The last [popovertarget] pressed is the trigger; when its popover opens, the grow's origin is set to the
 * trigger's centre (in the popover's own box, clamped to its edges) and the panel scales up from 0.94 with a fade,
 * 180 ms, strong ease-out. Opacity and transform only. Under Calm or reduced motion nothing runs: it is simply there.
 * The panel is hidden for the instant between opening and the first measured frame, so it never flashes at full size.
 */
export function usePopoverOrigin() {
  useEffect(() => {
    let trigger: Element | null = null;
    const onPress = (e: Event) => { const t = (e.target as Element | null)?.closest?.('[popovertarget]'); if (t) trigger = t; };
    const onBefore = (e: Event) => {
      const pop = e.target as HTMLElement, te = e as ToggleEvent;
      if (te.newState !== 'open' || !motionOn() || !trigger || trigger.getAttribute('popovertarget') !== pop.id) return;
      pop.style.opacity = '0';
    };
    const onToggle = (e: Event) => {
      const pop = e.target as HTMLElement, te = e as ToggleEvent;
      if (te.newState !== 'open' || pop.style.opacity !== '0') return;
      const t = trigger!.getBoundingClientRect(), p = pop.getBoundingClientRect();
      const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
      pop.style.setProperty('--pop-ox', `${clamp(t.left + t.width / 2 - p.left, p.width)}px`);
      pop.style.setProperty('--pop-oy', `${clamp(t.top + t.height / 2 - p.top, p.height)}px`);
      pop.style.opacity = '';
      pop.animate([{ opacity: 0, scale: '0.94' }, { opacity: 1, scale: '1' }], { duration: 180, easing: EASE_OUT });
    };
    addEventListener('pointerdown', onPress, true); addEventListener('keydown', onPress, true);
    document.addEventListener('beforetoggle', onBefore, true); document.addEventListener('toggle', onToggle, true);
    return () => {
      removeEventListener('pointerdown', onPress, true); removeEventListener('keydown', onPress, true);
      document.removeEventListener('beforetoggle', onBefore, true); document.removeEventListener('toggle', onToggle, true);
    };
  }, []);
}

/**
 * TRIALS (proposals from the design reference, built OFF by default so Alei can switch them on and judge them live).
 * Each is a flag on <html> (data-trial-<id>) that beta.css keys on; the choice is kept on this device, Beta only.
 */
const TRIALS_KEY = 'skillquest-beta:trials';
export const TRIALS = [
  /* B10 (Alei, Nov 28): pill ends, the volume level and the type scale are now the defaults; the scan glow is gone */
  { id: 'blackbox', name: 'Black Box on every Watch lesson', note: 'Already on wherever a lesson asks you to predict (a sealed mark holds the recording until you answer). Switch this on to use the recording and its timeline on every other Watch lesson too' },
  { id: 'dual', name: 'Dual Reality: user and root, side by side', note: 'B15, a pilot in the Linux permissions lesson only: the first sealed prediction splits the frame into a Normal user terminal and a Root terminal running the same commands; once you predict, the lines that differ light up' },
  { id: 'devices', name: 'Device diagram on Hands-on', note: 'B11, Codex’s idea rebuilt: in labs where more than one device has a part (a network or a firewall in the brief), a Devices tab with a laptop, a server, a router and a firewall; each opens its part of the lab’s own brief' },
  { id: 'wall', name: 'Evidence Wall on Review', note: 'B12, the second of the five directions: Review’s mistake journal as a wall of Terminal skill lanes; misses are pinned, strung together when they share a skill and a level, and open in a side drawer' },
  { id: 'orbital', name: 'Orbital Core: Terminal skills map', note: 'B13, with SOC Scope merged in: a Skills map button on Hands-on opens the Terminal skills on four rings of urgency (Due now, Today, This week, Later), Today’s loop as the core’s dial, a next-up beacon, a card with a Practise button, filters and a list view. B14 adds zoom (a skill, its task generators, a task) with a breadcrumb and minimap, a hold-Shift "what if I skip 3 days?" preview and a first-visit tour' },
] as const;
type TrialId = (typeof TRIALS)[number]['id'];
const readTrials = (): Record<string, boolean> => { try { return JSON.parse(localStorage.getItem(TRIALS_KEY) ?? '{}') ?? {}; } catch { return {}; } };
export function TrialsSection() {
  const [on, setOn] = useState(readTrials);
  useEffect(() => {
    for (const t of TRIALS) {
      if (on[t.id]) document.documentElement.setAttribute(`data-trial-${t.id}`, ''); else document.documentElement.removeAttribute(`data-trial-${t.id}`);
    }
  }, [on]);
  const flip = (id: TrialId) => {
    const next = { ...on, [id]: !on[id] };
    try { localStorage.setItem(TRIALS_KEY, JSON.stringify(next)); } catch { /* this visit only */ }
    setOn(next);
  };
  return (
    <section>
      <h2 className="b-kicker">Trials</h2>
      {TRIALS.map(t => (
        <button key={t.id} type="button" role="switch" aria-checked={!!on[t.id]} className="b-trial" onClick={() => flip(t.id)}>
          <span>{t.name}<span className="b-sr">, {t.note}</span></span><i aria-hidden="true" />
        </button>
      ))}
      <p className="b-small">Proposals from the design notes, off until you try them. Saved on this device.</p>
    </section>
  );
}

/**
 * THE STAGGERED STACK (kinetic type, beat 5): an objective-style list (Today's loop steps, the hint ladder, a lab's
 * checklist) pops in item by item, 50 ms apart (the settled 40-60 ms), when `when` turns true or `key` changes.
 * `delay` lets a sheet or card land first. Under Calm the list is simply there.
 * B3 · pop per item (§4.4): each item pops as it appears (40 ms into its rise), softer than a lone pop and a little
 * higher down the list; the first six only, so a long list never chatters. Another run already sounding this moment
 * (runClaimed) keeps it quiet. A list that is there when its page opens
 * is quiet (opening a page is the tabs' sound); a list that arrives later (a sheet, a section, the next lab) pops.
 */
export function useStack(root: RefObject<HTMLElement | null>, selector: string, when: boolean, key: string, delay = 0) {
  const first = useRef(true);
  useEffect(() => {
    const mount = first.current; first.current = false;
    if (!when || !root.current) return;
    const items = root.current.querySelectorAll(selector), quiet = mount || runClaimed();
    popIn(items, { stagger: M.stagger, dur: M.pop, budget: M.pop + (items.length - 1) * M.stagger, delay,
      onEach: (i, at) => { if (!quiet && i < 6) cue('pop', at + 40, { el: items[i], step: i, vol: 0.5 }); } });
  }, [when, key]);   // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * THE CURRENT-MISSION PILL (kinetic type, beat 2, pill scroll): one word in the action's colour scrolls up into its
 * pill, then the pill settles with a small pop. A whoosh as it scrolls and a pop as it lands, when the mission changes
 * on the page (opening Today is the tabs' sound, so the first showing is silent). Calm: the word is simply there.
 */
export function MissionPill({ action, word }: { action: string; word: string }) {
  const pill = useRef<HTMLSpanElement>(null), w = useRef<HTMLSpanElement>(null), was = useRef<string | null>(null);
  useLayoutEffect(() => {
    const changed = was.current !== null && was.current !== word; was.current = word;
    if (!pill.current || !w.current || !motionOn()) return;
    w.current.animate([{ transform: 'translateY(110%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: EASE_OUT, fill: 'backwards' });
    pill.current.animate([{ scale: '1' }, { scale: '1.06', offset: 0.55 }, { scale: '1' }], { duration: M.pop, delay: 240, easing: M.spring });
    if (changed) { cue('whoosh'); cue('pop', 250); }
  }, [word]);
  return (
    <span ref={pill} className="b-mission" data-action={action}>
      <span className="b-sr">Now: </span><span ref={w} className="b-mission-word">{word}</span>
    </span>
  );
}

/**
 * B3 · LINE BY LINE WITH ITS TICKS (§4.4, terminal-output headers): the lines arrive one at a time (lineReveal) and
 * each one ticks as it lands, about half-way into its 220 ms rise, where the ease-out has done most of its travel.
 * For the terminal's header only: a verdict's lines arrive under the ding or the thud, which already is that moment's
 * one sound, so they stay silent. Returns the reveal's length.
 */
export function revealLines(lines: Iterable<Element>, { delay = 0, sound = true }: { delay?: number; sound?: boolean } = {}): number {
  const list = [...lines];
  const t = lineReveal(list, { delay });
  if (t && sound && !runClaimed()) list.slice(0, 6).forEach((el, i) => cue('tick', delay + i * M.stagger + 110, { el, vol: 0.7 }));
  return t;
}

/** the tick each word of a kinetic title lands with (brief 6.4: tick per word) */
export const wordTick = (_i: number, atMs: number): void => cue('tick', atMs);

/**
 * ANSWER FEEDBACK, the feedback stack (§3.2, layered, never piled on). The moment a question is answered, inside `box`:
 *   right (with or without a hint): flash in its colour is the ring pair around the right option, the ding on the
 *     same frame, a small burst of Phosphor Green points from it, and a knockback nudge that springs back;
 *   wrong: a 200 ms red flash on the pick, the low thud, one tiny shake of the pick, and a brief hold before the
 *     correction (the right option and the verdict line) comes up.
 *   Either way the verdict line then arrives line by line (its mark, then its words).
 * Calm and reduced motion: none of it runs and nothing sounds; the state (green/red, the words) is already on the page.
 * It fires only on the change from unanswered to answered for the same question, so coming back to an answered
 * question, or opening the page on one, plays nothing.
 */
export function useAnswerFx(box: RefObject<HTMLElement | null>, key: string, result: 'right' | 'assisted' | 'wrong' | null) {
  const last = useRef<{ key: string; result: string | null } | null>(null);
  useLayoutEffect(() => {
    const was = last.current; last.current = { key, result };
    if (!was || was.key !== key || was.result || !result || !box.current) return;
    const verdict = box.current.parentElement?.querySelector(':scope > .b-verdict');
    const right = box.current.querySelectorAll('.b-opt[data-state="right"]');
    if (result === 'wrong') {
      const pick = box.current.querySelector('.b-opt[data-state="wrong"]');
      if (pick) { flash(pick); shakeOnce(pick); }
      cue('thud');
      right.forEach(o => holdIn(o));
      if (verdict) lineReveal(verdict.children, { delay: M.hold });
    } else {
      right.forEach(o => { ripple(o); burst(o, { n: 6, radius: 30, dur: 480 }); knock(o); });
      cue('ding');
      if (verdict) lineReveal(verdict.children);
    }
  }, [box, key, result]);
}

/**
 * LAB PASSED (brief 6.4): the halftone dissolve over the page, a transition beat of its own. An impact as the
 * dots pop in, a ding as they clear. Only on the change from not passed to passed for the same lab.
 */
export function useLabPassedFx(page: RefObject<HTMLElement | null>, labId: string | undefined, passed: string | undefined) {
  const last = useRef({ labId, passed });
  useEffect(() => {
    const was = last.current; last.current = { labId, passed };
    if (!labId || was.labId !== labId || was.passed || !passed) return;
    const el = page.current?.closest('.b-page') ?? page.current;
    if (!el) return;
    cue('impact');
    cue('ding', halftoneDissolve(el));
  }, [page, labId, passed]);
}

/**
 * A LESSON FINISHED (the skill-tree unlock, brief 4.5): on the rail's lesson track, a Holo Cyan line draws itself from
 * the station just finished to the next one (500 ms), under a whoosh, with a tick as it lands. Beta's lesson track
 * is the skill tree it has: finishing one lesson opens the way to the next.
 */
export function useLessonLineFx(rail: RefObject<HTMLElement | null>, track: readonly { id: string; state: string }[]) {
  const prev = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    const was = prev.current; prev.current = new Map(track.map(l => [l.id, l.state]));
    if (!was) return;
    const i = track.findIndex(l => l.state === 'read' && was.has(l.id) && was.get(l.id) !== 'read');
    if (i < 0) return;
    const marks = rail.current?.querySelectorAll('.b-station2 > i');
    const from = marks?.[i], to = marks?.[i + 1];
    const d = from && to ? drawLine(from, to) : 0;
    if (d) cue('whoosh');
    cue('tick', d);
  }, [rail, track]);
}

/* at most one hero moment per visit (brief 6.4) */
let heroShown = false;
/**
 * A NEW RANK (Beta's level-up: the engine's ranks, src/content.js RANKS, unchanged): the rank's name scales up from
 * tiny and blurred to sharp in the middle of the screen, under a riser that resolves into an impact on the landing.
 * Upward only, once per visit; it waits for a halftone dissolve still running (a lab pass that brings a new rank).
 * The engine's own toast already says "Rank up: …" in words, for everyone, Calm included.
 */
export function useRankUpFx(xp: number) {
  const prev = useRef<number | null>(null);
  useEffect(() => {
    const was = prev.current; prev.current = xp;
    if (was === null || heroShown || xp <= was) return;
    const before = engine.rankOf(was).r, after = engine.rankOf(xp).r;
    if (after[0] <= before[0]) return;
    heroShown = true;
    const delay = beatFreeIn() + 80, land = 620;
    if (!heroWord(after[1], 'New rank', { delay, land })) return;
    cue('riser', delay, { dur: land / 1000 });
    cue('impact', delay + land);
  }, [xp]);
}

/**
 * MILESTONES, the filmstrip (brief 4.3): small cards that loop upward through a window, about 24 s a pass, and stop
 * while the pointer is on them or they hold focus. The loop itself is silent; a tick sounds as a card crosses the
 * middle line, once per card each time the sheet opens. It runs only while `on` (the sheet is open). A list for
 * screen readers says the same once; under Calm the cards simply stand in a column that scrolls by hand.
 */
export function Milestones({ items, on, axis = 'y', label = 'Milestones' }: { items: readonly { k: string; v: string }[]; on: boolean; axis?: 'x' | 'y'; label?: string }) {
  const win = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null);
  const film = useRef<Film | null>(null);
  /* B2: the auto-looping strip has a visible pause control (WCAG 2.2.2; reduced motion does not replace it).
     Paused stays paused for the visit, even when the sheet is closed and opened again. */
  const [held, setHeld] = useState(false);
  const moving = useMotionOn();
  const sig = items.map(i => i.k + i.v).join('|');
  useEffect(() => {
    if (!on || !win.current || !strip.current) return;
    const f = filmstrip(win.current, strip.current, { onCross: () => cue('tick'), held, axis, loop: axis === 'x' ? 4500 * items.length : 24000 });
    film.current = f;
    return () => { f(); film.current = null; };
  }, [on, sig, moving]);   // eslint-disable-line react-hooks/exhaustive-deps
  const flip = () => { const next = !held; setHeld(next); film.current?.hold(next); };
  return (
    <div className="b-filmbox">
      <div ref={win} className="b-film" data-axis={axis} tabIndex={0} role="group" aria-label={label}>
        <ul className="b-sr">{items.map(i => <li key={i.k}>{i.k}: {i.v}</li>)}</ul>
        <div ref={strip} className="b-film-strip" aria-hidden="true">
          {[...items, ...items].map((c, n) => (
            <div key={n} className="b-film-card" data-card={n % items.length} data-dup={n >= items.length || undefined}>
              <span>{c.k}</span><b>{c.v}</b>
            </div>
          ))}
        </div>
      </div>
      {moving && (
        <button type="button" className="b-filmhold" aria-pressed={held} onClick={flip} aria-label={`${held ? 'Play' : 'Pause'} the ${label.toLowerCase()} strip`}>
          <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">{held ? <path d="M3 2l7 4-7 4z" fill="currentColor" /> : <path d="M3 2h2v8H3zM7 2h2v8H7z" fill="currentColor" />}</svg>
          <span>{held ? 'Play' : 'Pause'}</span>
        </button>
      )}
    </div>
  );
}

/** true while motion may run (Calm off and the system's reduced motion off), kept live */
export function useMotionOn() {
  const [on, setOn] = useState(motionOn);
  useEffect(() => {
    const f = () => setOn(motionOn());
    const mo = new MutationObserver(f); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    const mq = matchMedia('(prefers-reduced-motion: reduce)'); mq.addEventListener('change', f);
    return () => { mo.disconnect(); mq.removeEventListener('change', f); };
  }, []);
  return on;
}

/**
 * B4 · THE MAIN PAGE'S ONE INTERACTION (§3.4, §3.6 Holo Deck: mouse parallax): over `el`, a mouse sets --mx / --my
 * (-1..1, from the centre) on it, eased toward the pointer (a 0.12 lerp a frame) and eased back to 0 when it leaves.
 * beta.css turns them into a few pixels of `translate` per layer, nearer layers moving more and against the cursor, so
 * the cards' own transform (their lean, the doors) is untouched. A mouse only: touch and pen leave it still. Calm
 * and reduced motion: no listener, nothing moves. While `paused` (the sheet is in front) it rests at 0.
 */
export function useParallax(el: RefObject<HTMLElement | null>, paused = false) {
  const moving = useMotionOn();
  useEffect(() => {
    const box = el.current;
    if (!box || !moving || paused) return;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const tick = () => {
      x += (tx - x) * 0.12; y += (ty - y) * 0.12;
      box.style.setProperty('--mx', x.toFixed(3)); box.style.setProperty('--my', y.toFixed(3));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = box.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      go();
    };
    const leave = () => { tx = 0; ty = 0; go(); };
    box.addEventListener('pointermove', move); box.addEventListener('pointerleave', leave);
    return () => {
      box.removeEventListener('pointermove', move); box.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(raf); box.style.removeProperty('--mx'); box.style.removeProperty('--my');
    };
  }, [el, moving, paused]);
}

/** the learner's sound toggle, kept in step across every control that shows it */
export function useSound() {
  const [on, setOn] = useState(soundPref);
  useEffect(() => { const f = () => setOn(soundPref()); addEventListener(SOUND_EVENT, f); return () => removeEventListener(SOUND_EVENT, f); }, []);
  const set = (v: boolean) => { setSoundPref(v); if (v) setTimeout(() => cue('pop'), 0); };   // turning it on answers with a pop
  return [on, set] as const;
}

/* TOGGLES AS TINY WORLDS (§3.1, Reel 27): a real switch whose small scene changes with it, in 150-250 ms
   (transform and opacity, the --m-toggle token). Under Calm the scene simply is in its new state. */

/** the speaker: its sound waves spread out of it when on; a small cross takes their place when off */
export function SoundScene({ on }: { on: boolean }) {
  return (
    <svg className="b-scene-sound" data-on={on || undefined} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <g className="w"><path d="M15.5 9a4.2 4.2 0 0 1 0 6" /><path d="M18 6.5a7.8 7.8 0 0 1 0 11" /></g>
      <g className="x"><path d="M16 9.5l5 5M21 9.5l-5 5" /></g>
    </svg>
  );
}
/** the sea: a swell when motion is full; under Calm it lies flat and a small moon comes up over it */
export function CalmScene({ on }: { on: boolean }) {
  return (
    <svg className="b-scene-calm" data-on={on || undefined} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <circle className="m" cx="17" cy="7" r="2.6" />
      <path className="sea" d="M2 15c2.5-4 5-4 7.5 0s5 4 7.5 0 4.5-4 5 0" />
    </svg>
  );
}
/** B5 · the file: its access bits are wrong (a small cross at its corner) or fixed (a tick takes the cross's place) */
export function FixScene({ on }: { on: boolean }) {
  return (
    <svg className="b-scene-fix" data-on={on || undefined} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3.5h7l4 4v13H6z" /><path d="M13 3.5v4h4" />
      <g className="k"><path d="M9 14.5l2 2 4-4.5" /></g>
      <g className="x"><path d="M9.5 12l4.5 4.5M14 12l-4.5 4.5" /></g>
    </svg>
  );
}
/* B5 · A18 toggles as tiny worlds, for the one lab state switch there is: the access bits' "Start state / After the
   fix". Stable's PermInspector is shared and keeps its own state, so it is left exactly as it is: Beta hides its two
   segment buttons and puts a real switch above it, which presses the matching hidden button. The inspector's own
   flip of the changed bits, its words and its saved behaviour are all Stable's. Callers key this by lab, as before. */
export function PermSwitch({ passed }: { passed: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [after, setAfter] = useState(passed);
  const set = (v: boolean) => {
    const seg = root.current?.querySelectorAll<HTMLButtonElement>('.sq-seg button');
    seg?.[v ? 1 : 0]?.click();
    setAfter(v);
  };
  return (
    <div ref={root} className="b-permswitch">
      <WorldSwitch label="After the fix" checked={after} onChange={set} scene={<FixScene on={after} />}
        note={after ? 'Showing the bits once the lab is fixed' : 'Showing the bits the lab starts with'} />
      <PermInspector passed={passed} />
    </div>
  );
}
/* B10 · CALM'S SOURCE (Calm §B): the app's own switch, the system's reduced-motion setting, or neither */
export type CalmFrom = 'app' | 'system' | '';
export interface CalmState { calm: boolean; from: CalmFrom; setCalm: (on: boolean) => void }
/** B10 · Calm §B 7: the switch's name says where Calm comes from */
export const calmLabel = (from: CalmFrom) => (from === 'system' ? 'Calm (system)' : 'Calm');
/**
 * B10 · Calm §B 3: Calm on Today's first screen too, a small switch in the frame's header beside the badges (Calm is
 * global, so it is the same setting as Look's). While the system asks for it, it stays on and says so.
 */
export function CalmBadge({ calm: c }: { calm: CalmState }) {
  const sys = c.from === 'system';
  return (
    <button type="button" role="switch" aria-checked={c.calm} aria-disabled={sys || undefined} className="b-badge b-calmbadge"
      aria-label={calmLabel(c.from)} title={sys ? 'Calm is on because your system asks for less motion' : c.calm ? 'Calm is on: no motion, no sound (click to switch off)' : 'Calm is off (click for no motion, no sound)'}
      onClick={() => { if (!sys) c.setCalm(!c.calm); }}>
      <CalmScene on={c.calm} /> {calmLabel(c.from)}<i aria-hidden="true" />
    </button>
  );
}
/** a switch with its scene: label on the left, the scene and a knob on the right, a short line of state under it */
export function WorldSwitch({ label, checked, onChange, scene, disabled, note }:
  { label: string; checked: boolean; onChange: (v: boolean) => void; scene: ReactNode; disabled?: boolean; note?: string }) {
  const id = useId();   // the name is the label; the note (which repeats the state in words) is its description
  return (
    <button type="button" role="switch" aria-checked={checked} aria-disabled={disabled || undefined} className="b-world"
      aria-label={label} aria-describedby={note ? id : undefined} onClick={() => { if (!disabled) onChange(!checked); }}>
      <span className="b-world-text"><b>{label}</b>{note && <small id={id}>{note}</small>}</span>
      <span className="b-world-scene">{scene}</span>
      <i aria-hidden="true" />
    </button>
  );
}

/** the same choice in Settings, beside Motion */
export function SoundSection({ calm }: { calm: boolean }) {
  const [on, set] = useSound();
  return (
    <section>
      <h2 className="b-kicker">Sound</h2>
      <WorldSwitch label="Sound" checked={on} onChange={set} scene={<SoundScene on={on && !calm} />} note={on ? 'On' : 'Off'} />
      <VolumeSlider disabled={!on || calm} />
      <p className="b-small">{calm ? 'Calm keeps the app silent, whatever this says.' : 'Short sounds made in the app itself, no files. Saved on this device.'}</p>
    </section>
  );
}

/** true while a Look › Trials flag is on (html[data-trial-<id>]) */
export function useTrialOn(id: string): boolean {
  const read = () => document.documentElement.hasAttribute(`data-trial-${id}`);
  const [on, setOn] = useState(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setOn(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: [`data-trial-${id}`] });
    return () => mo.disconnect();
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps
  return on;
}

/**
 * B3 · THE VOLUME LEVEL (§10.6): 10% to 100% under the Sound switch, beside the on/off (a trial in B3, standard since
 * B10). Letting go of it plays one pop at the new level, so the level is heard, not guessed. Kept on this device.
 */
function VolumeSlider({ disabled }: { disabled: boolean }) {
  const [v, setV] = useState(() => Math.round(soundLevel() * 100));
  const id = useId();
  return (
    <div className="b-volume">
      <label htmlFor={id}>Volume</label>
      <input id={id} type="range" min={10} max={100} step={10} value={v} disabled={disabled}
        aria-valuetext={`${v}%`} onChange={e => { const n = Number(e.target.value); setV(n); setSoundLevel(n / 100); }}
        onPointerUp={() => cue('pop')} onKeyUp={e => { if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') cue('pop'); }} />
      <output htmlFor={id}>{v}%</output>
    </div>
  );
}

/**
 * THE SOUND TOGGLE in the top bar: a real switch (Tab, then Enter or Space), checked = sound on. Its speaker is the
 * tiny world: the waves spread out of it when it is on. In Calm it stays operable and keeps the choice, but says that
 * Calm keeps the app silent (and its waves stay folded).
 */
export function SoundToggle({ calm }: { calm: boolean }) {
  const [on, set] = useSound();
  const live = on && !calm;
  const says = calm ? `Sound: ${on ? 'on' : 'off'}, but silent while Calm is on` : on ? 'Sound on (click to switch off)' : 'Sound off (click to switch on)';
  return (
    <button className="b-btn b-soundbtn" data-kind="quiet" role="switch" aria-checked={on} aria-label="Sound" title={says} data-live={live || undefined} onClick={() => set(!on)}>
      <SoundScene on={live} />
    </button>
  );
}

/**
 * KINETIC TYPE: a lesson title or skill name that arrives word by word each time `text` changes, then stays still.
 * The words are aria-hidden spans; a visually hidden copy carries the whole line, so the accessible name is the
 * line itself. Under Calm the finished line simply shows.
 */
export function Kinetic({ text, as: Tag = 'span', className, onWord }: { text: string; as?: ElementType; className?: string; onWord?: (i: number, atMs: number) => void }) {
  const ref = useRef<HTMLElement>(null);
  const cb = useRef(onWord); cb.current = onWord;
  const was = useRef<string | null>(null);
  useLayoutEffect(() => {
    /* the words still arrive when the page opens, but silently: opening a page is the tabs' sound (one tick per tab
       moved over); a title that changes on the page (the next lesson, another lab) ticks word by word */
    const changed = was.current !== null && was.current !== text; was.current = text;
    if (ref.current) staggerReveal(ref.current, changed ? { onWord: (i, at) => cb.current?.(i, at) } : {});
  }, [text]);
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      <span className="b-sr">{text}</span>
      <span aria-hidden="true">{splitText(text).map((w, i) => (/^\s+$/.test(w) ? w : <span key={i} className="b-kw" data-w>{w}</span>))}</span>
    </Tag>
  );
}

/**
 * STUDY, every step of a question with its own motion and sound (keys and clicks alike, since it follows the session):
 *   pick an option: a glass select blip, placed where the option is;
 *   take a hint: two high glints and a band of amber light across the hint (or the option it ruled out);
 *   flip a recall card: the sweep that lands on a tick, timed with the card turning;
 *   rate a card: Got it stamps it (a low, firm thump), Again falls back (the Back two-step);
 *   a new question: its options pop in one after another;
 *   the session finished: the summary pops in, a sparkle, and a burst of light from the card.
 */
export function useStudyFx(session: Session, stage: RefObject<HTMLElement | null>) {
  const { state: s, item, done } = session;
  const prev = useRef<{ i: number; picked: number | null; hinted: boolean; revealed: boolean; done: boolean; kind?: string } | null>(null);
  useEffect(() => {
    const was = prev.current;
    prev.current = { i: s.i, picked: s.picked, hinted: s.hinted, revealed: s.revealed, done, kind: item?.kind };
    const root = stage.current;
    if (!was || !root) return;
    const opts = () => root.querySelectorAll('.b-studycard .b-opt');
    const rated = () => { if (was.kind === 'card' && was.revealed) cue(s.results[was.i] === 'wrong' ? 'back' : 'stamp'); };
    if (done && !was.done) {
      rated();
      const card = root.querySelector('.b-studycard');
      const t = popIn(root.querySelectorAll('.b-studycard > :not(.b-head) > *'), { stagger: 40, budget: 420, dur: 220 });
      cue('sparkle', t * 0.6);
      if (card) { burst(card, { delay: t * 0.6, n: 9, radius: 60 }); sparkMark(card, { delay: t * 0.6, size: 18 }); }
      return;
    }
    if (s.i !== was.i) { rated(); popIn(opts()); return; }
    if (s.picked !== null && s.picked !== was.picked && !s.revealed) cue('select', 0, { el: opts()[s.picked] });
    if (s.hinted && !was.hinted) {
      cue('hint');
      requestAnimationFrame(() => { const h = root.querySelector('.b-studycard .b-hint, .b-studycard .b-opt[data-state="out"]'); if (h) glint(h, { color: fx('due', '#ffb000') }); });
    }
    if (item?.kind === 'card' && s.revealed && !was.revealed) cue('flip');
  }, [s.i, s.picked, s.hinted, s.revealed, done]);   // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * HANDS-ON, the bench answering back:
 *   each character typed into the code box: a dry, tiny key;
 *   a refused code: the box shivers, a red flash, and the low error growl;
 *   a hint opened: the hint glints in amber, with two high glints;
 *   new lines in the terminal: a key tick per line as each one prints (20 ms apart, as the lines arrive).
 * Opening or switching a lab is quiet here (that is the tabs' sound).
 */
export function useHandsOnFx(bench: Labs, lab: Lab | undefined, root: RefObject<HTMLElement | null>) {
  const prev = useRef<{ id?: string; code: string; rejected?: string | null; hints: number; lines: number } | null>(null);
  useEffect(() => {
    const was = prev.current;
    const now = { id: lab?.id, code: bench.code, rejected: bench.rejected, hints: bench.hintsShown, lines: bench.lines.length };
    prev.current = now;
    const el = root.current;
    if (!was || !el || was.id !== now.id) return;
    const input = el.querySelector('.b-code');
    if (now.code.length > was.code.length) cue('type', 0, { el: input });
    if (now.rejected && now.rejected !== was.rejected) {
      if (input) { shiver(input); flash(input); }
      cue('error', 0, { el: input });
    }
    if (now.hints > was.hints) {
      cue('hint');
      requestAnimationFrame(() => { const h = el.querySelector('.b-hintlist li[data-age="new"]'); if (h) glint(h); });
    }
    if (now.lines > was.lines) {
      const term = el.querySelector('.b-term');
      for (let k = 0; k < Math.min(16, now.lines - was.lines); k++) cue('type', k * 20, { el: term });
    }
  }, [lab?.id, bench.code, bench.rejected, bench.hintsShown, bench.lines.length]);   // eslint-disable-line react-hooks/exhaustive-deps
}

/* the loop steps already seen done in this visit, so coming back to Today celebrates only what is new */
let loopSeen: Set<string> | null = null;
/**
 * TODAY'S LOOP: a step done since you last saw Today lights on the dial with a burst of light and a sparkle, one
 * after another; the whole loop done adds a burst from the centre and the ding. The first view of a visit is quiet.
 */
export function useLoopFx(steps: readonly { id: string; state: string }[], full: boolean, dial: RefObject<HTMLElement | null>) {
  const sig = steps.map(x => x.id + x.state).join('|');
  useEffect(() => {
    const done = new Set(steps.filter(x => x.state !== 'todo').map(x => x.id));
    const was = loopSeen; loopSeen = done;
    const root = dial.current;
    if (!was || !root) return;
    const fresh = steps.slice(0, 4).map((x, i) => [x, i] as const).filter(([x]) => done.has(x.id) && !was.has(x.id));
    if (!fresh.length) return;
    const P = ['top', 'right', 'bottom', 'left'];
    fresh.forEach(([, i], k) => {
      const node = root.querySelector(`.b-station[data-at="${P[i]}"] .b-node`);
      const at = 260 + k * 200;
      if (node) { burst(node, { delay: at }); sparkMark(node, { delay: at }); }
      cue('sparkle', at, { el: node });
    });
    if (full && was.size < 4) {
      const c = root.querySelector('.b-orbit-c'), at = 260 + fresh.length * 200 + 120;
      if (c) burst(c, { delay: at, n: 12, radius: 70, color: fx('apply', '#e2e180') });
      cue('ding', at);
    }
  }, [sig, full]);   // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * A NUMBER THAT FLIPS: the top bar's figures turn over like a departures board when they change (only the characters
 * that changed, right-aligned, one after another). `sound` adds a soft clatter, one tick per character turning (XP).
 * The accessible name is the whole number, so a reader hears the number, not its pieces.
 */
export function Flap({ value, sound }: { value: string; sound?: boolean }) {
  const ref = useRef<HTMLElement>(null), was = useRef(value);
  useLayoutEffect(() => {
    const before = was.current; was.current = value;
    if (before === value || !ref.current) return;
    const chars = [...ref.current.querySelectorAll<HTMLElement>('[data-c]')];
    const off = before.length - value.length;
    const changed = chars.filter((_, i) => before[i + off] !== value[i]);
    const delay = sound ? 160 : 0;
    /* B3 · the tick lands where the flap lands: 70% into its 220 ms turn (the overshoot), not as it starts */
    if (flap(changed, { delay }) && sound) changed.slice(0, 4).forEach((c, k) => cue('tick', delay + k * 35 + 150, { el: c }));
  }, [value, sound]);
  return <b ref={ref} className="b-flap" aria-label={value}>{[...value].map((c, i) => <span key={i} data-c aria-hidden="true">{c}</span>)}</b>;
}
