/* B15 · DUAL REALITY inside the Black Box (DIRECTIONS-COMBINATION step 5; B7 #18). An opt-in trial (Look › Trials), off
   by default. It lives in the Black Box frame (the default on this lesson since Nov 30), nowhere else.
   One pilot, in one lesson: Linux › Permissions, at its first sealed mark ("The app runs as www-data … which set does
   Linux give it?"). There the frame splits into two terminals lined up line for line, "Normal user" on the left and
   "Root" on the right, running the same harmless commands on the scene's own file (config.yml, root:root, mode 600).
   The seal holds here too: until you predict, the line that answers the question (cat's result) is sealed on both
   sides and the outcome labels read "Sealed". Once you pick, both results show, the labels read "Denied" and
   "Allowed", and every line that differs between the two sides lights up, with a ≠ mark and a word for screen readers,
   so colour is never the only signal.
   (The Nov 30 redesign below replaced the two full terminals and their switch with one comparison table.)
   The pair below is display data written for this trial alone. The lesson, its scene, the banks and the labs are
   untouched; more lessons would need more pairs authored (in the ledger).
   Motion: the split (the panes part from the middle) and the reveal (results fade up, the diff bars sweep in) move
   transform and opacity only, and Calm or reduced motion shows the finished state at once. Sound: none of its own; the
   step change and the pick already make theirs, and the switch gets the app's one click.
   Not copied: Codex's dual.webp (its pill toggle, its glowing active pane, its "status.txt / ready" lines, its
   outcome badges); the idea only. */
import { useLayoutEffect, useRef } from 'react';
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


/* NOV 30 REDESIGN (Alei: "don't overwhelm the reader; make it clear where to start and where to look, without repeating
   the same text"). One comparison, not two terminals:
     · each command is written once, in its own column;
     · a line that is the same for both users is written once, across both sides, marked "same for both";
     · only a line that differs splits in two, with a ≠ beside its command;
     · step 1 shows the normal user alone, and one "Start here" mark sits on the sealed line the question asks about;
     · step 2 (after the pick) opens the Root column beside it, and each side's verdict and reason come with it.
   No switch: there is one thing to read at a time. On a narrow frame the command sits above its result(s). */
export function DualReality({ guide }: { guide: Guide }) {
  const open = guide.picked !== undefined;
  const box = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(open);

  /* step 2 arrives: the Root column and the ≠ marks come in (transform and opacity only; Calm shows them at once) */
  useLayoutEffect(() => {
    const was = wasOpen.current; wasOpen.current = open;
    if (was || !open || !motionOn()) return;
    box.current?.querySelectorAll<HTMLElement>('[data-side="root"], .b-dual-ne, .b-dual-verdict').forEach((e, i) =>
      e.animate([{ opacity: 0, transform: 'translateX(.6em)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: Math.min(i, 6) * 40, easing: EASE_OUT, fill: 'backwards' }));
  }, [open]);

  const sealedRow = PAIR.rows.findIndex(r => r.sealed);
  return (
    <div ref={box} className="b-dual" data-action="practice" data-open={open || undefined}>
      <p className="b-dual-lead" aria-live="polite">
        <span className="b-dual-step" aria-hidden="true">{open ? '2' : '1'}</span>
        {open
          ? <span><b>The consequence:</b> the others set applies to www-data, so its <code>cat</code> is denied. Same file, same commands as root; only the lines marked ≠ differ.</span>
          : <span><b>Start here:</b> the app runs as <b>www-data</b>, a normal user. <b>Which permission set applies to www-data?</b> What <code>cat</code> shows, and Root, open after you answer.</span>}
      </p>
      <div className="b-dual-table" role="table" aria-label="The same commands, run as a normal user and as root">
        <div className="b-dual-tr b-dual-thead" role="row">
          <span role="columnheader" className="b-dual-th">Command</span>
          <span role="columnheader" className="b-dual-th" data-side="user">Normal user{open && <span className="b-dual-tag" data-mark="denied">Denied</span>}</span>
          {open && <span role="columnheader" className="b-dual-th" data-side="root">Root<span className="b-dual-tag" data-mark="allowed">Allowed</span></span>}
        </div>
        {PAIR.rows.map((r, i) => {
          const hidden = !!r.sealed && !open;
          const same = r.user === r.root;
          const differs = open && !same;
          return (
            <div key={i} className="b-dual-tr" role="row" data-same={(same && open) || undefined} data-differs={differs || undefined}>
              <span role="rowheader" className="b-dual-cmd">
                {differs ? <span className="b-dual-ne" aria-hidden="true">≠</span> : <span className="b-dual-ne" aria-hidden="true" />}
                <span className="b-dual-ps">$</span> {r.cmd}{differs && <span className="b-sr"> (differs)</span>}
              </span>
              {same && open
                ? <span role="cell" className="b-dual-td b-dual-both">{r.user} <small>same for both</small></span>
                : <>
                    <span role="cell" className="b-dual-td" data-side="user" data-start={(i === sealedRow && !open) || undefined} data-was-sealed={r.sealed || undefined}>
                      {hidden ? <><span className="b-dual-here">Start here</span><span className="b-dual-seal">▪▪▪ sealed until you predict</span></> : r.user}
                    </span>
                    {open && <span role="cell" className="b-dual-td" data-side="root" data-was-sealed={r.sealed || undefined}>{r.root}</span>}
                  </>}
            </div>
          );
        })}
      </div>
      {open && (
        <dl className="b-dual-verdict">
          <div data-side="user"><dt>Normal user</dt><dd>{PAIR.why.user}</dd></div>
          <div data-side="root"><dt>Root</dt><dd>{PAIR.why.root}</dd></div>
        </dl>
      )}
    </div>
  );
}
