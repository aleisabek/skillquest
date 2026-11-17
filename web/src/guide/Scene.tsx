/* A LESSON'S ANIMATED SCENE, drawn from the vanilla app's own data (../../src/scenes.js). A scene is not a timeline:
   `els` is the drawing and sceneState(scene, n) is the complete picture after step n, so Back, Calm and the first
   render all use the same function. The classes on each element (sc-box, hit, ok ...) are the scene's own; their look
   is in styles/shell.css under .sq-scene, in this app's tokens. CSS transitions carry one picture to the next.

   Nothing plays by itself: the step is the dock's Back / Next (spec section 14.5). The vanilla "Try it yourself"
   panel under a scene is DOM code written for that page and is not shown here. */
import { createElement, useLayoutEffect, useRef, type ReactNode } from 'react';
import { engine } from '../engine/engine';
import type { LegacyScene } from '../legacy/loadLegacy';
import { glow } from '../motion/motion';

/* 'text-anchor' -> 'textAnchor', 'transition-delay' -> 'transitionDelay' (React's names). data-* keeps its hyphen. */
const camel = (k: string) => (k.startsWith('data-') ? k : k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()));
/* an inline style written as text in the scene data ('transition-delay:40ms') -> a style object */
function styleOf(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of text.split(';')) {
    const i = part.indexOf(':');
    if (i > 0) out[camel(part.slice(0, i).trim())] = part.slice(i + 1).trim();
  }
  return out;
}

export function ScenePicture({ scene, step }: { scene: LegacyScene; step: number }) {
  const state = engine.sceneState(scene, step);
  /* Step transitions: the CSS carries each element from the old picture to the new one; on top of that, the elements
     whose look or words changed glow for a moment, so you see WHAT this step changed. Not on the first picture, not
     when the lesson's scene itself changes, and never in Calm (glow() checks). */
  const svg = useRef<SVGSVGElement>(null), last = useRef<{ scene: LegacyScene; state: typeof state } | null>(null);
  useLayoutEffect(() => {
    const before = last.current; last.current = { scene, state };
    if (!before || before.scene !== scene || !svg.current) return;
    const changed = Object.keys(state).filter(id => JSON.stringify(state[id]) !== JSON.stringify(before.state[id]));
    glow(changed.flatMap(id => [...svg.current!.querySelectorAll(`[data-sc="${CSS.escape(id)}"]`)]));
  }, [scene, step]);   // eslint-disable-line react-hooks/exhaustive-deps -- state is derived from scene and step
  const draw = (parent: string | null): ReactNode[] => scene.els.filter(e => (e[4] ?? null) === parent).map(([tag, id, attrs]) => {
    const { 'data-base': base, style, ...rest } = attrs ?? {};
    const now = state[id];
    const css = { ...(typeof style === 'string' ? styleOf(style) : {}) };
    for (const [k, v] of Object.entries(now?.s ?? {})) css[camel(k)] = v;
    // A text is re-made when its words change, so the new words fade in (the .sc text entrance); shapes stay and transition.
    const props: Record<string, unknown> = { key: tag === 'text' ? `${id}:${now?.t ?? ''}` : id, 'data-sc': id, className: `sc ${base ?? ''} ${now?.c ?? ''}`.replace(/\s+/g, ' ').trim() };
    for (const [k, v] of Object.entries(rest)) props[camel(k)] = v;
    if (Object.keys(css).length) props.style = css;
    return createElement(tag, props, now?.t ?? undefined, ...draw(id));
  });
  return <svg ref={svg} className="sq-scene" viewBox={`0 0 ${scene.w} ${scene.h}`} role="img" aria-label={scene.label ?? scene.title}>{draw(null)}</svg>;
}

/* A caption may hold several lines. When it does, a line that starts with a short label ("Rule 1:") gets the label in
   bold, as in the vanilla app, so different kinds of statement never run together. Always rendered as text. */
const LABELLED = /^([A-Z][a-z]*(?: [a-z0-9]+){0,2}:)( .+)$/;
export function SceneCaption({ say }: { say: string }) {
  const lines = say.split('\n');
  return (
    <p className="sq-ls-say" aria-live="polite" aria-atomic="true">
      {lines.map((line, i) => {
        const m = lines.length > 1 ? LABELLED.exec(line) : null;
        return <span key={i}>{m ? <><b>{m[1]}</b>{m[2]}</> : line}</span>;
      })}
    </p>
  );
}
