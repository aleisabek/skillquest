/* LEGACY ADAPTER: content (tier 1), generators (tier 2) and the learning engine (tier 3), loaded verbatim.

   The vanilla app's files are plain browser scripts: top-level `const CARDS = [...]`, no exports, written for
   sloppy mode. They are NOT copied or converted. They are imported as raw text and run once inside ONE function
   body, in the same order as ../build.js, up to and including engine.js (never app.js). That keeps one source of
   truth (../src), so the existing checks in ../tests keep protecting every card, question, lesson and rule this
   app uses. ../tests/feature-engine.js is the working example of exactly this load.

   `new Function` is deliberate: its body runs in sloppy mode, exactly like the <script> tag the files were written
   for. Wrapping them in an ES module would make them strict-mode code and could change how they behave.

   Safety: the text it runs is this repo's own source files, fixed when the app is built. Nothing typed, pasted,
   imported or fetched at run time may ever be added to that string.

   Only this file may touch the raw scripts. Views import the typed model (data/model.ts), the engine facade
   (engine/engine.ts) and the store (state/store.ts). */

// every script in ../src except the app itself; private.js (git-ignored) is picked up only on a machine that has it
const srcFiles = import.meta.glob<string>(['../../../src/*.js', '!../../../src/app.js'], { query: '?raw', import: 'default', eager: true });
const lessonFiles = import.meta.glob<string>('../../../src/lessons/*.js', { query: '?raw', import: 'default', eager: true });
/** the WSL labs' own scripts (labs/labs/NAME/lab.sh), as text: handson/labs.ts reads each lab's mission and hints from them */
const labFiles = import.meta.glob<string>('../../../labs/labs/*/lab.sh', { query: '?raw', import: 'default', eager: true });

export interface LegacyTrack { id: string; name: string; icon: string; blurb: string }
/** [track, level, front, back, topic?]: front and back are HTML */
export type LegacyCard = [track: string, level: number, front: string, back: string, topic?: string];
/** [track, level, question, options, answerIndex, explanation, whyEachOptionIsWrong?]: options are in file order (the right one is often first), so shuffle before showing */
export type LegacyQuiz = [track: string, level: number, question: string, options: string[], answer: number, explain: string, why?: string[]];
export interface LegacyLesson {
  why: string; idea: string; example: string; mistakes: string[]; say: string;
  seen?: string; spot?: { q: string; a: string }; prevent?: string; detect?: string;
}
export interface LegacyLab { id: string; title: string; level: string; code: string; skills: string[]; summary: string; lesson?: string }

/* ---- the saved progress (the engine's `S`). Only the fields this app reads are typed; the rest pass through. ---- */
export interface CardRecord { box: number; due: string; seen?: string }
export interface DayRecord { reviews?: number; rev?: boolean; [step: string]: unknown }
export interface Progress {
  xp: number; streak: number; best: number; lastFull: string | null;
  days: Record<string, DayRecord>;
  cards: Record<string, CardRecord>;
  /** question id -> the day it was last answered right */
  quiz: Record<string, string | true>;
  qfirst?: Record<string, string>;
  miss: Record<string, boolean>;
  missAt?: Record<string, string>;
  /** lab id -> the day its completion code was accepted */
  labs?: Record<string, string>;
  /** lesson id -> the day it was last read */
  lessons?: Record<string, string>;
  journal?: unknown[];
  [other: string]: unknown;
}
export interface LegacySkill { id: string; kind: 'quiz' | 'term' | 'sql'; tid: string; sk: string; lvs: number[]; icon: string; area: string }
/* An animated lesson scene (../src/scenes.js). It is data, not a timeline: `els` is the drawing, each step changes it,
   and sceneState(scene, n) gives the complete picture after step n. */
export type SceneEl = [tag: string, id: string, attrs?: Record<string, string | number> | null, text?: string | number | null, parent?: string];
export interface SceneStep { say: string; set?: Record<string, unknown>; ask?: { options: [label: string, right: boolean][] } }
export interface LegacyScene { id: string; title: string; label?: string; w: number; h: number; els: SceneEl[]; steps: SceneStep[] }
/** one element of a scene's picture: its state classes, its text, its inline style (CSS property names) */
export interface SceneElState { c: string; t: string | null; s: Record<string, string> }

/** The engine's own functions, untouched. Indexes are array positions in CARDS / QUIZ. */
export interface LegacyEngine {
  DEFAULT: Progress; QUIZ_FADE: number; NEW_PER_DAY: number;
  dayStr(d?: Date): string; addDays(day: string, n: number): string;
  cardId(i: number): string; quizId(i: number): string;
  cardDue(i: number): boolean; cardStatus(i: number): string; newToday(): number;
  /** the card's next record, or null when it is not due yet (practice only) */
  rateCard(cur: CardRecord | undefined, good: boolean): CardRecord | null;
  quizRight(id: string): void; quizStatus(i: number): 'new' | 'learning' | 'retained' | 'fading';
  noteReview(): void; dueReviewCount(): number;
  addXP(n: number, why?: string): void; rankOf(xp: number): { r: [number, string]; next: [number, string] | null };
  addMistake(q: LegacyQuiz, info: { kind: 'quiz'; your: string; sid: string | null; qi: number | null }): void;
  recordSkill(id: string, correct: boolean, sure?: boolean): void;
  skillById(id: string): LegacySkill | undefined; skillScore(id: string): number; skillStatus(id: string): [string, string];
  completeLab(lab: LegacyLab): void;
  /** every skill that can be practiced, in track order; a lesson's id is its skill's id */
  allSkills(): LegacySkill[];
  /** [the other lesson's id, how the two connect] */
  lessonLinks(id: string): [id: string, why: string][];
  labForLesson(id: string): LegacyLab | null;
  /** false while a later-stage track (cloud, offsec) is still locked; unlockText is the real distance to opening it */
  trackOpen(tid: string): boolean; unlockText(tid: string): string;
  /** after a step of the daily loop: stores the day's flags, then checks the reviews and the full day */
  afterStep(): void;
  sceneState(scene: LegacyScene, step: number): Record<string, SceneElState>;
  migrateTerm(st: Progress): Progress; migrateQuiz(st: Progress): Progress; recountStreak(st: Progress): Progress;
  oneJournalPerId(list: unknown[]): unknown[];
  mergeProgress(a: Progress, b: Progress): Progress; sanitizeBackup(x: unknown): Progress | null;
  hasProgress(st?: Progress): boolean; examDays(): number | null; isFullDay(day: DayRecord | undefined): boolean;
  /* ---- the daily loop, the streak and reviews (Today) ---- */
  REVIEW_CAP: number; STEP_KEYS: string[];
  dailyPlan(): DailyPlan; todaySteps(): TodaySteps; checkReviews(): void;
  /* ---- honest mastery and the mistake journal (Review, Job prep) ---- */
  /** the share (0 to 100) of a track level's cards and questions that are retained right now */
  mastery(tid: string, lv?: number): number;
  levelStats(tid: string, lv: number): LevelStats;
  fadingQuiz(): number[];
  journal(): JournalEntry[]; isDue(e: JournalEntry): boolean; isOpen(e: JournalEntry): boolean;
  /** a retry of a journal entry; true when it was the first retry of that entry today (that one counts as a review) */
  journalResult(id: string, ok: boolean): boolean;
  PATH: { name: string; weights: Record<string, number>; solid: number; after: Record<string, string[]> };
  trackL1Avg(tid: string): number;
  examCoverage(cert: LegacyCert): { n: number; of: number; w: number; missing: LegacyCertDomain[]; thin: LegacyCertDomain[] };
  getState(): Progress; setState(next: Progress): void; setSaveBlocked(blocked: boolean): void;
}
export interface DailyPlan { day: string; ids: string[]; runs?: Record<string, number>; apply?: { kind: 'ticket' | 'iv'; i: number } }
export interface TodaySteps {
  plan: DailyPlan; day: DayRecord;
  /** today's lessons: read today, still to read, or skipped because the skill is healthy */
  lessons: { id: string; state: 'read' | 'todo' | 'skip' }[];
  practice: boolean[]; learn: boolean; practiced: boolean; applied: boolean; reviewed: boolean;
}
export interface LevelStats { retained: number; fading: number; learning: number; new: number; total: number }
/** A mistake journal entry (../src/journal.js). `d` is the question row for a quiz mistake; term, sql and lab notes carry task and model. */
export interface JournalEntry {
  id: string; key: string; kind: 'quiz' | 'term' | 'sql' | 'lab' | string; at: string; count: number; hits: string[]; done: boolean;
  doneAt?: string; tried?: string; why?: string | null; d?: LegacyQuiz; your?: string; qi?: number | null; sid?: string | null; task?: string; model?: string;
}
export interface LegacyCertDomain { n: number; name: string; w: number; qs: number[]; gens: [string, string][] }
export interface LegacyCert { id: string; name: string; code: string; real: string; note: string; domains: LegacyCertDomain[] }

export interface LegacyGlobals {
  TRACKS: LegacyTrack[];
  CARD_TOPICS: Record<string, string>;
  CARDS: LegacyCard[];
  QUIZ: LegacyQuiz[];
  BOX_DAYS: number[];
  LESSONS: Record<string, LegacyLesson>;
  LABS: LegacyLab[];
  LAB_INSTALL: string;
  /** lesson id -> its animated scene (six lessons have one) */
  SCENES: Record<string, LegacyScene>;
  SCENE_REPLY: { right: string; wrong: string };
  /** the certification exams (../src/exam.js): domains, weights and which questions sit in each */
  CERTS: LegacyCert[];
  engine: LegacyEngine;
}

/** What the engine expects "the page" to supply. state/store.ts fills these in before anything calls the engine. */
export interface LegacyHost { save: () => boolean; toast: (msg: string) => void; header: () => void }
export const host: LegacyHost = { save: () => true, toast: () => {}, header: () => {} };

const NAMES = ['TRACKS', 'CARD_TOPICS', 'CARDS', 'QUIZ', 'BOX_DAYS', 'LESSONS', 'LABS', 'LAB_INSTALL', 'SCENES', 'SCENE_REPLY', 'CERTS'] as const satisfies readonly (keyof LegacyGlobals)[];
const ENGINE = ['DEFAULT', 'QUIZ_FADE', 'NEW_PER_DAY', 'dayStr', 'addDays', 'cardId', 'quizId', 'cardDue', 'cardStatus', 'newToday', 'rateCard', 'quizRight',
  'quizStatus', 'noteReview', 'dueReviewCount', 'addXP', 'rankOf', 'addMistake', 'recordSkill', 'skillById', 'skillScore', 'skillStatus', 'completeLab',
  'allSkills', 'lessonLinks', 'labForLesson', 'trackOpen', 'unlockText', 'afterStep', 'sceneState',
  'migrateTerm', 'migrateQuiz', 'recountStreak', 'oneJournalPerId', 'mergeProgress', 'sanitizeBackup', 'hasProgress', 'examDays', 'isFullDay',
  'REVIEW_CAP', 'STEP_KEYS', 'dailyPlan', 'todaySteps', 'checkReviews', 'mastery', 'levelStats', 'fadingQuiz', 'journal', 'isDue', 'isOpen', 'journalResult',
  'PATH', 'trackL1Avg', 'examCoverage'] as const satisfies readonly (keyof LegacyEngine)[];

/* The five names the engine expects from the page (see the top of ../src/engine.js). */
const PRELUDE = `var S, saveBlocked = false;
function save(){ return __host.save(); } function toast(msg){ __host.toast(String(msg)); } function header(){ __host.header(); }`;
/* completeLab() in labs.js ends by redrawing the vanilla Labs view. This app has its own, so that one name is pointed
   at "tell the page something changed". The file itself is not edited, and the lab-credit rules run unchanged. */
const POSTLUDE = `vLabs = function(){ header(); };`;

function evaluate(): LegacyGlobals {
  const byName = (files: Record<string, string>) => new Map(Object.entries(files).map(([k, v]) => [k.slice(k.lastIndexOf('/') + 1), v]));
  const src = byName(srcFiles);
  const lessons = Object.keys(lessonFiles).sort().map(k => lessonFiles[k] ?? '');
  const need = (f: string) => { const text = src.get(f); if (text === undefined) throw new Error(`SkillQuest: ../src/${f} is missing`); return text; };
  // the same order as ORDER in ../build.js, stopping after engine.js
  const before = ['generators.js', 'sqleval.js', 'scenes.js', 'learning.js', 'links.js', 'mix.js', 'journal.js', 'exam.js', 'pbq.js', 'labs.js', 'pilot.js', 'practice.js', 'messer.js', 'recorder.js'];
  const parts = [PRELUDE, need('content.js'), need('acronyms.js'), ...lessons, ...before.map(need), src.get('private.js') ?? '', need('engine.js'), POSTLUDE];
  const body = parts.join('\n;\n') + `\n;return { ${NAMES.join(', ')}, engine: { ${ENGINE.join(', ')},
    getState: function(){ return S; }, setState: function(next){ S = next; }, setSaveBlocked: function(b){ saveBlocked = !!b; } } };`;
  const g = new Function('__host', body)(host) as LegacyGlobals;
  if (!Array.isArray(g.CARDS) || !Array.isArray(g.QUIZ) || !g.CARDS.length || !Array.isArray(g.LABS)) throw new Error('SkillQuest content failed to load');
  return g;
}

export const legacy: LegacyGlobals = evaluate();

/** lab id -> the text of its lab.sh */
export const labScripts: ReadonlyMap<string, string> = new Map(Object.entries(labFiles).map(([k, v]) => [k.split('/').slice(-2)[0] ?? '', v]));
