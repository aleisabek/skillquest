/* Motion primitives for the screens still to build (DESIGN_AND_BUILD_SPEC.md, section 14.4). Each is a few lines of
   markup over classes in styles/motion.css: copy the component or just the classes. They replay when they are
   re-mounted (change their `key`), and in Calm they simply show their finished state. */
import type { ReactNode, Ref } from 'react';

/* Custom properties are allowed in `style` everywhere in the app: style={{ '--i': 3 }}. (React's own type leaves them out.) */
declare module 'react' {
  interface CSSProperties { [customProperty: `--${string}`]: string | number | undefined }
}

/**
 * Terminal output that arrives a line at a time, 20ms apart. Goes in the usual .sq-term well.
 * A line is a React node, so spans with the syntax classes (p c f s n m e k) work. Never pass typed or pasted text
 * through innerHTML to get here (spec rule 6): as a string child it is rendered as text.
 *
 * `from` is for a log that grows: lines before it are already on screen and stay still, and the reveal starts at
 * that line. Leave it out (0) and the whole block is revealed. `ref` is the well itself, for a caller that keeps a
 * scrolling log pinned to its newest line.
 */
export function TermLines({ lines, label, from = 0, ref }: { lines: readonly ReactNode[]; label?: string; from?: number; ref?: Ref<HTMLPreElement> }) {
  return (
    <pre ref={ref} className="sq-term sq-m-lines" aria-label={label} tabIndex={0}>
      {lines.map((line, i) => <span key={i} data-still={i < from || undefined} style={{ '--i': Math.max(0, i - from) }}>{line}</span>)}
    </pre>
  );
}

/** UNVERIFIED until the check is accepted; VERIFYING while one is being made (the working state); then VERIFIED. */
export type VerifyState = 'unverified' | 'verifying' | 'verified';
const VERIFY: Record<VerifyState, { mark: string; text: string }> = {
  unverified: { mark: '○', text: 'Unverified' },
  verifying: { mark: '◔', text: 'Verifying' },
  verified: { mark: '✓', text: 'Verified' },
};

/**
 * A lab's status. UNVERIFIED is dashed with a hollow mark; VERIFYING is solid in the accent with a part-filled mark;
 * VERIFIED is solid with a tick, and locks in once when it changes. Each state has its own glyph and its own word,
 * so none of them depends on color. Pass `state`, or just `verified` when there is no working state to show.
 */
export function VerifyBadge({ verified = false, state = verified ? 'verified' : 'unverified' }: { verified?: boolean; state?: VerifyState }) {
  return (
    <span className="sq-verify" data-state={state} role="status">
      <span className="sq-mark" aria-hidden="true">{VERIFY[state].mark}</span>
      {VERIFY[state].text}
    </span>
  );
}

/**
 * One value from 0 to 1 as a ring that sweeps to its place. `children` is the text in the middle, and changes at once.
 * Do not key a Dial by its value: a remount replays the entrance sweep from zero (V4 2.4).
 * Honest labels (spec rule 7): what feeds this is a practice score or a count. Never caption it mastery or readiness,
 * and never draw it from a number the engine did not give you.
 */
export function Dial({ value, tone, children, label, burst }: { value: number; tone?: 'ok' | 'warn'; children?: ReactNode; label: string; burst?: boolean }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  /* burst: one ring that blooms out of the dial as its arc lands (a finished run, a full loop). It is an overlay that
     rests invisible, so in Calm, or once it has played, the dial is exactly the same. */
  return (
    <span className="sq-dial" data-tone={tone} data-celebrate={burst || undefined} role="img" aria-label={label} style={{ '--pct': pct }}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className="sq-dial-track" cx="18" cy="18" r="15.5" />
        {/* the arc stays mounted through every change, 0 included: a new value moves it from where it is (a CSS
            transition on its offset, 0ms in Calm and with OS reduced motion); only the first draw sweeps in */}
        <circle className="sq-dial-arc sq-m-sweep" data-zero={pct === 0 || undefined} cx="18" cy="18" r="15.5" pathLength={100} />
      </svg>
      <b aria-hidden="true">{children}</b>
    </span>
  );
}

/**
 * One hop of a packet-flow diagram: the line draws itself, then dashes travel along it three times and rest.
 * Use inside an <svg className="sq-flow">; `d` runs in the direction the packet travels.
 */
export function FlowLink({ d }: { d: string }) {
  return (
    <>
      <path className="sq-flow-link sq-m-draw" d={d} pathLength={1} />
      <path className="sq-flow-link sq-m-march" d={d} />
    </>
  );
}
