/* B15 · DUAL REALITY inside the Black Box (DIRECTIONS-COMBINATION step 5; B7 #18). An opt-in trial (Look › Trials), off
   by default, and only ever seen while the Black Box trial is on too: it lives in the Black Box frame, nowhere else.
   One pilot, in one lesson: Linux › Permissions, at its first sealed mark ("The app runs as www-data … which set does
   Linux give it?"). There the frame splits into two terminals lined up line for line, "Normal user" on the left and
   "Root" on the right, running the same harmless commands on the scene's own file (config.yml, root:root, mode 600).
   The seal holds here too: until you predict, the line that answers the question (cat's result) is sealed on both
   sides and the outcome labels read "Sealed". Once you pick, both results show, the labels read "Denied" and
   "Allowed", and every line that differs between the two sides lights up, with a ≠ mark and a word for screen readers,
   so colour is never the only signal.
   A switch (role="switch") picks the active side: on a wide frame the other side dims; on a phone the panes stack and
   only the active one shows.
   The pair below is display data written for this trial alone. The lesson, its scene, the banks and the labs are
   untouched; more lessons would need more pairs authored (in the ledger).
   Motion: the split (the panes part from the middle) and the reveal (results fade up, the diff bars sweep in) move
   transform and opacity only, and Calm or reduced motion shows the finished state at once. Sound: none of its own; the
   step change and the pick already make theirs, and the switch gets the app's one click.
   Not copied: Codex's dual.webp (its pill toggle, its glowing active pane, its "status.txt / ready" lines, its
   outcome badges); the idea only. */
import { useLayoutEffect, useRef, useState } from 'react';
import type { Guide } from '../guide/lessons';
import { EASE_OUT, motionOn } from './sq-motion';
import { useTrialOn } from './BetaFx';

export const DUAL = 'dual';

interface Row { cmd: string; user: string; root: string; sealed?: boolean }
/** THE PILOT PAIR: one lesson, one sealed mark. Same file and users as the lesson's scene (PERM_EXAMPLE in scenes.js). */
const PAIR = {
  lesson: 'quiz:linux:Permissions',
  /** the scene step that asks "which set does Linux give it?" (checked against the scene: it must be an ask) */
  step: 3,
  rows: [
    { cmd: 'id -un', user: 'www-data', root: 'root' },
    { cmd: 'ls -l config.yml', user: '-rw------- 1 root root 412 config.yml', root: '-rw------- 1 root root 412 config.yml' },
    { cmd: 'cat config.yml', user: 'cat: config.yml: Permission denied', root: 'listen: 127.0.0.1:8080', sealed: true },
  ] as Row[],
  /** which of the three sets applies, said once the seal opens (the lesson's own rule: exactly one set, in order) */
  why: { user: 'not the owner, not in group root → others set ---', root: 'the owner → owner set rw- (read ✓)' },
};

/** true where the pilot shows: both trials on, this lesson, this step, and that step really is a prediction */
export function useDualHere(guide: Guide): boolean {
  const on = useTrialOn(DUAL);
  return on && guide.lesson?.id === PAIR.lesson && guide.step === PAIR.step && !!guide.scene?.steps[PAIR.step]?.ask;
}

type Side = 'user' | 'root';

export function DualReality({ guide }: { guide: Guide }) {
  const open = guide.picked !== undefined;
  const [active, setActive] = useState<Side>('user');
  const box = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(open);

  /* THE SPLIT: on arrival the two panes part from the middle (transform and opacity only) */
  useLayoutEffect(() => {
    if (!motionOn()) return;
    const panes = box.current?.querySelectorAll<HTMLElement>('.b-dual-pane');
    panes?.forEach((p, i) => p.animate([{ opacity: 0, transform: `translateX(${i ? -14 : 14}%) scaleX(.92)` }, { opacity: 1, transform: 'none' }],
      { duration: 320, easing: EASE_OUT, fill: 'backwards' }));
  }, []);
  /* THE REVEAL: when the seal opens, both results come up together and the diff bars sweep in */
  useLayoutEffect(() => {
    const was = wasOpen.current; wasOpen.current = open;
    if (was || !open || !motionOn()) return;
    box.current?.querySelectorAll<HTMLElement>('[data-was-sealed] .b-dual-out').forEach(e =>
      e.animate([{ opacity: 0, transform: 'translateY(.4em)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE_OUT, fill: 'backwards' }));
    box.current?.querySelectorAll<HTMLElement>('[data-was-sealed] .b-dual-bar, .b-dual-tag').forEach(e =>
      e.animate([{ opacity: 0, transform: e.matches('.b-dual-bar') ? 'scaleX(0)' : 'scale(.9)' }, { opacity: 1, transform: 'none' }],
        { duration: 280, delay: 120, easing: EASE_OUT, fill: 'backwards' }));
  }, [open]);

  const outcome = (s: Side) => (!open ? 'Sealed' : s === 'user' ? 'Denied' : 'Allowed');
  const pane = (s: Side) => {
    const prompt = s === 'user' ? '$' : '#';   /* short prompts: the frame is narrow, and `id -un` says who */
    const name = s === 'user' ? 'Normal user' : 'Root';
    const mark = !open ? 'sealed' : s === 'user' ? 'denied' : 'allowed';
    return (
      <section className="b-dual-pane" data-side={s} data-active={active === s || undefined} aria-label={`${name}: ${outcome(s)}`}>
        <header className="b-dual-head">
          <span className="b-dual-name">{name}</span>
          <span className="b-dual-tag" data-mark={mark}>{outcome(s)}</span>
        </header>
        {PAIR.rows.map((r, i) => {
          const hidden = !!r.sealed && !open;
          const differs = r.user !== r.root && !hidden;
          return (
            <div key={i} className="b-dual-row" data-differs={differs || undefined} data-was-sealed={r.sealed || undefined}>
              <span className="b-dual-cmd"><span className="b-dual-ps">{prompt}</span> {r.cmd}</span>
              <span className="b-dual-out">
                {differs && <><i className="b-dual-bar" aria-hidden="true" /><span className="b-dual-ne" aria-hidden="true">≠</span><span className="b-sr">differs: </span></>}
                {hidden ? <span className="b-dual-seal">▪▪▪ sealed until you predict</span> : r[s]}
              </span>
            </div>
          );
        })}
        <div className="b-dual-row b-dual-why" hidden={!open}>{PAIR.why[s]}</div>
      </section>
    );
  };

  return (
    <div ref={box} className="b-dual" data-action="practice" data-open={open || undefined}>
      <div className="b-dual-bar-top">
        <span className="b-sr">Same file, same commands, two users.</span>
        <button type="button" role="switch" aria-checked={active === 'root'} className="b-dual-switch"
          onClick={() => setActive(a => (a === 'user' ? 'root' : 'user'))}>
          <span className="b-sr">Active side: </span>
          <span data-on={active === 'user' || undefined} aria-hidden="true">Normal user</span>
          <i aria-hidden="true" />
          <span data-on={active === 'root' || undefined}>Root</span>
        </button>
      </div>
      <div className="b-dual-panes">
        {pane('user')}
        {pane('root')}
      </div>
    </div>
  );
}
