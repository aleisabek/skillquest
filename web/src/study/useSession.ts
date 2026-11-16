/* One study session: a queue of flashcards and questions, and where you are in it.
   This slice keeps the session in memory only. It records NO progress: spaced repetition, XP, the mistake journal and
   the streak belong to the vanilla engine and are wired in by the engine adapter (DESIGN_AND_BUILD_SPEC.md, phase 2). */
import { useCallback, useMemo, useReducer } from 'react';
import { buildQueue, type StudyItem } from '../data/model';

/** assisted = right, but after a hint: shown apart, because a hinted answer is not independent evidence */
export type Result = 'right' | 'assisted' | 'wrong';

export interface SessionState {
  items: StudyItem[];
  /** how many items the session started with; items after that are second tries of missed cards */
  first: number;
  i: number;
  /** card: flipped to the back. question: answered. */
  revealed: boolean;
  /** question: the option chosen (index into the item's options) */
  picked: number | null;
  /** question: an option the hint ruled out */
  out: number | null;
  hinted: boolean;
  results: (Result | undefined)[];
}

type Action =
  | { type: 'reset'; items: StudyItem[] }
  | { type: 'flip' } | { type: 'hint' } | { type: 'answer' } | { type: 'next' }
  | { type: 'pick'; n: number }
  | { type: 'rate'; good: boolean };

const start = (items: StudyItem[]): SessionState =>
  ({ items, first: items.length, i: 0, revealed: false, picked: null, out: null, hinted: false, results: [] });
const advance = (s: SessionState, patch: Partial<SessionState> = {}): SessionState =>
  ({ ...s, ...patch, i: s.i + 1, revealed: false, picked: null, out: null, hinted: false });
const withResult = (s: SessionState, r: Result) => { const results = s.results.slice(); results[s.i] = r; return results; };

function reduce(s: SessionState, a: Action): SessionState {
  if (a.type === 'reset') return start(a.items);
  const item = s.items[s.i];
  if (!item) return s;   // session finished
  switch (a.type) {
    case 'flip':
      return item.kind === 'card' && !s.revealed ? { ...s, revealed: true } : s;
    case 'hint': {
      if (s.revealed || s.hinted) return s;
      if (item.kind === 'card') return { ...s, hinted: true };
      // rule out one wrong option, never the one already chosen
      const wrong = item.options.map((o, n) => (o.right || n === s.picked ? -1 : n)).filter(n => n >= 0);
      return { ...s, hinted: true, out: wrong[Math.floor(Math.random() * wrong.length)] ?? null };
    }
    case 'pick':
      return item.kind === 'quiz' && !s.revealed && a.n !== s.out && a.n < item.options.length ? { ...s, picked: a.n } : s;
    case 'answer': {
      if (item.kind !== 'quiz' || s.revealed || s.picked === null) return s;
      const right = item.options[s.picked]?.right === true;
      return { ...s, revealed: true, results: withResult(s, right ? (s.hinted ? 'assisted' : 'right') : 'wrong') };
    }
    case 'next':
      return item.kind === 'quiz' && s.revealed ? advance(s) : s;
    case 'rate': {
      if (item.kind !== 'card' || !s.revealed) return s;
      const results = withResult(s, a.good ? (s.hinted ? 'assisted' : 'right') : 'wrong');
      // a missed card is asked once more at the end of the session (same rule as the vanilla app)
      const retry = !a.good && s.i < s.first;
      return advance(s, { results, items: retry ? [...s.items, item] : s.items });
    }
  }
}

export function useSession(trackId: string) {
  const [state, dispatch] = useReducer(reduce, trackId, id => start(buildQueue(id)));
  const restart = useCallback((id: string) => dispatch({ type: 'reset', items: buildQueue(id) }), []);
  const derived = useMemo(() => {
    const count = (r: Result) => state.results.filter(x => x === r).length;
    // run = unaided right answers in a row, counted back from the latest result (a hint or a miss ends it)
    let run = 0;
    for (let n = state.results.length - 1; n >= 0 && state.results[n] === 'right'; n--) run++;
    return { item: state.items[state.i], done: state.i >= state.items.length, right: count('right'), assisted: count('assisted'), wrong: count('wrong'), run };
  }, [state]);
  return { state, dispatch, restart, ...derived };
}
export type Session = ReturnType<typeof useSession>;
