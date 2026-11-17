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
