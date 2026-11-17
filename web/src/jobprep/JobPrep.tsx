/* THE JOB PREP SCREEN: the career-path goals and the Security+ exam. The state and the numbers are in
   jobprep/jobprep.ts (useJobPrep); this file only draws them. One wide card with two panes, as on Hands-on: the goals
   (option-card rows), and the chosen goal (a dial, its track levels, and for the exam its domains by weight).

   Every percentage here is "retained now" from the engine and is captioned that way (spec rule 7). */
import { useRef, type ReactNode } from 'react';
import { useGlide } from '../motion/hooks';
import { Dial } from '../motion/primitives';
import { Icon, pad, SCREENS } from '../shell/AppShell';
import type { Goal, GoalItem, JobPrep } from './goals';
import { biggestGain } from './lever';

const ICON = SCREENS.find(s => s.id === 'jobprep')?.d ?? '';
const countdown = (n: number | null) => (n === null ? 'No exam date set (Today screen)' : n > 0 ? `${n} days to go` : n === 0 ? 'Exam day' : 'Date passed');
const itemSeg = (it: GoalItem, solid: number) => (!it.open ? 'todo' : it.retained >= solid ? 'right' : it.retained > 0 ? 'assisted' : 'todo');

export type JobList = 'goals' | 'practice';
function GoalList({ j, list, onList, practice }: { j: JobPrep; list: JobList; onList: (l: JobList) => void; practice: ReactNode }) {
  const seg = useRef<HTMLSpanElement>(null), glide = useGlide<HTMLSpanElement>(seg, '[aria-pressed="true"]', list);
  return (
    <div className="sq-wb-list" data-list={list}>
      <span ref={seg} className="sq-seg sq-dr-tabs sq-glidetabs" role="group" aria-label="Show">
      <span ref={glide} className="sq-navpill sq-m-glide" aria-hidden="true" />
        <button type="button" aria-pressed={list === 'goals'} data-tab="goals" onClick={() => onList('goals')}>Goals</button>
        <button type="button" aria-pressed={list === 'practice'} data-tab="practice" onClick={() => onList('practice')}>Practice</button>
      </span>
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

function ExamDomains({ j }: { j: JobPrep }) {
  if (!j.exam) return null;
  const lever = biggestGain(j.domains), top = j.domains.find(d => d.n === lever);
  return (
    <>
      <span className="sq-label">{j.exam.code} domains · by the real exam’s weight</span>
      {top && <p className="sq-jp-lever" role="note"><b>◎ Biggest gain: {top.n}. {top.name}</b><span>{top.weight}% of the exam, {top.retained} of {top.fixed} fixed questions retained. Practice here moves your score the most.</span></p>}
      <div className="sq-rows" role="list" aria-label="Exam domains">
        {j.domains.map(d => (
          <div key={d.n} role="listitem" className="sq-jp-item sq-jp-dom" data-open={d.measured} data-lever={d.n === lever || undefined}>
            <span className="sq-jp-name"><b>{d.n}. {d.name}</b>
              <span>{!d.measured ? 'Unmeasured: no questions here yet' : `${d.retained} of ${d.fixed} fixed questions retained${d.generated ? ` · ${d.generated} generated sets in the current app` : ''}`}</span>
            </span>
            <span className="sq-jp-pct" title="Share of the real exam">{d.weight}%</span>
          </div>
        ))}
      </div>
      {j.coverage && (
        <p className="sq-dsmall">
          Practice questions cover {j.coverage.n} of {j.coverage.of} domains ({j.coverage.w}% of the real exam by weight).
          {j.coverage.missing.length > 0 && ` Unmeasured: ${j.coverage.missing.map(d => d.name).join(', ')}.`}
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
        </div>
        <Dial key={`${g.id}:${g.score}`} value={g.score / 100} tone={g.score >= j.solid ? 'ok' : undefined}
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
  return (
    <section className="sq-frame sq-panel" data-size="wide" data-view={j.view === 'goal' ? 'lab' : 'list'} data-enter="rise" aria-label="Job prep">
      <header className="sq-framehead">
        <span className="sq-mode" data-mode="jobprep" role="img" aria-label="Job prep: what you have retained, against each goal" title="Job prep: what you have retained, against each goal">
          <Icon d={ICON} /><span>Goals</span>
        </span>
        <button className="sq-btn sq-wb-back" data-kind="quiet" onClick={() => j.setView('list')}>‹ All goals</button>
        <span className="sq-crumbs sq-label"><span>Job prep</span><i aria-hidden="true">›</i><span>Paths and certification</span></span>
        <span className="sq-pill" data-priority="2" title="Security+ exam countdown">SY0-801 <b>{j.examDays === null ? 'no date' : j.examDays >= 0 ? `T-${j.examDays}d` : 'passed'}</b></span>
      </header>
      <div className="sq-wb">
        <GoalList j={j} list={list} onList={onList} practice={practice} />
        {j.goal && <GoalPane j={j} g={j.goal} onStudy={onStudy} />}
      </div>
    </section>
  );
}

/* THE DOCK: one segment per track level of the chosen goal (solid = at the path's bar, half = started), then
   [All goals] | [Next goal] [Drill the weakest level]. */
export function JobPrepDock({ jobprep: j, onStudy }: { jobprep: JobPrep; onStudy: (tid: string) => void }) {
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
        <div className="sq-actions">
          <button className="sq-btn" data-kind="quiet" onClick={toList}>☰ Goals</button>
          <button className="sq-btn" onClick={j.nextGoal}>Next goal ›</button>
          <button className="sq-btn" data-kind="primary" data-key="enter" disabled={!j.weakest} onClick={() => j.weakest && onStudy(j.weakest.tid)}
            title={j.weakest ? `A Study session on ${j.weakest.name}, the weakest open level here` : 'Every level here is locked'}>
            Drill weakest <kbd>Enter</kbd>
          </button>
        </div>
      </div>
    </footer>
  );
}
