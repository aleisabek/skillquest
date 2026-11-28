/* BETA FX: the React side of the Velotile layer. sq-motion.ts and sq-sound.ts are plain DOM; this file only wires
   them to Beta's components. */
import { useEffect, useLayoutEffect, useRef, useState, type ElementType, type RefObject } from 'react';
import { engine } from '../engine/engine';
import { beatFreeIn, burst, drawLine, EASE_OUT, filmstrip, flap, flash, fx, glint, halftoneDissolve, heroWord, popIn, motionOn, press, ripple, shiver, splitText, staggerReveal } from './sq-motion';
import { claimedSince, cue, playUi, setSoundPref, soundPref, SOUND_EVENT, type Cue } from './sq-sound';
import type { Lab, Labs } from '../handson/labs';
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
  { id: 'pills', name: 'Optical pill ends', note: 'Reel 49: padding that allows for the round ends' },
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
      if (card) burst(card, { delay: t * 0.6, n: 9, radius: 60 });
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
      if (node) burst(node, { delay: at });
      cue('sparkle', at, { el: node });
    });
    if (full && was.size < 4) {
      const c = root.querySelector('.b-orbit-c'), at = 260 + fresh.length * 200 + 120;
      if (c) burst(c, { delay: at, n: 12, radius: 70, color: fx('apply', '#f5d04a') });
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
    if (flap(changed, { delay }) && sound) changed.slice(0, 4).forEach((c, k) => cue('tick', delay + k * 35, { el: c }));
  }, [value, sound]);
  return <b ref={ref} className="b-flap" aria-label={value}>{[...value].map((c, i) => <span key={i} data-c aria-hidden="true">{c}</span>)}</b>;
}
