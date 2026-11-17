/* Milestones as pure functions (no React, no DOM), so tests/feature-v3-web.js can run them under Node.
   motion/hooks.ts (useMilestones) and the docks are the only callers. */

/**
 * Records `values` under `scope` in `seen` and returns the keys whose value ROSE since they were last recorded.
 * A key seen for the first time is only recorded: the first sighting is a baseline, never a celebration.
 */
export function risen(seen: Map<string, number>, scope: string, values: Record<string, number>): string[] {
  const rose: string[] = [];
  for (const [k, v] of Object.entries(values)) {
    const id = `${scope}:${k}`, before = seen.get(id);
    seen.set(id, v);
    if (before !== undefined && v > before) rose.push(k);
  }
  return rose;
}

/**
 * How many results at the END of a run are right in a row: the combo a dock shimmers for at 3 or more.
 * Unanswered places at the tail (undefined, 'now', 'todo', or an exam's 'seen') are skipped; anything else breaks it.
 */
export function trailingRight(states: readonly (string | undefined)[]): number {
  let n = 0, started = false;
  for (let i = states.length - 1; i >= 0; i--) {
    const st = states[i];
    if (st === 'right') { n++; started = true; }
    else if (!started && (st === undefined || st === 'now' || st === 'todo' || st === 'seen')) continue;
    else break;
  }
  return n;
}
