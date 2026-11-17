import { trailingRight, useMilestones } from '../motion/hooks';
import { pad } from '../shell/AppShell';
import type { Session } from './useSession';

/** The session as a progress bar: a count, then one segment per item. A segment's shape carries its state as well as its color (see .sq-segs in shell.css). */
function Progress({ session }: { session: Session }) {
  const { state: s } = session;
  const at = Math.min(s.i + 1, s.items.length);
  /* three or more right in a row: the strip's leading edge shimmers once per new right answer (motion.css) */
  const combo = trailingRight(s.results);
  const hot = useMilestones('study-combo', { combo: combo >= 3 ? combo : 0 }).has('combo');
  return (
    <div className="sq-progress" role="img"
      aria-label={`Item ${at} of ${s.items.length}. ${session.right} right, ${session.assisted} with a hint, ${session.wrong} missed.`}>
      <span className="sq-count"><b>{pad(at)}</b>/{pad(s.items.length)}</span>
      <div className="sq-segs" data-combo={hot || undefined}>
        {s.items.map((_, n) => <i key={n} data-state={s.results[n] ?? (n === s.i ? 'now' : 'todo')} />)}
      </div>
    </div>
  );
}

interface DockProps { session: Session; evidenceShown: boolean; onEvidence: () => void; onRestart: () => void;
  /** where this session was started from (Job prep, Review, Today): a finished session offers the way back */
  back?: { label: string; on: () => void } }

/* THE DOCK. Progress, then three slots that never move: [Why] | [secondary] [primary]. What a slot does changes with
   the state of the card, but its place on screen (and under the thumb) does not. Only the primary slot is filled with
   the accent color, so there is always exactly one obvious next step. */
export function Dock({ session, evidenceShown, onEvidence, onRestart, back }: DockProps) {
  /* the slot stays; its words say what it opens for this item: the reason for an answered question, a card's history */
  const it = session.item, rv = session.state.revealed;
  /* the three labels share one cell, so the slot is always as wide as the longest: changing words never moves the dock */
  const which = it?.kind === 'quiz' && rv ? 'why' : it?.kind === 'card' && rv ? 'card' : 'ev';
  const whyLabel = (
    <span className="sq-slotwords">
      {/* a narrow dock (sq-endword's own threshold) uses the short words, so the other two slots keep their room */}
      <span data-on={which === 'ev' || undefined}><span className="sq-endword">Evidence</span><span className="sq-shortword">Why</span></span>
      <span data-on={which === 'why' || undefined}>Why<span className="sq-endword"> this answer</span>?</span>
      <span data-on={which === 'card' || undefined}>Card<span className="sq-endword"> history</span></span>
    </span>
  );
  const { state: s, item, done, dispatch } = session;
  const card = item?.kind === 'card';

  /* data-key names the keyboard shortcut(s) a button answers to. A click shows the pressed look through CSS :active;
     a shortcut shows the same look through pressKey() (motion/motion.ts), which finds the button by this attribute. */
  let secondary = <button className="sq-btn" data-key="h" disabled={done || s.revealed || s.hinted} onClick={() => dispatch({ type: 'hint' })}>Hint <kbd>H</kbd></button>;
  let primary = <button className="sq-btn" data-kind="primary" onClick={onRestart}>New session</button>;
  /* finished, and started from another screen: the secondary slot (Hint, disabled by now) becomes the way back */
  if (done && back) secondary = <button className="sq-btn" onClick={back.on} title={`Back to ${back.label}`}>‹ {back.label}</button>;
  if (!done && card && !s.revealed) primary = <button className="sq-btn" data-kind="primary" data-key="space enter" onClick={() => dispatch({ type: 'flip' })}>Flip <kbd>Space</kbd></button>;
  if (!done && card && s.revealed) {
    secondary = <button className="sq-btn" data-key="1" onClick={() => dispatch({ type: 'rate', good: false })}>↺ Again <kbd>1</kbd></button>;
    primary = <button className="sq-btn" data-kind="primary" data-key="2" onClick={() => dispatch({ type: 'rate', good: true })}>✓ Got it <kbd>2</kbd></button>;
  }
  if (!done && !card && !s.revealed) primary = <button className="sq-btn" data-kind="primary" data-key="enter" disabled={s.picked === null} onClick={() => dispatch({ type: 'answer' })}>Answer <kbd>Enter</kbd></button>;
  if (!done && !card && s.revealed) primary = <button className="sq-btn" data-kind="primary" data-key="enter" onClick={() => dispatch({ type: 'next' })}>Next → <kbd>Enter</kbd></button>;

  return (
    <footer className="sq-dock sq-panel">
     {/* the row is an inner element so it can respond to the dock's own width (a container cannot query itself) */}
     <div className="sq-dockrow">
      <Progress session={session} />
      <div className="sq-actions">
        <button className="sq-btn" data-kind="quiet" aria-pressed={evidenceShown} onClick={onEvidence} title="Why, history and decay for this item (E)" aria-label={which === 'why' ? 'Why this answer?' : which === 'card' ? 'Card history' : 'Evidence'}>◧ {whyLabel}</button>
        {secondary}
        {primary}
      </div>
     </div>
    </footer>
  );
}
