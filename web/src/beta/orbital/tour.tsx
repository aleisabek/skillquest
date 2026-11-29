/* B14 · THE FIRST-VISIT TOUR: three short steps (the core, the rings, the beacon), shown the first time the map opens.
   Each step can be skipped, and the tour is remembered on this device once it is finished or skipped (a display
   preference beside Beta's others, never progress). The Tour button in the bar plays it again. */
import { useEffect, useRef } from 'react';
import { CENTER, VIEW } from './config';

const SEEN_KEY = 'sq-beta-orbital-tour';
export const tourSeen = () => { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch { return false; } };
export const markTourSeen = () => { try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* this visit only */ } };

export interface TourStep { title: string; body: string; at: { x: number; y: number }; r: number }
export function tourSteps(beacon: { x: number; y: number } | undefined, nextName: string | null): TourStep[] {
  return [
    { title: 'The core is today', r: 64, at: CENTER,
      body: 'It is Today’s loop: the same four steps, filling as you do them. Press Enter on it to jump to the next-up skill.' },
    { title: 'Nearer means sooner', r: 0, at: { x: CENTER.x, y: CENTER.y - 259 },
      body: 'The rings are time: Due now, Today, This week, Later. A skill drifts inward as it fades and moves out when you practise. Hold Shift to see where it would be in 3 days.' },
    { title: 'The beacon is next', r: 26, at: beacon ?? CENTER,
      body: nextName ? `The ring that breathes marks ${nextName}, the app’s practise-next pick. Enter on a skill zooms in to the tasks it makes.`
        : 'A ring marks the app’s practise-next pick when there is one. Enter on a skill zooms in to the tasks it makes.' },
  ];
}

/** the highlight drawn in the map's SVG under the current step */
export function TourMark({ step }: { step: TourStep }) {
  return step.r ? <circle className="b-orb-tour-mark" cx={step.at.x} cy={step.at.y} r={step.r} aria-hidden="true" />
    : <circle className="b-orb-tour-mark" data-rings="" cx={CENTER.x} cy={CENTER.y} r={259} aria-hidden="true" />;
}

/** the step's callout, placed beside its target in the stage */
export function TourCallout({ steps, i, onNext, onSkip }: { steps: TourStep[]; i: number; onNext: () => void; onSkip: () => void }) {
  const s = steps[i]!, next = useRef<HTMLButtonElement>(null);
  useEffect(() => { next.current?.focus(); }, [i]);
  const below = s.at.y < VIEW * 0.45;
  const style = { left: `${Math.min(70, Math.max(30, (s.at.x / VIEW) * 100))}%`, top: `${((s.at.y + (below ? s.r + 14 : -s.r - 14)) / VIEW) * 100}%` };
  return (
    <section className="b-orb-tour" data-below={below || undefined} style={style} aria-label={`Tour, step ${i + 1} of ${steps.length}`}>
      <p className="b-kicker">Tour · {i + 1} of {steps.length}</p>
      <h3>{s.title}</h3>
      <p>{s.body}</p>
      <div className="b-orb-tour-do">
        <button type="button" className="b-btn" data-size="s" data-kind="quiet" onClick={onSkip}>Skip tour</button>
        <button ref={next} type="button" className="b-btn" data-size="s" data-kind="main" onClick={onNext}>{i + 1 < steps.length ? 'Next' : 'Done'}</button>
      </div>
    </section>
  );
}
