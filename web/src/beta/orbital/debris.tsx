/* B17 · THE MISTAKE DEBRIS (ORBITAL-CORE-PLAN.md #5, approved). A missed Terminal task becomes a labelled piece of
   debris orbiting its skill. Misses of the same skill AND level cluster together (one label, one string), the same
   rule the Evidence Wall strings them by.

   ONE STORE, TWO VIEWS. Debris reads the Evidence Wall's own data hook (BetaWall.tsx useWall: the mistake journal,
   read only, with B16's saved level through levelOf). Nothing is copied or kept here: a miss that clears leaves both
   views at once, and a piece opens the wall's own retry drawer (BetaReview.tsx WallDrawer).

   On the map the pieces are pointer targets inside the skill's node (it is already one button), so they are hidden
   from screen readers there; the same misses are buttons in the skill's card, in the List view and in the Terminal
   peek's list, each saying its skill, level and title. Motion: a slow sway round the node (transform only), still
   under Calm and reduced motion. */
import type { MouseEvent } from 'react';
import { useWall, type Pin } from '../BetaWall';
import { NODE_R } from './config';

export interface Cluster { skill: string; level: number | null; pins: Pin[] }
/** open misses per Terminal skill id, grouped by level (level order, then no level last), from the wall's store */
export type DebrisMap = Map<string, Cluster[]>;

/** the most pieces drawn round one skill; any more are counted in its last label ("+2") */
const MAX_PIECES = 6;

export function useDebris(): { map: DebrisMap; total: number } {
  const w = useWall();
  const map: DebrisMap = new Map();
  let total = 0;
  for (const lane of w.lanes) {
    const open = lane.pins.filter(p => p.open);
    if (!open.length) continue;
    const by = new Map<string, Cluster>();
    for (const p of open) {
      const k = String(p.level ?? 'none');
      if (!by.has(k)) by.set(k, { skill: lane.name, level: p.level, pins: [] });
      by.get(k)!.pins.push(p);
    }
    map.set(lane.id, [...by.values()].sort((a, b) => (a.level ?? 9) - (b.level ?? 9)));
    total += open.length;
  }
  return { map, total };
}

export const levelWord = (l: number | null) => (l ? `L${l}` : 'no level');
export const sayCluster = (c: Cluster) =>
  `${c.pins.length} open miss${c.pins.length === 1 ? '' : 'es'} in ${c.skill} at ${c.level ? `level ${c.level}` : 'no saved level'}`;
export function sayDebris(clusters: Cluster[] | undefined): string {
  if (!clusters?.length) return 'no debris';
  const n = clusters.reduce((s, c) => s + c.pins.length, 0);
  return `${n} piece${n === 1 ? '' : 's'} of debris: ${clusters.map(c => `${c.pins.length} at ${levelWord(c.level)}`).join(', ')}`;
}

/* ---------- on the map: pieces round a node, in the node's own coordinates (the node's centre is 0, 0) ---------- */
const STEP = 17, GAP = 12;   // degrees between pieces of a cluster, and extra between clusters
const rad = (d: number) => (d * Math.PI) / 180;

export function DebrisRing({ clusters, onOpen, fresh }: { clusters: Cluster[]; onOpen: (id: string) => void; fresh?: string | null }) {
  /* lay every shown piece along an arc over the node, centred at the top (-90°) */
  let left = MAX_PIECES;
  const shown = clusters.map(c => { const k = Math.min(c.pins.length, Math.max(0, left)); left -= k; return { c, pins: c.pins.slice(0, k) }; }).filter(x => x.pins.length);
  const hidden = clusters.reduce((s, c) => s + c.pins.length, 0) - shown.reduce((s, x) => s + x.pins.length, 0);
  const span = shown.reduce((s, x) => s + (x.pins.length - 1) * STEP, 0) + (shown.length - 1) * (STEP + GAP);
  const r = NODE_R + 11;
  let a = -90 - span / 2;
  const stop = (e: MouseEvent) => e.stopPropagation();
  return (
    <g className="b-deb" aria-hidden="true">
      {shown.map((x, ci) => {
        const pts = x.pins.map((p, i) => { const d = a + i * STEP; return { p, d, x: Math.cos(rad(d)) * r, y: Math.sin(rad(d)) * r }; });
        a += (x.pins.length - 1) * STEP + STEP + GAP;
        const md = (pts[0]!.d + pts[pts.length - 1]!.d) / 2;
        const lx = Math.cos(rad(md)) * (r + 13), ly = Math.sin(rad(md)) * (r + 13);
        const more = ci === shown.length - 1 && hidden > 0 ? ` +${hidden}` : '';
        return (
          <g key={`${x.c.level}`} className="b-deb-cluster" data-level={x.c.level ?? 'none'}>
            {pts.length > 1 && <polyline className="b-deb-string" points={pts.map(q => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')} />}
            {pts.map(q => (
              <g key={q.p.e.id} className="b-deb-piece" data-fresh={fresh === q.p.e.id || undefined}
                transform={`translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${(q.d + 45 + q.p.tilt * 20).toFixed(0)})`}
                onClick={e => { stop(e); onOpen(q.p.e.id); }} onDoubleClick={stop} onPointerDown={stop}>
                <title>{`${q.p.title} · ${x.c.skill}, ${levelWord(x.c.level)}. Open it.`}</title>
                <circle className="b-deb-hit" r="7" />
                <polygon className="b-deb-shard" points="-4,-2.6 3.6,-3.4 2.4,3.2 -3,2.4" />
              </g>
            ))}
            <text className="b-deb-label" x={lx.toFixed(1)} y={(ly + 3).toFixed(1)}>
              {levelWord(x.c.level)}{x.pins.length > 1 || x.c.pins.length > x.pins.length ? ` ×${x.c.pins.length}` : ''}{more}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/* ---------- as a list: one button per miss, grouped by level (the card, the List view, the peek) ---------- */
export function DebrisList({ clusters, onOpen, compact }: { clusters: Cluster[] | undefined; onOpen: (id: string) => void; compact?: boolean }) {
  if (!clusters?.length) return null;
  return (
    <ul className="b-deb-list" data-compact={compact || undefined}>
      {clusters.map(c => (
        <li key={`${c.level}`} aria-label={sayCluster(c)}>
          <span className="b-deb-lv" aria-hidden="true"><i className="b-deb-mark" />{levelWord(c.level)} · {c.pins.length}</span>
          <span className="b-deb-pins">
            {c.pins.map(p => (
              <button key={p.e.id} type="button" className="b-deb-pin" aria-haspopup="dialog" onClick={() => onOpen(p.e.id)}
                aria-label={`${p.title}${/[.?!]$/.test(p.title) ? '' : '.'} ${c.skill}, ${c.level ? `level ${c.level}` : 'level not saved'}. Open it.`}>
                {p.title}
              </button>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
