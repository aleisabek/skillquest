/* BETA STUDY: the question card (left, leaning toward you from the left) and the evidence card (right, its mirror).
   The same session, the same recording and the same words as Stable's study screen (study/StudyStage.tsx,
   study/Evidence.tsx, study/Dock.tsx); only the layout and the glass are Beta's own. The evidence is always on the
   page here, so there is no drawer to open: on a phone it sits under the question. */
import { useEffect, useState } from 'react';
import type { DomainTag, StudyItem } from '../data/model';
import { plain } from '../data/model';
import { cardFacts, quizFacts } from '../engine/engine';
import { pad } from '../shell/AppShell';
import { STORAGE_KEY, useProgress } from '../state/store';
import { Rich } from '../study/StudyStage';
import { teachBack } from '../study/teachBack';
import type { Session } from '../study/useSession';

const opening = (h: Parameters<typeof plain>[0]) => plain(h).split(' ').slice(0, 4).join(' ') + ' …';
const MODES = {
  card: { label: 'Recall', says: 'Recall card: say the answer, then flip' },
  quiz: { label: 'Choice', says: 'Multiple choice: pick one option' },
} as const;
const DOMAIN: Record<DomainTag, string> = { RT: 'Red team', CL: 'Cloud security', CERT: 'Certification', OPS: 'Operations' };
function optionState(s: Session['state'], n: number, right: boolean): string {
  if (!s.revealed) return n === s.out ? 'out' : n === s.picked ? 'picked' : 'idle';
  return right ? 'right' : n === s.picked ? 'wrong' : 'rest';
}
const MARK: Record<string, string> = { picked: '●', right: '✓', wrong: '✕', out: '–' };
const SPOKEN: Record<string, string> = { right: 'Right answer.', wrong: 'Your pick. Wrong.', out: 'Ruled out by the hint.' };
const VERDICT = {
  right: { tone: 'ok', mark: '✓', text: 'Right' },
  assisted: { tone: 'due', mark: '◐', text: 'Right, with a hint' },
  wrong: { tone: 'bad', mark: '✕', text: 'Not this time' },
} as const;
const facts = (item: StudyItem) => (item.kind === 'card' ? cardFacts(item.id) : quizFacts(item.id));
const glyph = (tone?: 'ok' | 'warn') => (tone === 'warn' ? '◐' : tone === 'ok' ? '●' : '○');

function Head({ session }: { session: Session }) {
  const { state: s, item } = session;
  useProgress();
  if (!item) return <div className="b-head"><span className="b-kicker">Summary</span><span className="b-chip"><b>{s.items.length}</b> items</span></div>;
  const f = facts(item), mode = MODES[item.kind], retry = s.i >= s.first;
  return (
    <div className="b-head">
      <span className="b-chip" data-tone="signal" role="img" aria-label={mode.says} title={mode.says}>{mode.label}</span>
      <span className="b-chip">{item.track.tag}</span>
      <span className="b-small b-crumbs">{item.track.name} › L{item.level}{item.kind === 'card' && item.topic ? ` › ${item.topic}` : ''}</span>
      <span className="b-grow" />
      <span className="b-chip" data-tone={session.run >= 2 ? 'ok' : undefined} title="Right answers in a row in this session, without a hint. A count for this session only.">▲ run <b>{session.run}</b></span>
      <span className="b-chip" data-tone={f.tone === 'warn' ? 'due' : f.tone} title={`Saved: ${f.history}. ${f.decay}`}>{glyph(f.tone)} {f.state}</span>
      <span className="b-chip" data-tone={retry ? 'due' : undefined}>{retry && '↺ 2nd try '}<b>{pad(s.i + 1)}/{pad(s.items.length)}</b></span>
    </div>
  );
}

function Body({ item, session, shown }: { item: StudyItem; session: Session; shown: boolean }) {
  const { state: s, dispatch } = session;
  if (item.kind === 'card') {
    if (shown) return (
      <div className="b-col">
        <div className="b-anchor"><span className="b-kicker">Prompt</span><Rich html={item.front} title={plain(item.front)} /></div>
        <div className="b-face">
          <span className="b-kicker" data-tone="signal">Answer</span>
          <Rich html={item.back} className="b-q" />
          {teachBack(item) && (
            <div className="b-note"><span className="b-kicker">Your answer should include</span><ul className="b-hints">{teachBack(item)!.map(pt => <li key={pt}>{pt}</li>)}</ul></div>
          )}
        </div>
      </div>
    );
    return (
      <div className="b-col b-flip" onClick={() => dispatch({ type: 'flip' })}>
        <dl className="b-anchor b-anchor-row">
          <div><dt className="b-kicker">Domain</dt><dd>{DOMAIN[item.track.tag]}</dd></div>
          <div><dt className="b-kicker">Track</dt><dd>{item.track.name} · L{item.level}</dd></div>
          {item.topic && <div><dt className="b-kicker">Topic</dt><dd>{item.topic}</dd></div>}
        </dl>
        <span className="b-kicker" data-tone="signal">Recall</span>
        <Rich html={item.front} className="b-h1" />
        {s.hinted && <p className="b-hint">◐ Hint: {item.topic ? item.topic + '. ' : ''}It starts “{opening(item.back)}”</p>}
        <div className="b-face" data-hidden>
          <span className="b-kicker">Answer hidden</span>
          <span>Say it out loud, then flip.</span>
        </div>
      </div>
    );
  }
  return (
    <div className="b-col">
      <span className="b-kicker" data-tone="signal">Question</span>
      <Rich html={item.prompt} className="b-q" />
      <div className="b-opts" role="radiogroup" aria-label="Answer options">
        {item.options.map((o, n) => {
          const st = optionState(s, n, o.right);
          return (
            <button key={n} className="b-opt" role="radio" aria-checked={s.picked === n} aria-pressed={st === 'picked'} data-state={st}
              disabled={s.revealed || st === 'out'} onClick={() => dispatch({ type: 'pick', n })}>
              <i aria-hidden="true">{n + 1}</i>
              <span className="b-opt-text"><Rich html={o.html} /><span className="b-mark" aria-hidden="true">{MARK[st] ?? ''}</span></span>
              {SPOKEN[st] && <span className="b-sr">{SPOKEN[st]}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Summary({ session }: { session: Session }) {
  return (
    <div className="b-col">
      <span className="b-kicker" data-tone="signal">Debrief</span>
      <p className="b-h1">Session done</p>
      <div className="b-score">
        <div data-tone="ok"><b>{session.right}</b><span className="b-small">✓ right</span></div>
        <div data-tone="due"><b>{session.assisted}</b><span className="b-small">◐ with a hint</span></div>
        <div data-tone="bad"><b>{session.wrong}</b><span className="b-small">✕ missed</span></div>
      </div>
      <p className="b-small">Recorded in this app's own save (<code>{STORAGE_KEY}</code>). A right answer after a hint is practice only. The current app's progress is not touched.</p>
    </div>
  );
}

/* THE EVIDENCE CARD: the verdict, the right answer in words, why the pick was wrong, the explanation, then the saved
   facts. The facts are read from the saved progress, so they change the moment an answer is recorded. */
function Evidence({ session }: { session: Session }) {
  const { state: s, item } = session;
  useProgress();
  const f = item ? facts(item) : null;
  const outcome = session.outcome(s.i);
  const picked = item?.kind === 'quiz' && s.picked !== null ? item.options[s.picked] : undefined;
  const verdict = VERDICT[s.results[s.i] ?? 'right'];
  return (
    <aside className="b-glass b-col" data-z="near" data-lean="right" aria-label="Evidence" aria-live="polite">
      <span className="b-kicker">Evidence · Why</span>
      {!item && <p className="b-p">The session is finished.</p>}
      {item && !s.revealed && (
        <p className="b-p">{item.kind === 'quiz' ? 'Answer, or take a hint: the reason and this question’s history appear here.' : 'Flip the card, or take a hint: its history appears here.'}</p>
      )}
      {item?.kind === 'quiz' && s.revealed && (
        <>
          <p className="b-verdict" data-tone={verdict.tone}><span aria-hidden="true">{verdict.mark}</span>{verdict.text}</p>
          {outcome === 'practice' && <p className="b-small">Practice only: a right answer after a hint is not recorded, so this question comes back for an unaided try.</p>}
          {verdict.tone === 'bad' && (
            <div className="b-note" data-tone="ok"><span className="b-kicker">Right answer</span>{item.options.filter(o => o.right).map((o, n) => <Rich key={n} html={o.html} />)}</div>
          )}
          {picked && !picked.right && picked.why && (
            <div className="b-note" data-tone="bad"><span className="b-kicker">Why your pick was wrong</span><Rich html={picked.why} /></div>
          )}
          <div className="b-note"><span className="b-kicker">Explanation</span><Rich html={item.explain} /></div>
        </>
      )}
      {item?.kind === 'card' && s.revealed && (
        <p className="b-p">
          Rate it honestly: <b>Again</b> brings it back at the end of this session.
          {s.hinted && <> You used a hint, so <b>Got it</b> is practice only and is not recorded.</>}
          {!s.hinted && f?.practiceOnly && <> This card is not due yet, so the rating is practice only.</>}
        </p>
      )}
      {item && f && (
        <dl className="b-facts">
          <dt>Item</dt><dd><code>{item.id}</code></dd>
          <dt>Saved</dt><dd data-tone={f.tone === 'warn' ? 'due' : f.tone}>{glyph(f.tone)} {f.state}</dd>
          <dt>History</dt><dd>{f.history}</dd>
          <dt>Decay</dt><dd>{f.decay}</dd>
        </dl>
      )}
    </aside>
  );
}

/* THE FLIP: a recall card turns over. The front stays up while the card turns edge-on (a quarter turn), the back
   is put on at the edge, and the card finishes the turn showing it. Calm, and every choice question, just swap. */
const FLIP_OUT = 220, FLIP_IN = 380;
function useFlip(revealed: boolean, flips: boolean) {
  const [shown, setShown] = useState(revealed);
  const [phase, setPhase] = useState<'out' | 'in' | null>(null);
  useEffect(() => {
    if (revealed === shown) return;
    if (!flips || document.documentElement.dataset.motion === 'calm') { setShown(revealed); return; }
    setPhase('out');
    const a = setTimeout(() => { setShown(revealed); setPhase('in'); }, FLIP_OUT);
    const b = setTimeout(() => setPhase(null), FLIP_OUT + FLIP_IN);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [revealed]);   // eslint-disable-line react-hooks/exhaustive-deps
  return [shown, phase] as const;
}

/* one card per item (the key), so a new card always starts face up without turning */
function StudyCard({ session }: { session: Session }) {
  const { item, done, state: s } = session;
  const [shown, phase] = useFlip(s.revealed, item?.kind === 'card' && !done);
  return (
    <section className="b-glass b-col b-studycard" data-z="near" data-lean="left" data-flip={phase ?? undefined} aria-label="Study card">
      <Head session={session} />
      {done || !item ? <Summary session={session} /> : <Body item={item} session={session} shown={item.kind === 'card' ? shown : s.revealed} />}
    </section>
  );
}

export function BetaStudyStage({ session }: { session: Session }) {
  const { item, state: s } = session;
  return (
    <div className="b-study">
      <StudyCard key={`${item?.id ?? 'done'}:${s.i}`} session={session} />
      <Evidence session={session} />
    </div>
  );
}

interface DockProps { session: Session; onRestart: () => void; back?: { label: string; on: () => void } }
export function BetaStudyDock({ session, onRestart, back }: DockProps) {
  const { state: s, item, done, dispatch } = session;
  const card = item?.kind === 'card';
  const at = Math.min(s.i + 1, s.items.length);
  let secondary = <button className="b-btn" disabled={done || s.revealed || s.hinted} onClick={() => dispatch({ type: 'hint' })}>Hint <kbd>H</kbd></button>;
  let primary = <button className="b-btn" data-kind="main" onClick={onRestart}>New session</button>;
  if (done && back) secondary = <button className="b-btn" onClick={back.on} title={`Back to ${back.label}`}>‹ {back.label}</button>;
  if (!done && card && !s.revealed) primary = <button className="b-btn" data-kind="main" onClick={() => dispatch({ type: 'flip' })}>Flip <kbd>Space</kbd></button>;
  if (!done && card && s.revealed) {
    secondary = <button className="b-btn" data-tone="bad" onClick={() => dispatch({ type: 'rate', good: false })}>↺ Again <kbd>1</kbd></button>;
    primary = <button className="b-btn" data-kind="main" onClick={() => dispatch({ type: 'rate', good: true })}>✓ Got it <kbd>2</kbd></button>;
  }
  if (!done && !card && !s.revealed) primary = <button className="b-btn" data-kind="main" disabled={s.picked === null} onClick={() => dispatch({ type: 'answer' })}>Answer <kbd>Enter</kbd></button>;
  if (!done && !card && s.revealed) primary = <button className="b-btn" data-kind="main" onClick={() => dispatch({ type: 'next' })}>Next → <kbd>Enter</kbd></button>;
  return (
    <>
      <span className="b-count" role="img" aria-label={`Item ${at} of ${s.items.length}. ${session.right} right, ${session.assisted} with a hint, ${session.wrong} missed.`}>
        <b>{pad(at)}</b>/{pad(s.items.length)}
      </span>
      <div className="b-progress b-grow" aria-hidden="true">
        {s.items.map((_, n) => <i key={n} data-r={s.results[n]} data-now={(!s.results[n] && n === s.i) || undefined} />)}
      </div>
      {secondary}
      {primary}
    </>
  );
}
