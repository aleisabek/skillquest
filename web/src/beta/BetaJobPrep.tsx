/* BETA JOB PREP (Dec 6): the career-path goals and the Security+ exam, and the practice that lives with them (practice
   exams, PBQs, interview reps, tickets). Every number is Stable's (jobprep/goals.ts useJobPrep: "retained now" from the
   engine, captioned that way) and every Start runs on Stable's drill logic (drill/drills.ts), so the records are the
   same in both editions. Only the layout and materials are Beta's: the list on the left, the chosen goal as glass. */
import { CERTS, SCEN } from '../engine/engine';
import { examHistory, ivCategories, PBQ_ROUND, ticketBest, type Drills } from '../drill/drills';
import type { Goal, GoalItem, JobPrep } from '../jobprep/goals';
import { focusDomain } from '../jobprep/lever';
import { pad } from '../shell/AppShell';
import { setExamDate } from '../state/record';

export type JobList = 'goals' | 'practice';
const countdown = (n: number | null) => (n === null ? 'No exam date set' : n > 0 ? `${n} days to go` : n === 0 ? 'Exam day' : 'Date passed');
const itemR = (it: GoalItem, solid: number) => (!it.open ? undefined : it.retained >= solid ? 'right' : it.retained > 0 ? 'assisted' : undefined);

function Tabs({ list, onList }: { list: JobList; onList: (l: JobList) => void }) {
  return (
    <div className="b-seg" role="group" aria-label="Show">
      <button type="button" className="b-btn" data-size="s" aria-pressed={list === 'goals'} onClick={() => onList('goals')}>Goals</button>
      <button type="button" className="b-btn" data-size="s" aria-pressed={list === 'practice'} onClick={() => onList('practice')}>Practice</button>
    </div>
  );
}

function Row({ name, sub, value, tone, go, label = 'Start', title, attr }: { name: string; sub: string; value?: string; tone?: 'ok'; go: () => void; label?: string; title?: string; attr?: Record<string, string> }) {
  return (
    <div role="listitem" className="b-drrow b-conrow" {...attr}>
      <span><b>{name}</b><small>{sub}</small></span>
      {value !== undefined && <span className="b-drpct" data-tone={tone}>{value}</span>}
      <button className="b-btn" data-size="s" onClick={go} title={title} aria-label={`${label}: ${name}`}>{label}</button>
    </div>
  );
}

const EXAM_CERTS = ['secplus8', 'secplus', 'netplus'];
function Practice({ d }: { d: Drills }) {
  const cats = ivCategories();
  return (
    <>
      <span className="b-kicker">Practice exams · timed, no feedback until you submit</span>
      <div className="b-rowlist" role="list" aria-label="Practice exams">
        {CERTS.filter(c => EXAM_CERTS.includes(c.id)).flatMap(c => {
          const h = examHistory(c.id), best = h.length ? Math.max(...h.map(x => x.pct)) : null;
          return [20, 45].map(n => (
            <Row key={c.id + n} attr={{ 'data-practice': `exam:${c.id}:${n}` }} name={`${c.code} · ${n} questions`} go={() => d.start.exam(c.id, n)}
              sub={`${n} minutes${n === 20 && h.length ? ` · ${h.length} tr${h.length === 1 ? 'y' : 'ies'}` : ''}`} value={n === 20 && best !== null ? `best ${best}%` : undefined} tone={best !== null && best >= 85 ? 'ok' : undefined} />
          ));
        })}
      </div>
      <span className="b-kicker">Performance-based</span>
      <div className="b-rowlist" role="list" aria-label="Performance-based questions">
        <Row attr={{ 'data-practice': 'pbq' }} name="PBQ round" sub={`${PBQ_ROUND} hands-on tasks: firewall rules, logs, risk math, matching`} go={() => { d.start.pbq(); }} />
      </div>
      <span className="b-kicker">Interview reps · say it out loud</span>
      <div className="b-rowlist" role="list" aria-label="Interview practice">
        {cats.map(c => <Row key={c.id} attr={{ 'data-practice': `iv:${c.id}` }} name={c.name} sub={`${c.list.length} questions`} value={`${c.okay}/${c.list.length}`} tone={c.okay === c.list.length && c.list.length ? 'ok' : undefined}
          go={() => d.start.iv(c.list, c.name, 'jobprep')} title="Rated Okay or better / questions" />)}
      </div>
      <span className="b-kicker">Tickets · what would you actually do?</span>
      <div className="b-rowlist" role="list" aria-label="Ticket scenarios">
        {SCEN.map((s, i) => { const b = ticketBest(s.id);
          return <Row key={s.id} attr={{ 'data-practice': `ticket:${i}` }} name={s.title} sub={s.role} value={b === undefined ? undefined : `${b}%`} tone={b !== undefined && b >= 90 ? 'ok' : undefined} go={() => d.start.ticket(i, 'jobprep')} />; })}
      </div>
    </>
  );
}

function GoalList({ j }: { j: JobPrep }) {
  return (
    <>
      <span className="b-kicker">Goals · retained now</span>
      <div className="b-rowlist" role="list" aria-label="Goals">
        {j.goals.map(g => {
          const on = g.id === j.goal?.id, locked = g.items.every(i => !i.open);
          const prog = g.score >= j.solid ? 'done' : g.score > 0 ? 'started' : 'new';
          return (
            <div key={g.id} role="listitem">
              <button className="b-rvrow" data-goal={g.id} aria-current={on ? 'true' : undefined} onClick={() => j.select(g.id)}>
                <span className="b-rowtitle"><i data-tone={prog === 'done' ? 'ok' : prog === 'started' ? 'due' : undefined} aria-hidden="true">{prog === 'done' ? '✓ ' : prog === 'started' ? '◐ ' : ''}</i>{g.name}</span>
                <span className="b-chip" data-tone={prog === 'done' ? 'ok' : undefined}>{locked ? '⊘ ' : ''}<b>{g.score}%</b></span>
                <small>{g.status}</small>
                <span className="b-sr">{g.score} percent retained now.</span>
              </button>
            </div>
          );
        })}
      </div>
      <p className="b-small">Exams, PBQs, interview reps and tickets are under Practice. Terminal and SQL are on Hands-on.</p>
    </>
  );
}

function Items({ g, j, onStudy }: { g: Goal; j: JobPrep; onStudy: (tid: string) => void }) {
  return (
    <div className="b-rowlist" role="list" aria-label={`${g.name}: track levels`}>
      {g.items.map(it => (
        <div key={`${it.tid}${it.lv}`} role="listitem" className="b-drrow b-jprow" data-open={it.open}>
          <span><b>{it.name}</b>
            {!it.open && (it.needs.length
              ? <span className="b-jpneeds"><small>⊘ opens at</small>
                  {it.needs.map(n => <button key={n.tid} type="button" className="b-chip b-chipbtn" data-tone={n.met ? 'ok' : undefined} onClick={() => onStudy(n.tid)}
                    title={`${n.name} Level 1 averages ${n.at} of the ${n.of} it needs. Drill it now.`}>{n.met ? '✓ ' : ''}{n.name} L1 <b>{n.at}/{n.of}</b> ›</button>)}</span>
              : <small title={`Opens when ${it.unlock}`}>⊘ opens at {it.unlock}</small>)}</span>
          <span className="b-bar b-jpbar" aria-hidden="true"><i data-k={itemR(it, j.solid) === 'right' ? 'retained' : 'fading'} style={{ width: `${it.open ? it.retained : 0}%` }} /></span>
          <span className="b-drpct" data-tone={itemR(it, j.solid) === 'right' ? 'ok' : undefined}>{it.open ? `${it.retained}%` : '—'}</span>
          <button className="b-btn" data-size="s" disabled={!it.open} onClick={() => onStudy(it.tid)} title={it.open ? `A Study session on ${it.name}` : `Locked: opens at ${it.unlock}`} aria-label={`Drill ${it.name}`}>Drill</button>
          <span className="b-sr">{it.open ? `${it.retained} percent retained now.` : `Locked. Opens at ${it.unlock}.`}</span>
        </div>
      ))}
    </div>
  );
}

function domainLine(d: JobPrep['domains'][number]) {
  if (!d.measured) return 'No practice yet: no fixed questions or generators';
  const fixed = d.fixed ? `${d.retained} of ${d.fixed} fixed questions retained` : 'Fixed-question retention: unavailable (no fixed questions)';
  const gen = d.generated ? ` · generated practice available (${d.generated} generator${d.generated === 1 ? '' : 's'})` : '';
  return fixed + gen;
}
function ExamDomains({ j }: { j: JobPrep }) {
  if (!j.exam) return null;
  const focus = focusDomain(j.domains), lever = focus?.n ?? null, top = j.domains.find(d => d.n === lever);
  const covered = j.domains.filter(d => d.measured).length;
  return (
    <>
      <span className="b-kicker">{j.exam.code} domains · by the real exam’s weight</span>
      {top && focus && (
        <p className="b-note b-drnote" role="note">
          <b>◎ {focus.basis === 'retention' ? 'High-weight domain with low practice retention' : 'High-weight practice area'}: {top.n}. {top.name}</b>
          <span>{focus.basis === 'retention'
            ? `${top.weight}% of the exam by weight; ${top.retained} of ${top.fixed} fixed questions retained.`
            : `${top.weight}% of the exam by weight. Not enough practice history yet to rank weak spots.`}</span>
        </p>
      )}
      <div className="b-rowlist" role="list" aria-label="Exam domains">
        {j.domains.map(d => (
          <div key={d.n} role="listitem" className="b-drrow" data-open={d.measured} data-lever={d.n === lever || undefined}>
            <span><b>{d.n}. {d.name}</b><small>{domainLine(d)}</small></span>
            <span className="b-drpct" title="Share of the real exam">{d.weight}%</span>
          </div>
        ))}
      </div>
      {j.coverage && (
        <p className="b-small">
          Practice available in {covered} of {j.domains.length} domains{covered < j.domains.length ? ` (${j.coverage.w}% of the real exam by weight)` : ''}.
          {j.domains.some(d => !d.measured) && ` No practice yet: ${j.domains.filter(d => !d.measured).map(d => d.name).join(', ')}.`}
        </p>
      )}
    </>
  );
}

function GoalPane({ j, g, onStudy }: { j: JobPrep; g: Goal; onStudy: (tid: string) => void }) {
  const id = 'b-jp-examdate';
  return (
    <section className="b-glass b-col b-jpgoal" data-z="near" data-settle aria-label={g.name}>
      <button className="b-btn b-jpback" data-size="s" data-kind="quiet" onClick={() => j.setView('list')}>‹ All goals</button>
      <div className="b-head">
        <div className="b-col" data-gap="s">
          <span className="b-kicker" data-tone="signal">{g.status}</span>
          <h2 className="b-h1">{g.name}</h2>
          {g.kind === 'exam' && <span className="b-small">{countdown(j.examDays)} · {j.exam?.real}</span>}
        </div>
        <span className="b-grow" />
        <p className="b-num b-drbig" data-tone={g.score >= j.solid ? 'ok' : undefined} aria-label={`${g.name}: ${g.score} percent of its track levels retained now. A practice measure, not a readiness score.`}>{g.score}%</p>
      </div>
      {g.kind === 'exam' && (
        <div className="b-row">
          <label className="b-small" htmlFor={id}>{j.examDate ? 'Exam date' : 'Set exam date'}</label>
          <input id={id} className="b-input" type="date" value={j.examDate} min={j.today} onChange={e => setExamDate(e.target.value)} />
          {j.examDate && <button className="b-btn" data-size="s" data-kind="quiet" onClick={() => setExamDate('')}>Remove</button>}
        </div>
      )}
      <p className="b-p">The average share of these track levels you have retained right now. It drops when reviews go overdue. A measure of practice, not a hiring decision.</p>
      <Items g={g} j={j} onStudy={onStudy} />
      {g.kind === 'exam' && <ExamDomains j={j} />}
    </section>
  );
}

export function BetaJobPrepStage({ jobprep: j, drills: d, onStudy, list, onList }: { jobprep: JobPrep; drills: Drills; onStudy: (tid: string) => void; list: JobList; onList: (l: JobList) => void }) {
  return (
    <div className="b-jobs" data-view={list === 'practice' ? 'list' : j.view}>
      <section className="b-flat b-col b-jplist" aria-label={list === 'practice' ? 'Practice' : 'Goals'}>
        <Tabs list={list} onList={onList} />
        {list === 'practice' ? <Practice d={d} /> : <GoalList j={j} />}
      </section>
      {j.goal && <GoalPane j={j} g={j.goal} onStudy={onStudy} />}
    </div>
  );
}

export function BetaJobPrepDock({ jobprep: j, drills: d, onStudy, list, onList }: { jobprep: JobPrep; drills: Drills; onStudy: (tid: string) => void; list: JobList; onList: (l: JobList) => void }) {
  const items = j.goal?.items ?? [], solidN = items.filter(i => i.open && i.retained >= j.solid).length;
  return (
    <>
      <span className="b-count" role="img" aria-label={`${solidN} of ${items.length} track levels at ${j.solid}% retained or more`}><b>{pad(solidN)}</b>/{pad(items.length)}</span>
      <div className="b-progress b-grow" aria-hidden="true">{items.map(i => <i key={`${i.tid}${i.lv}`} data-r={itemR(i, j.solid)} />)}</div>
      {list === 'practice' ? (
        <>
          <button className="b-btn" data-kind="quiet" onClick={() => onList('goals')}>‹ Goals</button>
          <button className="b-btn" onClick={() => { d.start.pbq(); }} title="A round of performance-based tasks">PBQ round</button>
          <button className="b-btn" data-kind="main" onClick={() => { d.start.exam('secplus8', 20); }} title="A timed SY0-801 practice exam: 20 questions in 20 minutes">SY0-801 exam · 20 <kbd>Enter</kbd></button>
        </>
      ) : (
        <>
          <button className="b-btn" data-kind="quiet" onClick={() => onList('practice')}>Practice ›</button>
          <button className="b-btn" onClick={j.nextGoal}>Next goal ›</button>
          <button className="b-btn" data-kind="main" disabled={!j.weakest} onClick={() => j.weakest && onStudy(j.weakest.tid)}
            title={j.weakest ? `A Study session on ${j.weakest.name}, the weakest open level here` : 'Every level here is locked'}>Drill weakest <kbd>Enter</kbd></button>
        </>
      )}
    </>
  );
}
