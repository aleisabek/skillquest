/* THE JOB PREP SCREEN's state: the career-path goals and the Security+ exam, measured by what the engine says is
   RETAINED RIGHT NOW. Two sources:
     the path goals   the same three goals as the vanilla Job practice list (app.js, JOBS: "Path goal" and "Future goal"
                      entries), track items only. app.js is never loaded here, so the list is restated below; keep it in
                      step with app.js. Tickets, interview reps and exams are practiced from Job prep's Practice list
                      and terminal and SQL on Hands-on (drill/); they do not move these numbers, as in app.js.
     the exam         CERTS in ../../src/exam.js (domains, weights, which fixed questions sit in each), and its own
                      examCoverage() for what a practice set can and cannot measure.

   HONEST LABELS (spec rule 7). A goal's number is the average share of its track levels retained right now (the
   engine's mastery(): cards proven and not overdue, questions right on two days and under 30 days old). It drops when
   reviews go overdue. It is a measure of practice, never "readiness" or a hiring decision, and is captioned that way.
   A locked track says how far it is from opening (unlockText), never 0% as if it had been tried. */
import { useMemo, useState } from 'react';
import { tracks } from '../data/model';
import { CERTS, engine, type LegacyCert } from '../engine/engine';
import { useProgress } from '../state/store';

/** one track a locked level is waiting on: its Level 1 average now, against the bar it must reach (engine PATH.solid) */
export interface Prereq { tid: string; name: string; at: number; of: number; met: boolean }
export interface GoalItem { tid: string; lv: number; name: string; retained: number; open: boolean; unlock: string; needs: Prereq[] }
export interface Goal { id: string; name: string; status: string; items: GoalItem[]; score: number; kind: 'path' | 'exam' }
/** fixed: fixed questions; tried: of those, ones answered at least once; generated: distinct generator sources (a
    domain's own gens plus the generators tagged with its objectives, as src/exam.js counts them); measured: practice
    exists here at all (fixed or generated), the same rule as examCoverage's domCovered. */
export interface DomainRow { n: number; name: string; weight: number; fixed: number; tried: number; retained: number; generated: number; measured: boolean }

/* [track, level] per goal, as in app.js JOBS (R.track entries) */
const PATHS: { id: string; name: string; status: string; items: [string, number][] }[] = [
  { id: 'cloud', name: 'Cloud Security Engineer', status: 'Path goal · long-term target', items: [['cloud', 1], ['cloud', 2], ['sec', 1], ['sec', 2], ['net', 1], ['linux', 1]] },
  { id: 'redteam', name: 'Penetration Tester (red team)', status: 'Path goal · long-term target', items: [['offsec', 1], ['offsec', 2], ['sec', 1], ['sec', 2], ['net', 1], ['linux', 1], ['code', 1]] },
  { id: 'soc', name: 'Junior Security / SOC Analyst', status: 'Future goal · needs Security+ first', items: [['sec', 1], ['sec', 2], ['net', 1], ['net', 2], ['linux', 1]] },
];
export const EXAM: LegacyCert | undefined = CERTS.find(c => c.code === 'SY0-701');
const trackName = (tid: string) => tracks.find(t => t.id === tid)?.name ?? tid;

function item(tid: string, lv: number): GoalItem {
  const open = engine.trackOpen(tid);
  /* floored like unlockText, so 69.6 never reads 70/70 */
  const needs = open ? [] : (engine.PATH.after[tid] ?? []).map(t => { const at = Math.floor(engine.trackL1Avg(t)), of = engine.PATH.solid; return { tid: t, name: trackName(t), at, of, met: at >= of }; });
  return { tid, lv, name: `${trackName(tid)} L${lv}`, retained: engine.mastery(tid, lv), open, unlock: open ? '' : engine.unlockText(tid), needs };
}
const average = (items: GoalItem[]) => (items.length ? Math.round(items.reduce((a, it) => a + it.retained, 0) / items.length) : 0);

/** Per domain of the exam: its weight, how many fixed questions measure it, and how many of those are retained now. */
function domains(cert: LegacyCert): DomainRow[] {
  return cert.domains.map(d => {
    const st = d.qs.map(i => engine.quizStatus(i));
    const sources = new Set([...d.gens.map(([t, sk]) => `${t}|${sk}`), ...(d.tagged ?? []).map(g => `${g.tid}|${g.sk}`)]);
    return { n: d.n, name: d.name, weight: d.w, fixed: d.qs.length, tried: st.filter(x => x !== 'new').length, retained: st.filter(x => x === 'retained').length,
      generated: sources.size, measured: d.qs.length + sources.size > 0 };
  });
}

export function useJobPrep() {
  const { S, version } = useProgress();
  const [sel, setSel] = useState('exam');
  const [view, setView] = useState<'list' | 'goal'>('list');

  const goals = useMemo<Goal[]>(() => {
    const paths = PATHS.map(p => { const items = p.items.map(([t, l]) => item(t, l)); return { id: p.id, name: p.name, status: p.status, items, score: average(items), kind: 'path' as const }; });
    /* the exam goal: the Security track's two levels, which is where the fixed Security+ questions live */
    const examItems = [item('sec', 1), item('sec', 2)];
    const exam: Goal = { id: 'exam', name: EXAM ? `Security+ ${EXAM.code}` : 'Security+', status: 'Certification · practice only', items: examItems, score: average(examItems), kind: 'exam' };
    return [exam, ...paths];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [S, version]);
  const goal = goals.find(g => g.id === sel) ?? goals[0];
  const dom = useMemo(() => (EXAM ? domains(EXAM) : []), [S, version]);   // eslint-disable-line react-hooks/exhaustive-deps
  const coverage = useMemo(() => (EXAM ? engine.examCoverage(EXAM) : null), []);
  /** the item to drill next: the weakest open one */
  const weakest = goal?.items.filter(i => i.open).sort((a, b) => a.retained - b.retained)[0];
  const at = goals.findIndex(g => g.id === goal?.id);

  return {
    goals, goal, sel, view, setView, solid: engine.PATH.solid,
    select: (id: string) => { setSel(id); setView('goal'); },
    nextGoal: () => { const n = goals[(at + 1) % goals.length]; if (n) { setSel(n.id); setView('goal'); } },
    weakest, exam: EXAM, domains: dom, coverage, examDays: engine.examDays(),
    /* the saved exam date (the same S.goal.exam Today sets), so either screen can set, change or remove it */
    examDate: (S.goal as { exam?: string } | undefined)?.exam || '', today: engine.dayStr(),
  };
}
export type JobPrep = ReturnType<typeof useJobPrep>;
