import { useRef, type PointerEvent as RPointerEvent } from 'react';
import { engine } from '../engine/engine';
import { useProgress } from '../state/store';

/* BETA'S NAMEPLATE (Nov 27, Alei: "high quality, not a plain tab stuck on there: lighting, shadows, movement and a
   gloss that follows the theme"). A small machined plate at the top of the rail:
   - a bevelled rim in the theme's accent, lit by a light that slowly travels round it;
   - a dark glass face with a gloss band across its top half and a soft shadow on the rail under it;
   - SKILL in steel and QUEST in the accent, in Tektur (its cut corners are the rail's own cut corners);
   - under the word, today's loop as four segments that fill as Learn, Practice, Apply and Review are done;
   - under a mouse it tilts toward the pointer and the gloss follows it; now and then a sheen crosses it.
   Calm keeps all of it still. The rail's logo classes (.b-logo-full / .b-logo-short) stay, so the intro still lands
   its word exactly on this one. */

/** steps of today's loop done (0-4), from today's plan; 0 before the plan is made */
function loopDone(): number {
  const S = engine.getState() as { plan?: { day?: string } };
  if (S.plan?.day !== engine.dayStr()) return 0;
  const st = engine.todaySteps();
  return [st.learn, st.practiced, st.applied, st.reviewed].filter(Boolean).length;
}

/** a word as one box per letter (B2: the intro sets the wordmark in letter by letter); the plate is aria-hidden */
const lt = (w: string, on?: boolean) => on ? [...w].map((c, i) => <i key={i} className="b-lt">{c}</i>) : w;

export function Nameplate({ calm, letters }: { calm: boolean; letters?: boolean }) {
  useProgress();   // re-render when progress is saved, so the loop line stays current on every page
  const done = loopDone();
  const plate = useRef<HTMLDivElement>(null);   // the pointer's place goes on the plate: the body and its shadow both read it
  /* the tilt and the gloss follow the pointer over the plate (a mouse only); leaving it settles back */
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const el = plate.current;
    if (calm || !el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--px', (x * 2 - 1).toFixed(3));
    el.style.setProperty('--py', (y * 2 - 1).toFixed(3));
    el.style.setProperty('--sx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--sy', `${(y * 100).toFixed(1)}%`);
  };
  const leave = () => {
    const el = plate.current; if (!el) return;
    ['--px', '--py', '--sx', '--sy'].forEach(p => el.style.removeProperty(p));
  };
  const says = done === 4 ? 'today’s loop done' : `today’s loop: ${done} of 4 steps done`;
  return (
    <div ref={plate} className="b-plate" data-done={done} data-full={done === 4 || undefined} role="img" aria-label={`SkillQuest · ${says}`}
      onPointerMove={move} onPointerLeave={leave}>
      <i className="b-plate-shadow" aria-hidden="true" />
      <div className="b-plate-body" aria-hidden="true">
        <i className="b-plate-rim" />
        <i className="b-plate-face" />
        <i className="b-plate-gloss" />
        <i className="b-plate-spec" />
        <i className="b-plate-sheen" />
        <span className="b-logo" data-letters={letters || undefined}>
          <span className="b-logo-full"><span className="b-logo-s">{lt('SKILL', letters)}</span><span className="b-logo-q">{lt('QUEST', letters)}</span></span>
          <span className="b-logo-short"><span className="b-logo-s">{lt('S', letters)}</span><span className="b-logo-q">{lt('Q', letters)}</span></span>
        </span>
        <span className="b-plate-loop">{[0, 1, 2, 3].map(i => <i key={i} data-on={i < done || undefined} />)}</span>
      </div>
    </div>
  );
}
