/* BETA STUDY (approved take 2, 2026-11-26: Alei's note merged with Codex's round-140 feedback): the question is the
   one big deep-glass slab on the glass floor. Evidence waits as a slim glass tab behind the question's right edge and
   swings out on its hinge, as a smaller card, once it has something to say (after Answer or Flip, or when you open
   the tab yourself). The verdict sits under the answers; the explanation catches a short sweep of light and stays
   underlined. The same session, recording and words as Stable's study screen; only the layout and glass are Beta's. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Floor } from './BetaToday';
import { useAnswerFx, useStudyFx } from './BetaFx';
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
  const opts = useRef<HTMLDivElement>(null);
  useAnswerFx(opts, `${s.i}:${item.id}`, item.kind !== 'card' && s.revealed ? (s.results[s.i] ?? 'right') : null);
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
  const verdict = s.revealed ? VERDICT[s.results[s.i] ?? 'right'] : null;
  const answer = item.options.filter(o => o.right).map(o => plain(o.html)).join(' / ');
  return (
    <div className="b-col">
      <span className="b-kicker" data-tone="signal">Question</span>
      <Rich html={item.prompt} className="b-q" />
      <div ref={opts} className="b-opts" role="radiogroup" aria-label="Answer options">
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
      {verdict && (
        <p className="b-verdict b-verdictline" data-tone={verdict.tone}>
          <span aria-hidden="true">{verdict.mark}</span><span>{verdict.tone === 'bad' ? `${verdict.text}. Right answer: ${answer}` : `${verdict.text}: ${answer}`}</span>
        </p>
      )}
    </div>
  );
}

/* B5 · B17 a diagnostic at the end, not a score screen: one line that reads the three counts as a verdict (the
   session's own numbers, nothing new is worked out), then one next action. The recommendation itself is Today's (its
   one next step, today/loop.ts); it is only made while Today is open, so the debrief hands you there rather than
   working out a second one that could disagree. */
function diagnose({ right, assisted, wrong, state }: Session): string {
  const total = right + assisted + wrong;
  /* B6 · §10.8 an empty state says what is empty, not "done" */
  if (!state.items.length) return 'This track has nothing to study yet. Pick another track at the top.';
  if (!total) return 'Nothing was answered this time.';
  if (!assisted && !wrong) return `All ${total} unaided. This set is holding.`;
  if (wrong >= right + assisted) return `${wrong} of ${total} missed. This set needs another pass before it moves on.`;
  return [wrong && `${wrong} missed`, assisted && `${assisted} needed a hint`].filter(Boolean).join(' and ') + `, out of ${total}. Those are the ones to look at again.`;
}
function Summary({ session, onToday }: { session: Session; onToday?: () => void }) {
  return (
    <div className="b-col b-debrief">
      <span className="b-kicker" data-tone="signal">Debrief</span>
      <p className="b-h1">Session done</p>
      <p className="b-diagnosis">{diagnose(session)}</p>
      <div className="b-score">
        <div data-tone="ok"><b>{session.right}</b><span className="b-small">✓ right</span></div>
        <div data-tone="due"><b>{session.assisted}</b><span className="b-small">◐ with a hint</span></div>
        <div data-tone="bad"><b>{session.wrong}</b><span className="b-small">✕ missed</span></div>
      </div>
      {onToday && (
        <div className="b-nextact">
          <span className="b-kicker">Next</span>
          <button type="button" className="b-btn" onClick={onToday}>See your next step on Today →</button>
        </div>
      )}
      <p className="b-small">Recorded in this app's own save (<code>{STORAGE_KEY}</code>). A right answer after a hint is practice only. The current app's progress is not touched.</p>
    </div>
  );
}

/* THE EVIDENCE CARD: the verdict, the right answer in words, why the pick was wrong, the explanation, then the saved
   facts. The facts are read from the saved progress, so they change the moment an answer is recorded. */
/* where the light lands on submit (beta.css, "the reason catches a short sweep"): a marked deciding phrase, else the
   whole explanation if it is short, else the note's edge */
const SHORT_EXPLAIN = 140;   // characters of plain text
function lightFor(html: string): 'phrase' | 'whole' | 'margin' {
  if (/<(b|strong)\b/i.test(html)) return 'phrase';
  return html.replace(/<[^>]*>/g, '').trim().length <= SHORT_EXPLAIN ? 'whole' : 'margin';
}
const visible = (el: HTMLElement) => el.getClientRects().length > 0;   // false under display: none (the phone hides the pins)
function Evidence({ session, open, onOpen, onClose }: { session: Session; open: boolean; onOpen: () => void; onClose: () => void }) {
  const { state: s, item } = session;
  useProgress();
  const f = item ? facts(item) : null;
  const outcome = session.outcome(s.i);
  const picked = item?.kind === 'quiz' && s.picked !== null ? item.options[s.picked] : undefined;
  /* FOCUS: the sliver hides once the door opens, so opening from it hands focus to the pins (on a phone, where there are
     no pins, to the evidence itself). Closing from inside on a phone hands it back to the Evidence bar. Answer and Flip
     open the door without touching focus, so it stays in the dock. */
  const root = useRef<HTMLDivElement>(null);
  const openFromTab = () => {
    onOpen();
    requestAnimationFrame(() => {
      const r = root.current, pins = r?.querySelector<HTMLElement>('.b-hinges');
      (pins && visible(pins) ? pins : r?.querySelector<HTMLElement>('.b-evbody'))?.focus({ preventScroll: true });
    });
  };
  const close = () => {
    const r = root.current, inside = !!r?.contains(document.activeElement), pins = r?.querySelector<HTMLElement>('.b-hinges');
    onClose();
    if (inside && !(pins && visible(pins))) requestAnimationFrame(() => r?.querySelector<HTMLElement>('.b-evtab')?.focus({ preventScroll: true }));
  };
  return (
    /* THE DOOR: the frame (b-evhinge) stays still and holds the pins; the card inside turns on the hinge line, from
       edge-on (closed: the slim sliver beside the question) to facing you. Only transforms move, so it runs smooth. */
    <div ref={root} className="b-evhinge" data-open={open || undefined}>
      {/* the hinge: two brass-capped pins across the gap that hold Evidence to the question; press them (or E) to swing it */}
      <button className="b-hinges" aria-expanded={open} aria-controls="b-evbody" onClick={open ? close : onOpen}
        title={open ? 'Fold the evidence away (E)' : 'Open the evidence (E)'}>
        <i /><i /><span className="b-sr">{open ? 'Fold the evidence away' : 'Open the evidence'}</span>
      </button>
      {/* closed: the word on the sliver; it does not turn with the door, so it stays readable */}
      <button className="b-evtab" aria-expanded={open} aria-controls="b-evbody" onClick={openFromTab} tabIndex={open ? -1 : 0} aria-hidden={open || undefined}
        title="Open the evidence (E)">
        <span>Evidence</span>
      </button>
    <div className="b-evdoor">
    <aside className="b-glass b-col b-evidence" data-z="near" data-lean="right" data-open={open || undefined} aria-label="Evidence" aria-live="polite" inert={!open}>
      <div className="b-evbody b-col" id="b-evbody" tabIndex={-1}>
      <i className="b-glint" aria-hidden="true" />
      <span className="b-kicker">Evidence · Why</span>
      {!item && <p className="b-p">The session is finished.</p>}
      {item && !s.revealed && (
        <p className="b-p">{item.kind === 'quiz' ? 'Answer, or take a hint: the reason and this question’s history appear here.' : 'Flip the card, or take a hint: its history appears here.'}</p>
      )}
      {item?.kind === 'quiz' && s.revealed && (
        <>
          {outcome === 'practice' && <p className="b-small">Practice only: a right answer after a hint is not recorded, so this question comes back for an unaided try.</p>}
          {picked && !picked.right && picked.why && (
            <div className="b-note" data-tone="bad"><span className="b-kicker">Why your pick was wrong</span><Rich html={picked.why} /></div>
          )}
          <div className="b-note b-decide" data-light={lightFor(item.explain)}><span className="b-kicker">Explanation</span><Rich html={item.explain} className="b-decide-text" /></div>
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
      </div>
    </aside>
    </div>
    </div>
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
function StudyCard({ session, onToday }: { session: Session; onToday?: () => void }) {
  const { item, done, state: s } = session;
  const [shown, phase] = useFlip(s.revealed, item?.kind === 'card' && !done);
  return (
    <section className="b-glass b-col b-studycard" data-z="near" data-lean="left" data-flip={phase ?? undefined} aria-label="Study card">
      <Head session={session} />
      {done || !item ? <Summary session={session} onToday={onToday} /> : <Body item={item} session={session} shown={item.kind === 'card' ? shown : s.revealed} />}
    </section>
  );
}

export function BetaStudyStage({ session, onToday }: { session: Session; onToday?: () => void }) {
  const { item, state: s, done } = session;
  // peek: you opened the tab yourself before answering. A new item folds it away again.
  const [peek, setPeek] = useState<boolean | null>(null);
  useEffect(() => setPeek(null), [s.i, s.revealed]);   // a new item, or Answer/Flip, hands it back to the default
  const open = peek ?? (done || s.revealed);
  // the floor starts a little above the question's foot (so the slab stands on it) and runs to the foot of the page
  const stage = useRef<HTMLDivElement>(null);
  useStudyFx(session, stage);
  useLayoutEffect(() => {
    const el = stage.current, card = el?.querySelector<HTMLElement>('.b-studycard'); if (!el || !card) return;
    const page = el.closest<HTMLElement>('.b-page');
    // (the floor is a picture, so it gets a set height: from its top to the foot of the page, never below it)
    const door = el.querySelector<HTMLElement>('.b-evhinge');
    const place = () => {
      // closed, the question and the door slide right together by half the door's width less the sliver, so the pair
      // (question, gap, sliver) sits in the middle of the stage; opening slides them back as the door turns
      // (the sliver's width is one token, --sliver in beta.css, read here so the two can never drift apart)
      const sliver = parseFloat(getComputedStyle(el).getPropertyValue('--sliver')) || 48;
      if (door) el.style.setProperty('--shift', `${Math.max(0, (door.offsetWidth - sliver) / 2)}px`);
      const top = Math.max(0, card.offsetTop + card.offsetHeight - 70);
      const foot = page ? page.getBoundingClientRect().bottom - el.getBoundingClientRect().top - 2 : top + 150;
      el.style.setProperty('--floor-top', `${top}px`);
      // never taller than the room left under the card, so a long card can't push the floor past the page's foot
      el.style.setProperty('--floor-h', `${Math.max(0, foot - top)}px`);
    };
    place(); const ro = new ResizeObserver(place); ro.observe(card); ro.observe(el); if (page) ro.observe(page); if (door) ro.observe(door); return () => ro.disconnect();
  }, [s.i, done]);
  return (
    <div ref={stage} className="b-study b-pair" data-evidence={open ? 'open' : 'closed'}>
      <Floor />
      <StudyCard key={`${item?.id ?? 'done'}:${s.i}`} session={session} onToday={onToday} />
      <Evidence session={session} open={open} onOpen={() => setPeek(true)} onClose={() => setPeek(false)} />
    </div>
  );
}

interface DockProps { session: Session; onRestart: () => void; back?: { label: string; on: () => void } }
export function BetaStudyDock({ session, onRestart, back }: DockProps) {
  const { state: s, item, done, dispatch } = session;
  const card = item?.kind === 'card';
  const at = Math.min(s.i + 1, s.items.length);
  let secondary: ReactNode = s.revealed && !card ? null : <button className="b-btn" disabled={done || s.revealed || s.hinted} onClick={() => dispatch({ type: 'hint' })}>Hint <kbd>H</kbd></button>;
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
