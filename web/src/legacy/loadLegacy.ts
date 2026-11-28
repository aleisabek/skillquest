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

// every script in ../src except the app itself and private.js. private.js (git-ignored) is the vanilla app's real job
// list: only ../build.js reads it, for the copy on Alei's own machine. This app never uses it (its jobs view is not
// built from app.js), so it is never an input here, and a built HTML file is safe to give to someone else.
// scripts/check-private.mjs proves it: it builds an isolated copy with a sentinel private.js and searches the result.
const srcFiles = import.meta.glob<string>(['../../../src/*.js', '!../../../src/app.js', '!../../../src/private.js'], { query: '?raw', import: 'default', eager: true });
const lessonFiles = import.meta.glob<string>('../../../src/lessons/*.js', { query: '?raw', import: 'default', eager: true });
/** the WSL labs' own scripts (labs/labs/NAME/lab.sh), as text: handson/labs.ts reads each lab's mission and hints from them */
const labFiles = import.meta.glob<string>('../../../labs/labs/*/lab.sh', { query: '?raw', import: 'default', eager: true });

export type CourseLessonState = 'learned' | 'partly learned' | 'partly done' | 'todo';
export type CourseDayStatus = 'done' | 'partly learned' | 'partly done' | 'today' | 'todo' | 'locked';
export interface CourseDay { k: number; ids: string[]; status: CourseDayStatus; opened: string | null; done: string | null; late: boolean; lessons: { id: string; state: CourseLessonState }[] }
export interface CourseInfo { start: string; current: number; view: number; total: number; behind: boolean; missed: { day: string; k: number }[]; days: CourseDay[]; needsWork: string[] }
export interface LegacyTrack { id: string; name: string; icon: string; blurb: string }
/** [track, level, front, back, topic?]: front and back are HTML */
export type LegacyCard = [track: string, level: number, front: string, back: string, topic?: string];
/** [track, level, question, options, answerIndex, explanation, whyEachOptionIsWrong?]: options are in file order (the right one is often first), so shuffle before showing */
export type LegacyQuiz = [track: string, level: number, question: string, options: string[], answer: number, explain: string, why?: string[]];
export interface LegacyLesson {
  why: string; idea: string; example: string; mistakes: string[]; say: string;
  /** the check-in's model answer for a true newcomer, every term explained (Nov 27); say stays the interview line */
  plain?: string;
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
  /* ---- the course path (Nov 22): fixed numbered days, the path waits, missed dates recorded, late days half XP ---- */
  courseStart(): void; courseSelect(k: number): boolean; courseInfo(): CourseInfo | null;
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
  /* ---- practice: generated exercises, the console checkers, the mixed set, Apply, exams and PBQs (Drills) ---- */
  PRACTICE_N: number; MIX_OLD: number;
  quizSet(tid: string, n: number, lv: number, sk: string | null, recent?: string[]): GenQuiz[];
  termSet(n: number, lv: number, sk: string | null, recent?: string[]): TermTask[];
  sqlSet(n: number, lv: number, sk: string | null, recent?: string[]): SqlTask[];
  /** whole multi-step scenarios; each is a list of steps */
  chainSet(n: number, lv: number, sk: string | null, recent?: string[]): TermTask[][];
  rememberRecent(recent: Record<string, string[]>, kind: string, keys: string[]): void;
  quizKey(q: GenQuiz): string; termKey(t: TermTask): string; sqlKey(t: SqlTask): string; chainKey(steps: TermTask[]): string;
  skillIdFor(kind: string, tid: string, sk: string): string;
  /** a typed command as the answer patterns expect it, or null when its quotes change the words the shell sees */
  termNorm(typed: string): string | null; termSlip(typed: string, pats: RegExp[], model: string): string;
  sqlNorm(q: string): string; sqlGrade(query: string, model: string): SqlGrade;
  /** a terminal or SQL miss, for the journal: the task and the model answer */
  /** lv: the generated task's level, saved on the note when given (old notes have none) */
  addNote(kind: 'term' | 'sql', task: string, model: string, your: string, sid: string | null, lv?: number): void;
  /** a step flag of today (p0-p2, apply), then the full-day check */
  completeMission(key: string): void;
  applyRep(id: string): { kind: 'ticket' | 'iv'; i: number };
  /** the mixed set's order: the same skill never twice in a row when that can be avoided */
  mixOrder<T extends { key: string }>(entries: T[]): T[];
  mixOlder(planIds: string[], n: number): LegacySkill[];
  mixItemsFor(s: LegacySkill, n: number): (GenQuiz | TermTask | SqlTask)[];
  buildExam(cert: LegacyCert, n: number): ExamItem[];
  coverageLine(cert: LegacyCert): string; domThin(d: LegacyCertDomain): boolean; domCovered(d: LegacyCertDomain): boolean;
  pbqNum(v: string): number | null; money(n: number): string;
}
/** a generated question: the quiz row, and the skill it practices */
export interface GenQuiz { d: LegacyQuiz; tid: string; sk: string; noType?: boolean }
/** a terminal task [task, accepted patterns, model answer, hint, level?]; a step of a scenario carries the scenario and the output so far */
export type TermTask = [task: string, ok: RegExp[], model: string, hint: string, lv?: number] & { sk?: string; out?: string[]; chain?: { title: string; i: number; n: number } };
export type Cell = string | number | null;
export interface SqlResult { cols: string[]; rows: Cell[][]; msg?: string }
/** an SQL challenge [level, task, accepted wordings, model answer, hint, the model's result] */
export type SqlTask = [lv: number, task: string, ok: RegExp[], model: string, hint: string, result: () => SqlResult] & { sk?: string };
export interface SqlGrade { ok: boolean; error?: string; why?: string; mine?: { kind?: string; cols: string[]; rows: Cell[][] } }
export interface IvQuestion { c: string; q: string; tip: string; model: string; points: string[] }
/** a ticket: each step is a situation (HTML) and choices [what you do (HTML), points of 10, why (HTML)] */
export interface Scenario { id: string; title: string; role: string; job: string; steps: { s: string; c: [text: string, pts: number, why: string][] }[] }
export interface ExamItem { d: LegacyQuiz; qi?: number; sid?: string; dom: number; order: number[]; pick: number | null; flag: boolean }
export interface PbqField { label: string; options?: string[]; num?: boolean; answer?: string | number; why?: string; rule?: number; part?: string }
export interface PbqTask {
  title: string; obj: string[]; skill: string; goal: string; task: string; html: string; fields: PbqField[]; rows?: number; model?: string;
  check?: (v: Record<string, string>) => { parts: { ok: boolean; text: string }[]; model: string };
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
  /** a Terminal note's level, saved from B16 on; notes saved before it have none */
  lv?: number;
}
export interface LegacyCertDomain { n: number; name: string; w: number; qs: number[]; gens: [string, string][]; tagged?: { tid: string; sk: string }[] }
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
  /** the fixed terminal tasks and SQL challenges, the interview bank, the ticket scenarios, the help-desk database */
  TERM: TermTask[]; SQLT: SqlTask[]; IV: IvQuestion[]; SCEN: Scenario[];
  /** the terminal and SQL generators: each makes fresh tasks for one skill at one level */
  TGEN: { sk: string; lv: number }[]; SGEN: { sk: string; lv: number }[];
  DB: { tickets: SqlResult; users: SqlResult };
  /** the performance-based task builders (../src/pbq.js): each call makes a fresh task */
  PBQ_BUILDERS: (() => PbqTask)[];
  PBQ_STATION: Record<string, [system: string, icon: string, skill: string]>;
  engine: LegacyEngine;
}

/** What the engine expects "the page" to supply. state/store.ts fills these in before anything calls the engine. */
export interface LegacyHost { save: () => boolean; toast: (msg: string) => void; header: () => void }
export const host: LegacyHost = { save: () => true, toast: () => {}, header: () => {} };

const NAMES = ['TRACKS', 'CARD_TOPICS', 'CARDS', 'QUIZ', 'BOX_DAYS', 'LESSONS', 'LABS', 'LAB_INSTALL', 'SCENES', 'SCENE_REPLY', 'CERTS',
  'TERM', 'SQLT', 'IV', 'SCEN', 'TGEN', 'SGEN', 'DB', 'PBQ_BUILDERS', 'PBQ_STATION'] as const satisfies readonly (keyof LegacyGlobals)[];
const ENGINE = ['DEFAULT', 'QUIZ_FADE', 'NEW_PER_DAY', 'dayStr', 'addDays', 'cardId', 'quizId', 'cardDue', 'cardStatus', 'newToday', 'rateCard', 'quizRight',
  'quizStatus', 'noteReview', 'dueReviewCount', 'addXP', 'rankOf', 'addMistake', 'recordSkill', 'skillById', 'skillScore', 'skillStatus', 'completeLab',
  'allSkills', 'lessonLinks', 'labForLesson', 'trackOpen', 'unlockText', 'afterStep', 'sceneState',
  'migrateTerm', 'migrateQuiz', 'recountStreak', 'oneJournalPerId', 'mergeProgress', 'sanitizeBackup', 'hasProgress', 'examDays', 'isFullDay',
  'REVIEW_CAP', 'STEP_KEYS', 'dailyPlan', 'todaySteps', 'checkReviews', 'mastery', 'levelStats', 'fadingQuiz', 'journal', 'isDue', 'isOpen', 'journalResult',
  'PATH', 'trackL1Avg', 'examCoverage', 'courseStart', 'courseSelect', 'courseInfo',
  'PRACTICE_N', 'MIX_OLD', 'quizSet', 'termSet', 'sqlSet', 'chainSet', 'rememberRecent', 'quizKey', 'termKey', 'sqlKey', 'chainKey', 'skillIdFor',
  'termNorm', 'termSlip', 'sqlNorm', 'sqlGrade', 'addNote', 'completeMission', 'applyRep', 'mixOrder', 'mixOlder', 'mixItemsFor',
  'buildExam', 'coverageLine', 'domThin', 'domCovered', 'pbqNum', 'money'] as const satisfies readonly (keyof LegacyEngine)[];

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
  const parts = [PRELUDE, need('content.js'), need('acronyms.js'), ...lessons, ...before.map(need), need('engine.js'), POSTLUDE];
  const body = parts.join('\n;\n') + `\n;return { ${NAMES.join(', ')}, engine: { ${ENGINE.join(', ')},
    getState: function(){ return S; }, setState: function(next){ S = next; }, setSaveBlocked: function(b){ saveBlocked = !!b; } } };`;
  const g = new Function('__host', body)(host) as LegacyGlobals;
  if (!Array.isArray(g.CARDS) || !Array.isArray(g.QUIZ) || !g.CARDS.length || !Array.isArray(g.LABS)) throw new Error('SkillQuest content failed to load');
  return g;
}

export const legacy: LegacyGlobals = evaluate();

/** lab id -> the text of its lab.sh */
export const labScripts: ReadonlyMap<string, string> = new Map(Object.entries(labFiles).map(([k, v]) => [k.split('/').slice(-2)[0] ?? '', v]));
