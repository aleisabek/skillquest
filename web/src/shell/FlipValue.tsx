import { useEffect, useRef, useState } from 'react';

/** A split-flap counter: each character that changed since the last render flips down once. Nothing moves on the first
    render or when the value is the same, and Calm turns the flip off (tokens.css stops every animation). */
export function FlipValue({ value }: { value: string }) {
  const prev = useRef(value);
  const [gen, setGen] = useState(0);
  const [old, setOld] = useState(value);
  useEffect(() => {
    if (prev.current !== value) { setOld(prev.current); setGen(g => g + 1); prev.current = value; }
  }, [value]);
  return (
    <b className="sq-flapnum" aria-label={value}>
      {[...value].map((c, i) => {
        const changed = gen > 0 && old[i] !== c;
        return <span key={changed ? `${i}-${gen}` : i} className="sq-flip-ch" data-flip={changed || undefined} aria-hidden="true">{c}</span>;
      })}
    </b>
  );
}
