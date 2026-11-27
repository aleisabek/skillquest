/* RECORDING STUDY ANSWERS. The Study screen calls these from its event handlers (never from a reducer or a render).
   Each one is the vanilla app's own sequence of engine calls (app.js: the `rate` handler of the flashcards and the
   `finish` handler of the quiz, static-question branch), so both apps keep the same rules:

     flashcard   rateCard() schedules it (boxes 1 to 5, gaps BOX_DAYS); a card that is not due yet is practice only;
                 a due card that was seen before counts as one review; Got it on a first try earns 5 XP
     question    right: quizRight() (retained needs two different days) and 10 XP; wrong: the miss is kept and the
                 question goes to the mistake journal; a fading question counts as one review either way

   The streak is the engine's: a streak day needs the whole daily loop (learn, practice, apply, reviews). Study feeds
   the "reviews" part of it here, through noteReview(). The other three steps arrive with the Today screen. */
import { cards, questions, shuffle, type Flashcard, type Question, type StudyItem } from '../data/model';
import { engine, indexOf, quizRow } from '../engine/engine';
import { save } from './store';

/** assisted = right, but after a hint */
export type Result = 'right' | 'assisted' | 'wrong';
/** what the engine is told about an answer */
export type Credit = 'right' | 'miss' | 'none';

/**
 * How an answer is recorded.
 *
 * TODO(Alei): this policy is yours to tune, like nextDensity() in study/fit.ts. The vanilla app has no hint button
 * on a card or a static question, so it has no rule for "right, with a hint". The React app does.
 * As written: a hinted right answer is PRACTICE ONLY. Nothing about the item is recorded, so a card keeps its box and
 * stays due, a question stays where it was, and no XP is given: a hinted answer is not independent evidence, and the
 * item comes back for an unaided try. A miss is a miss, hint or not.
 * The other defensible choices: return 'right' (a hint costs nothing, fastest progress, weakest evidence), or 'miss'
 * (a hint means you did not know it; strictest, and it sends hinted cards back to box 1).
 */
export function creditFor(result: Result): Credit {
  if (result === 'right') return 'right';
  if (result === 'wrong') return 'miss';
  return 'none';
}

/** What happened to a rating, for the card's own label. */
export type Outcome = 'recorded' | 'practice';

/** A flashcard was rated. `retry` = its second showing in the same session (after Again). */
export function recordCard(item: Flashcard, result: Result, retry: boolean): Outcome {
  const credit = creditFor(result);
  if (credit === 'none') return 'practice';
  const S = engine.getState(), i = indexOf(item.id), id = engine.cardId(i), good = credit === 'right';
  const prior = S.cards[id], next = engine.rateCard(prior, good);
  if (next) S.cards[id] = next;
  if (next && prior) engine.noteReview();          // a due card (not a brand-new one) counts toward today's reviews
  if (good && !retry && next) engine.addXP(5); else save();
  return next ? 'recorded' : 'practice';
}

/** A question was answered. `picked` is the option chosen. */
export function recordQuiz(item: Question, result: Result, picked: { html: string } | undefined): Outcome {
  const credit = creditFor(result);
  const i = indexOf(item.id), row = quizRow(i);
  if (credit === 'none' || !row) return 'practice';
  const S = engine.getState(), id = engine.quizId(i), fade = engine.quizStatus(i) === 'fading';
  if (credit === 'right') { engine.quizRight(id); engine.addXP(10); }
  else {
    engine.addMistake(row, { kind: 'quiz', your: picked ? plainText(picked.html) : '', sid: null, qi: i });
    S.miss[id] = true; (S.missAt ??= {})[id] = engine.dayStr();
    save();
  }
  if (fade) engine.noteReview();                   // reviewing a fading question counts, right or wrong
  return 'recorded';
}
const plainText = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- lessons (the Guide screen) ---------- */
/**
 * Does this visit to a lesson count as reading it?
 *
 * TODO(Alei): this policy is yours to tune, like creditFor() above. A lesson that counts is stamped with today's date,
 * which ticks the LEARN step of the daily loop (a streak day needs it) and takes the lesson out of tomorrow's plan.
 *   pagesSeen   how many of the lesson's sections were opened in this visit (they are opened in order)
 *   pages       how many sections the lesson has
 * As written: only a lesson opened all the way to its last section counts. The vanilla app is looser: there a lesson
 * counts when you leave it by any of its buttons, however far you read. Looser = the loop is easier to keep going;
 * stricter = "read" means read. A middle rule is also defensible (say, everything up to the worked example).
 */
export function countsAsRead(pagesSeen: number, pages: number): boolean {
  return pagesSeen >= pages;
}

/** A lesson was read: the vanilla app's own sequence (learning.js, markRead in vLesson). */
export function recordLesson(id: string): void {
  const S = engine.getState(), today = engine.dayStr();
  (S.lessons ??= {})[id] = today;
  S.days[today] ??= {};
  engine.afterStep();
  save();
}

/** MARK AS UNREAD (Nov 27, Alei): for a lesson opened by accident, or one to redo later. Only the read date goes; its
    practice, its score and the day's steps already earned stay, so nothing else is lost. The date is returned, so the
    same visit can undo it (markLessonRead). No new saved field: an unread lesson is simply one with no read date, so
    older builds read it the same way, and the scheduling brings it back by itself: on the course path its day shows it
    as to do (or, for a day already done, Today offers it after the loop: today/loop.ts, reread); on the adaptive plan
    lessonNeeded() assigns it again. A merge with an older copy that still has it read keeps the read (the merge
    keeps the more-done value). */
export function markLessonUnread(id: string): string | undefined {
  const S = engine.getState(), was = S.lessons?.[id];
  if (!was || !S.lessons) return undefined;
  delete S.lessons[id];
  save();
  return was;
}
/** undo markLessonUnread in the same visit: the read date it removed goes back */
export function markLessonRead(id: string, date: string): void {
  const S = engine.getState();
  (S.lessons ??= {})[id] = date;
  engine.afterStep();
  save();
}

/* ---------- the mistake journal (the Review screen) ---------- */
/**
 * A retry of a journal entry was answered: the vanilla app's own sequence (app.js, the quiz step of a journal run).
 * journalResult() keeps the rule: cleared after right answers on two different days, and a miss resets that count.
 * The first retry of an entry on a day counts as one review; a right answer earns 10 XP.
 * A hinted answer is not offered on a retry, so creditFor() has nothing to decide here.
 */
export function recordRetry(entryId: string, ok: boolean): void {
  if (engine.journalResult(entryId, ok)) engine.noteReview();
  if (ok) engine.addXP(10); else save();
}

/** The exam date for the countdown (S.goal, as the vanilla Today screen saves it). '' removes it. */
/** THE COURSE PATH: start it (crediting lessons already learned) and pick which day Today works on. Future days refuse. */
export function startCourse(): void { engine.courseStart(); save(); }
export function selectCourseDay(k: number): boolean { const ok = engine.courseSelect(k); save(); return ok; }

export function setExamDate(day: string): void {
  engine.getState().goal = { exam: day, set: engine.dayStr() };
  save();
}

/* ---------- the session queue: what needs you comes first ---------- */
const byLevel = (a: StudyItem, b: StudyItem) => a.level - b.level;
/* 0 = due (seen before and due again), 1 = new, 2 = not due yet (practice only) */
const cardRank = (c: Flashcard) => { const rec = engine.getState().cards[c.id]; return !rec ? 1 : rec.due <= engine.dayStr() ? 0 : 2; };
/* 0 = fading or missed, 1 = new or still learning, 2 = retained */
const quizRank = (q: Question) => {
  const i = indexOf(q.id), st = engine.quizStatus(i);
  return st === 'fading' || engine.getState().miss[q.id] ? 0 : st === 'retained' ? 2 : 1;
};
function pick<T extends StudyItem>(pool: T[], rank: (x: T) => number, n: number): T[] {
  const ranked = shuffle(pool).map(x => ({ x, r: rank(x) }));
  return ranked.sort((a, b) => a.r - b.r || byLevel(a.x, b.x)).slice(0, n).map(e => e.x);
}

/**
 * A mixed session for one track: half flashcards, half questions, options shuffled.
 * Due cards and fading or missed questions come first, then new ones (never more new cards than the engine's daily
 * allowance, NEW_PER_DAY, has left), then, only to fill the session, cards that are not due yet (practice only).
 */
export function buildQueue(trackId: string, size = 12): StudyItem[] {
  const half = Math.floor(size / 2);
  const qs = pick(questions.filter(q => q.track.id === trackId), quizRank, half).map(q => ({ ...q, options: shuffle(q.options) }));
  const pool = cards.filter(c => c.track.id === trackId), want = size - qs.length;
  const allowance = Math.max(0, engine.NEW_PER_DAY - engine.newToday());
  const ranked = pick(pool, cardRank, pool.length);
  const due = ranked.filter(c => cardRank(c) === 0), fresh = ranked.filter(c => cardRank(c) === 1).slice(0, allowance);
  const first = [...due, ...fresh].slice(0, want);
  const fill = ranked.filter(c => cardRank(c) === 2).slice(0, want - first.length);
  return shuffle<StudyItem>([...first, ...fill, ...qs]);
}

/* ---------- R-08: the due flashcards, from every track ----------
   Today's due count (engine.dueReviewCount) includes every scheduled card that is due, in any track. Review's list is
   the mistake journal and the fading questions, so a due card needs its own way in: this queue, rated in Study with
   the same rating view and the same review credit (recordCard counts a due card's rating once). */
export const dueCards = (): Flashcard[] => cards.filter(c => cardRank(c) === 0);
export const dueCardCount = (): number => dueCards().length;
/** a Study session of due cards only, oldest due first, from every track */
export function buildDueQueue(size = 20): StudyItem[] {
  const S = engine.getState();
  return [...dueCards()].sort((a, b) => (S.cards[a.id]?.due ?? '').localeCompare(S.cards[b.id]?.due ?? '') || byLevel(a, b)).slice(0, size);
}
