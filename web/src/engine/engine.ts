/* THE ENGINE FACADE. The learning engine is ../../src/engine.js (with learning.js, journal.js, labs.js), loaded
   verbatim by legacy/loadLegacy.ts. This file only gives it types and a few read-only helpers for the views.
   Nothing here decides a rule: scheduling, mastery, XP and lab credit are the engine's own functions.

   Do not call the engine before state/store.ts has loaded the saved progress into it. Views get that for free by
   importing from state/ (store.ts and record.ts), which import this file. */
import {
  legacy, type CardRecord, type Cell, type ExamItem, type GenQuiz, type IvQuestion, type JournalEntry, type LegacyCert, type LegacyEngine, type LegacyLab,
  type LegacyQuiz, type LegacySkill, type LevelStats, type PbqField, type PbqTask, type Progress, type Scenario, type SqlResult, type SqlTask,
  type TermTask, type TodaySteps,
} from '../legacy/loadLegacy';

export type {
  CardRecord, Cell, ExamItem, GenQuiz, IvQuestion, JournalEntry, LegacyCert, LegacyLab, LegacyQuiz, LegacySkill, LevelStats, PbqField, PbqTask, Progress,
  Scenario, SqlResult, SqlTask, TermTask, TodaySteps,
};
export const CERTS: readonly LegacyCert[] = legacy.CERTS;
/* the practice content (Drills): fixed console tasks, generator lists (each entry names its skill and level), the
   interview bank, the tickets, the help-desk database, the PBQ builders */
export const TERM: readonly TermTask[] = legacy.TERM;
export const SQLT: readonly SqlTask[] = legacy.SQLT;
export const TGEN: readonly { sk: string; lv: number }[] = legacy.TGEN;
export const SGEN: readonly { sk: string; lv: number }[] = legacy.SGEN;
export const IV: readonly IvQuestion[] = legacy.IV;
export const SCEN: readonly Scenario[] = legacy.SCEN;
export const DB = legacy.DB;
export const PBQ_BUILDERS = legacy.PBQ_BUILDERS;
export const PBQ_STATION = legacy.PBQ_STATION;

/** A record in the saved progress that the typed `Progress` leaves open (term, sql, iv, notes, tickets, gen, exams):
    made if missing, as the engine's DEFAULT has it. */
export function bag<T>(key: string, empty: () => T): T {
  const S = engine.getState() as Record<string, unknown>;
  return (S[key] ??= empty()) as T;
}
export const engine: LegacyEngine = legacy.engine;
export const BOX_DAYS: readonly number[] = legacy.BOX_DAYS;
export const quizRow = (i: number): LegacyQuiz | undefined => legacy.QUIZ[i];

/** 'c12' or 'q7' -> 12 or 7: ids are array positions (data/model.ts makes them the same way the engine does) */
export const indexOf = (id: string): number => Number(id.slice(1));

const DAY = 86400000;
const noon = (day: string) => new Date(day + 'T12:00:00').getTime();
/** whole days from today to `day` (negative when it has passed) */
export const daysUntil = (day: string): number => Math.round((noon(day) - noon(engine.dayStr())) / DAY);

/** What is saved about one item, in words. `tone` warn = it needs you (due, fading or missed). */
export interface ItemFacts { state: string; history: string; decay: string; tone?: 'ok' | 'warn'; fading?: boolean; practiceOnly?: boolean }
const inDays = (n: number) => (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n}d`);

export function cardFacts(id: string): ItemFacts {
  const rec = engine.getState().cards[id];
  if (!rec) return { state: 'new', history: 'Never rated', decay: 'Starts when you rate it' };
  const left = daysUntil(rec.due), gap = BOX_DAYS[rec.box] ?? 0;
  const history = `Box ${rec.box} of 5${rec.seen ? ` · first seen ${rec.seen}` : ''}`;
  if (left > 0) return { state: `box ${rec.box} · due ${inDays(left)}`, history, decay: `Due ${rec.due} (a ${gap}-day gap). Until then a rating is practice only.`, tone: 'ok', practiceOnly: true };
  return { state: `box ${rec.box} · due`, history, decay: `Due since ${rec.due}`, tone: 'warn' };
}

export function quizFacts(id: string): ItemFacts {
  const S = engine.getState(), i = indexOf(id), status = engine.quizStatus(i), last = S.quiz[id], missed = S.miss[id];
  const lastDay = typeof last === 'string' ? last : null;
  const history = missed ? `Missed${S.missAt?.[id] ? ' on ' + S.missAt[id] : ''}` : lastDay ? `Last right on ${lastDay}` : 'Never answered';
  if (status === 'retained' && lastDay) {
    const left = engine.QUIZ_FADE - (0 - daysUntil(lastDay));
    return { state: `retained · fades ${inDays(left)}`, history, decay: `Fades ${engine.QUIZ_FADE} days after the last right answer`, tone: 'ok' };
  }
  if (status === 'fading') return { state: 'fading', history, decay: 'Fading: answer it again to keep it', tone: 'warn', fading: true };
  if (status === 'learning') return { state: missed ? 'missed' : 'learning', history, decay: 'Retained after right answers on two different days', tone: missed ? 'warn' : undefined };
  return { state: 'new', history, decay: 'Retained after right answers on two different days' };
}
