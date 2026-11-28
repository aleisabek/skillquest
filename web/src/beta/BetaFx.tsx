/* BETA FX: the React side of the Velotile layer. sq-motion.ts and sq-sound.ts are plain DOM; this file only wires
   them to Beta's components. */
import { useLayoutEffect, useRef, type ElementType } from 'react';
import { splitText, staggerReveal } from './sq-motion';

/** the tick each word of a kinetic title lands with (silent until the sound engine, step 2) */
export const wordTick = (_i: number, _atMs: number): void => {};

/**
 * KINETIC TYPE: a lesson title or skill name that arrives word by word each time `text` changes, then stays still.
 * The words are aria-hidden spans; a visually hidden copy carries the whole line, so the accessible name is the
 * line itself. Under Calm the finished line simply shows.
 */
export function Kinetic({ text, as: Tag = 'span', className, onWord }: { text: string; as?: ElementType; className?: string; onWord?: (i: number, atMs: number) => void }) {
  const ref = useRef<HTMLElement>(null);
  const cb = useRef(onWord); cb.current = onWord;
  useLayoutEffect(() => {
    if (ref.current) staggerReveal(ref.current, { onWord: (i, at) => cb.current?.(i, at) });
  }, [text]);
  return (
    <Tag ref={ref} className={className}>
      <span className="b-sr">{text}</span>
      <span aria-hidden="true">{splitText(text).map((w, i) => (/^\s+$/.test(w) ? w : <span key={i} className="b-kw" data-w>{w}</span>))}</span>
    </Tag>
  );
}
