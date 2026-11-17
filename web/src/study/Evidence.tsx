import { useEffect, useRef, type RefObject } from 'react';
import { cardFacts, quizFacts } from '../engine/engine';
import { useProgress } from '../state/store';
import { Rich } from './StudyStage';
import type { Session } from './useSession';

const VERDICT = {
  right: { tone: 'ok', mark: '✓', text: 'Right' },
  assisted: { tone: 'warn', mark: '◐', text: 'Right, with a hint' },
  wrong: { tone: 'bad', mark: '✕', text: 'Not this time' },
} as const;

/* THE EVIDENCE DRAWER: what backs the verdict on this item. A column beside the stage from 900px (both layouts), a
   sheet over the bottom of the stage under that. It is the one region allowed to scroll inside itself (long explanations).
   Order, top to bottom: the verdict, the right answer in words, why the pick was wrong, the explanation, item facts.
   The facts (Saved, History, Decay) are read from the saved progress, so they change the moment an answer is recorded. */
export function Evidence({ session, shown, onOpen, onClose, opener }: { session: Session; shown: boolean; onOpen: () => void; onClose: () => void; opener?: RefObject<HTMLElement | null> }) {
  const { state: s, item } = session;
  /* FOCUS: opened by the learner (opener set), the focus moves to Close; on closing, if it would fall to the page
     body (Close is gone), it goes back to whatever opened it, or to the dock's main button when that is gone too. */
  const closeBtn = useRef<HTMLButtonElement>(null), wasShown = useRef(shown);
  useEffect(() => {
    if (shown && !wasShown.current && opener?.current) closeBtn.current?.focus();
    if (!shown && wasShown.current) {
      const a = document.activeElement;
      if (!a || a === document.body) {
        const back = opener?.current?.isConnected ? opener.current : document.querySelector<HTMLElement>('.sq-dock [data-kind="primary"]');
        back?.focus();
      }
      if (opener) opener.current = null;
    }
    wasShown.current = shown;
  }, [shown, opener]);
  useProgress();   // re-read the facts whenever the saved progress changes
  const facts = !item ? null : item.kind === 'card' ? cardFacts(item.id) : quizFacts(item.id);
  const outcome = session.outcome(s.i);
  const picked = item?.kind === 'quiz' && s.picked !== null ? item.options[s.picked] : undefined;
  const verdict = VERDICT[s.results[s.i] ?? 'right'];
  /* the RESERVED rail while the item is untouched (or after ✕): it keeps its place, says what will appear, and opens on demand */
  if (!shown) return (
    <aside className="sq-evidence sq-panel" aria-label="Evidence" data-idle>
      <div className="sq-evhead"><h2 className="sq-label m-0">Evidence</h2></div>
      <div className="sq-evbody">
        <p className="m-0 text-muted">{!item ? 'The session is finished.' : item.kind === 'quiz'
          ? 'Answer, or take a hint: the reason and this question’s history appear here.'
          : 'Flip the card, or take a hint: its history appears here.'}</p>
        {item && <button className="sq-btn" data-kind="quiet" onClick={onOpen}>{item.kind === 'card' ? 'Card history' : 'Show evidence'} <kbd>E</kbd></button>}
      </div>
    </aside>
  );
  return (
    /* No display utility (grid, flex) on this root: the shell shows and hides the region, and a Tailwind utility
       would beat that rule. Layout goes on the inner wrappers. */
    <aside className="sq-evidence sq-panel" aria-label="Evidence">
      <div className="sq-evhead">
        <h2 className="sq-label m-0">Evidence</h2>
        <button ref={closeBtn} className="sq-btn" data-kind="quiet" onClick={onClose} aria-label="Close evidence">✕</button>
      </div>
      <div className="sq-evbody">
        {!item && <p className="m-0 text-muted">The session is finished.</p>}

        {item && !s.revealed && (
          <p className="m-0 text-muted">
            {item.kind === 'quiz' ? 'Pick an answer first. The reason appears here once you answer.' : 'Flip the card to check yourself.'}
          </p>
        )}

        {item?.kind === 'quiz' && s.revealed && (
          <>
            <p className="sq-verdict m-0" data-tone={verdict.tone}>
              <span className="sq-mark" aria-hidden="true">{verdict.mark}</span>{verdict.text}
            </p>
            {outcome === 'practice' && (
              <p className="m-0 text-muted">Practice only: a right answer after a hint is not recorded, so this question comes back for an unaided try.</p>
            )}
            {/* stated in words: as a sheet, this drawer can cover the options behind it */}
            {verdict.tone === 'bad' && (
              <div className="sq-note" data-tone="ok">
                <span className="sq-label">Right answer</span>
                {item.options.filter(o => o.right).map((o, n) => <Rich key={n} html={o.html} />)}
              </div>
            )}
            {picked && !picked.right && picked.why && (
              <div className="sq-note" data-tone="bad">
                <span className="sq-label">Why your pick was wrong</span>
                <Rich html={picked.why} />
              </div>
            )}
            <div className="sq-note">
              <span className="sq-label">Explanation</span>
              <Rich html={item.explain} />
            </div>
          </>
        )}

        {item?.kind === 'card' && s.revealed && (
          <p className="m-0 text-muted">
            Rate it honestly: <b className="text-text">Again</b> brings it back at the end of this session.
            {s.hinted && <> You used a hint, so <b className="text-text">Got it</b> is practice only and is not recorded.</>}
            {!s.hinted && facts?.practiceOnly && <> This card is not due yet, so the rating is practice only.</>}
          </p>
        )}

        {item && facts && (
          <dl className="sq-facts">
            <dt className="sq-label">Item</dt><dd className="font-mono">{item.id}</dd>
            <dt className="sq-label">Saved</dt><dd data-tone={facts.tone}>{facts.tone === 'warn' ? '◐ ' : facts.tone === 'ok' ? '● ' : '○ '}{facts.state}</dd>
            <dt className="sq-label">History</dt><dd>{facts.history}</dd>
            <dt className="sq-label">Decay</dt><dd>{facts.decay}</dd>
          </dl>
        )}
      </div>
    </aside>
  );
}
