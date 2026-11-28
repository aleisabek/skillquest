/* THE REVIEW SCREEN's state: the mistake journal, the fading questions, and the four honest counts.
   The rules are the engine's own (../../src/journal.js, engine.js), untouched:
     a mistake is CLEARED after right answers on two different days (journalResult); a miss resets that count;
     a retry is DUE from the day after the miss (isDue), and the first retry of a day counts as one review;
     a question you got right FADES 30 days later (quizStatus), and answering it again is one review.
   This file only lists, filters and runs a retry. Recording goes through state/record.ts.

   Content shown here is first-party: a journal entry is matched back to its question in the content (by qi), and only
   that question's HTML reaches <Rich>. An entry whose question cannot be found shows its saved text as text. */
import { useCallback, useMemo, useState } from 'react';
import { plain, questions, savedQuestion, shuffle, tracks, type Question, type QuizOption, type Track } from '../data/model';
import { engine, type JournalEntry } from '../engine/engine';
import { recordQuiz, recordRetry } from '../state/record';
import { useProgress } from '../state/store';

export type Filter = 'due' | 'fading' | 'open' | 'cleared';
export const FILTERS: { id: Filter; label: string }[] = [
  { id: 'due', label: 'Due' }, { id: 'fading', label: 'Fading' }, { id: 'open', label: 'Open' }, { id: 'cleared', label: 'Cleared' },
];

/** The decay pill on a row: what is true about the item now, in words, with a glyph. `cool` = it breathes (it is fading). */
export interface Badge { text: string; tone?: 'ok' | 'warn'; cool?: boolean }
export interface Row {
  key: string; kind: 'journal' | 'fading';
  entry?: JournalEntry; question?: Question; track?: Track;
  title: string; sub: string;
  /** ✕ open, ◐ retry due or fading, ✓ cleared (the row's mark, a shape as well as a color) */
  progress: 'open' | 'due' | 'done';
  badge: Badge;
  /** a retry can run now (a due quiz mistake whose question is known, or a fading question) */
  canRetry: boolean;
}

const trackOf = (id: string | undefined) => tracks.find(t => t.id === id);
const text = (s: string | undefined) => (s ?? '').replace(/<[^>]+>/g, ' ').replace(/&(lt|gt|amp|quot|#39);/g, m => ({ '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'" })[m] ?? m).replace(/\s+/g, ' ').trim();

export function journalRow(e: JournalEntry, today: string): Row {
  /* a mistake from a generated question (mixed practice, a lesson's exercises) has no bank index: rebuild it from the
     saved copy, so it can be retried like any other (Nov 27, Alei: due reviews could not be gone through) */
  const q = e.qi != null ? questions[e.qi] : e.kind === 'quiz' ? savedQuestion(e.d, e.id) : undefined;
  const due = engine.isDue(e);
  const badge: Badge = e.done ? { text: `✓ cleared ${e.doneAt ?? ''}`.trim(), tone: 'ok' }
    : e.kind !== 'quiz' ? { text: 'note · clears with practice' }
      : due ? { text: '◐ retry due', tone: 'warn' }
        : e.hits.length === 1 ? { text: '1 of 2 days right' }
          : { text: e.at === today || e.tried === today ? 'retry tomorrow' : 'retry soon' };
  return {
    key: e.id, kind: 'journal', entry: e, question: q, track: q?.track ?? trackOf(e.d?.[0]),
    title: q ? plain(q.prompt) : text(e.d?.[2] ?? e.task) || 'A saved mistake',
    sub: `${e.kind === 'quiz' ? 'Missed' : e.kind === 'lab' ? 'Lab note' : e.kind === 'term' ? 'Terminal note' : 'SQL note'} ${e.at}${e.count > 1 ? ` · ${e.count} times` : ''}`,
    progress: e.done ? 'done' : due ? 'due' : 'open', badge,
    canRetry: !e.done && due && !!q,
  };
}
function fadingRow(qi: number): Row | null {
  const q = questions[qi];
  if (!q) return null;
  const last = engine.getState().quiz[q.id];
  return {
    key: q.id, kind: 'fading', question: q, track: q.track,
    title: plain(q.prompt), sub: `Last right ${typeof last === 'string' ? last : 'long ago'} · over ${engine.QUIZ_FADE} days`,
    progress: 'due', badge: { text: '◐ fading', tone: 'warn', cool: true }, canRetry: true,
  };
}

/** The four honest counts over every open track, Levels 1 and 2 (the engine's levelStats: cards and questions). */
export interface Counts { retained: number; fading: number; learning: number; new: number; total: number }
function counts(): Counts {
  const c: Counts = { retained: 0, fading: 0, learning: 0, new: 0, total: 0 };
  for (const t of tracks) {
    if (!engine.trackOpen(t.id)) continue;
    for (const lv of [1, 2]) { const s = engine.levelStats(t.id, lv); c.retained += s.retained; c.fading += s.fading; c.learning += s.learning; c.new += s.new; c.total += s.total; }
  }
  return c;
}

/** One retry, in memory: the options in a fresh order, the pick, and whether it was answered. */
interface Retry { key: string; row: Row; options: QuizOption[]; picked: number | null; answered: boolean }

export function useReview() {
  const { S, version } = useProgress();
  const today = engine.dayStr();
  const [filter, setFilterState] = useState<Filter>('due');
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'item'>('list');
  const [retry, setRetry] = useState<Retry | null>(null);

  /* the journal and the fading list are re-read whenever the saved progress changes (S is changed in place) */
  const all = useMemo(() => {
    const J = engine.journal();
    return {
      due: J.filter(engine.isDue).map(e => journalRow(e, today)),
      fading: engine.fadingQuiz().map(fadingRow).filter((r): r is Row => r !== null),
      open: J.filter(engine.isOpen).map(e => journalRow(e, today)),
      cleared: J.filter(e => e.done).map(e => journalRow(e, today)),
      /* missed questions already retried (or missed) today: each one is back for a retry from tomorrow */
      waiting: J.filter(e => !e.done && e.kind === 'quiz' && !engine.isDue(e)).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [S, version, today]);
  const rows = all[filter];
  /* while a retry runs, its row is the one it started from: answering it may move it off this list (cleared, retried today, no longer fading) */
  const row = retry?.row ?? rows.find(r => r.key === sel) ?? rows[0];
  const total = useMemo(() => counts(), [S, version]);   // eslint-disable-line react-hooks/exhaustive-deps

  const setFilter = useCallback((f: Filter) => { setFilterState(f); setSel(null); setRetry(null); setView('list'); }, []);
  const select = useCallback((key: string) => { setSel(key); setRetry(null); setView('item'); }, []);

  const start = useCallback(() => {
    if (!row?.canRetry || !row.question) return;
    setSel(row.key); setView('item');
    setRetry({ key: row.key, row, options: shuffle(row.question.options), picked: null, answered: false });
  }, [row]);
  const pick = useCallback((n: number) => setRetry(r => (r && !r.answered && n < r.options.length ? { ...r, picked: n } : r)), []);
  const answer = useCallback(() => {
    if (!retry || retry.answered || retry.picked === null || !row?.question) return;
    const chosen = retry.options[retry.picked], ok = chosen?.right === true;
    if (row.kind === 'journal' && row.entry) recordRetry(row.entry.id, ok);
    else recordQuiz(row.question, ok ? 'right' : 'wrong', chosen);
    setRetry({ ...retry, answered: true });
  }, [retry, row]);
  /** after an answer: the next row that can be retried in this list, or back to the item */
  const next = useCallback(() => {
    const after = rows.find(r => r.canRetry && r.key !== retry?.key);
    setRetry(null);
    if (after) { setSel(after.key); setRetry({ key: after.key, row: after, options: shuffle(after.question?.options ?? []), picked: null, answered: false }); }
  }, [rows, retry]);
  const cancel = useCallback(() => setRetry(null), []);

  const right = retry?.answered && retry.picked !== null ? retry.options[retry.picked]?.right === true : null;
  return {
    filter, setFilter, rows, counts: Object.fromEntries(FILTERS.map(f => [f.id, all[f.id].length])) as Record<Filter, number>,
    row, view, setView, select, total, waiting: all.waiting,
    /** nothing to retry now: no due mistake, no fading question */
    clear: all.due.length + all.fading.length === 0,
    retry, start, pick, answer, next, cancel, right,
    /** another retry can follow this one in the same list */
    hasNext: rows.some(r => r.canRetry && r.key !== retry?.key),
  };
}
export type Review = ReturnType<typeof useReview>;
