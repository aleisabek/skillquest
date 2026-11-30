/* B13 · THE ORBITAL CORE INSTRUMENT, piece 3 of 4: the LAYERS, each its own small component, drawn back to front:
   the time bands, the core with Today's dial, the next-up beacon and the skill nodes. Swap or restyle one without
   touching the others; the look lives in beta.css "B13 · ORBITAL CORE". */
import type { FocusEvent, KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { BANDS, CENTER, CORE_R, DIAL_R, NODE_R, VIEW, angleOf, pointAt, radiusOf, shortName } from './config';
import { KIND, sayNode, type CoreDial, type SkillNode } from './state';

/** the four bands as rings, each named at the top of the band (words, so the distance never speaks alone) */
export function Bands({ counts }: { counts: Record<string, number> }) {
  return (
    <g className="b-orb-bands" aria-hidden="true">
      {BANDS.map((b, i) => <circle key={b.id} cx={CENTER.x} cy={CENTER.y} r={b.to} data-band={b.id} data-i={i} />)}
      <circle cx={CENTER.x} cy={CENTER.y} r={BANDS[0]!.from} data-band="edge" />
      {BANDS.map(b => (
        <text key={b.id} x={CENTER.x} y={CENTER.y - b.to + 13} data-band={b.id}>{b.name} · {counts[b.id] ?? 0}</text>
      ))}
    </g>
  );
}

/* the core: Today's loop as four quarters of a ring (the same four steps as Today's dial), lit when done, with the
   count in words in the middle. Enter on it jumps to the next-up skill. */
const quarter = (i: number) => {
  const gap = 0.14, a0 = (i * 90 - 90) * Math.PI / 180 + gap, a1 = ((i + 1) * 90 - 90) * Math.PI / 180 - gap;
  const p = (a: number) => `${(CENTER.x + DIAL_R * Math.cos(a)).toFixed(1)} ${(CENTER.y + DIAL_R * Math.sin(a)).toFixed(1)}`;
  return `M${p(a0)} A${DIAL_R} ${DIAL_R} 0 0 1 ${p(a1)}`;
};
export function Core({ dial, nextName, active, onKey, onFocus, coreRef }: {
  dial: CoreDial; nextName: string | null; active: boolean;
  onKey: (e: KeyboardEvent) => void; onFocus: () => void; coreRef: (el: SVGGElement | null) => void;
}) {
  const said = dial.planned ? `Today’s loop: ${dial.doneCount} of 4 steps done` : 'Today’s loop is not planned yet: open Today to plan it';
  return (
    <g ref={coreRef} className="b-orb-core" role="button" tabIndex={active ? 0 : -1} onKeyDown={onKey} onFocus={onFocus}
      aria-label={`${said}.${nextName ? ` Press Enter to jump to the next-up skill, ${nextName}.` : ''}`}>
      <circle className="b-orb-core-disc" cx={CENTER.x} cy={CENTER.y} r={CORE_R} />
      {dial.done.map((d, i) => <path key={i} className="b-orb-q" d={quarter(i)} data-done={d || undefined} />)}
      <text x={CENTER.x} y={CENTER.y - 3}>{dial.planned ? `${dial.doneCount} of 4` : 'Today'}</text>
      <text x={CENTER.x} y={CENTER.y + 12} data-sub="">{dial.planned ? 'done today' : 'not planned'}</text>
    </g>
  );
}

/** x, y: where it sits now; px, py: right after its last practice (the glide start); sx, sy: after B14's skip preview */
export interface Spot { node: SkillNode; x: number; y: number; px: number; py: number; sx: number; sy: number; angle: number }

/** every practised skill's spot (the tray's skills have none); B17 moved this here so the Terminal peek draws the
    same map. `from` (B17) overrides one skill's glide start: where it sat before the task that just landed it. */
export function spotsOf(nodes: SkillNode[], from?: { id: string; band: SkillNode['band']; depth: number }): Spot[] {
  return nodes.map((n, i) => {
    if (!n.band) return null;
    const a = angleOf(i + 0.5, nodes.length), now = pointAt(radiusOf(n.band, n.depth), a);
    const was = from?.id === n.id ? (from.band ? pointAt(radiusOf(from.band, from.depth), a) : pointAt(VIEW / 2 - 4, a)) : pointAt(radiusOf(n.peakBand!, n.peakDepth), a);
    const skip = pointAt(radiusOf(n.skipBand ?? n.band, n.skipDepth), a);
    return { node: n, x: now.x, y: now.y, px: was.x, py: was.y, sx: skip.x, sy: skip.y, angle: a };
  }).filter((s): s is Spot => !!s);
}

/** the next-up skill's beacon: a ring that breathes (transform and opacity), still under Calm */
export function Beacon({ at }: { at: Spot | undefined }) {
  if (!at) return null;
  return <circle className="b-orb-beacon" cx={at.x} cy={at.y} r={NODE_R + 9} aria-hidden="true" />;
}

export function Nodes({ spots, settled, skip, active, selected, next, dim, onHover, onSelect, onZoom, onKey, onFocusNode, nodeRef, extra }: {
  spots: Spot[]; settled: boolean; skip: boolean; active: string | null; selected: string | null; next: string | null; dim: (n: SkillNode) => boolean;
  /** B17: drawn inside the node, so it travels with it (the debris) */
  extra?: (n: SkillNode) => ReactNode;
  onHover: (id: string | null) => void; onSelect: (id: string) => void; onZoom: (id: string) => void; onKey: (id: string, e: KeyboardEvent) => void;
  onFocusNode: (id: string, e: FocusEvent) => void; nodeRef: (id: string, el: SVGGElement | null) => void;
}) {
  return (
    <g className="b-orb-nodes">
      {spots.map(({ node: n, x, y, px, py, sx, sy }) => {
        const tx = !settled ? px : skip ? sx : x, ty = !settled ? py : skip ? sy : y;
        const kind = skip && n.skipBand === 'now' && n.kind !== 'due' && n.kind !== 'learning' ? 'due' : n.kind;
        return (
          <g key={n.id} ref={el => nodeRef(n.id, el)} className="b-orb-node" data-kind={kind} data-moved={skip && (sx !== x || sy !== y) || undefined}
            data-selected={selected === n.id || undefined} data-next={next === n.id || undefined} data-dim={dim(n) || undefined}
            data-missed={n.missed > 0 || undefined}
            style={{ transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)` }}
            tabIndex={active === n.id ? 0 : -1} role="button" aria-pressed={selected === n.id} aria-label={sayNode(n, next === n.id)}
            onPointerEnter={(e: PointerEvent) => { if (e.pointerType !== 'touch') onHover(n.id); }} onPointerLeave={() => onHover(null)}
            onFocus={e => onFocusNode(n.id, e)} onClick={() => onSelect(n.id)} onDoubleClick={() => onZoom(n.id)} onKeyDown={e => onKey(n.id, e)}>
            <g className="b-orb-body">
              {n.missed > 0 && <circle className="b-orb-rim" r={NODE_R + 4.5} />}
              <circle className="b-orb-disc" r={NODE_R} />
              <text className="b-orb-glyph" y={4.5} aria-hidden="true">{KIND[kind].glyph}</text>
            </g>
            <text className="b-orb-label" y={NODE_R + 14} aria-hidden="true">{shortName(n.name)}</text>
            {extra?.(n)}
          </g>
        );
      })}
    </g>
  );
}

/** the key: every glyph and mark in words */
export function Legend() {
  const kinds = ['due', 'learning', 'decaying', 'steady', 'strong', 'new'] as const;
  return (
    <ul className="b-orb-legend">
      {kinds.map(k => <li key={k} data-kind={k}><i aria-hidden="true">{KIND[k].glyph}</i>{KIND[k].word}</li>)}
      <li data-kind="missed"><i aria-hidden="true" />Red rim: an open Terminal miss</li>
      <li data-kind="next"><i aria-hidden="true" />Beacon: the app’s practise-next pick</li>
    </ul>
  );
}

/** B14's skip preview: a faint ghost where each skill sits now and a line to where it would drift (static marks;
    only the nodes themselves move, by transform) */
export function Trails({ spots }: { spots: Spot[] }) {
  return (
    <g className="b-orb-trails" aria-hidden="true">
      {spots.filter(s => s.sx !== s.x || s.sy !== s.y).map(s => (
        <g key={s.node.id}>
          <line x1={s.x} y1={s.y} x2={s.sx} y2={s.sy} />
          <circle cx={s.x} cy={s.y} r={NODE_R} />
        </g>
      ))}
    </g>
  );
}
