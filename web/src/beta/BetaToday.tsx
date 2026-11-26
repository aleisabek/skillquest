/* BETA TODAY: the same plan as Stable's Today screen (today/Today.tsx, today/loop.ts useToday), with the same words.
   The scene is a glass hero (the one recommendation and its button) beside the loop's ring; the four steps sit under
   it, and "More for today" opens the other tiles below. Only the layout and the glass are Beta's own. */
import { useEffect, useState } from 'react';
import { lessons } from '../data/model';
import { engine } from '../engine/engine';
import type { CourseDayStatus } from '../legacy/loadLegacy';
import { pad } from '../shell/AppShell';
import { selectCourseDay, setExamDate, startCourse } from '../state/record';
import type { DayCell, LoopStep, StepState, Today } from '../today/loop';

export interface BetaTodayActions {
  onLesson: (id: string) => void; onReview: () => void; onStudy: (trackId: string) => void; onLab: (id: string) => void;
  /** practice, apply and exam focus live in Stable only: Beta sends you there */
  onStable: () => void;
}

const STEP_MARK: Record<StepState, string> = { done: '✓', clear: '–', todo: '○' };
const STEP_SAYS: Record<StepState, string> = { done: 'Done.', clear: 'Nothing due, so it counts as done.', todo: 'To do.' };
const CELL: Record<DayCell, string> = { full: 'done', part: 'part', miss: 'miss', today: 'today' };
const CELL_SAYS: Record<DayCell, string> = { full: 'full day', part: 'partly done', miss: 'nothing done', today: 'today' };
const DAY_MARK: Record<CourseDayStatus, string> = { done: '✓', 'partly learned': '◐', 'partly done': '◔', today: '○', todo: '○', locked: '·' };
const LESSON_MARK = { learned: '✓', 'partly learned': '◐', 'partly done': '◔', todo: '○' } as const;
const lessonTitle = (id: string) => lessons.find(l => l.id === id)?.name ?? engine.skillById(id)?.sk ?? id;
const countdown = (n: number | null) => (n === null ? 'no date' : n > 0 ? `T-${n}d` : n === 0 ? 'today' : 'passed');
const ROLE: Record<string, string> = { learn: 'learn', practice: 'practice', apply: 'apply', reviews: 'reviews', review: 'reviews' };

function stepGo(s: LoopStep, t: Today, a: BetaTodayActions) {
  if (s.id === 'learn') { const l = t.lessons.find(x => x.state === 'todo') ?? t.lessons[0]; if (l) a.onLesson(l.id); }
  else if (s.id === 'practice' || s.id === 'apply') a.onStable();
  else a.onReview();
}
function goNext(t: Today, a: BetaTodayActions) {
  const n = t.next;
  if (n.kind === 'lesson') a.onLesson(n.id); else if (n.kind === 'practice' || n.kind === 'apply') a.onStable();
  else if (n.kind === 'study') a.onStudy(n.trackId); else a.onReview();
}
function dockLabel(t: Today) {
  const n = t.next;
  return n.kind === 'lesson' ? 'Start lesson' : n.kind === 'review' ? `Reviews (${t.due})` : n.kind === 'practice' ? 'Mixed practice' : n.label;
}
const taskKey = (t: Today) => t.full ? 'done' : `${t.next.kind}:${t.next.kind === 'lesson' ? t.next.id : t.next.label}`;

function Hero({ t, a, more, onMore }: { t: Today; a: BetaTodayActions; more: boolean; onMore: () => void }) {
  const c = engine.courseInfo(), v = c?.days[c.view];
  const resuming = !!v && (v.status === 'partly learned' || v.status === 'partly done');
  const dayNo = c && v ? `Course day ${pad(v.k + 1)} of ${c.total}` : 'Today';
  const n = t.next, head = t.full ? 'Done for today ✓' : n.kind === 'lesson' ? lessonTitle(n.id) : n.label;
  const also = t.lessons.filter(l => l.state === 'todo' && !(n.kind === 'lesson' && l.id === n.id)).map(l => l.name);
  const review = t.due ? `${t.due} due` : t.doneReviews ? 'caught up' : 'nothing due';
  const focusLeft = t.focus?.filter(x => !x.done) ?? [];
  return (
    <section className="b-glass b-hero" data-z="near" data-lean="left" aria-label="Next up">
      <span className="b-kicker" data-tone="signal">{resuming ? `Continue · ${dayNo}` : dayNo}</span>
      <h2 className="b-h1" data-task={taskKey(t)}>{head}</h2>
      <p className="b-p">{t.reason}</p>
      <div className="b-row">
        <button className="b-btn" data-kind="main" onClick={() => goNext(t, a)}>{n.kind === 'lesson' && resuming ? 'Resume lesson' : dockLabel(t)} →</button>
        <button className="b-btn" aria-expanded={more} aria-controls="b-more" onClick={onMore}>More for today</button>
      </div>
      {/* the one-line summary (review item 1): kept as it is */}
      <p className="b-summary">
        {also.length > 0 && <span>Also today <b>{also.join(' · ')}</b></span>}
        <span>Review <b data-tone={t.due ? 'due' : 'ok'}>{review}</b></span>
        <span>Streak <b>{t.streak} day{t.streak === 1 ? '' : 's'}</b></span>
        {focusLeft.length > 0 && <button type="button" className="b-link" onClick={a.onStable}>Exam focus <b>{focusLeft.length} left →</b></button>}
      </p>
    </section>
  );
}

/* the loop's ring: the same 0-4 count as Stable's dial, drawn as one arc */
function Ring({ t }: { t: Today }) {
  const r = 80, len = 2 * Math.PI * r, f = t.doneCount / 4;
  return (
    <section className="b-glass b-orbit" data-z="mid" data-lean="right" aria-label="Today’s loop">
      <div className="b-ring" role="img" aria-label={`Today’s loop: ${t.doneCount} of 4 steps done`}>
        <svg viewBox="0 0 190 190" aria-hidden="true">
          <circle cx="95" cy="95" r={r} fill="none" stroke="var(--line2)" strokeWidth="6" />
          <circle cx="95" cy="95" r={r} fill="none" stroke={t.full ? 'var(--ok)' : 'var(--actInk)'} strokeWidth="6" strokeLinecap="round"
            strokeDasharray={`${len * f} ${len}`} className="b-ring-arc" />
        </svg>
        <span className="b-ring-c"><b>{t.doneCount}/4</b><span className="b-small">Today’s loop</span></span>
      </div>
      <p className="b-small">{t.full ? 'All four steps done ✓' : 'Learn · Practice · Apply · Review'}</p>
      {t.steps.some(s => s.state === 'clear') && <p className="b-small">Reviews: nothing due, so that step counts</p>}
    </section>
  );
}

function Steps({ t, a }: { t: Today; a: BetaTodayActions }) {
  return (
    <div className="b-steps" role="list" aria-label="Today’s loop">
      {t.steps.map(s => (
        <div key={s.id} role="listitem">
          <button className="b-glass b-step" data-z="far" data-role={ROLE[s.id]} data-state={s.state} data-next={s.id === t.nextStep || undefined} onClick={() => stepGo(s, t, a)} title={s.detail}>
            <span className="b-kicker"><span aria-hidden="true">{STEP_MARK[s.state]}</span> {s.name}</span>
            <span className="b-small">{s.detail}</span>
            <span className="b-sr">{STEP_SAYS[s.state]}</span>
          </button>
        </div>
      ))}
    </div>
  );
}

function Lessons({ t, a }: { t: Today; a: BetaTodayActions }) {
  if (!t.lessons.length) return null;
  return (
    <div className="b-row" aria-label="Today’s lessons">
      {t.lessons.map(l => (
        <button key={l.id} className="b-btn" data-size="s" onClick={() => a.onLesson(l.id)}
          title={l.state === 'read' ? 'Read today' : l.state === 'skip' ? 'Healthy: no need to read it today' : 'To read today'}>
          {l.state === 'read' ? '✓' : l.state === 'skip' ? '·' : '○'} {l.name}{l.state === 'skip' ? ' · healthy' : ''}
        </button>
      ))}
    </div>
  );
}

function Path() {
  const c = engine.courseInfo();
  if (!c) return null;
  const from = Math.max(0, Math.min(c.view, c.current) - 5), shown = c.days.slice(from, Math.min(c.total, Math.max(c.view, c.current) + 4));
  const v = c.days[c.view];
  const recentMissed = c.missed.slice(-4).map(m => m.day.slice(5)).join(', ');
  return (
    <details className="b-glass b-tile" data-z="far" data-span="full">
      <summary className="b-kicker">View day plan · Day {Math.min(c.current, c.total - 1) + 1} of {c.total}{c.behind ? ' · catching up: half XP until it’s done' : ''}</summary>
      <div className="b-row" role="list" aria-label="Path days">
        {shown.map(d => (
          <span role="listitem" key={d.k}>
            <button className="b-btn" data-size="s" aria-pressed={d.k === c.view} onClick={() => selectCourseDay(d.k)}
              title={`Day ${d.k + 1}: ${d.status === 'locked' ? 'ahead (you can work on it early)' : d.status}${d.late ? ' (late)' : ''}${d.opened ? ` · opened ${d.opened}` : ''}${d.done ? ` · done ${d.done}` : ''}\n${d.ids.map(lessonTitle).join(' · ')}`}>
              {DAY_MARK[d.status]} Day {d.k + 1}{d.late ? ' · late' : ''}
            </button>
          </span>
        ))}
      </div>
      {v && <span className="b-small"><b>Day {v.k + 1}{v.k === c.current ? ' (current)' : ''}:</b> {v.lessons.map(l => `${LESSON_MARK[l.state]} ${lessonTitle(l.id)} (${l.state})`).join(' · ')}</span>}
      <span className="b-small">
        {c.missed.length ? `Missed dates: ${c.missed.length}${recentMissed ? ` (latest ${recentMissed})` : ''}. ` : 'No missed dates. '}
        {c.needsWork.length ? `Needs work: ${c.needsWork.map(lessonTitle).join(', ')}.` : ''}
      </span>
    </details>
  );
}

function Focus({ t, a }: { t: Today; a: BetaTodayActions }) {
  const stops = t.focus; if (!stops) return null;
  const left = stops.filter(x => !x.done), mins = left.reduce((n, x) => n + x.mins, 0), first = left[0];
  return (
    <div className="b-glass b-tile" data-z="far" data-span="full">
      <span className="b-kicker">Security+ exam focus · first while your exam date is ahead · {left.length ? `about ${mins} min left` : 'done today ✓'}</span>
      <ol className="b-list" aria-label="Exam-focus stops">{stops.map(x => <li key={x.k}>{x.done ? '✓ ' : ''}{x.name}</li>)}</ol>
      {first && <button className="b-btn" data-size="s" onClick={a.onStable}>{stops.some(x => x.done) ? 'Continue' : 'Start'}: {first.name.replace(/^Weakest Security\+ skill: /, 'weakest skill')} →</button>}
    </div>
  );
}

function Streak({ t }: { t: Today }) {
  const n = { full: 0, part: 0, miss: 0, today: 0 };
  for (const c of t.strip) n[c.cell]++;
  return (
    <div className="b-glass b-tile" data-z="far">
      <span className="b-kicker">Streak · last 14 days</span>
      <span className="b-num" data-tone="xp">{t.streak}<small> day{t.streak === 1 ? '' : 's'} · best {t.best}</small></span>
      <div className="b-strip" role="img" aria-label={`Last 14 days: ${n.full} full, ${n.part} partly done, ${n.miss} with nothing done`}>
        {t.strip.map(c => <i key={c.day} data-s={CELL[c.cell]} data-now={c.cell === 'today' || undefined} title={`${c.day}: ${CELL_SAYS[c.cell]}`} />)}
      </div>
      <span className="b-small">A streak day needs the whole loop: learn, practice, apply, reviews.</span>
    </div>
  );
}

function Reviews({ t, a }: { t: Today; a: BetaTodayActions }) {
  return (
    <div className="b-glass b-tile" data-z="far">
      <span className="b-kicker">Reviews due</span>
      {t.due || t.doneReviews ? <>
        <span className="b-num" data-tone={t.due ? 'due' : 'ok'}>{t.due ? '◐ ' : '✓ '}{t.due}<small> · {t.doneReviews}/{t.reviewCap} done today</small></span>
        <span className="b-small">{t.reviewed ? 'Handled for today.' : 'Clear them, or do ' + t.reviewCap + '.'} Due cards, mistake retries and fading questions.</span>
      </> : <>
        <span className="b-num" data-tone="ok">✓ <small>Nothing due</small></span>
        <span className="b-small">An empty queue counts as today’s review step. Cards and questions come due here after you study them.</span>
      </>}
      <button className="b-btn" data-size="s" onClick={a.onReview}>Open Review →</button>
    </div>
  );
}

function Weakest({ t, a }: { t: Today; a: BetaTodayActions }) {
  const basis = t.weak.some(w => w.tried);
  return (
    <div className="b-glass b-tile" data-z="far">
      <span className="b-kicker">{basis ? 'Weakest tracks · retained now, Level 1' : 'Tracks to start · Level 1'}</span>
      <ul className="b-list">
        {t.weak.map(w => (
          <li key={w.track.id}>
            <button className="b-rowbtn" onClick={() => a.onStudy(w.track.id)} title={`Study ${w.track.name}`}>
              <span className="b-chip">{w.track.tag}</span>
              <span className="b-grow"><b>{w.track.name}</b> <span className="b-small">{w.tried ? `${w.retained}% of Level 1 retained` : 'Not practiced yet'}</span></span>
              <span aria-hidden="true">→</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Exam({ t }: { t: Today }) {
  const id = 'b-examdate';
  return (
    <div className="b-glass b-tile" data-z="far">
      <span className="b-kicker">Security+ SY0-801 · countdown</span>
      <span className="b-num">{countdown(t.examDays)}{t.examDate && <small> · {t.examDate}</small>}</span>
      <div className="b-row">
        <label className="b-sr" htmlFor={id}>Exam date</label>
        <input id={id} className="b-input" type="date" value={t.examDate} min={t.today} onChange={e => setExamDate(e.target.value)} />
        {t.examDate && <button className="b-btn" data-size="s" onClick={() => setExamDate('')}>Remove</button>}
      </div>
    </div>
  );
}

function Lab({ t, a }: { t: Today; a: BetaTodayActions }) {
  if (!t.lab) return null;
  return (
    <div className="b-glass b-tile" data-z="far">
      <span className="b-kicker">Suggested lab · optional, in Ubuntu (WSL)</span>
      <b>{t.lab.title}</b>
      <span className="b-small">{t.lab.summary}</span>
      <button className="b-btn" data-size="s" onClick={() => t.lab && a.onLab(t.lab.id)}>Open in Hands-on →</button>
    </div>
  );
}

export function BetaTodayStage({ today: t, actions }: { today: Today; actions: BetaTodayActions }) {
  const [more, setMore] = useState(false);
  useEffect(() => { if (!engine.courseInfo()) startCourse(); }, []);
  if (!t.ready) return <p className="b-p">Making today’s plan…</p>;
  return (
    <div className="b-col">
      <div className="b-today">
        <Hero t={t} a={actions} more={more} onMore={() => setMore(m => !m)} />
        <Ring t={t} />
      </div>
      <Steps t={t} a={actions} />
      <Lessons t={t} a={actions} />
      <div id="b-more" className="b-col" role="region" aria-label="More for today" hidden={!more}>
        <Focus t={t} a={actions} />
        <Path />
        <div className="b-rows">
          <Streak t={t} />
          <Reviews t={t} a={actions} />
          <Weakest t={t} a={actions} />
          <Exam t={t} />
          <Lab t={t} a={actions} />
        </div>
      </div>
    </div>
  );
}

export function BetaTodayDock({ today: t, actions }: { today: Today; actions: BetaTodayActions }) {
  return (
    <>
      <span className="b-count" role="img" aria-label={`Today’s loop: ${t.doneCount} of 4 steps done`}><b>{pad(t.doneCount)}</b>/04</span>
      <div className="b-progress b-grow" aria-hidden="true">
        {(t.steps.length ? t.steps : [null, null, null, null]).map((s, i) =>
          <i key={s?.id ?? i} data-r={s?.state === 'done' ? 'right' : s?.state === 'clear' ? 'right' : undefined} data-now={(s && s.id === t.nextStep) || undefined} />)}
      </div>
      <button className="b-btn" onClick={() => actions.onStudy(t.weak[0]?.track.id ?? 'sec')} title="A study session on your weakest track">▸ Study</button>
      <button className="b-btn" onClick={actions.onReview}>Review</button>
      <button className="b-btn" data-kind="main" disabled={!t.ready} onClick={() => goNext(t, actions)} title={t.next.label}>
        <span data-task={taskKey(t)}>{dockLabel(t)}</span> <kbd>Enter</kbd>
      </button>
    </>
  );
}
