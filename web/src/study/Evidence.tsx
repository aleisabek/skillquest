import { Rich } from './StudyStage';
import type { Session } from './useSession';

const VERDICT = {
  right: { tone: 'ok', mark: '✓', text: 'Right' },
  assisted: { tone: 'warn', mark: '◐', text: 'Right, with a hint' },
  wrong: { tone: 'bad', mark: '✕', text: 'Not this time' },
} as const;

/* THE EVIDENCE DRAWER: what backs the verdict on this item. A column in the wide Watchfloor layout, a sheet over the
   bottom of the stage everywhere else. It is the one region allowed to scroll inside itself (long explanations).
   Order, top to bottom: the verdict, the right answer in words, why the pick was wrong, the explanation, item facts. */
export function Evidence({ session, onClose }: { session: Session; onClose: () => void }) {
  const { state: s, item } = session;
  const picked = item?.kind === 'quiz' && s.picked !== null ? item.options[s.picked] : undefined;
  const verdict = VERDICT[s.results[s.i] ?? 'right'];
  return (
    /* No display utility (grid, flex) on this root: the shell shows and hides the region, and a Tailwind utility
       would beat that rule. Layout goes on the inner wrappers. */
    <aside className="sq-evidence sq-panel" aria-label="Evidence">
      <div className="sq-evhead">
        <h2 className="sq-label m-0">Evidence</h2>
        <button className="sq-btn" data-kind="quiet" onClick={onClose} aria-label="Close evidence">✕</button>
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
          <p className="m-0 text-muted">Rate it honestly: <b className="text-text">Again</b> brings it back at the end of this session.</p>
        )}

        {item && (
          <dl className="sq-facts">
            <dt className="sq-label">Item</dt><dd className="font-mono">{item.id}</dd>
            <dt className="sq-label">History</dt><dd>Not connected in this preview</dd>
            <dt className="sq-label">Decay</dt><dd>Not connected in this preview</dd>
          </dl>
        )}
      </div>
    </aside>
  );
}
