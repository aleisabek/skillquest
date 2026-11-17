/* EXAM PACE, as pure functions (tests/feature-v3-web.js runs them under Node).

   The allowance is the exam's own: secs / questions (60 s on every exam the app builds). The question you are ON
   still has its allowance: you only fall BEHIND once the time used passes (answered + 1) allowances, and you are
   AHEAD by however much the answered questions were worth beyond the time used. In between you are on pace.

   The V2 math compared used time with answered × allowance only, so question 1 read "0:11 behind" 11 seconds in. */
export interface Pace { state: 'ahead' | 'behind' | 'on'; secs: number }

/** `used` seconds since the start, `answered` questions with a pick, `n` questions, `total` seconds on the clock */
export function examPace(used: number, answered: number, n: number, total: number): Pace {
  const per = n > 0 ? total / n : 60;
  const u = Math.max(0, Math.floor(used)), a = Math.max(0, Math.min(answered, n));
  const ahead = Math.round(a * per - u);
  if (ahead >= 10) return { state: 'ahead', secs: ahead };
  const behind = Math.round(u - Math.min(a + 1, n) * per);
  if (behind >= 10) return { state: 'behind', secs: behind };
  return { state: 'on', secs: 0 };
}

/** the timer's remaining seconds from wall-clock time, so a sleeping tab or a throttled interval never drifts */
export function examLeft(start: number, total: number, now: number): number {
  return Math.max(0, total - Math.floor(Math.max(0, now - start) / 1000));
}
