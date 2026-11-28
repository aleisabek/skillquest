/* B9 · THE ORBITAL CORE, piece 3 of 4: the LAYERS. Each is its own small component, drawn in this order (back to
   front): rings, spokes, the next-up line, the core, the nodes. Swap or restyle one without touching the others; the
   look lives in beta.css "B9 · ORBITAL CORE". */
import type { KeyboardEvent } from 'react';
import { CENTER, CORE, HALO_R, NODE_R, RINGS, shortName, type Placed } from './config';
import { STATE_TEXT, type SkillNode } from './state';

export function Rings() {
  return <g className="b-orb-rings">{RINGS.map((r, i) => <circle key={i} cx={CENTER.x} cy={CENTER.y} r={r.r} />)}</g>;
}

/** one line from the core to each node; the hovered, focused or selected one is lit */
export function Spokes({ nodes, lit }: { nodes: Placed<SkillNode>[]; lit: string | null }) {
  return (
    <g className="b-orb-spokes">
      {nodes.map(n => <line key={n.item.id} x1={CENTER.x} y1={CENTER.y} x2={n.x} y2={n.y} data-lit={lit === n.item.id || undefined} />)}
    </g>
  );
}

/** a line from one point to another, grown from its start with scaleX (transform only); `draw` plays it once */
export function DrawnLine({ from, to, draw, className }: { from: { x: number; y: number }; to: { x: number; y: number }; draw: boolean; className: string }) {
  const len = Math.hypot(to.x - from.x, to.y - from.y), ang = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  return (
    <g transform={`translate(${from.x} ${from.y}) rotate(${ang})`}>
      <line className={className} x1={0} y1={0} x2={len} y2={0} data-draw={draw || undefined} />
    </g>
  );
}

export function Core({ count }: { count: number }) {
  return (
    <g className="b-orb-core">
      <circle cx={CENTER.x} cy={CENTER.y} r={CORE.r} />
      <text x={CENTER.x} y={CENTER.y - 2}>{CORE.label}</text>
      <text x={CENTER.x} y={CENTER.y + 14} data-sub="">{CORE.sub(count)}</text>
    </g>
  );
}

export function Nodes({ nodes, selected, next, popped, onLight, onSelect }: {
  nodes: Placed<SkillNode>[]; selected: string | null; next: string | null; popped: readonly string[];
  onLight: (id: string | null) => void; onSelect: (id: string) => void;
}) {
  const key = (id: string) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id); } };
  return (
    <g className="b-orb-nodes">
      {nodes.map(({ item: n, x, y }) => (
        <g key={n.id} className="b-orb-node" data-state={n.state} data-selected={selected === n.id || undefined}
          data-next={next === n.id || undefined} data-pop={popped.includes(n.id) || undefined}
          transform={`translate(${x} ${y})`} style={{ ['--glow' as string]: n.glow }}
          tabIndex={0} role="button" aria-pressed={selected === n.id}
          aria-label={`${n.name}: ${n.status === 'New' ? 'not practised yet' : n.status}${next === n.id ? ', next up' : ''}`}
          onPointerEnter={() => onLight(n.id)} onPointerLeave={() => onLight(null)}
          onFocus={() => onLight(n.id)} onBlur={() => onLight(null)}
          onClick={() => onSelect(n.id)} onKeyDown={key(n.id)}>
          <g className="b-orb-body">
            <circle className="b-orb-halo" r={HALO_R} />
            <circle className="b-orb-disc" r={NODE_R} />
          </g>
          <text y={NODE_R + 14}>{shortName(n.name)}</text>
        </g>
      ))}
    </g>
  );
}

export function Legend() {
  return (
    <ul className="b-orb-legend">
      {(Object.keys(STATE_TEXT) as (keyof typeof STATE_TEXT)[]).map(k => <li key={k} data-state={k}><i aria-hidden="true" />{STATE_TEXT[k]}</li>)}
      <li data-state="next"><i aria-hidden="true" />Next up: the app's own practise-next pick</li>
    </ul>
  );
}
