import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/* BETA'S OPENING (Nov 27). Beta's own, in its glass-room style; Stable keeps its scan-beam opening (motion/Opening.tsx).
   The glass floor lights from the horizon, four glass panes rise off it, one per step of the daily loop (Learn,
   Practice, Apply, Review), they slide together into one slab, the slab reads SKILLQUEST, a brass glint crosses it,
   and the word flies into the rail and lands exactly on the rail's own logo (measured live, in its font, size and
   spacing), which then takes over. With the rail hidden (phones) the word just settles back into the room.

   It never stands between you and studying: it ignores the pointer, and any key, click, touch or scroll ends it at
   once (the input still reaches the app). Calm (Beta's Motion setting or the system's reduced motion) gets the word
   and a quick fade, nothing moving. It plays when Beta opens and again from Look and settings: Replay intro. */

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

/** the rail's logo text showing right now ("SkillQuest" in the wide rail, "SQ" in the narrow one), if any */
function logo(): HTMLElement | null {
  for (const sel of ['.b-logo-full', '.b-logo-short']) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el && el.getClientRects().length && el.getBoundingClientRect().width > 0) return el;
  }
  return null;
}

export function BetaOpening({ calm }: { calm: boolean }) {
  const [run, setRun] = useState(1);   // 0: not playing; any other number is one showing (a new number restarts it)
  useEffect(() => {
    const again = () => setRun(n => n + 1);
    window.addEventListener(REPLAY_OPENING, again);
    return () => window.removeEventListener(REPLAY_OPENING, again);
  }, []);
  return run ? <Show key={run} calm={calm} onDone={() => setRun(0)} /> : null;
}

function Show({ calm, onDone }: { calm: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null), word = useRef<HTMLSpanElement>(null);
  const [text, setText] = useState('SKILLQUEST');
  const calmAtStart = useRef(calm).current;   // a change of setting mid-play does not restart it
  const done = useRef(onDone); done.current = onDone;

  /* before the first paint: the word takes the logo's own text, so the handover at the end is the same letters */
  useLayoutEffect(() => {
    const el = logo();
    if (el?.textContent) setText(getComputedStyle(el).textTransform === 'uppercase' ? el.textContent.toUpperCase() : el.textContent);
  }, []);

  useEffect(() => {
    const box = root.current, w = word.current;
    if (!box || !w) return;
    const anims: Animation[] = [];
    const play = (el: Element | null, frames: Keyframe[], o: KeyframeAnimationOptions) => { if (el) anims.push(el.animate(frames, { fill: 'both', ...o })); };
    const target = logo();
    const W = innerWidth, H = innerHeight;
    let ended = false, timer = 0;

    /* the word sits on the logo's exact box, in its exact type; it starts large in the middle of the room */
    const big = Math.max(26, Math.min(W * 0.06, 64));
    if (target) {
      const r = target.getBoundingClientRect(), cs = getComputedStyle(target);
      Object.assign(w.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
        font: cs.font, letterSpacing: cs.letterSpacing, lineHeight: `${r.height}px`, color: cs.color });
      target.style.visibility = 'hidden';
    } else {
      Object.assign(w.style, { left: '0px', top: '0px', width: 'max-content' });   // no logo showing (phones): it settles in the middle
    }
    const r = w.getBoundingClientRect();
    const scale = Math.max(1, Math.min(Math.max(W * 0.5, Math.min(W - 96, 360)) / r.width, (big * 1.1) / r.height, 6));
    /* the four panes fit side by side at any width */
    const pane = Math.min(140, (W - 48) / 4 - 10);
    box.style.setProperty('--panew', `${pane}px`);
    const dx = W / 2 - (r.left + r.width / 2), dy = H / 2 - (r.top + r.height / 2);
    const home = `translate(${dx}px, ${dy}px) scale(${scale})`;
    box.style.setProperty('--slabw', `${Math.min(W - 32, r.width * scale + 96)}px`);
    box.style.setProperty('--slabh', `${r.height * scale + 64}px`);

    /* stop: undo everything this run did (also the cleanup, so React's dev double-start leaves nothing behind);
       finish: stop, then tell the parent it is over */
    const stop = () => {
      ended = true;
      clearTimeout(timer);
      removeEventListener('keydown', skip, true); removeEventListener('pointerdown', skip, true); removeEventListener('wheel', skip, true);
      anims.forEach(a => a.cancel());
      if (target) target.style.visibility = '';
    };
    const finish = () => { if (ended) return; stop(); done.current(); };
    /* any input ends it: a short fade, and the input still reaches the app (nothing is prevented) */
    let skipping = false;
    const skip = () => {
      if (ended || skipping) return;
      skipping = true;
      anims.forEach(a => a.pause());
      box.animate([{ opacity: getComputedStyle(box).opacity }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      /* a timer, not the fade's promise: a page in the background does not run its animations, but it must still end */
      clearTimeout(timer); timer = window.setTimeout(finish, 170);
    };
    addEventListener('keydown', skip, true); addEventListener('pointerdown', skip, true); addEventListener('wheel', skip, { capture: true, passive: true });

    if (calmAtStart) {
      play(w, [{ transform: home }, { transform: home }], { duration: 1 });
      play(box, [{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: CALM, easing: 'ease-out' });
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
    });
    play(box.querySelector('.b-open-slab'), [
      { opacity: 0, transform: 'scale(.9)', easing: EASE }, { opacity: 1, transform: 'scale(1)', offset: 0.2 },
      { opacity: 1, transform: 'scale(1)', offset: 0.75, easing: 'ease-in' }, { opacity: 0, transform: 'scale(1.03)' },
    ], { duration: 1900, delay: 1750 });
    /* 3. the word resolves letter by letter on the slab, and a brass glint crosses it */
    w.querySelectorAll('i').forEach((c, i, all) => play(c, [{ opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0)' }],
      { duration: 380, delay: 1950 + i * (420 / all.length), easing: 'ease-out' }));
    play(box.querySelector('.b-open-glint'), [{ transform: 'translateX(-120%) skewX(-18deg)' }, { transform: 'translateX(220%) skewX(-18deg)' }], { duration: 700, delay: 2500, easing: 'ease-in-out' });
    /* 4. the word flies home to the logo while the room clears onto the app */
    /* (each move carries its own easing: an easing on the whole animation would bend the holds too) */
    play(w, [{ transform: home }, { transform: home, offset: 0.8, easing: GLIDE }, { transform: target ? 'none' : `${home} scale(.96)`, opacity: target ? 1 : 0 }],
      { duration: FULL - 300 });
    play(box.querySelector('.b-open-back'), [{ opacity: 1 }, { opacity: 1, offset: 0.78, easing: 'ease-in' }, { opacity: 0 }], { duration: FULL - 300 });
    timer = window.setTimeout(finish, FULL);
    return stop;
  }, [calmAtStart]);

  return (
    <div ref={root} className="b-open" data-calm={calmAtStart || undefined} aria-hidden="true">
      <div className="b-open-back">
        <div className="b-open-floor"><i /></div>
        <i className="b-open-horizon" />
        <div className="b-open-panes">
          {STEPS.map((s, i) => <div key={s} className="b-open-pane">{ART[i]}<small>0{i + 1}</small><b>{s}</b></div>)}
        </div>
        <div className="b-open-slab"><i className="b-open-glint" /></div>
      </div>
      {/* the visible way out (Nov 28: every action has a back): any key, click or scroll already ends it; this says so.
          Not focusable, since the layer is hidden from screen readers and any key skips it anyway. */}
      <button type="button" className="b-open-skip" tabIndex={-1}>Skip intro <kbd>any key</kbd></button>
      {/* the second half (QUEST, or the Q of SQ) in the accent, as on the nameplate it lands on */}
      <span ref={word} className="b-open-word">{[...text].map((c, i) => <i key={i} data-q={i >= Math.floor(text.length / 2) || undefined}>{c}</i>)}</span>
    </div>
  );
}
