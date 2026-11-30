/* B11 · BLACK BOX on Guide › Watch (DIRECTIONS-COMBINATION step 1; B7 #5). Since Nov 30 the default on lessons with a
   written prediction (useBlackBoxHere); the Look › Trials switch adds it to the other Watch lessons. The lesson's own Watch scene becomes a recording: a timeline under the frame with one mark per step. Watched
   steps are filled, the ones ahead hollow. A step that asks for a prediction is a sealed amber mark: playback pauses on
   it, and nothing moves past it (Play, →, Enter, the dock's Next, a click on the line) until you pick. Once you pick,
   the seal opens and your pick is pinned on it, right in green, missed in red. Back over what you have seen is free.
   Only the existing lesson is used: the scene, its steps, its asks and their answers, and B5's reveal order (the
   caption, then the choices, then the verdict, which LessonCard already runs). Nothing is saved or scored, as before.
   Keys: ← / → a step (on the page or on the line), Space plays or pauses, Home / End on the line.
   Calm: no Play (a recording that moves by itself is motion); the steps are still frames you step through.
   Not copied: Codex's box.webp (its old terminal, its lesson frame) and B7's prototype skin; the mechanism only. */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { SCENE_REPLY, type Guide } from '../guide/lessons';
import { SceneCaption, ScenePicture } from '../guide/Scene';
import { useMotionOn, useTrialOn } from './BetaFx';
import { cue } from './sq-sound';
import { DualReality, useDualHere } from './BetaDual';

export const BLACK_BOX = 'blackbox';

/** the first step before `target` that asks for a prediction not made yet, or -1 */
function sealBefore(guide: Guide, target: number): number {
  const steps = guide.scene?.steps ?? [];
  for (let i = 0; i < Math.min(target, steps.length); i++) if (steps[i]?.ask && guide.picks[i] === undefined) return i;
  return -1;
}

/** Alei, Nov 30 (Codex review 150): the Black Box is the default on a lesson whose Watch scene has a written prediction;
    the Look › Trials switch adds it to every other Watch lesson. Stepping by hand (← →, the line, the dock) stays. */
export function useBlackBoxHere(guide: Guide): boolean {
  const on = useTrialOn(BLACK_BOX);
  return on || !!guide.scene?.steps.some(s => s.ask);
}

/** true while the Black Box holds the lesson at a sealed step (it is shown, Watch shows, no pick yet) */
export function useBlackBoxHold(guide: Guide): boolean {
  const on = useBlackBoxHere(guide);
  return on && guide.view !== 'list' && guide.kind === 'watch' && !!guide.scene?.steps[guide.step]?.ask && guide.picked === undefined;
}

/* the furthest step watched in each lesson's scene, for this app visit (memory only, like the rest of a visit) */
const reached = new Map<string, number>();
/** how long a step stays up while playing: time to read its caption */
const dwell = (say: string) => Math.min(6500, 1600 + say.length * 38);

export function BlackBox({ guide }: { guide: Guide }) {
  const { scene, step, lastStep, picks, picked } = guide;
  const id = guide.lesson?.id ?? '';
  const motion = useMotionOn();
  const dual = useDualHere(guide);   // B15 · Dual Reality: at the permissions pilot's sealed mark the frame splits in two
  const [farWas, setFar] = useState(() => Math.max(reached.get(id) ?? 0, step));
  /** the furthest step watched, this render (the step now showing counts at once, so a timer never reads it late) */
  const far = Math.max(farWas, step);
  useEffect(() => {
    setFar(f => { const n = Math.max(reached.get(id) ?? 0, f, step); reached.set(id, n); return n; });
  }, [id, step]);
  const [playing, setPlaying] = useState(false);
  /** paused by a seal while playing: once the pick is made, playback carries on */
  const held = useRef(false);
  const marks = useRef<HTMLDivElement>(null);
  const now = scene?.steps[step];
  const sealed = !!now?.ask && picked === undefined;
  const atEnd = step >= lastStep;

  /** moves to a step: never more than one step past what was watched, never past an unopened seal */
  const go = (target: number): number => {
    let to = Math.max(0, Math.min(lastStep, target, far + 1));
    const seal = sealBefore(guide, to);
    if (seal !== -1) to = seal;
    if (to !== step) guide.goStep(to);
    return to;
  };
  const goRef = useRef(go); goRef.current = go;

  /* PLAY: one step per dwell; it pauses on a seal (and carries on after the pick), and stops at the end */
  useEffect(() => {
    if (!playing || !scene || !now) return;
    if (!motion) { setPlaying(false); return; }
    if (sealed) { held.current = true; setPlaying(false); return; }
    if (atEnd) { setPlaying(false); return; }
    const t = setTimeout(() => {
      const to = goRef.current(step + 1);
      const s = scene.steps[to];
      cue(s?.ask && picks[to] === undefined ? 'stamp' : 'tick', 0, { el: marks.current?.children[to] });
    }, dwell(now.say));
    return () => clearTimeout(t);
  }, [playing, step, sealed, atEnd, motion]);   // eslint-disable-line react-hooks/exhaustive-deps -- go reads the live guide
  useEffect(() => {
    if (held.current && picked !== undefined) { held.current = false; if (motion && !atEnd) setPlaying(true); }
  }, [picked]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPlaying(false); held.current = false; }, [id]);

  const toggle = () => {
    if (!motion || sealed || atEnd) return;
    held.current = false;
    setPlaying(p => !p);
  };
  /* Space plays or pauses anywhere on the Guide, except where Space already means something (a field, a button that
     is not one of the marks): it runs before the page's own keys (capture), so the page never scrolls instead */
  const toggleRef = useRef(toggle); toggleRef.current = toggle;
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target as Element | null;
      if (el instanceof Element && el.closest('input, textarea, select, [contenteditable], [popover], dialog')) return;
      if (el instanceof Element && el.closest('button, a, summary, [role="tab"]') && !el.closest('.b-bb-marks')) return;
      e.preventDefault(); e.stopPropagation();
      toggleRef.current();
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, []);

  /* the line's own keys (focus follows the step); they stop here, so the page's ← / → do not move it a second time */
  const onLineKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = e.key;
    const want = k === 'ArrowRight' ? step + 1 : k === 'ArrowLeft' ? step - 1 : k === 'Home' ? 0 : k === 'End' ? far : null;
    if (want === null) return;
    e.preventDefault(); e.stopPropagation();
    setPlaying(false); held.current = false;
    const to = go(want);
    if (to !== step) cue('nav', 0, { el: marks.current?.children[to], step: to });
    requestAnimationFrame(() => (marks.current?.children[to] as HTMLElement | undefined)?.focus());
  };

  if (!scene || !now) return null;
  const ask = now.ask;
  const n = scene.steps.length;
  const at = (i: number) => (n > 1 ? i / (n - 1) : 0);
  const reachable = (i: number) => i <= far + 1 && sealBefore(guide, i) === -1;
  const status = sealed ? 'Sealed: make your prediction to go on.'
    : playing ? 'Playing.'
      : !motion ? 'Calm: step with ← and →.'
        : atEnd ? 'End of the recording. Back is free.' : 'Paused.';
  return (
    <div className="b-watch b-bbox" data-action="learn" data-playing={playing || undefined}>
      <figure className="b-bb-frame" data-sealed={sealed || undefined}>
        {dual ? <DualReality guide={guide} /> : <ScenePicture scene={scene} step={step} />}
        <figcaption className="b-bb-tag" aria-hidden="true"><i />{sealed ? 'Sealed' : playing ? 'Playing' : 'Recording'} · {step + 1}/{n}</figcaption>
      </figure>
      <div className="b-bb-deck">
        <button type="button" className="b-btn b-bb-play" data-size="s" aria-pressed={playing} disabled={!motion || sealed || atEnd} onClick={toggle}
          title={!motion ? 'Calm is on: the recording does not play by itself' : sealed ? 'Make your prediction first' : undefined}>
          <span aria-hidden="true">{playing ? '❚❚' : '▶'}</span> {playing ? 'Pause' : 'Play'} <kbd>Space</kbd>
        </button>
        <div className="b-bb-line" style={{ '--fill': at(far) } as CSSProperties}>
          <i className="b-bb-track" aria-hidden="true" />
          <i className="b-bb-fill" aria-hidden="true" />
          <div ref={marks} className="b-bb-marks" role="group" aria-label={`Recording, step ${step + 1} of ${n}`} onKeyDown={onLineKey}>
            {scene.steps.map((s, i) => {
              const seal = !!s.ask, pick = picks[i], open = pick !== undefined;
              const right = open && !!s.ask?.options[pick]?.[1];
              const said = `Step ${i + 1}${seal ? (open ? `, prediction ${right ? 'right' : 'missed'}: ${s.ask?.options[pick]?.[0] ?? ''}` : ', sealed prediction') : ''}${i <= far ? ', watched' : ', not watched yet'}`;
              return (
                <button key={i} type="button" className="b-bb-mark" style={{ '--at': at(i) } as CSSProperties}
                  tabIndex={i === step ? 0 : -1} aria-current={i === step ? 'step' : undefined} aria-label={said}
                  aria-disabled={!reachable(i) || undefined} data-watched={i <= far || undefined} data-seal={seal || undefined}
                  data-open={open || undefined} data-pin={open ? (right ? 'right' : 'wrong') : undefined}
                  onClick={() => { if (!reachable(i)) return; setPlaying(false); held.current = false; go(i); }}>
                  {open && <span className="b-bb-pin" aria-hidden="true">{right ? '✓ right' : '✕ missed'}</span>}
                </button>
              );
            })}
          </div>
        </div>
        <span className="b-small b-bb-status" role="status">{status}</span>
      </div>
      <SceneCaption say={now.say} />
      {ask && (
        <div className="b-asks" role="group" aria-label="Your prediction. It is not saved or scored.">
          {ask.options.map(([label, right], i) => (
            <button key={i} className="b-btn" aria-pressed={picked === i} onClick={() => guide.pick(i)}
              data-tone={picked === undefined ? undefined : picked === i ? (right ? 'ok' : 'bad') : right ? 'ok' : undefined}>
              {picked === undefined ? '' : picked === i ? (right ? '✓ ' : '✕ ') : right ? '✓ ' : ''}{label}</button>
          ))}
        </div>
      )}
      {ask && picked !== undefined && <p className="b-verdict" aria-live="polite" data-tone={ask.options[picked]?.[1] ? 'ok' : 'bad'}>{ask.options[picked]?.[1] ? '✓ ' + SCENE_REPLY.right : '✕ ' + SCENE_REPLY.wrong}</p>}
    </div>
  );
}
