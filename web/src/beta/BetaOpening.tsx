import { useEffect, useRef, useState } from 'react';
import { Nameplate } from './BetaNameplate';
import { audioLocked, cue, type Cue, type CueOpts } from './sq-sound';

/* BETA'S OPENING (Nov 27). Beta's own, in its glass-room style; Stable keeps its scan-beam opening (motion/Opening.tsx).
   The glass floor lights from the horizon, four glass panes rise off it, one per step of the daily loop (Learn,
   Practice, Apply, Review), they slide together into the NAMEPLATE itself (Nov 28, Alei: the banner in the intro must
   be the same one that is loaded in, with the same quality and glow): the very plate the rail carries (its bevelled
   rim, glass face, gloss, steel and brass letters and today's loop), shown large and lit; a sheen crosses it, and it
   flies into the rail and lands exactly on the rail's plate (measured live), which then takes over. With the rail
   hidden (phones) it settles back into the room.

   It never stands between you and studying: it ignores the pointer, and any key, click, touch or scroll ends it at
   once (the input still reaches the app). Calm (Beta's Motion setting or the system's reduced motion) gets the word
   held still for a moment, then simply gone (no fade; any input ends it at once). It plays when Beta opens and again from Look and settings: Replay intro. */

export const REPLAY_OPENING = 'b-replay-opening';
const STEPS = ['Learn', 'Practice', 'Apply', 'Review'];
/* a small picture of each step on its pane: Learn a lesson's code, Practice a multiple-choice answer, Apply a
   terminal at work, Review the CIA triad */
const ART = [
  <svg key="l" className="b-open-art" viewBox="0 0 100 60"><path className="h" d="M6 10l6 5-6 5" /><path className="l" d="M18 15h40M18 27h28M26 39h44M26 51h22" /><path className="h" d="M52 27h22" /></svg>,
  <svg key="p" className="b-open-art" viewBox="0 0 100 60"><circle className="l" cx="10" cy="10" r="4" /><circle className="f" cx="10" cy="30" r="4" /><circle className="l" cx="10" cy="50" r="4" />
    <path className="l" d="M22 10h50M22 50h40" /><path className="h" d="M22 30h56M84 30l4 4 8-9" /></svg>,
  <svg key="a" className="b-open-art" viewBox="0 0 100 60"><rect className="l" x="3" y="3" width="94" height="54" rx="5" /><path className="l" d="M3 14h94" />
    <path className="h" d="M11 26l5 4-5 4" /><path className="l" d="M22 34h34M11 46h50" /><path className="h" d="M60 34h6" /></svg>,
  <svg key="r" className="b-open-art" viewBox="0 0 100 60"><path className="f" d="M50 13 82 54H18z" /><text x="47" y="9">C</text><text x="8" y="58">I</text><text x="88" y="58">A</text></svg>,
];
const FULL = 4300, CALM = 700;   // ms
const EASE = 'cubic-bezier(.2,.7,.2,1)', GLIDE = 'cubic-bezier(.65,0,.25,1)';

/** the rail's nameplate as it shows right now (wide or narrow rail), if any */
function railPlate(): HTMLElement | null {
  const el = document.querySelector<HTMLElement>('.b-rail .b-plate');
  return el && el.getClientRects().length && el.getBoundingClientRect().width > 0 ? el : null;
}

export function BetaOpening({ calm, onEnd }: { calm: boolean; onEnd?: () => void }) {
  const [run, setRun] = useState(1);   // 0: not playing; any other number is one showing (a new number restarts it)
  useEffect(() => {
    const again = () => setRun(n => n + 1);
    window.addEventListener(REPLAY_OPENING, again);
    return () => window.removeEventListener(REPLAY_OPENING, again);
  }, []);
  return run ? <Show key={run} calm={calm} onDone={() => { setRun(0); onEnd?.(); }} onAgain={() => setRun(n => n + 1)} /> : null;
}

function Show({ calm, onDone, onAgain }: { calm: boolean; onDone: () => void; onAgain: () => void }) {
  const root = useRef<HTMLDivElement>(null), word = useRef<HTMLDivElement>(null);
  const [rail] = useState(() => (document.querySelector<HTMLElement>('.b-app')?.dataset.rail === 'narrow' && railPlate() ? 'narrow' : 'wide'));
  const calmAtStart = useRef(calm).current;   // a change of setting mid-play does not restart it
  const done = useRef(onDone); done.current = onDone;
  const again = useRef(onAgain); again.current = onAgain;
  /* FIX 6: sound is on but the browser has not let it start (no press yet on this page): the first press turns the sound
     on and plays the intro again from the start, with sound; the press after that skips it as usual */
  const [mute] = useState(() => !calm && audioLocked());
  /* Codex 151: Calm (Beta's setting or the system's reduced motion) turning on mid-replay ends the intro at once:
     every running animation and every pending sound cue is cancelled, with no fade */
  const finishRef = useRef<() => void>(() => {});
  useEffect(() => { if (calm && !calmAtStart) finishRef.current(); }, [calm, calmAtStart]);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => { if (mq.matches) finishRef.current(); };
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    const box = root.current, w = word.current;
    if (!box || !w) return;
    const anims: Animation[] = [];
    const play = (el: Element | null, frames: Keyframe[], o: KeyframeAnimationOptions) => { if (el) anims.push(el.animate(frames, { fill: 'both', ...o })); };
    const target = railPlate();
    const W = innerWidth, H = innerHeight;
    let ended = false, timer = 0;
    /* THE INTRO'S SOUND (Nov 28, round 2), on timers so a skip silences what has not played yet. It is only heard on a
       replay (Look and settings): on first load the browser allows no sound before the first press, by design. */
    const timers: number[] = [];
    const at = (ms: number, name: Cue, o?: CueOpts) => { timers.push(window.setTimeout(() => cue(name, 0, o), ms)); };

    /* the plate sits on the rail plate's exact box; it starts large in the middle of the room */
    if (target) {
      const r = target.getBoundingClientRect();
      Object.assign(w.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
      target.style.visibility = 'hidden';
    } else {
      Object.assign(w.style, { left: '0px', top: '0px', width: '220px' });   // no rail showing (phones): it settles in the middle
    }
    const r = w.getBoundingClientRect();
    const scale = Math.max(1, Math.min((rail === 'narrow' ? Math.min(W * 0.22, 180) : Math.min(W * 0.46, 560)) / r.width, (H * 0.3) / r.height, 6));
    /* the four panes fit side by side at any width */
    const pane = Math.min(140, (W - 48) / 4 - 10);
    box.style.setProperty('--panew', `${pane}px`);
    const dx = W / 2 - (r.left + r.width / 2), dy = H / 2 - (r.top + r.height / 2);
    const home = `translate(${dx}px, ${dy}px) scale(${scale})`;

    /* stop: undo everything this run did (also the cleanup, so React's dev double-start leaves nothing behind);
       finish: stop, then tell the parent it is over */
    const stop = () => {
      ended = true;
      clearTimeout(timer); timers.forEach(clearTimeout);
      removeEventListener('keydown', skip, true); removeEventListener('pointerdown', skip, true); removeEventListener('wheel', skip, true);
      anims.forEach(a => a.cancel());
      if (target) target.style.visibility = '';
    };
    const finish = () => { if (ended) return; stop(); done.current(); };
    finishRef.current = finish;
    /* any input ends it: a short fade, and the input still reaches the app (nothing is prevented) */
    let skipping = false;
    const skip = () => {
      if (ended || skipping) return;
      if (mute && !calmAtStart) { stop(); again.current(); return; }   // FIX 6: this press woke the sound: start over with it
      skipping = true;
      if (calmAtStart) { finish(); return; }   // Calm: gone at once, no fade
      timers.forEach(clearTimeout);
      anims.forEach(a => a.pause());
      box.animate([{ opacity: getComputedStyle(box).opacity }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      /* a timer, not the fade's promise: a page in the background does not run its animations, but it must still end */
      clearTimeout(timer); timer = window.setTimeout(finish, 170);
    };
    addEventListener('keydown', skip, true); addEventListener('pointerdown', skip, true); addEventListener('wheel', skip, { capture: true, passive: true });

    if (calmAtStart) {
      /* Codex 150 §1.3: Calm is a still wordmark, set in place with no animation at all, and it simply goes */
      w.style.transform = home;
      timer = window.setTimeout(finish, CALM + 20);
      return stop;
    }

    /* 1. the room: the floor's grid and the horizon line come up */
    play(box.querySelector('.b-open-floor'), [{ opacity: 0, transform: 'rotateX(76deg) translateY(12%)' }, { opacity: 1, transform: 'rotateX(76deg) translateY(0)' }], { duration: 900, easing: EASE });
    play(box.querySelector('.b-open-horizon'), [{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1 }], { duration: 800, delay: 150, easing: EASE });
    /* 2. the four panes rise off the floor, one after another, then slide together and give way to the slab */
    box.querySelectorAll<HTMLElement>('.b-open-pane').forEach((p, i) => {
      const x = (i - 1.5) * (pane + Math.min(24, W * 0.03)), tilt = (i - 1.5) * -9;
      play(p, [
        { opacity: 0, transform: `translateX(${x}px) translateY(120px) rotateX(64deg) rotateY(${tilt}deg)`, easing: EASE },
        { opacity: 1, transform: `translateX(${x}px) translateY(0) rotateX(0) rotateY(${tilt}deg)`, offset: 0.45 },
        { opacity: 1, transform: `translateX(${x}px) translateY(0) rotateX(0) rotateY(${tilt}deg)`, offset: 0.72, easing: GLIDE },
        { opacity: 0, transform: 'translateX(0) translateY(0) rotateX(0) rotateY(0) scale(.92)' },
      ], { duration: 1900, delay: 300 + i * 110 });
      /* the step's picture leans toward you while its pane stands */
      play(p.querySelector('.b-open-art'), [{ scale: '1' }, { scale: '1.09' }], { duration: 1500, delay: 500 + i * 110, easing: 'cubic-bezier(.25,.1,.25,1)' });
      /* each pane lands on its own rising note of the list scale (Learn low, Review high) */
      at(300 + i * 110 + 830, 'nav', { step: i * 2, x: W / 2 + x });
    });
    at(0, 'open');                                   // the room powers up as the floor lights
    at(1430, 'whoosh');                              // the panes slide together
    at(1150, 'riser', { dur: 0.6 });                 // ... into the nameplate rising
    at(1750, 'impact');
    /* 3. where the panes meet, the nameplate rises: the glass face, then the steel and brass letters, its halo
       swelling as a sheen crosses it */
    const LAND = 1750;
    play(w, [
      { transform: `${home} scale(.86)`, opacity: 0, easing: EASE },
      { transform: home, opacity: 1, offset: 0.12 },
      { transform: home, opacity: 1, offset: 0.78, easing: GLIDE },
      { transform: target ? 'none' : `${home} scale(.96)`, opacity: target ? 1 : 0 },
    ], { duration: FULL - 300 - LAND, delay: LAND });
    /* B2 · the logo draws itself, once: the wordmark sets in letter by letter (30 ms a letter, the settled kinetic-type
       stagger), steel then brass, rising out of the plate's face; then it stays still (the rail's plate never moves) */
    const letters = [...w.querySelectorAll<HTMLElement>('.b-lt')].filter(c => c.getClientRects().length);
    letters.forEach((c, i) => play(c, [{ opacity: 0, transform: 'translateY(.55em) scale(.9)' }, { opacity: 1, transform: 'none' }],
      { duration: 380, delay: LAND + 180 + i * 30, easing: EASE }));
    const brass = letters.findIndex(c => !!c.closest('.b-logo-q'));
    [0, Math.max(0, brass)].forEach(i => at(LAND + 180 + i * 30 + 230, 'tick'));   // the steel and brass letters set in (B3: 60% into their 380 ms rise, where they land)
    at(LAND + 900, 'sparkle');                                     // the sheen crossing the plate
    at(LAND + (FULL - 300 - LAND) * 0.78, 'whoosh');               // the plate flies home
    if (target) at(FULL - 300, 'select', { el: target });          // and seats on the rail
    play(w.querySelector('.b-plate-sheen'), [{ transform: 'translateX(-160%) skewX(-20deg)' }, { transform: 'translateX(420%) skewX(-20deg)' }],
      { duration: 900, delay: LAND + 650, easing: 'cubic-bezier(.55, 0, .3, 1)' });
    play(w.querySelector('.b-open-halo'), [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: .55, offset: 0.7 }, { opacity: 0 }],
      { duration: FULL - 300 - LAND, delay: LAND });
    /* 4. the plate flies home to the rail while the room clears onto the app */
    play(box.querySelector('.b-open-back'), [{ opacity: 1 }, { opacity: 1, offset: 0.78, easing: 'ease-in' }, { opacity: 0 }], { duration: FULL - 300 });
    timer = window.setTimeout(finish, FULL);
    return stop;
  }, [calmAtStart, mute]);

  return (
    <div ref={root} className="b-open" data-calm={calmAtStart || undefined} aria-hidden="true">
      <div className="b-open-back">
        <div className="b-open-floor"><i /></div>
        <i className="b-open-horizon" />
        <div className="b-open-panes">
          {STEPS.map((s, i) => <div key={s} className="b-open-pane">{ART[i]}<small>0{i + 1}</small><b>{s}</b></div>)}
        </div>
      </div>
      {/* the visible way out (Nov 28: every action has a back): any key, click or scroll already ends it; this says so.
          Not focusable, since the layer is hidden from screen readers and any key skips it anyway. */}
      <button type="button" className="b-open-skip" tabIndex={-1}>{mute && !calmAtStart ? <>Sound on <kbd>any key</kbd></> : <>Skip intro <kbd>any key</kbd></>}</button>
      {/* the nameplate itself, the same component the rail carries, so the banner that lands is the banner that stays */}
      <div ref={word} className="b-open-plate" data-rail={rail}>
        <i className="b-open-halo" />
        <Nameplate calm letters />
      </div>
    </div>
  );
}
