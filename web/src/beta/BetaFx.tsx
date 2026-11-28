/* BETA FX: the React side of the Velotile layer. sq-motion.ts and sq-sound.ts are plain DOM; this file only wires
   them to Beta's components. */
import { useEffect, useLayoutEffect, useRef, useState, type ElementType, type RefObject } from 'react';
import { flash, ripple, splitText, staggerReveal } from './sq-motion';
import { cue, setSoundPref, soundPref, SOUND_EVENT } from './sq-sound';

/** the tick each word of a kinetic title lands with (brief 6.4: tick per word) */
export const wordTick = (_i: number, atMs: number): void => cue('tick', atMs);

/**
 * ANSWER FEEDBACK (brief 6.4): the moment a question is answered, inside `box` (the options):
 *   right (with or without a hint): one ring pair around the right option, in Phosphor Green, and a ding;
 *   wrong: a 200 ms red flash on the pick and a low thud. Kept small, so it never feels like a punishment.
 * It fires only on the change from unanswered to answered for the same question, so coming back to an answered
 * question, or opening the page on one, plays nothing.
 */
export function useAnswerFx(box: RefObject<HTMLElement | null>, key: string, result: 'right' | 'assisted' | 'wrong' | null) {
  const last = useRef<{ key: string; result: string | null } | null>(null);
  useLayoutEffect(() => {
    const was = last.current; last.current = { key, result };
    if (!was || was.key !== key || was.result || !result || !box.current) return;
    if (result === 'wrong') {
      const pick = box.current.querySelector('.b-opt[data-state="wrong"]');
      if (pick) flash(pick);
      cue('thud');
    } else {
      box.current.querySelectorAll('.b-opt[data-state="right"]').forEach(o => ripple(o));
      cue('ding');
    }
  }, [box, key, result]);
}

/** the learner's sound toggle, kept in step across every control that shows it */
export function useSound() {
  const [on, setOn] = useState(soundPref);
  useEffect(() => { const f = () => setOn(soundPref()); addEventListener(SOUND_EVENT, f); return () => removeEventListener(SOUND_EVENT, f); }, []);
  const set = (v: boolean) => { setSoundPref(v); if (v) setTimeout(() => cue('pop'), 0); };   // turning it on answers with a pop
  return [on, set] as const;
}

/** the same choice in Settings, beside Motion */
export function SoundSection({ calm }: { calm: boolean }) {
  const [on, set] = useSound();
  return (
    <section>
      <h2 className="b-kicker">Sound</h2>
      <div className="b-seg">
        <button className="b-btn" aria-pressed={on} onClick={() => set(true)}>On</button>
        <button className="b-btn" aria-pressed={!on} onClick={() => set(false)}>Off</button>
      </div>
      <p className="b-small">{calm ? 'Calm keeps the app silent, whatever this says.' : 'Short sounds made in the app itself, no files. Saved on this device.'}</p>
    </section>
  );
}

/**
 * THE SOUND TOGGLE in the top bar: a real button (Tab, then Enter or Space), pressed = sound on. In Calm it stays
 * operable and keeps the choice, but says that Calm keeps the app silent.
 */
export function SoundToggle({ calm }: { calm: boolean }) {
  const [on, set] = useSound();
  const live = on && !calm;
  const says = calm ? `Sound: ${on ? 'on' : 'off'}, but silent while Calm is on` : on ? 'Sound on (click to switch off)' : 'Sound off (click to switch on)';
  return (
    <button className="b-btn b-soundbtn" data-kind="quiet" aria-pressed={on} aria-label="Sound" title={says} data-live={live || undefined} onClick={() => set(!on)}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
        {live ? <><path d="M15.5 9a4.2 4.2 0 0 1 0 6" /><path d="M18 6.5a7.8 7.8 0 0 1 0 11" /></> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
      </svg>
    </button>
  );
}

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
