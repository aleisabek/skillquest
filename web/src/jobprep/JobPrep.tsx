/* THE JOB PREP SCREEN: the career-path goals and the Security+ exam. The state and the numbers are in
   jobprep/jobprep.ts (useJobPrep); this file only draws them. One wide card with two panes, as on Hands-on: the goals
   (option-card rows), and the chosen goal (a dial, its track levels, and for the exam its domains by weight).

   Every percentage here is "retained now" from the engine and is captioned that way (spec rule 7). */
import { useRef, type ReactNode } from 'react';
import { useGlide } from '../motion/hooks';
import { Dial } from '../motion/primitives';
import { Crumbs, Icon, pad, SCREENS } from '../shell/AppShell';
import { ListTab, useListMenu } from '../shell/ListTab';
import { setExamDate } from '../state/record';
import type { Goal, GoalItem, JobPrep } from './goals';
import { focusDomain } from './lever';

const ICON = SCREENS.find(s => s.id === 'jobprep')?.d ?? '';
const countdown = (n: number | null) => (n === null ? 'No exam date set' : n > 0 ? `${n} days to go` : n === 0 ? 'Exam day' : 'Date passed');
/** the exam date, set right here (the same saved date as Today's countdown tile and its exam focus) */
function ExamDate({ j }: { j: JobPrep }) {
  const id = 'sq-jp-examdate';
  return (
    <span className="sq-dform sq-jp-date">
      <label htmlFor={id} className="sq-dsmall">{j.examDate ? 'Exam date' : 'Set exam date'}</label>
      <input id={id} type="date" value={j.examDate} min={j.today} onChange={e => setExamDate(e.target.value)} />
      {j.examDate && <button className="sq-btn" data-kind="quiet" onClick={() => setExamDate('')}>Remove</button>}
    </span>
  );
}
const itemSeg = (it: GoalItem, solid: number) => (!it.open ? 'todo' : it.retained >= solid ? 'right' : it.retained > 0 ? 'assisted' : 'todo');

export type JobList = 'goals' | 'practice';
/** the Goals / Practice switch: it sits in the card's fixed header, so it never scrolls away with the list under it */
function JobTabs({ list, onList }: { list: JobList; onList: (l: JobList) => void }) {
  const seg = useRef<HTMLSpanElement>(null), glide = useGlide<HTMLSpanElement>(seg, '[aria-pressed="true"]', list);
  return (
    <span ref={seg} className="sq-seg sq-dr-tabs sq-glidetabs" role="group" aria-label="Show">
      <span ref={glide} className="sq-navpill sq-m-glide" aria-hidden="true" />
      <button type="button" aria-pressed={list === 'goals'} data-tab="goals" onClick={() => onList('goals')}>Goals</button>
      <button type="button" aria-pressed={list === 'practice'} data-tab="practice" onClick={() => onList('practice')}>Practice</button>
    </span>
  );
}
function GoalList({ j, list, practice }: { j: JobPrep; list: JobList; practice: ReactNode }) {
  return (
    <div className="sq-wb-list" id="sq-goal-list" data-list={list}>
      {list === 'practice' ? practice : <>
      <span className="sq-label">Goals · retained now</span>
      <div className="sq-rows sq-m-stagger" role="list" aria-label="Goals">
        {j.goals.map((g, n) => {
          const on = g.id === j.goal?.id, locked = g.items.every(i => !i.open);
          const prog = g.score >= j.solid ? 'done' : g.score > 0 ? 'started' : 'new';
          return (
            <div key={g.id} role="listitem" style={{ '--i': n }}>
              <button className="sq-opt sq-row" data-goal={g.id} data-state={on ? 'picked' : 'idle'} data-progress={prog}
                aria-current={on ? 'true' : undefined} onClick={() => j.select(g.id)}>
                <span className="sq-mark sq-rowmark" aria-hidden="true">{prog === 'done' ? '✓' : prog === 'started' ? '◐' : ''}</span>
                <span className="sq-rowtext"><b>{g.name}</b><span>{g.status}</span></span>
                <span className="sq-pill" data-tone={prog === 'done' ? 'ok' : undefined}>{locked ? '⊘ ' : ''}<b>{g.score}%</b></span>
                <span className="sr-only">{g.score} percent retained now.</span>
              </button>
            </div>
          );
        })}
      </div>
      <p className="sq-dsmall">Exams, PBQs, interview reps and tickets are under Practice. Terminal and SQL are on Hands-on.</p>
      </>}
    </div>
  );
}

function Items({ g, j, onStudy }: { g: Goal; j: JobPrep; onStudy: (tid: string) => void }) {
  return (
    <div className="sq-rows" role="list" aria-label={`${g.name}: track levels`}>
      {g.items.map(it => (
        <div key={`${it.tid}${it.lv}`} role="listitem" className="sq-jp-item" data-open={it.open}>
          <span className="sq-jp-name"><b>{it.name}</b>
            {!it.open && (it.needs.length
              ? <span className="sq-jp-needs"><span>⊘ opens at</span>
                  {/* each prerequisite is a pill that starts a Study session on that track (it says how far it is from the bar) */}
                  {it.needs.map(n => <button key={n.tid} type="button" className="sq-jp-need" data-met={n.met || undefined} onClick={() => onStudy(n.tid)}
                    title={`${n.name} Level 1 averages ${n.at} of the ${n.of} it needs. Drill it now.`}>{n.met ? '✓ ' : ''}{n.name} L1 <b>{n.at}/{n.of}</b> ›</button>)}</span>
              : <span title={`Opens when ${it.unlock}`}>⊘ opens at {it.unlock}</span>)}</span>
          <span className="sq-segs sq-jp-meter" aria-hidden="true"><i data-state={itemSeg(it, j.solid)} style={{ flexGrow: Math.max(it.retained, 1) }} /><i data-state="todo" style={{ flexGrow: Math.max(100 - it.retained, 1) }} /></span>
          <span className="sq-jp-pct">{it.open ? `${it.retained}%` : '—'}</span>
          <button className="sq-btn" data-kind="quiet" disabled={!it.open} onClick={() => onStudy(it.tid)} title={it.open ? `A Study session on ${it.name}` : `Locked: opens at ${it.unlock}`}>Drill</button>
          <span className="sr-only">{it.open ? `${it.retained} percent retained now.` : `Locked. Opens at ${it.unlock}.`}</span>
        </div>
      ))}
    </div>
  );
}

/* One line per domain, from the same counts as the summary under the list: fixed-question retention (or that there are
   none), then generated practice by distinct generator, or that the domain has no practice at all. */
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
      <span className="sq-label">{j.exam.code} domains · by the real exam’s weight</span>
      {top && focus && (
        <p className="sq-jp-lever" role="note">
          <b>◎ {focus.basis === 'retention' ? 'High-weight domain with low practice retention' : 'High-weight practice area'}: {top.n}. {top.name}</b>
          <span>{focus.basis === 'retention'
            ? `${top.weight}% of the exam by weight; ${top.retained} of ${top.fixed} fixed questions retained.`
            : `${top.weight}% of the exam by weight. Not enough practice history yet to rank weak spots.`}</span>
        </p>
      )}
      <div className="sq-rows" role="list" aria-label="Exam domains">
        {j.domains.map(d => (
          <div key={d.n} role="listitem" className="sq-jp-item sq-jp-dom" data-open={d.measured} data-lever={d.n === lever || undefined}>
            <span className="sq-jp-name"><b>{d.n}. {d.name}</b>
              <span>{domainLine(d)}</span>
            </span>
            <span className="sq-jp-pct" title="Share of the real exam">{d.weight}%</span>
          </div>
        ))}
      </div>
      {j.coverage && (
        <p className="sq-dsmall">
          Practice available in {covered} of {j.domains.length} domains{covered < j.domains.length ? ` (${j.coverage.w}% of the real exam by weight)` : ''}.
          {j.domains.some(d => !d.measured) && ` No practice yet: ${j.domains.filter(d => !d.measured).map(d => d.name).join(', ')}.`}
          {' '}Practice exams and PBQs: Practice, in the list.
        </p>
      )}
    </>
  );
}

function GoalPane({ j, g, onStudy }: { j: JobPrep; g: Goal; onStudy: (tid: string) => void }) {
  return (
    <div className="sq-wb-lab">
      <div className="sq-wb-head">
        <div className="sq-zone">
          <span className="sq-label">{g.status}</span>
          <h2 className="sq-wb-title">{g.name}</h2>
          {g.kind === 'exam' && <span className="sq-dsmall">{countdown(j.examDays)} · {j.exam?.real}</span>}
          {g.kind === 'exam' && <ExamDate j={j} />}
        </div>
        <Dial key={g.id} value={g.score / 100} tone={g.score >= j.solid ? 'ok' : undefined}
          label={`${g.name}: ${g.score} percent of its track levels retained now. A practice measure, not a readiness score.`}>{g.score}%</Dial>
      </div>
      <p className="sq-wb-goal">
        The average share of these track levels you have retained right now. It drops when reviews go overdue. A measure of practice, not a hiring decision.
      </p>
      <Items g={g} j={j} onStudy={onStudy} />
      {g.kind === 'exam' && <ExamDomains j={j} />}
    </div>
  );
}

export function JobPrepStage({ jobprep: j, onStudy, list, onList, practice }: { jobprep: JobPrep; onStudy: (tid: string) => void; list: JobList; onList: (l: JobList) => void; practice: ReactNode }) {
  const [menu, setMenu] = useListMenu('jobprep');
  return (
    <section className="sq-frame sq-panel" data-size="wide" data-view={j.view === 'goal' ? 'lab' : 'list'} data-enter="rise" aria-label="Job prep">
      <header className="sq-framehead">
        <span className="sq-mode" data-mode="jobprep" role="img" aria-label="Job prep: what you have retained, against each goal" title="Job prep: what you have retained, against each goal">
          <Icon d={ICON} /><span>Goals</span>
        </span>
        <button className="sq-btn sq-wb-back" data-kind="quiet" onClick={() => j.setView('list')}>‹ All goals</button>
        <Crumbs items={['Job prep', 'Paths and certification']} />
        <span className="sq-pill" data-priority="2" title="Security+ exam countdown">SY0-701 <b>{j.examDays === null ? 'no date' : j.examDays >= 0 ? `T-${j.examDays}d` : 'passed'}</b></span>
        <JobTabs list={list} onList={onList} />
      </header>
      <div className="sq-wb" data-menu={menu ? 'open' : 'closed'}>
        <GoalList j={j} list={list} practice={practice} />
        {j.goal && <GoalPane j={j} g={j.goal} onStudy={onStudy} />}
        <ListTab open={menu} onToggle={setMenu} controls="sq-goal-list" noun="goal list" word={list === 'practice' ? 'Practice' : 'Goals'} />
      </div>
    </section>
  );
}

/* THE DOCK: one segment per track level of the chosen goal (solid = at the path's bar, half = started), then
   Goals:    [Goals] | [Next goal] [Drill the weakest level]
   Practice: [‹ Goals] | [PBQ round] [Security+ practice exam, 20 questions]
   Same three slots in both, and each says what it starts: the dock never launches a goal drill under the practice list. */
export function JobPrepDock({ jobprep: j, onStudy, list, onList, practice }: { jobprep: JobPrep; onStudy: (tid: string) => void; list: JobList; onList: (l: JobList) => void; practice: { pbq: () => void; exam: () => void } }) {
  const g = j.goal, items = g?.items ?? [];
  const solidN = items.filter(i => i.open && i.retained >= j.solid).length;
  const toList = () => {
    const list = document.querySelector<HTMLElement>('.sq-wb-list');
    if (list && !list.getClientRects().length) j.setView('list');
    else list?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
  };
  return (
    <footer className="sq-dock sq-panel">
      <div className="sq-dockrow">
        <div className="sq-progress" role="img" aria-label={`${solidN} of ${items.length} track levels at ${j.solid}% retained or more`}>
          <span className="sq-count"><b>{pad(solidN)}</b>/{pad(items.length)}</span>
          <div className="sq-segs">{items.map(i => <i key={`${i.tid}${i.lv}`} data-state={itemSeg(i, j.solid)} />)}</div>
        </div>
        {list === 'practice' ? (
        <div className="sq-actions">
          <button className="sq-btn" data-kind="quiet" onClick={() => onList('goals')}>‹ Goals</button>
          <button className="sq-btn" onClick={practice.pbq} title="A round of performance-based tasks">PBQ round</button>
          <button className="sq-btn" data-kind="primary" data-key="enter" onClick={practice.exam} title="A timed SY0-701 practice exam: 20 questions in 20 minutes">
            SY0-701 exam · 20 <kbd>Enter</kbd>
          </button>
        </div>
        ) : (
        <div className="sq-actions">
          <button className="sq-btn" data-kind="quiet" onClick={toList}>☰ Goals</button>
          <button className="sq-btn" onClick={j.nextGoal}>Next goal ›</button>
          <button className="sq-btn" data-kind="primary" data-key="enter" disabled={!j.weakest} onClick={() => j.weakest && onStudy(j.weakest.tid)}
            title={j.weakest ? `A Study session on ${j.weakest.name}, the weakest open level here` : 'Every level here is locked'}>
            Drill weakest <kbd>Enter</kbd>
          </button>
        </div>
        )}
      </div>
    </footer>
  );
}
