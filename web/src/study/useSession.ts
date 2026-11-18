/* One study session: a queue of flashcards and questions, and where you are in it.
   The queue and the position are session state (a reducer, in memory). Every rating and every answer is ALSO
   recorded in the saved progress, through the engine (state/record.ts): scheduling, the mistake journal, XP, reviews.
   The reducer stays pure; the recording happens in `dispatch` below, once per queue position. */
import { useCallback, useMemo, useReducer, useRef } from 'react';
import type { StudyItem } from '../data/model';
import { buildQueue, recordCard, recordQuiz, type Outcome, type Result } from '../state/record';

/** assisted = right, but after a hint: shown apart, because a hinted answer is not independent evidence */
export type { Result };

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
  const [state, send] = useReducer(reduce, trackId, id => start(buildQueue(id)));
  /* RECORDING. An answer or a rating is written to the saved progress here, in the event that caused it, and then the
     reducer moves the session on. `saved` remembers what was recorded at each queue position, so a position is never
     recorded twice (a key held down, a double click) and the card can say whether it counted or was practice only. */
  const live = useRef(state);
  live.current = state;
  const saved = useRef<(Outcome | undefined)[]>([]);
  const dispatch = useCallback((a: Action) => {
    const s = live.current, item = s.items[s.i];
    if (a.type === 'reset') saved.current = [];
    else if (item && s.revealed === (a.type === 'rate') && saved.current[s.i] === undefined) {
      if (a.type === 'rate' && item.kind === 'card') {
        saved.current[s.i] = recordCard(item, a.good ? (s.hinted ? 'assisted' : 'right') : 'wrong', s.i >= s.first);
      } else if (a.type === 'answer' && item.kind === 'quiz' && s.picked !== null) {
        const picked = item.options[s.picked];
        saved.current[s.i] = recordQuiz(item, picked?.right ? (s.hinted ? 'assisted' : 'right') : 'wrong', picked);
      }
    }
    send(a);
  }, []);
  const restart = useCallback((id: string) => dispatch({ type: 'reset', items: buildQueue(id) }), [dispatch]);
  /** a session of given items (R-08: the due cards from every track) */
  const restartWith = useCallback((items: StudyItem[]) => dispatch({ type: 'reset', items }), [dispatch]);
  const derived = useMemo(() => {
    const count = (r: Result) => state.results.filter(x => x === r).length;
    // run = unaided right answers in a row, counted back from the latest result (a hint or a miss ends it)
    let run = 0;
    for (let n = state.results.length - 1; n >= 0 && state.results[n] === 'right'; n--) run++;
    return { item: state.items[state.i], done: state.i >= state.items.length, right: count('right'), assisted: count('assisted'), wrong: count('wrong'), run };
  }, [state]);
  /** what was written to the saved progress at queue position `i`: 'recorded', 'practice' (nothing changed), or undefined (not yet) */
  const outcome = (i: number): Outcome | undefined => saved.current[i];
  return { state, dispatch, restart, restartWith, outcome, ...derived };
}
export type Session = ReturnType<typeof useSession>;
