/* Pure (no React), so tests/feature-v3-web.js can run it under Node. */
/** V3: where practice moves the most. A domain's weight on the real exam times the share of its fixed questions NOT
    retained yet. Only measured domains with something left count; ties go to the heavier domain. */
export function biggestGain(domains: readonly { n: number; weight: number; fixed: number; retained: number; measured: boolean }[]) {
  let best: { n: number; gain: number; weight: number } | null = null;
  for (const d of domains) {
    if (!d.measured || !d.fixed) continue;
    const gain = d.weight * (1 - d.retained / d.fixed);
    if (gain <= 0) continue;
    if (!best || gain > best.gain + 1e-9 || (Math.abs(gain - best.gain) <= 1e-9 && d.weight > best.weight)) best = { n: d.n, gain, weight: d.weight };
  }
  return best?.n ?? null;
}

/** Fixed questions answered (at least once, across all domains) before retention gaps are worth ranking. Below it,
    a 0% domain is "not practiced yet", not "weak", so the pick falls back to the exam's weights alone. */
export const RANK_AFTER = 10;
export type FocusBasis = 'retention' | 'weight';

/** The domain Job prep points at, and what the pick rests on (its label says which):
      retention  enough history: biggestGain, "High-weight domain with low practice retention"
      weight     too little history: the heaviest domain with any practice, "High-weight practice area" */
export function focusDomain(domains: readonly { n: number; weight: number; fixed: number; tried: number; retained: number; measured: boolean }[]): { n: number; basis: FocusBasis } | null {
  const tried = domains.reduce((a, d) => a + d.tried, 0);
  if (tried >= RANK_AFTER) { const n = biggestGain(domains); return n === null ? null : { n, basis: 'retention' }; }
  const top = domains.filter(d => d.measured).sort((a, b) => b.weight - a.weight)[0];
  return top ? { n: top.n, basis: 'weight' } : null;
}
