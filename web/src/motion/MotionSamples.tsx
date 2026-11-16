/* LIVE SAMPLES of the motion primitives, shown on the screens that are not built yet, so each one has been seen
   working in every look before the real screen uses it. They are samples, and say so: nothing here is the learner's
   data, and no sample shows a number that could be read as a score (spec rule 7). Delete this file when the last
   placeholder screen is replaced; the primitives and classes it uses stay. */
import { useState, type ReactNode } from 'react';
import type { ScreenId } from '../shell/AppShell';
import { Dial, FlowLink, TermLines, VerifyBadge } from './primitives';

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

/* Diagram: a path that draws, dashes that travel it, one layer in the light. For lessons and scenes. */
const HOPS = ['Client', 'Firewall', 'Server'] as const;
function FlowSample() {
  const [hop, setHop] = useState(0);
  const x = (n: number) => 4 + n * 110;
  return (
    <Sample title="packet flow" action={<Again onClick={() => setHop(h => (h + 1) % HOPS.length)}>{hop === HOPS.length - 1 ? '↺ Start over' : 'Next hop ▸'}</Again>}>
      <svg className="sq-flow" viewBox="0 0 300 52" role="img" aria-label={`A packet at hop ${hop + 1} of ${HOPS.length}: ${HOPS[hop]}`}>
        {HOPS.slice(1).map((name, n) => n < hop && <FlowLink key={name} d={`M${x(n) + 76} 26h34`} />)}
        <g className="sq-m-spot" data-spot>
          {HOPS.map((name, n) => (
            <g key={name} className="sq-flow-node" data-on={n === hop || undefined}>
              <rect x={x(n)} y={8} width={76} height={36} rx={3} />
              <text x={x(n) + 38} y={29.5}>{name.toUpperCase()}</text>
            </g>
          ))}
        </g>
      </svg>
      <span className="sq-label">▮ Hop {hop + 1}/{HOPS.length} · {HOPS[hop]}</span>
    </Sample>
  );
}

/* Hands-on: output a line at a time, then the status locks in. */
const LINES: readonly ReactNode[] = [
  <span className="m"># sample, not a real run</span>,
  <><span className="p">$ </span><span className="c">grep</span> <span className="f">-c</span> <span className="s">"fail"</span> auth.log</>,
  <span className="n">214</span>,
  'check 1/2 count ..... ok',
  'check 2/2 summary ... ok',
];
function TerminalSample() {
  const [run, setRun] = useState(0);
  const verified = run % 2 === 1;
  return (
    <Sample title="lab check" action={<Again onClick={() => setRun(r => r + 1)}>{verified ? '↺ Reset' : 'Run check ▸'}</Again>}>
      <TermLines key={run} lines={verified ? LINES : LINES.slice(0, 1)} label="Sample terminal output" />
      <div className="sq-samplerow"><VerifyBadge verified={verified} /></div>
    </Sample>
  );
}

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
  today: TelemetrySample, review: TelemetrySample, jobprep: TelemetrySample, handson: TerminalSample, guide: FlowSample,
};

/** The sample that belongs to a not-yet-built screen (nothing for a screen that has none). */
export function MotionSample({ screen }: { screen: ScreenId }) {
  const Chosen = SAMPLES[screen];
  return Chosen ? <Chosen /> : null;
}
