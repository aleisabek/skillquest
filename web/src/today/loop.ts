/* THE TODAY SCREEN's state: the daily loop, the streak, reviews due, the exam countdown and the weakest tracks.
   Every number here is the engine's own (../../src/engine.js): todaySteps(), dueReviewCount(), isFullDay(), mastery(),
   examDays(). Nothing is estimated in this file; it only reads, orders and names.

   The loop has four steps (README, "Daily learning loop"): LEARN today's lessons, PRACTICE them, APPLY one ticket or
   interview rep, REVIEWS. This preview can do Learn (the Guide screen) and Reviews (Study and the Review screen).
   Practice and Apply are not built here yet, so they say so (spec rule 7) instead of offering a button that does nothing. */
import { useEffect } from 'react';
import { lessons, tracks, type Track } from '../data/model';
import { engine, type TodaySteps } from '../engine/engine';
import { labs, type Lab } from '../handson/labs';
import { useProgress } from '../state/store';

export type StepId = 'learn' | 'practice' | 'apply' | 'reviews';
export type StepState = 'done' | 'todo' | 'off';
export interface LoopStep { id: StepId; name: string; state: StepState; detail: string }
/** what the one main button does: open a lesson, open Review, or study a track */
export type NextUp = { kind: 'lesson'; id: string; label: string } | { kind: 'review'; label: string } | { kind: 'study'; trackId: string; label: string };
export type DayCell = 'full' | 'part' | 'miss' | 'today';

const lessonName = (id: string) => lessons.find(l => l.id === id)?.name ?? engine.skillById(id)?.sk ?? id;
/** tracks Study can run (it needs cards or questions), that are open on the path */
const studyable = (t: Track) => engine.trackOpen(t.id) && engine.levelStats(t.id, 1).total > 0;

/** The last 14 days, oldest first: a full day, a day with some of the loop done, nothing, or today (until it is full). The vanilla dayState(). */
function dayStrip(): { day: string; cell: DayCell }[] {
  const S = engine.getState(), today = engine.dayStr(), out: { day: string; cell: DayCell }[] = [];
  for (let k = 13; k >= 0; k--) {
    const day = engine.addDays(today, -k), r = S.days[day];
    const cell: DayCell = engine.isFullDay(r) ? 'full' : k === 0 ? 'today' : r && engine.STEP_KEYS.some(s => r[s]) ? 'part' : 'miss';
    out.push({ day, cell });
  }
  return out;
}

/** `active`: Today is the screen showing. Its open-time checks (which may save) run only then. */
export function useToday(active: boolean) {
  const { S } = useProgress();
  const today = engine.dayStr();
  const planned = (S.plan as { day?: string } | undefined)?.day === today;
  /* When Today opens: the vanilla app's own check (a day with something done re-checks its flags, otherwise only the
     reviews are checked), and today's plan is made if it does not exist yet. Both may save, so they run in an effect,
     never during a render. */
  useEffect(() => {
    if (!active) return;
    if (engine.getState().days[engine.dayStr()]) engine.afterStep(); else engine.checkReviews();
  }, [active]);
  useEffect(() => { if (active && !planned) engine.dailyPlan(); }, [active, planned]);

  const st: TodaySteps | null = active && planned ? engine.todaySteps() : null;
  const due = engine.dueReviewCount(), doneReviews = st?.day.reviews ?? 0;
  const full = engine.isFullDay(S.days[today]);

  const todo = st?.lessons.filter(l => l.state === 'todo') ?? [];
  const steps: LoopStep[] = st ? [
    { id: 'learn', name: 'Learn', state: st.learn ? 'done' : 'todo',
      detail: st.learn ? 'Today’s lessons are read or healthy' : `${todo.length} lesson${todo.length === 1 ? '' : 's'} to read` },
    { id: 'practice', name: 'Practice', state: st.practiced ? 'done' : 'off',
      detail: st.practiced ? 'Practiced' : 'Mixed practice: not connected in this preview' },
    { id: 'apply', name: 'Apply', state: st.applied ? 'done' : 'off',
      detail: st.applied ? 'Rep done' : `${st.plan.apply?.kind === 'iv' ? 'Interview rep' : 'Ticket'}: not connected in this preview` },
    { id: 'reviews', name: 'Reviews', state: st.reviewed ? 'done' : 'todo',
      detail: st.reviewed ? 'Handled for today' : `${due} due · ${doneReviews} of ${engine.REVIEW_CAP} done` },
  ] : [];
  const doneCount = steps.filter(s => s.state === 'done').length;

  /* the weakest open tracks, by the share of Level 1 that is retained right now */
  const weak = tracks.filter(studyable).map(t => ({ track: t, retained: engine.mastery(t.id, 1) }))
    .sort((a, b) => a.retained - b.retained || a.track.name.localeCompare(b.track.name)).slice(0, 3);

  /* NEXT UP, in the loop's own order, among the steps this preview can do */
  const firstLesson = todo[0];
  const next: NextUp = firstLesson ? { kind: 'lesson', id: firstLesson.id, label: `Lesson: ${lessonName(firstLesson.id)}` }
    : st && !st.reviewed && due > 0 ? { kind: 'review', label: `Reviews (${due} due)` }
      : { kind: 'study', trackId: weak[0]?.track.id ?? 'sec', label: `Study ${weak[0]?.track.name ?? 'Security'}` };

  /* one lab to try: one that practices today's lessons first, else the first one not passed yet */
  const planLab = st?.plan.ids.map(id => engine.labForLesson(id)).find(l => l && !S.labs?.[l.id]);
  const lab: Lab | undefined = (planLab && labs.find(l => l.id === planLab.id)) || labs.find(l => !S.labs?.[l.id]);

  const strip = dayStrip();
  const liveStreak = S.lastFull === today || S.lastFull === engine.addDays(today, -1) ? S.streak : 0;
  const goal = S.goal as { exam?: string } | undefined;

  return {
    ready: !!st, today, steps, doneCount, full, next, due, doneReviews, reviewCap: engine.REVIEW_CAP, reviewed: !!st?.reviewed,
    lessons: st?.lessons.map(l => ({ ...l, name: lessonName(l.id) })) ?? [],
    weak, lab, strip, streak: liveStreak, best: S.best || 0,
    examDate: goal?.exam || '', examDays: engine.examDays(),
  };
}
export type Today = ReturnType<typeof useToday>;
