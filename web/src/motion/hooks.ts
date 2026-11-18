/* MOTION, the React side: hooks over styles/motion.css and motion.ts. Only useMilestones holds state (which key is celebrating). */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { risen } from './milestones';
import { flip, motionOn, wakeAmbient } from './motion';
export { trailingRight } from './milestones';

/** The whole-container entrances in motion.css ([data-enter]). */
export type Enter = 'rise' | 'fade' | 'next' | 'prev' | 'flip';

/**
 * Plays an entrance on a container that STAYS MOUNTED, each time `key` changes (never on the first render).
 * It sets data-enter on the element itself. Staying mounted is the point: the study card holds an aria-live region,
 * and a region that is replaced instead of updated is not read out. `kind` null means "this change has no entrance".
 */
export function useEnter<T extends HTMLElement>(ref: RefObject<T | null>, key: string, kind: Enter | null): void {
  const last = useRef(key);
  useLayoutEffect(() => {
    if (last.current === key) return;
    last.current = key;
    const el = ref.current;
    if (!el) return;
    el.removeAttribute('data-enter');
    if (!kind || !motionOn()) return;
    void el.offsetWidth;   // one forced layout: without it the browser sees the same animation name and does not start it again
    el.setAttribute('data-enter', kind);
  }, [ref, key, kind]);
}

/**
 * Glides an element to wherever the layout moves it when `key` changes: the card when the evidence column opens
 * beside it, or when the sheet sends it to the top of the well. A change of `scope` (a new item) is not glided,
 * because then the content is new and has its own entrance.
 */
export function useFlip<T extends HTMLElement>(ref: RefObject<T | null>, key: unknown, scope: unknown = null): void {
  const seen = useRef<{ key: unknown; scope: unknown; first: DOMRect | null }>({ key, scope, first: null });
  // Read during render, on purpose: this is the last moment the OLD layout is still in the page. By the time any
  // effect runs, React has already applied the change that moves the element.
  if (seen.current.key !== key || seen.current.scope !== scope) {
    const sameScope = seen.current.scope === scope;
    seen.current = { key, scope, first: sameScope ? ref.current?.getBoundingClientRect() ?? null : null };
  }
  useLayoutEffect(() => {
    const first = seen.current.first;
    seen.current.first = null;
    if (first && ref.current) flip(ref.current, first);
  }, [ref, key, scope]);
}

/**
 * A shared element: ONE marker that sits under whichever child of `container` matches `selector`, and glides there
 * when `key` changes. Give the returned ref to an element with class .sq-m-glide inside the container, and make the
 * container `position: relative`. A resize re-places the marker without a glide (rail widening, text size, a font).
 * `shared`: a name for a control that is rendered by more than one parent (the Hands-on tabs live in the Labs stage
 * and in each console stage, so a switch mounts a new copy). The marker's last place on screen is kept under that
 * name as the old copy unmounts, and a new copy mounted within a second (the same switch) glides from it instead of
 * appearing in place. Coming back to the screen later places it without a glide.
 */
const lastPlace = new Map<string, { rect: DOMRect; at: number }>();
export function useGlide<T extends HTMLElement>(container: RefObject<HTMLElement | null>, selector: string, key: unknown, shared?: string): RefObject<T | null> {
  const marker = useRef<T>(null);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const box = container.current, el = marker.current;
    if (!box || !el) return;
    const place = (glide: boolean, from?: DOMRect) => {
      const target = box.querySelector<HTMLElement>(selector);
      if (!target) { el.style.width = '0px'; return; }
      const first = from ?? el.getBoundingClientRect();
      el.style.left = `${target.offsetLeft}px`; el.style.top = `${target.offsetTop}px`;
      el.style.width = `${target.offsetWidth}px`; el.style.height = `${target.offsetHeight}px`;
      if (glide) flip(el, first, true);
    };
    const kept = !placed.current && shared ? lastPlace.get(shared) : undefined;
    const prior = kept && performance.now() - kept.at < 1000 ? kept.rect : undefined;
    place(placed.current || !!prior, prior);
    placed.current = true;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => { ro.disconnect(); if (shared && el.isConnected) lastPlace.set(shared, { rect: el.getBoundingClientRect(), at: performance.now() }); };
  }, [container, selector, key, shared]);
  return marker;
}

/** Wakes the ambient layers (sky drift, scan line) whenever one of `deps` changes; they settle again a few seconds later. */
export function useAmbient(...deps: unknown[]): void {
  useEffect(() => { wakeAmbient(); }, deps);   // the caller's values ARE the dependency list (always the same number of them)
}

/* ---------- milestones: what just went UP, for one celebration ---------- */
/* The last value seen for each scope:key, for this page's life. A screen that re-mounts (you finish Learn in Study,
   then come back to Today) still sees the rise. The FIRST sighting of a key is only remembered, never celebrated, so
   opening the app on a finished day plays nothing. Nothing here is saved: a reload starts quiet. */
const seenMilestones = new Map<string, number>();
const CELEBRATE_MS = 1400;

/**
 * Which of `values` rose since this page last saw them. A key is in the returned set for about 1.4 s after its value
 * goes up, then drops out; put `data-celebrate` on the element while it is in. In Calm, motion.css plays nothing, so
 * the attribute is harmless there. Values that fall (a new day, a review going overdue) are recorded quietly.
 */
export function useMilestones(scope: string, values: Record<string, number>): ReadonlySet<string> {
  const [live, setLive] = useState<ReadonlySet<string>>(() => new Set());
  const sig = Object.entries(values).map(([k, v]) => `${k}=${v}`).join('&');
  useEffect(() => {
    const rose = risen(seenMilestones, scope, values);
    if (!rose.length) return;
    setLive(prev => new Set([...prev, ...rose]));
    const t = setTimeout(() => setLive(prev => { const next = new Set(prev); for (const k of rose) next.delete(k); return next; }), CELEBRATE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `sig` is `values`, flattened so a new object of the same numbers is not a change
  }, [scope, sig]);
  return live;
}
