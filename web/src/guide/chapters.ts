/* THE FOUR CHAPTERS (v5 combined layout). A lesson's sections are grouped into four short chapters, so a lesson reads
   as a numbered walk: 01 Concept, 02 See it, 03 Do it, 04 Check. This is only a grouping of the sections useGuide
   already pages through (lessons.ts); the order, the pages and what is recorded do not change. A chapter with no
   section in a lesson is left out of that lesson's header. */
import type { PageKind } from './lessons';

export const CHAPTERS = ['Concept', 'See it', 'Do it', 'Check'] as const;
export type Chapter = 0 | 1 | 2 | 3;

export const CHAPTER_OF: Record<PageKind, Chapter> = {
  recall: 0, why: 0, idea: 0,
  watch: 1, seen: 1, example: 1,
  prevent: 2, detect: 2, mistakes: 2, spot: 2,
  connects: 3, say: 3, next: 3,
};

export interface ChapterSpan { ch: Chapter; first: number; last: number }

/** the chapters present in this lesson, each with the page numbers it covers (pages are always in chapter order) */
export function chaptersOf(pages: PageKind[]): ChapterSpan[] {
  const out: ChapterSpan[] = [];
  pages.forEach((k, n) => {
    const ch = CHAPTER_OF[k], last = out[out.length - 1];
    if (last && last.ch === ch) last.last = n; else out.push({ ch, first: n, last: n });
  });
  return out;
}

/** how far through the lesson someone is, in chapters (0 to 4): every chapter whose last page is behind them counts */
export function chaptersDone(pages: PageKind[], page: number): number {
  return chaptersOf(pages).filter(c => c.last < page).length * 4 / Math.max(1, chaptersOf(pages).length);
}
