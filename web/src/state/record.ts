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
