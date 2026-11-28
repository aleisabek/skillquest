/* B9 · THE ORBITAL CORE, piece 1 of 4: the GEOMETRY. Change these freely; nothing else needs to know.
   The view is a 600 × 600 SVG. Skills are spread over the rings in the app's own order (generators.js), inner ring
   first, so Level 1 skills tend to sit near the core. */
export const VIEW = 600;
export const CENTER = { x: 300, y: 300 } as const;
export const CORE = { r: 54, label: 'Terminal', sub: (n: number) => `${n} skills` } as const;
/** inner → outer; `take` is how many skills each ring holds (the last ring takes whatever is left) */
export const RINGS: readonly { r: number; take: number }[] = [
  { r: 130, take: 4 },
  { r: 200, take: 4 },
  { r: 262, take: Infinity },
];
/** each ring is turned a little more than the one inside it, so the nodes don't line up on the spokes */
export const RING_TWIST = 0.4;
export const NODE_R = 15;
export const HALO_R = 26;
/** the label under a node: long names keep their first word */
export const shortName = (name: string) => (name.length > 14 ? name.split(/[ ,&]+/)[0] : name);

export interface Placed<T> { item: T; ring: number; x: number; y: number }
/** even angles on each ring, starting at the top */
export function place<T>(items: readonly T[]): Placed<T>[] {
  const out: Placed<T>[] = [];
  let i = 0;
  RINGS.forEach((ring, ri) => {
    const on = items.slice(i, i + ring.take);
    i += on.length;
    on.forEach((item, k) => {
      const a = (k / on.length) * Math.PI * 2 - Math.PI / 2 + ri * RING_TWIST;
      out.push({ item, ring: ri, x: CENTER.x + Math.cos(a) * ring.r, y: CENTER.y + Math.sin(a) * ring.r });
    });
  });
  return out;
}
