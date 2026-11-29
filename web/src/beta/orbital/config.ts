/* B13 · THE ORBITAL CORE INSTRUMENT, piece 1 of 4: the GEOMETRY. Change these freely; nothing else needs to know.
   The view is a 600 × 600 SVG. Distance from the core is URGENCY (the SOC Scope merger, ORBITAL-CORE-PLAN.md): the
   rings are time bands, Due now nearest the core, then Today, This week and Later. A skill's angle is fixed by the
   app's own order (generators.js), so it never jumps around; only its distance changes, as decay pulls it inward and
   practice pushes it out. Skills never practised sit in the "Not yet observed" tray beside the map, not on it. */
export const VIEW = 600;
export const CENTER = { x: 300, y: 300 } as const;
export const CORE_R = 56;
/** the dial of Today's four steps, a ring just inside the core's edge */
export const DIAL_R = 47;

export type BandId = 'now' | 'today' | 'week' | 'later';
/** inner → outer: each band's inner and outer radius, its words, and the days it covers (for the card) */
export const BANDS: readonly { id: BandId; name: string; from: number; to: number; says: string }[] = [
  { id: 'now', name: 'Due now', from: 66, to: 120, says: 'under the review line now' },
  { id: 'today', name: 'Today', from: 120, to: 176, says: 'drops under the review line tomorrow' },
  { id: 'week', name: 'This week', from: 176, to: 232, says: 'drops under the review line within 7 days' },
  { id: 'later', name: 'Later', from: 232, to: 286, says: 'holds for more than a week' },
];
/** the longest wait the Later band draws: anything further out sits on its outer edge */
export const LATER_DAYS = 30;

export const NODE_R = 15;
/** the label under a node: long names keep their first word */
export const shortName = (name: string) => (name.length > 14 ? name.split(/[ ,&]+/)[0] : name);

/** where a skill sits in its band. `depth` 0..1 is how far into the band it is (0 = the band's outer edge, 1 = the
    inner edge, the nearer-the-core side); a deeper skill is more urgent. */
export function radiusOf(band: BandId, depth: number): number {
  const b = BANDS.find(x => x.id === band)!, pad = NODE_R + 4;
  const d = Math.min(1, Math.max(0, depth));
  return b.to - pad - d * (b.to - b.from - 2 * pad);
}

/** a skill's fixed angle: even spacing by the app's order, starting at the top */
export const angleOf = (i: number, n: number) => (i / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2;
export const pointAt = (r: number, a: number) => ({ x: CENTER.x + Math.cos(a) * r, y: CENTER.y + Math.sin(a) * r });
