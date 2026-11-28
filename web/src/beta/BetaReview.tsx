/* BETA REVIEW: the item (glass, leaning in from the left: what was saved, or a retry with Study's option cards) and its
   mirror on the right: the mastery bar, the due flashcards, the Due / Fading / Open / Cleared filter and the list.
   Same state (review/journal.ts useReview) and the same words as Stable's Review (review/Review.tsx).
   One change from Stable, from the review: the mastery bar is always on the page, also when it is empty or all zero. */
import { useEffect, useRef } from 'react';
import { pad } from '../shell/AppShell';
import { dueCardCount } from '../state/record';
import { Rich } from '../study/StudyStage';
import { FILTERS, type Counts, type Review, type Row } from '../review/journal';
import { useFlash } from './flash';
import { Floor } from './BetaToday';
import { Flap, Milestones, useAnswerFx } from './BetaFx';
import { lineReveal } from './sq-motion';

const MARK: Record<Row['progress'], string> = { open: '✕', due: '◐', done: '✓' };
const TONE: Record<Row['progress'], string> = { open: 'bad', due: 'due', done: 'ok' };
const SAYS: Record<Row['progress'], string> = { open: 'Open mistake.', due: 'Due now.', done: 'Cleared.' };
const EMPTY: Record<Review['filter'], string> = {
  due: 'No mistake retries due. A missed question comes back the day after the miss.',
  fading: 'Nothing is fading. A question fades 30 days after your last right answer.',
  open: 'No open mistakes. A wrong answer in Study lands here.',
  cleared: 'Nothing cleared yet. A mistake clears after right answers on two different days.',
};
const PARTS: { id: keyof Omit<Counts, 'total'>; label: string }[] = [
  { id: 'retained', label: 'Retained' }, { id: 'fading', label: 'Fading' },
  { id: 'learning', label: 'Learning' }, { id: 'new', label: 'New' },
];

function MasteryBar({ c }: { c: Counts }) {
  return (
    <div className="b-mastery">
      <span className="b-kicker">Every open track, Levels 1 and 2 · {c.total} cards and questions</span>
      {/* always drawn: an empty or all-zero bar is still the track the parts will fill */}
      <div className="b-bar" role="img" aria-label={PARTS.map(p => `${c[p.id]} ${p.label.toLowerCase()}`).join(', ')}>
        {PARTS.map(p => c[p.id] > 0 && <i key={p.id} data-k={p.id} style={{ flexGrow: c[p.id] }} />)}
      </div>
      <div className="b-legend">
        {/* B4 · progress as moving numbers (B14): each count flips when it changes. The bar itself stays (replacing it
            is a change of state encoding: a direction, in the B4 notes) */}
        {PARTS.map(p => <span key={p.id} data-k={p.id}>{p.label} <Flap value={String(c[p.id])} /></span>)}
      </div>
    </div>
  );
}

function List({ r, onStudy, onDueCards }: { r: Review; onStudy: () => void; onDueCards: () => void }) {
  const cardsDue = dueCardCount();
  const strip = r.rows.filter(x => x.progress !== 'done').slice(0, 8).map(x => ({ k: x.badge.text, v: x.title }));
  return (
    <div className="b-deck">
    <aside className="b-glass b-deep b-col b-rvlist" data-z="near" data-lean="right" aria-label="Mistake journal">
      <MasteryBar c={r.total} />
      {/* B4 · THE MISTAKE-JOURNAL STRIP (§3.1 filmstrip): the items still to clear in this list run sideways, slowly,
          pausing on hover or focus, with its Pause control; a still row you scroll by hand under Calm. A glance at
          what is waiting; the list below is where you pick one. Only with three or more to show. */}
      {strip.length >= 3 && <Milestones items={strip} on axis="x" label="Waiting to clear" />}
      {cardsDue > 0 && (
        <div className="b-note" data-cards-due={cardsDue}>
          <span><b>{cardsDue}</b> flashcard{cardsDue === 1 ? '' : 's'} due, from every track. Retries and fading questions are below.</span>
          <button type="button" className="b-btn" data-size="s" data-kind="quiet" onClick={onDueCards}>Review due cards →</button>
        </div>
      )}
      <div className="b-seg" role="group" aria-label="Show">
        {FILTERS.map(f => (
          <button key={f.id} className="b-btn" data-size="s" aria-pressed={r.filter === f.id} onClick={() => r.setFilter(f.id)}>
            {f.label} <b>{r.counts[f.id]}</b>
          </button>
        ))}
      </div>
      {r.rows.length ? (
        <div className="b-rowlist" role="list" aria-label={`${FILTERS.find(f => f.id === r.filter)?.label} items`}>
          {r.rows.map(row => {
            const on = row.key === r.row?.key;
            return (
              <div key={row.key} role="listitem">
                <button className="b-rvrow" data-row={row.key} data-progress={row.progress} aria-current={on ? 'true' : undefined} onClick={() => r.select(row.key)}>
                  <span className="b-rowtitle"><i aria-hidden="true" data-tone={TONE[row.progress]}>{MARK[row.progress]}</i> {row.title}</span>
                  <span className="b-chip" data-tone={row.badge.tone === 'warn' ? 'due' : row.badge.tone}>{row.badge.text}</span>
                  <small>{row.sub}</small>
                  <span className="b-sr">{SAYS[row.progress]}</span>
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="b-col" data-gap="s">
          <p className="b-small">{EMPTY[r.filter]}</p>
          <button className="b-btn" data-size="s" data-kind="quiet" onClick={onStudy}>Go to Study →</button>
        </div>
      )}
    </aside>
    </div>
  );
}

function NextReview({ r }: { r: Review }) {
  const cards = dueCardCount();
  return (
    <>
      {/* round 141: an empty tray in a ring, the heading centred under it, a small rule with a diamond */}
      <svg className="b-rvtray" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" /><path d="M19 34l5-12h16l5 12v8H19zM19 34h8l2 4h6l2-4h8" /></svg>
      <span className="b-kicker" data-tone="signal">Next review</span>
      <p className="b-h1">{r.waiting ? 'From tomorrow' : 'Nothing due'}</p>
      <span className="b-rvrule" aria-hidden="true" />
      <p className="b-p">{r.waiting
        ? `${r.waiting} missed question${r.waiting === 1 ? ' comes' : 's come'} back for a retry. Clear each one with right answers on two different days.`
        : 'A question you miss in Study comes back here the next day. Nothing is lost by studying first.'}</p>
      {cards > 0 && <p className="b-small">{cards} flashcard{cards === 1 ? ' is' : 's are'} due now, from every track.</p>}
    </>
  );
}

function Detail({ row }: { row: Row }) {
  const e = row.entry, q = row.question;
  const right = q?.options.find(o => o.right);
  return (
    <>
      <span className="b-kicker" data-tone="signal">{row.kind === 'fading' ? 'Fading question' : e?.kind === 'quiz' ? 'Mistake' : 'Note'}</span>
      {q ? <Rich html={q.prompt} className="b-q" /> : <p className="b-q">{row.title}</p>}
      {e?.your && <div className="b-note" data-tone="bad"><span className="b-kicker">✕ Your answer</span><span>{e.your}</span></div>}
      {right && <div className="b-note" data-tone="ok"><span className="b-kicker">✓ Right answer</span><Rich html={right.html} /></div>}
      {!q && e?.model && <div className="b-note" data-tone="ok"><span className="b-kicker">Model answer</span><code>{e.model}</code></div>}
      {q && <div className="b-note"><span className="b-kicker">Why</span><Rich html={q.explain} /></div>}
      <p className="b-small">
        {row.kind === 'fading' ? 'Answer it again to keep it counted as retained. It counts as one review, right or wrong.'
          : e?.done ? `Cleared on ${e.doneAt ?? 'an earlier day'}: right on two different days.`
            : e?.kind === 'quiz' ? `Clears after right answers on two different days (${e.hits.length} so far). ${row.canRetry ? 'A retry is due now.' : 'The next retry is due from tomorrow.'}`
              : 'Clears when the skill’s practice score reaches 70%.'}
      </p>
    </>
  );
}

function RetryCard({ r }: { r: Review }) {
  const { retry, row } = r;
  const opts = useRef<HTMLDivElement>(null);
  useAnswerFx(opts, row?.key ?? '', retry?.answered ? (r.right ? 'right' : 'wrong') : null);
  if (!retry || !row?.question) return null;
  return (
    <>
      <span className="b-kicker" data-tone="signal">{row.kind === 'fading' ? 'Fading · answer again' : 'Retry'}</span>
      <Rich html={row.question.prompt} className="b-q" />
      <div ref={opts} className="b-opts" role="radiogroup" aria-label="Answer options">
        {retry.options.map((o, n) => {
          const st = !retry.answered ? (n === retry.picked ? 'picked' : 'idle') : o.right ? 'right' : n === retry.picked ? 'wrong' : 'rest';
          return (
            <button key={n} className="b-opt" role="radio" aria-checked={retry.picked === n} aria-pressed={st === 'picked'} data-state={st}
              disabled={retry.answered} onClick={() => r.pick(n)}>
              <i aria-hidden="true">{n + 1}</i>
              <span className="b-opt-text"><Rich html={o.html} /><span className="b-mark" aria-hidden="true">{st === 'picked' ? '●' : st === 'right' ? '✓' : st === 'wrong' ? '✕' : ''}</span></span>
              {st === 'right' && <span className="b-sr">Right answer.</span>}
              {st === 'wrong' && <span className="b-sr">Your pick. Wrong.</span>}
            </button>
          );
        })}
      </div>
      {retry.answered && (
        <p className="b-verdict" data-tone={r.right ? 'ok' : 'bad'} aria-live="polite">
          <span aria-hidden="true">{r.right ? '✓' : '✕'}</span>
          <span>{r.right ? (row.kind === 'fading' ? 'Right. It counts as retained again.' : 'Right. Recorded: one more day toward clearing it.') : 'Not this time. Recorded: it comes back tomorrow.'}</span>
        </p>
      )}
    </>
  );
}

export function BetaReviewStage({ review: r, onStudy, onDueCards }: { review: Review; onStudy: () => void; onDueCards: () => void }) {
  const { row } = r;
  /* the object that explains what just happened: the item card, when a retry is answered (it says what was recorded)
     and when the last due item has just cleared (it says when the next review is) */
  const answered = useFlash(!!r.retry?.answered, (_, now) => now === true);
  const cleared = useFlash(r.clear && !row && !r.rows.length, (_, now) => now === true);
  const at = row ? r.rows.findIndex(x => x.key === row.key) : -1;
  const queue = r.retry || at < 0 ? [] : r.rows.slice(at + 1, at + 3);
  /* B4 · REVEAL, DON'T DISPLAY (B15): choosing an item, or starting its retry, brings the card's parts in one after
     another (the question, then your answer, the right one, why), 50 ms apart. Silent: the press is the sound. Not on
     the page opening, and Calm shows it all at once. */
  const item = useRef<HTMLElement>(null), seen = useRef(false);
  useEffect(() => {
    if (!seen.current) { seen.current = true; return; }
    if (item.current) lineReveal(item.current.children);
  }, [row?.key, !!r.retry]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="b-review" data-view={r.view} data-empty={(!row && !r.rows.length && r.clear) || undefined}>
      <Floor />
      {/* THE STACK (Nov 28, Alei: staggered cards only where they do something): the next items in the list wait
          behind the card you are on, staggered back and up, each a real card you can pull forward. It is only there
          when something is waiting, and it steps aside while a retry runs. */}
      <div className="b-stack" data-layers={queue.length || undefined}>
      {[...queue].reverse().map(q => {
        const n = queue.indexOf(q) + 1;
        return (
          <button key={q.key} type="button" className="b-deckcard" data-n={n} onClick={() => r.select(q.key)} aria-label={`Show ${n === 1 ? 'the next' : 'a later'} item: ${q.title}`}>
            <span className="b-decktab"><small>{n === 1 ? 'Next' : 'Then'}</small><span>{q.title}</span></span>
          </button>
        );
      })}
      <section ref={item} className="b-glass b-deep b-col b-rvitem" data-z="near" data-lean="left" aria-label="Review item" aria-live="polite" data-flash={answered || cleared || undefined}>
        {row ? (r.retry ? <RetryCard r={r} /> : <Detail row={row} />)
          : r.rows.length ? <p className="b-small">Choose an item in the list to see it or retry it.</p>
            : r.clear ? <NextReview r={r} /> : <p className="b-small">{EMPTY[r.filter]}</p>}
      </section>
      </div>
      <List r={r} onStudy={onStudy} onDueCards={onDueCards} />
    </div>
  );
}

export function BetaReviewDock({ review: r, onStudy, onGoStudy, onDueCards }: { review: Review; onStudy: (trackId: string) => void; onGoStudy: () => void; onDueCards?: () => void }) {
  const { row, retry } = r;
  const at = row ? r.rows.findIndex(x => x.key === row.key) : -1;
  let primary = <button className="b-btn" data-kind="main" disabled={!row?.canRetry} onClick={r.start}
    title={row && !row.canRetry ? 'Not due for a retry yet' : undefined}>Retry <kbd>Enter</kbd></button>;
  if (retry && !retry.answered) primary = <button className="b-btn" data-kind="main" disabled={retry.picked === null} onClick={r.answer}>Answer <kbd>Enter</kbd></button>;
  else if (retry) primary = r.hasNext
    ? <button className="b-btn" data-kind="main" onClick={r.next}>Next retry → <kbd>Enter</kbd></button>
    : <button className="b-btn" data-kind="main" onClick={r.cancel}>Done <kbd>Enter</kbd></button>;
  /* Nov 27 (ported from Stable): due flashcards are reviews too, so with no retry left they come before Study */
  else if (r.clear && !row?.canRetry && onDueCards && dueCardCount() > 0) primary = <button className="b-btn" data-kind="main" onClick={onDueCards}>Review due cards → <kbd>Enter</kbd></button>;
  else if (r.clear && !row?.canRetry) primary = <button className="b-btn" data-kind="main" onClick={onGoStudy}>Go to Study → <kbd>Enter</kbd></button>;
  const track = row?.track;
  return (
    <>
      <span className="b-count" role="img" aria-label={`${r.rows.length} items in this list`}><b>{pad(at + 1)}</b>/{pad(r.rows.length)}</span>
      <div className="b-progress b-grow" aria-hidden="true">
        {r.rows.length ? r.rows.slice(0, 60).map(x => <i key={x.key} data-now={x.key === row?.key || undefined} data-r={x.progress === 'done' ? 'right' : x.progress === 'due' ? 'assisted' : undefined} />) : <i />}
      </div>
      <button className="b-btn" data-kind="quiet" disabled={!track} onClick={() => track && onStudy(track.id)} title={track ? `A Study session on ${track.name}` : undefined}>
        ▸ Drill{track ? ` ${track.name}` : ''}
      </button>
      <button className="b-btn" disabled={!retry} onClick={r.cancel}>‹ Back</button>
      {primary}
    </>
  );
}
