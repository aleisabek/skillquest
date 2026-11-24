/* ZERO-SCROLL FIT. The stage body can never be taller than its box. When the content is, the body steps down a
   "density ladder" until it fits:

     0  comfortable   full type size
     1  compact       tighter spacing, zone labels hidden, type at the size you chose
     2  dense         decoration hidden too (.sq-secondary); reasons, answers and notes always stay
     3  scroll        dense, plus the body scrolls inside its own box at full size. The page and dock never move.

   The CSS for each step is in styles/shell.css (.sq-fit[data-density]). */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export type Density = 0 | 1 | 2 | 3;

/**
 * Picks the next step when the content still doesn't fit.
 *
 * TODO(Alei): this policy is yours to tune. It decides what a long card feels like.
 *   current     the step that just overflowed (0, 1 or 2)
 *   overflowPx  how many pixels of content don't fit
 *   boxPx       the height available
 * Trade-off: stepping one at a time keeps text as large as possible but can take three re-measures (invisible, they
 * happen before paint); jumping straight to dense is steadier from card to card but shrinks text that only just
 * overflowed. The default below jumps only when the content is far over.
 */
export function nextDensity(current: Density, overflowPx: number, boxPx: number): Density {
  const over = overflowPx / Math.max(boxPx, 1);
  if (current === 0 && over > 0.35) return 2;
  return Math.min(current + 1, 3) as Density;
}

/** Fits one piece of content. `contentKey` must change whenever what's shown changes (item, side, hint, text size). */
export function useFit<T extends HTMLElement>(contentKey: string) {
  const ref = useRef<T>(null);
  const [fit, setFit] = useState<{ key: string; density: Density }>({ key: contentKey, density: 0 });
  const density: Density = fit.key === contentKey ? fit.density : 0;   // new content starts comfortable again

  // Runs after every render, before paint. It converges because density only ever climbs, and stops at 3.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || density === 3) return;
    const overflow = el.scrollHeight - el.clientHeight;
    if (overflow > 1) setFit({ key: contentKey, density: nextDensity(density, overflow, el.clientHeight) });
  });

  // Two things can change without a render of this component, so they are watched:
  //   the box changes size (window resize, rotation, layout switch, the nav rail widening) -> start again from comfortable
  //   the content changes size (text size applied, a font finishes loading) -> measure again
  // The second one matters: a parent's effect (ThemeProvider setting the text size) runs AFTER this component's
  // layout effect, so the first measurement of a new text size sees the old size.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // "The box" is the nearest element whose size the LAYOUT decides (the stage well, marked data-fit-bounds), not the
    // card: a focal card hugs its content, so watching the card would loop forever (smaller text -> shorter card ->
    // "the box changed" -> start again from comfortable -> overflow -> smaller text ...).
    const box = el.closest<HTMLElement>('[data-fit-bounds]') ?? el;
    let w = box.clientWidth, h = box.clientHeight;
    const ro = new ResizeObserver(() => {
      if (box.clientWidth !== w || box.clientHeight !== h) {
        w = box.clientWidth; h = box.clientHeight;
        setFit({ key: contentKey, density: 0 });
      } else setFit(f => ({ ...f }));
    });
    ro.observe(box);
    ro.observe(el);
    for (const child of el.children) ro.observe(child);
    return () => ro.disconnect();
  }, [contentKey]);

  return { ref, density };
}
