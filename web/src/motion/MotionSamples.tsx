/* LIVE SAMPLES of the motion primitives, shown on the screens that are not built yet, so each one has been seen
   working in every look before the real screen uses it. They are samples, and say so: nothing here is the learner's
   data, and no sample shows a number that could be read as a score (spec rule 7). Hands-on and Guide have their real
   screens now (handson/HandsOn.tsx, guide/Guide.tsx), so their samples (terminal lines and the verify badge; the
   packet flow) are gone: the lesson route in Guide.tsx is the packet flow, for real. Delete this file when the last
   placeholder screen is replaced; the primitives and classes it uses stay. */
import { useState, type ReactNode } from 'react';
import type { ScreenId } from '../shell/AppShell';
import { Dial } from './primitives';

function Sample({ title, action, children }: { title: string; action: ReactNode; children: ReactNode }) {
  return (
    <div className="sq-sample">
      <div className="sq-samplehead">
        <span className="sq-label">Sample · not your data · {title}</span>
        {action}
      </div>
      {children}
    </div>
  );
}
const Again = ({ onClick, children }: { onClick: () => void; children: ReactNode }) =>
  <button className="sq-btn" data-kind="quiet" onClick={onClick}>{children}</button>;

/* Today, Review, Job prep: a dial that sweeps to its value, and a fading item that breathes three times. */
function TelemetrySample() {
  const [run, setRun] = useState(0);
  return (
    <Sample title="dial and decay" action={<Again onClick={() => setRun(r => r + 1)}>↺ Replay</Again>}>
      <div key={run} className="sq-samplerow">
        <Dial value={0.68} label="A sample dial, about two thirds full. Not a score.">demo</Dial>
        <span className="sq-pill sq-m-cool" data-tone="warn">◐ fading <b>sample</b></span>
      </div>
    </Sample>
  );
}

const SAMPLES: Partial<Record<ScreenId, () => ReactNode>> = {
  today: TelemetrySample, review: TelemetrySample, jobprep: TelemetrySample,
};

/** The sample that belongs to a not-yet-built screen (nothing for a screen that has none). */
export function MotionSample({ screen }: { screen: ScreenId }) {
  const Chosen = SAMPLES[screen];
  return Chosen ? <Chosen /> : null;
}
