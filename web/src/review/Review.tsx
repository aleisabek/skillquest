/* THE REVIEW SCREEN: the mistake journal and the fading questions. The state and the rules are in review/review.ts
   (useReview); this file only draws them. One wide card with two panes, as on Hands-on and Guide: the list (with the
   four honest counts above it and the Due / Fading / Open / Cleared filter), and the chosen item, which is where a
   retry runs, with the same option cards as Study.

   The filter sits at the top of the list pane, not in the card's header bar: at 360px the header has no room for four
   segments next to the badge and the count, and a clipped header is a layout failure. */
import { useRef } from 'react';
import { useGlide } from '../motion/hooks';
import { Crumbs, Icon, pad, SCREENS } from '../shell/AppShell';
import { ListTab, useListMenu } from '../shell/ListTab';
import { Rich } from '../study/StudyStage';
import { FILTERS, type Counts, type Review, type Row } from './journal';
import { dueCardCount } from '../state/record';

const ICON = SCREENS.find(s => s.id === 'review')?.d ?? '';
const MARK: Record<Row['progress'], string> = { open: '✕', due: '◐', done: '✓' };
const SAYS: Record<Row['progress'], string> = { open: 'Open mistake.', due: 'Due now.', done: 'Cleared.' };
const EMPTY: Record<Review['filter'], string> = {
  due: 'No mistake retries due. A missed question comes back the day after the miss.',
  fading: 'Nothing is fading. A question fades 30 days after your last right answer.',
  open: 'No open mistakes. A wrong answer in Study lands here.',
  cleared: 'Nothing cleared yet. A mistake clears after right answers on two different days.',
};

/* THE FOUR COUNTS as one bar, in the dock's segment shapes (retained solid, fading half filled, learning hollow,
   new a low line), each part as wide as its share, with a legend that says the numbers in words. */
const PARTS: { id: keyof Omit<Counts, 'total'>; label: string; seg: string; glyph: string }[] = [
  { id: 'retained', label: 'Retained', seg: 'right', glyph: '■' }, { id: 'fading', label: 'Fading', seg: 'assisted', glyph: '◐' },
  { id: 'learning', label: 'Learning', seg: 'now', glyph: '□' }, { id: 'new', label: 'New', seg: 'todo', glyph: '▁' },
];
function MasteryBar({ c }: { c: Counts }) {
  return (
    <div className="sq-mbar">
      <span className="sq-label">Every open track, Levels 1 and 2 · {c.total} cards and questions</span>
      <div className="sq-segs sq-mbar-segs" role="img" aria-label={PARTS.map(p => `${c[p.id]} ${p.label.toLowerCase()}`).join(', ')}>
        {PARTS.map(p => c[p.id] > 0 && <i key={p.id} data-state={p.seg} style={{ flexGrow: c[p.id] }} />)}
      </div>
      <div className="sq-mlegend">
        {PARTS.map(p => <span key={p.id} data-part={p.id}><span aria-hidden="true">{p.glyph}</span> {p.label} <b>{c[p.id]}</b></span>)}
      </div>
    </div>
  );
}

function List({ r, onStudy, onDueCards }: { r: Review; onStudy: () => void; onDueCards: () => void }) {
  const seg = useRef<HTMLDivElement>(null);
  const glide = useGlide(seg, '[aria-pressed="true"]', r.filter);
  const cardsDue = dueCardCount();   // re-read on every render: the store re-renders this screen on each save
  return (
    <div className="sq-wb-list" id="sq-review-list">
      {/* the counts belong to a populated journal; at zero due the other pane leads with the next review instead */}
      {!r.clear && <MasteryBar c={r.total} />}
      {/* R-08: due FLASHCARDS are not in the journal, so they get their own count and their own way in */}
      {cardsDue > 0 && (
        <div className="sq-note sq-rv-cards" data-cards-due={cardsDue}>
          <span><b className="sq-tnum">{cardsDue}</b> flashcard{cardsDue === 1 ? '' : 's'} due, from every track. Mistake retries and fading questions are listed below.</span>
          <button type="button" className="sq-btn" data-kind="quiet" data-due-cards onClick={onDueCards}>Review due cards →</button>
        </div>
      )}
      <div ref={seg} className="sq-seg sq-rv-filter" role="group" aria-label="Show">
        <span ref={glide} className="sq-navpill sq-m-glide" aria-hidden="true" />
        {FILTERS.map(f => (
          <button key={f.id} aria-pressed={r.filter === f.id} onClick={() => r.setFilter(f.id)}>
            {f.label} <b>{r.counts[f.id]}</b>
          </button>
        ))}
      </div>
      {r.rows.length ? (
        <div className="sq-rows sq-m-stagger" role="list" aria-label={`${FILTERS.find(f => f.id === r.filter)?.label} items`}>
          {r.rows.map((row, n) => {
            const on = row.key === r.row?.key;
            return (
              <div key={row.key} role="listitem" style={{ '--i': Math.min(n, 11) }}>
                <button className="sq-opt sq-row" data-row={row.key} data-state={on ? 'picked' : 'idle'} data-progress={row.progress}
                  aria-current={on ? 'true' : undefined} onClick={() => r.select(row.key)}>
                  <span className="sq-mark sq-rowmark" aria-hidden="true">{MARK[row.progress]}</span>
                  <span className="sq-rowtext"><b>{row.title}</b><span>{row.sub}</span></span>
                  <span className={'sq-pill' + (row.badge.cool ? ' sq-m-cool' : '')} data-tone={row.badge.tone}>{row.badge.text}</span>
                  <span className="sr-only">{SAYS[row.progress]}</span>
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        /* the one instruction on an empty filter, and the way to fill it */
        <div className="sq-rv-empty">
          <p className="sq-dsmall m-0">{EMPTY[r.filter]}</p>
          <button className="sq-btn" data-kind="quiet" onClick={onStudy}>Go to Study →</button>
        </div>
      )}
    </div>
  );
}

/* NOTHING DUE: the pane leads with when the next review happens, and the way to make one. */
/* the way on is the dock's main button (and the list pane's link on a phone), so this pane only says when */
function NextReview({ r }: { r: Review }) {
  const cards = dueCardCount();
  return (
    <div className="sq-rv-next sq-m-rise">
      <span className="sq-label sq-kicker">Next review</span>
      <p className="sq-rv-when">{r.waiting ? 'From tomorrow' : 'Nothing scheduled'}</p>
      <p className="sq-dsmall m-0">{r.waiting
        ? `${r.waiting} missed question${r.waiting === 1 ? ' comes' : 's come'} back for a retry. Clear each one with right answers on two different days.`
        : 'A question you miss in Study comes back here the next day. Nothing is lost by studying first.'}</p>
      {cards > 0 && <p className="sq-dsmall m-0">{cards} flashcard{cards === 1 ? ' is' : 's are'} due now, from every track.</p>}
    </div>
  );
}

/* What is saved about the item: the question, your answer, the right one and why. */
function Detail({ row }: { row: Row }) {
  const e = row.entry, q = row.question;
  const right = q?.options.find(o => o.right);
  return (
    <>
      <div className="sq-zone">
        <span className="sq-label sq-kicker">{row.kind === 'fading' ? 'Fading question' : e?.kind === 'quiz' ? 'Mistake' : 'Note'}</span>
        {q ? <Rich html={q.prompt} className="sq-question" /> : <p className="sq-question m-0">{row.title}</p>}
      </div>
      {e?.your && <div className="sq-note" data-tone="bad"><span className="sq-label">✕ Your answer</span><span>{e.your}</span></div>}
      {right && <div className="sq-answer" data-state="shown"><span className="sq-label">✓ Right answer</span><Rich html={right.html} /></div>}
      {!q && e?.model && <div className="sq-answer" data-state="shown"><span className="sq-label">Model answer</span><code>{e.model}</code></div>}
      {q && <div className="sq-note"><span className="sq-label">Why</span><Rich html={q.explain} /></div>}
      <p className="sq-dsmall">
        {row.kind === 'fading' ? 'Answer it again to keep it counted as retained. It counts as one review, right or wrong.'
          : e?.done ? `Cleared on ${e.doneAt ?? 'an earlier day'}: right on two different days.`
            : e?.kind === 'quiz' ? `Clears after right answers on two different days (${e.hits.length} so far). ${row.canRetry ? 'A retry is due now.' : 'The next retry is due from tomorrow.'}`
              : 'Clears when the skill’s practice score reaches 70%.'}
      </p>
    </>
  );
}

/* A retry: the question with Study's own option cards (keycaps 1-9, marks at the end, settle, or a border cue on a wrong pick). */
function RetryCard({ r }: { r: Review }) {
  const { retry, row } = r;
  if (!retry || !row?.question) return null;
  return (
    <>
      <div className="sq-zone">
        <span className="sq-label sq-kicker">{row.kind === 'fading' ? 'Fading · answer again' : 'Retry'}</span>
        <Rich html={row.question.prompt} className="sq-question" />
      </div>
      <div className="sq-opts sq-m-stagger" role="radiogroup" aria-label="Answer options">
        {retry.options.map((o, n) => {
          const st = !retry.answered ? (n === retry.picked ? 'picked' : 'idle') : o.right ? 'right' : n === retry.picked ? 'wrong' : 'rest';
          return (
            <button key={n} className="sq-opt" role="radio" aria-checked={retry.picked === n} data-state={st} data-key={n + 1}
              disabled={retry.answered} onClick={() => r.pick(n)}>
              <span className="sq-key" aria-hidden="true">{n + 1}</span>
              <Rich html={o.html} />
              <span className="sq-mark" aria-hidden="true">{st === 'picked' ? '●' : st === 'right' ? '✓' : st === 'wrong' ? '✕' : ''}</span>
              {st === 'right' && <span className="sr-only">Right answer.</span>}
              {st === 'wrong' && <span className="sr-only">Your pick. Wrong.</span>}
            </button>
          );
        })}
      </div>
      {retry.answered && (
        <p className="sq-verdict m-0 sq-m-rise" data-tone={r.right ? 'ok' : 'bad'} aria-live="polite">
          <span className="sq-mark" aria-hidden="true">{r.right ? '✓' : '✕'}</span>
          {r.right ? (row.kind === 'fading' ? 'Right. It counts as retained again.' : 'Right. Recorded: one more day toward clearing it.') : 'Not this time. Recorded: it comes back tomorrow.'}
        </p>
      )}
    </>
  );
}

export function ReviewStage({ review: r, onStudy, onDueCards }: { review: Review; onStudy: () => void; onDueCards: () => void }) {
  const { row } = r;
  const [menu, setMenu] = useListMenu('review');
  return (
    <section className="sq-frame sq-panel" data-size="wide" data-view={r.view === 'item' ? 'lab' : 'list'} data-enter="rise" aria-label="Review">
      <header className="sq-framehead">
        <span className="sq-mode" data-mode="review" role="img" aria-label="Review: retry what you missed, before it fades" title="Review: retry what you missed, before it fades">
          <Icon d={ICON} /><span>Review</span>
        </span>
        <button className="sq-btn sq-wb-back" data-kind="quiet" onClick={() => { r.cancel(); r.setView('list'); }}>‹ List</button>
        <Crumbs items={['Review', 'Mistake journal']} />
        <span className="sq-pill" data-tone={r.counts.due + r.counts.fading ? 'warn' : 'ok'}>
          {r.counts.due + r.counts.fading ? '◐' : '✓'}<span className="sq-pillword">due</span><b>{r.counts.due + r.counts.fading}</b>
        </span>
      </header>
      <div className="sq-wb" data-menu={menu ? 'open' : 'closed'}>
        <List r={r} onStudy={onStudy} onDueCards={onDueCards} />
        <ListTab open={menu} onToggle={setMenu} controls="sq-review-list" noun="review list" word="List" />
        <div className="sq-wb-lab sq-rv-item" aria-live="polite">
          {row ? (r.retry ? <RetryCard r={r} /> : <Detail row={row} />)
            : r.rows.length ? <p className="sq-dsmall">Choose an item in the list to see it or retry it.</p>
              : r.clear ? <NextReview r={r} /> : null}
        </div>
      </div>
    </section>
  );
}

/* THE DOCK: one segment per item in the list, then [Drill track] | [Back] [Retry / Answer / Next]. */
export function ReviewDock({ review: r, onStudy, onGoStudy, onDueCards }: { review: Review; onStudy: (trackId: string) => void; onGoStudy: () => void; onDueCards?: () => void }) {
  const { row, retry } = r;
  const at = row ? r.rows.findIndex(x => x.key === row.key) : -1;
  let primary = <button className="sq-btn" data-kind="primary" data-key="enter" disabled={!row?.canRetry} onClick={r.start}
    title={row && !row.canRetry ? 'Not due for a retry yet' : undefined}>Retry <kbd>Enter</kbd></button>;
  if (retry && !retry.answered) primary = <button className="sq-btn" data-kind="primary" data-key="enter" disabled={retry.picked === null} onClick={r.answer}>Answer <kbd>Enter</kbd></button>;
  else if (retry) primary = r.hasNext
    ? <button className="sq-btn" data-kind="primary" data-key="enter" onClick={r.next}>Next retry → <kbd>Enter</kbd></button>
    : <button className="sq-btn" data-kind="primary" data-key="enter" onClick={r.cancel}>Done <kbd>Enter</kbd></button>;
  /* nothing to retry: the dock's main slot goes to the action that exists, not a disabled Retry */
  /* Nov 27: due flashcards are reviews too, so with no retry left they are the way on, before Study */
  else if (r.clear && !row?.canRetry && onDueCards && dueCardCount() > 0) primary = <button className="sq-btn" data-kind="primary" data-key="enter" onClick={onDueCards}>Review due cards → <kbd>Enter</kbd></button>;
  else if (r.clear && !row?.canRetry) primary = <button className="sq-btn" data-kind="primary" data-key="enter" onClick={onGoStudy}>Go to Study → <kbd>Enter</kbd></button>;
  const track = row?.track;
  return (
    <footer className="sq-dock sq-panel">
      <div className="sq-dockrow">
        <div className="sq-progress" role="img" aria-label={`${r.rows.length} items in this list`}>
          <span className="sq-count"><b>{pad(at + 1)}</b>/{pad(r.rows.length)}</span>
          <div className="sq-segs">
            {r.rows.length ? r.rows.slice(0, 60).map(x => <i key={x.key} data-state={x.key === row?.key ? 'now' : x.progress === 'done' ? 'right' : x.progress === 'due' ? 'assisted' : 'todo'} />)
              : <i data-state="todo" />}
          </div>
        </div>
        <div className="sq-actions">
          <button className="sq-btn" data-kind="quiet" disabled={!track} onClick={() => track && onStudy(track.id)} title={track ? `A Study session on ${track.name}` : undefined}>
            ▸ Drill{track ? <span className="sq-pillword"> {track.name}</span> : null}
          </button>
          <button className="sq-btn" disabled={!retry} onClick={r.cancel}>‹ Back</button>
          {primary}
        </div>
      </div>
    </footer>
  );
}
