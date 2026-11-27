/* THE TODAY SCREEN's state: the daily loop, the streak, reviews due, the exam countdown and the weakest tracks.
   Every number here is the engine's own (../../src/engine.js): todaySteps(), dueReviewCount(), isFullDay(), mastery(),
   examDays(). Nothing is estimated in this file; it only reads, orders and names.

   The loop has four steps (README, "Daily learning loop"): LEARN today's lessons (the Guide screen), PRACTICE them (one
   mixed set, drill/drills.ts), APPLY one ticket or interview rep (drill/drills.ts), REVIEWS (Study and the Review screen). */
import { useEffect } from 'react';
import { lessons, tracks, type Track } from '../data/model';
import { engine, IV, SCEN, type TodaySteps } from '../engine/engine';
import { labs, type Lab } from '../handson/labs';
import { useProgress } from '../state/store';

export type StepId = 'learn' | 'practice' | 'apply' | 'reviews';
/* clear: satisfied because there was nothing to do (an empty review queue). It counts toward the loop like done, but
   is shown apart from work the learner actually finished. */
export type StepState = 'done' | 'clear' | 'todo';
export interface LoopStep { id: StepId; name: string; state: StepState; detail: string }
/** what the one main button does: open a lesson, start the mixed set, start the Apply rep, open Review, or study a track */
export type NextUp = { kind: 'lesson'; id: string; label: string } | { kind: 'practice' | 'apply' | 'review'; label: string } | { kind: 'study'; trackId: string; label: string };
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

/** Is the review queue big enough to mention while Practice is next? (Until Nov 27 this moved Reviews ahead of
    Practice and Apply; Alei asked for the loop's own order, so now it only adds a note.) `due`: reviews due now; `cap`: how many
    reviews a day counts (engine.REVIEW_CAP); `examDays`: days to the exam date, or null when none is set.
    The trade-off: reviews are on a forgetting clock (an overdue card is decaying while you do something else), while
    practice is new learning that is best done while the lesson is fresh. Lessons always come first either way.
    The rule (AUTONOMOUS_DECISIONS.md, V2 decision 1): reviews jump the queue when a full day's worth is waiting
    (due >= cap), or when the exam is 14 days away or less and half a day's worth is waiting (due >= cap / 2): close to
    the exam, keeping what you already know beats adding new material. Otherwise the vanilla order stands. */
export const REVIEWS_EXAM_WINDOW = 14;
export function reviewsFirst(due: number, cap: number, examDays: number | null = null): boolean {
  if (due <= 0) return false;
  if (due >= cap) return true;
  return examDays !== null && examDays >= 0 && examDays <= REVIEWS_EXAM_WINDOW && due >= Math.ceil(cap / 2);
}

/** THE EXAM-FOCUS SESSION, ported from the vanilla app (src/app.js sessionStops): while an SY0-801 exam date is set
    and not past, Today shows it first. Stops: a PBQ round, the weakest Security+ skill, and a 20-question practice
    exam when none was taken in the last three days. Done-ness is read from saved data only (the day's sPbq flag, the
    skill's last practice day, the exam history); nothing new is saved. The vanilla acronyms round is left out: web/
    has no acronyms drill yet (decision logged). */
export type FocusStop = { k: 'pbq' | 'weak' | 'exam'; name: string; mins: number; done: boolean; skillId?: string };
export function weakSecSkill() {
  const list = engine.allSkills().filter(s => s.id.startsWith('quiz:sec:') && !/acron/i.test(s.id));
  return list.slice().sort((a, b) => engine.skillScore(a.id) - engine.skillScore(b.id) || a.id.localeCompare(b.id))[0];
}
export function focusStops(): FocusStop[] {
  const S = engine.getState() as unknown as { days: Record<string, Record<string, unknown> | undefined>; exams?: { cert: string; date: string }[]; mastery?: Record<string, { last?: string }> };
  const day = engine.dayStr(), rec = S.days[day] ?? {};
  const ex = (S.exams ?? []).filter(e => e.cert === 'secplus8');
  const examToday = ex.some(e => e.date === day), examRecent = ex.some(e => e.date < day && e.date >= engine.addDays(day, -2));
  const w = weakSecSkill(), M = S.mastery ?? {};
  const stops: FocusStop[] = [{ k: 'pbq', name: 'PBQ round', mins: 12, done: !!rec.sPbq }];
  if (w) stops.push({ k: 'weak', name: `Weakest Security+ skill: ${w.sk}`, mins: 8, done: M[w.id]?.last === day, skillId: w.id });
  if (!examRecent) stops.push({ k: 'exam', name: 'Practice exam, 20 questions', mins: 20, done: examToday });
  return stops;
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
  }, [active, today]);   // R-10: and again when the local day changes with Today open
  useEffect(() => { if (active && !planned) engine.dailyPlan(); }, [active, planned]);

  const st: TodaySteps | null = active && planned ? engine.todaySteps() : null;
  const due = engine.dueReviewCount(), doneReviews = st?.day.reviews ?? 0;
  const full = engine.isFullDay(S.days[today]);

  const todo = st?.lessons.filter(l => l.state === 'todo') ?? [];
  const pLeft = st?.practice.filter(x => !x).length ?? 0;
  const rep = st ? st.plan.apply ?? engine.applyRep(st.plan.ids[0] ?? '') : null;
  const repName = rep ? (rep.kind === 'ticket' ? `Ticket: ${SCEN[rep.i]?.title ?? ''}` : `Interview: “${IV[rep.i]?.q ?? ''}”`) : '';
  const steps: LoopStep[] = st ? [
    { id: 'learn', name: 'Learn', state: st.learn ? 'done' : 'todo',
      detail: st.learn ? 'Today’s lessons are read or healthy' : `${todo.length} lesson${todo.length === 1 ? '' : 's'} to read` },
    { id: 'practice', name: 'Practice', state: st.practiced ? 'done' : 'todo',
      detail: st.practiced ? 'One right answer per skill: practiced' : todo.length ? `Opens after the lessons · ${pLeft} skills` : `${pLeft} of ${st.practice.length} skills · one mixed set` },
    { id: 'apply', name: 'Apply', state: st.applied ? 'done' : 'todo', detail: st.applied ? 'Rep done' : repName },
    { id: 'reviews', name: 'Reviews', state: !st.reviewed ? 'todo' : due === 0 && !doneReviews ? 'clear' : 'done',
      /* an empty queue satisfies the step by itself (engine reviewsOk): say so, instead of a bare "0 due" */
      detail: due === 0 && !doneReviews ? 'Nothing due' : due === 0 ? 'You’re caught up' : st.reviewed ? 'Handled for today' : `${due} due · ${doneReviews} of ${engine.REVIEW_CAP} done` },
  ] : [];
  const doneCount = steps.filter(s => s.state !== 'todo').length;

  /* the weakest open tracks, by the share of Level 1 that is retained right now */
  /* tried: anything on Level 1 answered or rated at least once; until some track has that, "weakest" has no basis */
  const weak = tracks.filter(studyable).map(t => { const ls = engine.levelStats(t.id, 1); return { track: t, retained: engine.mastery(t.id, 1), tried: ls.total - ls.new > 0 }; })
    .sort((a, b) => a.retained - b.retained || a.track.name.localeCompare(b.track.name)).slice(0, 3);

  /* REREAD (Nov 27, Alei: mark as unread): a lesson marked unread on a path day that is already done. That day stays
     done (the path never moves back), so Today brings the lesson back itself, after the loop. A lesson on the day being
     worked on needs nothing: its day already shows it as to do. On the adaptive plan the engine assigns it again. */
  const c = st ? engine.courseInfo() : null;
  const reread = c ? c.days.filter(d => d.done && d.k !== c.view).flatMap(d => d.lessons.filter(l => l.state === 'todo' || l.state === 'partly done').map(l => l.id))
    .filter((id, i, all) => all.indexOf(id) === i && lessons.some(l => l.id === id)) : [];

  /* NEXT UP, in the loop's own order, the order the dial shows: every lesson first, then one mixed set, the Apply rep,
     reviews. Once the loop is done, a Study session on the weakest track. Nov 27 (Alei): reviews no longer jump ahead of
     Practice and Apply (reviewsFirst is kept for the note it gives, never to reorder), so Reviews can never block
     Practice. Every step can still be opened from its node on the dial. */
  const firstLesson = todo[0];
  const next: NextUp = firstLesson ? { kind: 'lesson', id: firstLesson.id, label: `Start lesson: ${lessonName(firstLesson.id)}` }
    : st && pLeft ? { kind: 'practice', label: `Mixed practice (${pLeft * engine.PRACTICE_N} + older skills)` }
      : st && !st.applied ? { kind: 'apply', label: rep?.kind === 'ticket' ? 'Apply: ticket' : 'Apply: interview rep' }
        : st && !st.reviewed && due > 0 ? { kind: 'review', label: `Reviews (${due} due)` }
          : reread[0] ? { kind: 'lesson', id: reread[0], label: `Reread: ${lessonName(reread[0])}` }
          : { kind: 'study', trackId: weak[0]?.track.id ?? 'sec', label: `Study ${weak[0]?.track.name ?? 'Security'}` };

  /* ONE RECOMMENDATION (Codex review 04): the highlighted step, the hero and the dock's main button all come from
     next, so they can never disagree. The reason says why this task is first, in particular when reviews jump the queue. */
  const STEP_OF = { lesson: 'learn', practice: 'practice', apply: 'apply', review: 'reviews', study: null } as const;
  const nextStep: StepId | null = next.kind === 'lesson' && !firstLesson ? null : STEP_OF[next.kind];   // a reread is outside the loop
  const ex = engine.examDays();
  const reason = next.kind === 'lesson' && !firstLesson ? `You marked this lesson unread. It comes back now that today’s loop is done${reread.length > 1 ? ` (${reread.length} to reread)` : ''}.`
    : next.kind === 'lesson' ? (todo.length > 1 ? `Lesson 1 of ${todo.length} today. Lessons come before practice.` : 'Today’s lesson. Practice comes after it.')
    : next.kind === 'practice' ? (st && !st.reviewed && reviewsFirst(due, engine.REVIEW_CAP, ex) ? `One mixed set covers today’s lessons. ${due} reviews are waiting after Apply.` : 'One mixed set covers every skill from today’s lessons.')
    : next.kind === 'apply' ? (rep?.kind === 'ticket' ? `Use today’s skills on a support ticket: ${SCEN[rep.i]?.title ?? ''}` : 'Say it out loud as an interview answer.')
    : next.kind === 'review' ? `${due} due. Clearing them finishes today’s loop.`
    : full ? 'Today’s loop is done. Extra study goes to your weakest track.' : 'Extra study on your weakest track.';

  /* one lab to try: one that practices today's lessons first, else the first one not passed yet */
  const planLab = st?.plan.ids.map(id => engine.labForLesson(id)).find(l => l && !S.labs?.[l.id]);
  const lab: Lab | undefined = (planLab && labs.find(l => l.id === planLab.id)) || labs.find(l => !S.labs?.[l.id]);

  const strip = dayStrip();
  const liveStreak = S.lastFull === today || S.lastFull === engine.addDays(today, -1) ? S.streak : 0;
  const goal = S.goal as { exam?: string } | undefined;

  return {
    ready: !!st, today, steps, doneCount, full, next, nextStep, reason, due, doneReviews, reviewCap: engine.REVIEW_CAP, reviewed: !!st?.reviewed,
    lessons: st?.lessons.map(l => ({ ...l, name: lessonName(l.id) })) ?? [],
    /* v5: the same list for the skill track in the rail, on every screen (st is only made while Today is open). It only
       reads today's plan once it exists; it never makes one. */
    track: (st ?? (planned ? engine.todaySteps() : null))?.lessons.map(l => ({ ...l, name: lessonName(l.id) })) ?? [],
    weak, lab, strip, streak: liveStreak, reread: reread.map(id => ({ id, name: lessonName(id) })), best: S.best || 0,
    examDate: goal?.exam || '', examDays: engine.examDays(),
    /* the exam-focus card: only while a date is set and not past */
    focus: (() => { const n = engine.examDays(); return n !== null && n >= 0 && st ? focusStops() : null; })(),
  };
}
export type Today = ReturnType<typeof useToday>;
