/* BETA FX: the React side of the Velotile layer. sq-motion.ts and sq-sound.ts are plain DOM; this file only wires
   them to Beta's components. */
import { useEffect, useLayoutEffect, useRef, useState, type ElementType, type RefObject } from 'react';
import { engine } from '../engine/engine';
import { beatFreeIn, drawLine, filmstrip, flash, halftoneDissolve, heroWord, ripple, splitText, staggerReveal } from './sq-motion';
import { cue, playUi, setSoundPref, soundPref, SOUND_EVENT, type Cue } from './sq-sound';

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
        const n = Math.abs(run), dir = Math.sign(run), gap = Math.min(70, 280 / n);
        for (let k = 1; k <= n; k++) {
          const idx = from + dir * k;
          if (k === 1) playUi('nav', since, { el: sibs[idx], step: idx });
          else cue('nav', (k - 1) * gap, { el: sibs[idx], step: idx });
        }
      });
    };
    /* capture phase: React moves aria-current to the new tab inside its own click handler, so the old tab must be
       read before React sees the click */
    addEventListener('click', onClick, true);
    return () => removeEventListener('click', onClick, true);
  }, []);
}

/** the tick each word of a kinetic title lands with (brief 6.4: tick per word) */
export const wordTick = (_i: number, atMs: number): void => cue('tick', atMs);

/**
 * ANSWER FEEDBACK (brief 6.4): the moment a question is answered, inside `box` (the options):
 *   right (with or without a hint): one ring pair around the right option, in Phosphor Green, and a ding;
 *   wrong: a 200 ms red flash on the pick and a low thud. Kept small, so it never feels like a punishment.
 * It fires only on the change from unanswered to answered for the same question, so coming back to an answered
 * question, or opening the page on one, plays nothing.
 */
export function useAnswerFx(box: RefObject<HTMLElement | null>, key: string, result: 'right' | 'assisted' | 'wrong' | null) {
  const last = useRef<{ key: string; result: string | null } | null>(null);
  useLayoutEffect(() => {
    const was = last.current; last.current = { key, result };
    if (!was || was.key !== key || was.result || !result || !box.current) return;
    if (result === 'wrong') {
      const pick = box.current.querySelector('.b-opt[data-state="wrong"]');
      if (pick) flash(pick);
      cue('thud');
    } else {
      box.current.querySelectorAll('.b-opt[data-state="right"]').forEach(o => ripple(o));
      cue('ding');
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
export function Milestones({ items, on }: { items: readonly { k: string; v: string }[]; on: boolean }) {
  const win = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null);
  const sig = items.map(i => i.k + i.v).join('|');
  useEffect(() => {
    if (!on || !win.current || !strip.current) return;
    return filmstrip(win.current, strip.current, { onCross: () => cue('tick') });
  }, [on, sig]);
  return (
    <div ref={win} className="b-film" tabIndex={0} role="group" aria-label="Milestones">
      <ul className="b-sr">{items.map(i => <li key={i.k}>{i.k}: {i.v}</li>)}</ul>
      <div ref={strip} className="b-film-strip" aria-hidden="true">
        {[...items, ...items].map((c, n) => (
          <div key={n} className="b-film-card" data-card={n % items.length} data-dup={n >= items.length || undefined}>
            <span>{c.k}</span><b>{c.v}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

/** the learner's sound toggle, kept in step across every control that shows it */
export function useSound() {
  const [on, setOn] = useState(soundPref);
  useEffect(() => { const f = () => setOn(soundPref()); addEventListener(SOUND_EVENT, f); return () => removeEventListener(SOUND_EVENT, f); }, []);
  const set = (v: boolean) => { setSoundPref(v); if (v) setTimeout(() => cue('pop'), 0); };   // turning it on answers with a pop
  return [on, set] as const;
}

/** the same choice in Settings, beside Motion */
export function SoundSection({ calm }: { calm: boolean }) {
  const [on, set] = useSound();
  return (
    <section>
      <h2 className="b-kicker">Sound</h2>
      <div className="b-seg">
        <button className="b-btn" aria-pressed={on} onClick={() => set(true)}>On</button>
        <button className="b-btn" aria-pressed={!on} onClick={() => set(false)}>Off</button>
      </div>
      <p className="b-small">{calm ? 'Calm keeps the app silent, whatever this says.' : 'Short sounds made in the app itself, no files. Saved on this device.'}</p>
    </section>
  );
}

/**
 * THE SOUND TOGGLE in the top bar: a real button (Tab, then Enter or Space), pressed = sound on. In Calm it stays
 * operable and keeps the choice, but says that Calm keeps the app silent.
 */
export function SoundToggle({ calm }: { calm: boolean }) {
  const [on, set] = useSound();
  const live = on && !calm;
  const says = calm ? `Sound: ${on ? 'on' : 'off'}, but silent while Calm is on` : on ? 'Sound on (click to switch off)' : 'Sound off (click to switch on)';
  return (
    <button className="b-btn b-soundbtn" data-kind="quiet" aria-pressed={on} aria-label="Sound" title={says} data-live={live || undefined} onClick={() => set(!on)}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
        {live ? <><path d="M15.5 9a4.2 4.2 0 0 1 0 6" /><path d="M18 6.5a7.8 7.8 0 0 1 0 11" /></> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
      </svg>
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
