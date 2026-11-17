/* THE TODAY SCREEN: one wide card holding a dashboard of tiles (spec section 5.6, Today), and the dock. The state and
   the numbers are in today/today.ts (useToday); this file only draws them.

   ZERO SCROLL: the tiles are in a grid that fills the card. On a short card the tiles marked data-priority="2" drop out
   (a container query in shell.css, .sq-dash) before anything shrinks; the grid scrolls inside the card only as the
   last resort. Only the "Next up" step has an accent edge, and the dock's main button is Next up. */
import { Dial } from '../motion/primitives';
import { Icon, SCREENS } from '../shell/AppShell';
import { setExamDate } from '../state/record';
import type { DayCell, StepState, Today } from './loop';

const ICON = SCREENS.find(s => s.id === 'today')?.d ?? '';
const pad = (n: number) => String(n).padStart(2, '0');
const STEP_MARK: Record<StepState, string> = { done: '✓', todo: '○', off: '–' };
const STEP_SAYS: Record<StepState, string> = { done: 'Done.', todo: 'To do.', off: 'Not connected in this preview.' };
/* a day of the strip in the dock's own segment shapes: full = solid, partly = half filled, nothing = a low line, today = hollow */
const CELL: Record<DayCell, string> = { full: 'right', part: 'assisted', miss: 'todo', today: 'now' };
const CELL_SAYS: Record<DayCell, string> = { full: 'full day', part: 'partly done', miss: 'nothing done', today: 'today' };
const dateLabel = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const countdown = (n: number | null) => (n === null ? 'no date' : n > 0 ? `T-${n}d` : n === 0 ? 'today' : 'passed');

export interface TodayActions { onLesson: (id: string) => void; onReview: () => void; onStudy: (trackId: string) => void; onLab: (id: string) => void }

function Loop({ t, a }: { t: Today; a: TodayActions }) {
  const nextStep = t.steps.find(s => s.state === 'todo')?.id;
  return (
    <div className="sq-dtile sq-dloop" data-span="full">
      <Dial key={t.doneCount} value={t.doneCount / 4} tone={t.full ? 'ok' : undefined} label={`Today’s loop: ${t.doneCount} of 4 steps done`}>{t.doneCount}/4</Dial>
      <p className="sq-dnext"><span className="sq-label">Next up</span><b>{t.full ? 'Done for today ✓ · ' : ''}{t.next.label}</b></p>
      <div className="sq-dsteps" role="list" aria-label="Today’s loop">
        {t.steps.map(s => (
          <div key={s.id} role="listitem" className="sq-dstep" data-state={s.state} data-next={s.id === nextStep || undefined}>
            <span className="sq-mark" aria-hidden="true">{STEP_MARK[s.state]}</span>
            <span className="sq-dsteptext"><b>{s.name}</b><span>{s.detail}</span></span>
            <span className="sr-only">{STEP_SAYS[s.state]}</span>
          </div>
        ))}
      </div>
      {t.lessons.length > 0 && (
        <div className="sq-dchips" aria-label="Today’s lessons">
          {t.lessons.map(l => (
            <button key={l.id} className="sq-btn" data-kind="quiet" onClick={() => a.onLesson(l.id)}
              title={l.state === 'read' ? 'Read today' : l.state === 'skip' ? 'Healthy: no need to read it today' : 'To read today'}>
              {l.state === 'read' ? '✓' : l.state === 'skip' ? '·' : '○'} {l.name}{l.state === 'skip' ? ' · healthy' : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Streak({ t }: { t: Today }) {
  const n = { full: 0, part: 0, miss: 0, today: 0 };
  for (const c of t.strip) n[c.cell]++;
  return (
    <div className="sq-dtile">
      <span className="sq-label">Streak · last 14 days</span>
      <span className="sq-dnum">{t.streak}<small> day{t.streak === 1 ? '' : 's'} · best {t.best}</small></span>
      <div className="sq-segs sq-dstrip" role="img" aria-label={`Last 14 days: ${n.full} full, ${n.part} partly done, ${n.miss} with nothing done`}>
        {t.strip.map(c => <i key={c.day} data-state={CELL[c.cell]} title={`${c.day}: ${CELL_SAYS[c.cell]}`} />)}
      </div>
      <span className="sq-dsmall">A streak day needs the whole loop: learn, practice, apply, reviews.</span>
    </div>
  );
}

function Reviews({ t, a }: { t: Today; a: TodayActions }) {
  return (
    <div className="sq-dtile">
      <span className="sq-label">Reviews due</span>
      <span className="sq-dnum" data-tone={t.due ? 'warn' : 'ok'}>{t.due ? '◐ ' : '✓ '}{t.due}<small> · {t.doneReviews}/{t.reviewCap} done today</small></span>
      <span className="sq-dsmall">{t.reviewed ? 'Handled for today.' : 'Clear them, or do ' + t.reviewCap + '.'} Due cards, mistake retries and fading questions.</span>
      <button className="sq-btn" data-kind="quiet" onClick={a.onReview}>Open Review →</button>
    </div>
  );
}

function Weakest({ t, a }: { t: Today; a: TodayActions }) {
  return (
    <div className="sq-dtile">
      <span className="sq-label">Weakest tracks · retained now, Level 1</span>
      <div className="sq-dlist">
        {t.weak.map(w => (
          <button key={w.track.id} className="sq-opt sq-row" onClick={() => a.onStudy(w.track.id)} title={`Study ${w.track.name}`}>
            <span className="sq-tag" data-tag={w.track.tag}>{w.track.tag}</span>
            <span className="sq-rowtext"><b>{w.track.name}</b><span>{w.retained}% of Level 1 retained</span></span>
            <span aria-hidden="true">→</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Exam({ t }: { t: Today }) {
  const id = 'sq-examdate';
  return (
    <div className="sq-dtile" data-priority="2">
      <span className="sq-label">Security+ SY0-801 · countdown</span>
      <span className="sq-dnum">{countdown(t.examDays)}{t.examDate && <small> · {t.examDate}</small>}</span>
      <div className="sq-dform">
        <label className="sr-only" htmlFor={id}>Exam date</label>
        <input id={id} type="date" value={t.examDate} min={t.today} onChange={e => setExamDate(e.target.value)} />
        {t.examDate && <button className="sq-btn" data-kind="quiet" onClick={() => setExamDate('')}>Remove</button>}
      </div>
    </div>
  );
}

function Lab({ t, a }: { t: Today; a: TodayActions }) {
  if (!t.lab) return null;
  return (
    <div className="sq-dtile" data-priority="2">
      <span className="sq-label">Suggested lab · optional, in Ubuntu (WSL)</span>
      <b className="sq-dtitle">{t.lab.title}</b>
      <span className="sq-dsmall">{t.lab.summary}</span>
      <button className="sq-btn" data-kind="quiet" onClick={() => t.lab && a.onLab(t.lab.id)}>Open in Hands-on →</button>
    </div>
  );
}

export function TodayStage({ today: t, actions }: { today: Today; actions: TodayActions }) {
  return (
    <section className="sq-frame sq-panel" data-size="wide" data-enter="rise" aria-label="Today">
      <header className="sq-framehead">
        <span className="sq-mode" data-mode="today" role="img" aria-label="Today: the daily loop" title="Today: the daily loop"><Icon d={ICON} /><span>Today</span></span>
        <span className="sq-crumbs sq-label"><span>Today</span><i aria-hidden="true">›</i><span>{dateLabel(t.today)}</span></span>
        <span className="sq-pill" data-tone={t.streak ? 'ok' : undefined} title="Full days in a row">▲<span className="sq-pillword">streak</span><b>{t.streak}</b></span>
        <span className="sq-pill" data-priority="2" title="Security+ SY0-801 exam countdown">SY0-801 <b>{countdown(t.examDays)}</b></span>
      </header>
      {t.ready ? (
        <div className="sq-dash sq-m-stagger">
          <Loop t={t} a={actions} />
          <Streak t={t} />
          <Reviews t={t} a={actions} />
          <Weakest t={t} a={actions} />
          <Exam t={t} />
          <Lab t={t} a={actions} />
        </div>
      ) : <div className="sq-dash"><p className="sq-dsmall">Making today’s plan…</p></div>}
    </section>
  );
}

/* THE DOCK: the loop's four steps as segments, then [Lessons] | [Review] [Next up]. */
export function TodayDock({ today: t, actions }: { today: Today; actions: TodayActions }) {
  const nextStep = t.steps.find(s => s.state === 'todo')?.id;
  const go = () => {
    const n = t.next;
    if (n.kind === 'lesson') actions.onLesson(n.id); else if (n.kind === 'review') actions.onReview(); else actions.onStudy(n.trackId);
  };
  return (
    <footer className="sq-dock sq-panel">
      <div className="sq-dockrow">
        <div className="sq-progress" role="img" aria-label={`Today’s loop: ${t.doneCount} of 4 steps done`}>
          <span className="sq-count"><b>{pad(t.doneCount)}</b>/04</span>
          <div className="sq-segs">
            {(t.steps.length ? t.steps : [null, null, null, null]).map((s, i) =>
              <i key={s?.id ?? i} data-state={s?.state === 'done' ? 'right' : s && s.id === nextStep ? 'now' : 'todo'} />)}
          </div>
        </div>
        <div className="sq-actions">
          <button className="sq-btn" data-kind="quiet" onClick={() => actions.onStudy(t.weak[0]?.track.id ?? 'sec')} title="A study session on your weakest track">▸ Study</button>
          <button className="sq-btn" onClick={actions.onReview}>Review</button>
          <button className="sq-btn" data-kind="primary" data-key="enter" disabled={!t.ready} onClick={go} title={t.next.label}>
            Next up <kbd>Enter</kbd>
          </button>
        </div>
      </div>
    </footer>
  );
}
