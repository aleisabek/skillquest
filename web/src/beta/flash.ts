import { useEffect, useRef, useState } from 'react';

/* LIGHT HAND-OFFS (Codex, round 140): "give the strongest change to the object that explains what just happened".
   useFlash(value) is true for a moment after `value` changes (never on the first render, so opening a page plays
   nothing); the element puts it in data-flash and beta.css gives it one short brass highlight. Calm draws none. */
export function useFlash(value: unknown, when: (was: unknown, now: unknown) => boolean = () => true, ms = 1000) {
  const last = useRef(value);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const was = last.current;
    last.current = value;
    if (Object.is(was, value) || !when(was, value)) return;
    setOn(false);
    /* off for a moment first, so a second change straight after the first plays again */
    const go = window.setTimeout(() => setOn(true), 20);
    const t = window.setTimeout(() => setOn(false), ms);
    return () => { clearTimeout(go); clearTimeout(t); };
  }, [value]);   // eslint-disable-line react-hooks/exhaustive-deps
  return on;
}
