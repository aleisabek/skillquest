/* LEGACY CONTENT ADAPTER (tier 1: pure data).

   The vanilla app's content files are plain browser scripts: top-level `const CARDS = [...]`, no exports, written for
   sloppy mode. They are NOT copied or converted. They are imported as raw text and run once inside a function, which
   returns the named globals. That keeps one source of truth (../src), so the existing checks in ../tests keep
   protecting every card, question and lesson this app shows.

   `new Function` is deliberate: its body runs in sloppy mode, exactly like the <script> tag the files were written
   for. Wrapping them in an ES module would make them strict-mode code and could change how they behave.

   Safety: the text it runs is this repo's own source files, fixed when the app is built. Nothing typed, pasted,
   imported or fetched at run time may ever be added to that string.

   Only this file may touch the raw scripts. Everything else imports the typed model from data/model.ts. */
import contentSrc from '../../../src/content.js?raw';

const lessonFiles = import.meta.glob<string>('../../../src/lessons/*.js', { query: '?raw', import: 'default', eager: true });

export interface LegacyTrack { id: string; name: string; icon: string; blurb: string }
/** [track, level, front, back, topic?]: front and back are HTML */
export type LegacyCard = [track: string, level: number, front: string, back: string, topic?: string];
/** [track, level, question, options, answerIndex, explanation, whyEachOptionIsWrong?]: options are in file order (the right one is often first), so shuffle before showing */
export type LegacyQuiz = [track: string, level: number, question: string, options: string[], answer: number, explain: string, why?: string[]];
export interface LegacyLesson {
  why: string; idea: string; example: string; mistakes: string[]; say: string;
  seen?: string; spot?: { q: string; a: string }; prevent?: string; detect?: string;
}
export interface LegacyGlobals {
  TRACKS: LegacyTrack[];
  CARD_TOPICS: Record<string, string>;
  CARDS: LegacyCard[];
  QUIZ: LegacyQuiz[];
  BOX_DAYS: number[];
  LESSONS: Record<string, LegacyLesson>;
}

const NAMES = ['TRACKS', 'CARD_TOPICS', 'CARDS', 'QUIZ', 'BOX_DAYS', 'LESSONS'] as const satisfies readonly (keyof LegacyGlobals)[];

function evaluate(): LegacyGlobals {
  // same order as ../build.js: content first, then the lessons (each one adds to LESSONS)
  const lessons = Object.keys(lessonFiles).sort().map(k => lessonFiles[k] ?? '');
  const body = [contentSrc, ...lessons].join('\n;\n') + `\n;return { ${NAMES.join(', ')} };`;
  const g = new Function(body)() as LegacyGlobals;
  if (!Array.isArray(g.CARDS) || !Array.isArray(g.QUIZ) || !g.CARDS.length) throw new Error('SkillQuest content failed to load');
  return g;
}

export const legacy: LegacyGlobals = evaluate();
