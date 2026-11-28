/* THE SPACE BEHIND THE GLASS (round 143, Alei Nov 28): an abstract, glowing structure behind Review, Hands-on and
   Guide, in place of round 141's drawn rooms. Alei found pictured rooms either distracting or unreadable, and asked
   for abstract designs that "share quality and properties, but not designs". So the three share one system and each
   keeps its own form:
   - one structure, with the motif built into it (never a pattern laid over a floor);
   - hairlines in the Look's rim colour, a soft glow, and one element lit a little more, in the Look's brass;
   - depth: lines thin and fade into the dark with distance, toward one dim far light;
   - the centre stays dark under the glass (the hush mask), and the colours are the Look's tokens, so every Look fits.
   Hands-on: a circuit etched into a curved glass floor. Review: a slowly twisting tunnel of glass rings, spaced at
   widening intervals like a review schedule. Guide: a fan of glass sheets with contour lines running through them.
   Direction from Gemini greyscale studies (design records, 143); built as an original in SVG. Still: nothing moves,
   so Calm has nothing to stop. Today and Study keep the plain room. */
import type { ReactNode } from 'react';

type Room = 'review' | 'handson' | 'guide';
type Pt = [number, number];

/* a deterministic scatter, so every line sits in the same place on every visit */
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const poly = (pts: Pt[]) => 'M' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L');

/* ---------- HANDS-ON: a circuit etched into a curved glass floor ---------- */
const HZ = 330;                                                 // the horizon, a little above the middle
/* a point on the floor, X across and Z into the distance, seen in perspective; the floor bows down toward the sides,
   so the horizon is a slow arc and the whole floor reads as one curved surface */
const floorPt = (X: number, Z: number): Pt => {
  const x = 800 + X * 82 / Z, dx = (x - 800) / 800;
  return [x, HZ + 570 / Z + 90 * dx * dx * (1 - 0.5 / Z)];
};
/* a straight run on the floor, split so it bends with the curve */
const run = (a: Pt, b: Pt, n = 6): Pt[] => Array.from({ length: n + 1 }, (_, k) => floorPt(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n));
const zs = Array.from({ length: 16 }, (_, k) => 0.9 * Math.pow(1.22, k));          // the cross lines, closer with depth

const GRID: string[] = [
  ...Array.from({ length: 41 }, (_, k) => poly(run([k - 20, 0.9], [k - 20, 22], 24))),
  ...zs.map(z => poly(Array.from({ length: 49 }, (_, k) => floorPt(-24 + k, z)))),
];
/* the traces walk the same grid, so grid and circuit are one network: forward, sideways, or across at 45 degrees */
type Trace = { d: string; ends: Pt[]; z: number };
const TRACES: Trace[] = Array.from({ length: 34 }, (_, t) => {
  const right = t < 24;                                         // most of the circuit gathers on the right
  let X = right ? 3 + Math.floor(rnd(t * 3.1) * 12) : -5 - Math.floor(rnd(t * 5.7) * 10);
  let Z = 1 + Math.floor(rnd(t * 7.3) * 5) * 0.8;
  const pts: Pt[] = [[X, Z]];
  const steps = 3 + Math.floor(rnd(t * 9.9) * 5);
  for (let s = 0; s < steps; s++) {
    const r = rnd(t * 13 + s * 17);
    if (r < 0.5) Z += 0.6 + rnd(t + s) * 1.4;
    else if (r < 0.75) X += (right ? -1 : 1) * (1 + Math.floor(rnd(s * 3 + t) * 2));
    else { const k = 0.8 + rnd(t * 2 + s) * 0.8; X += (right ? -1 : 1) * k; Z += k; }
    pts.push([X, Z]);
  }
  const path = pts.slice(1).flatMap((p, i) => run(pts[i]!, p).slice(i ? 1 : 0));
  const first = pts[0]!, last = pts[pts.length - 1]!;
  return { d: poly(path), ends: [floorPt(...first), floorPt(...last)], z: first[1] };
});
/* the one lit path: a signal running from the near right toward the horizon */
const LIT: Pt[] = [[8.5, 0.95], [8.5, 1.7], [7, 3.2], [7, 5.2], [5, 7.2], [5, 13]];
const LIT_D = poly(LIT.slice(1).flatMap((p, i) => run(LIT[i]!, p).slice(i ? 1 : 0)));

function Circuit() {
  return (
    <>
      <ellipse cx="800" cy={HZ + 10} rx="760" ry="90" fill="url(#b-rm-far)" />
      <g mask="url(#b-rm-depth)">
        <g className="b-rm-grid">{GRID.map((d, i) => <path key={i} d={d} />)}</g>
        <g className="b-rm-net" filter="url(#b-rm-bloom)">
          {TRACES.map((t, i) => <path key={i} d={t.d} strokeOpacity={Math.min(1, 1.4 / t.z)} />)}
          {TRACES.flatMap((t, i) => t.ends.map((p, k) => <circle key={`${i}.${k}`} cx={p[0]} cy={p[1]} r={k ? 1.8 : 2.6} className="b-rm-node" />))}
        </g>
        <g className="b-rm-lit" filter="url(#b-rm-bloom)">
          <path d={LIT_D} />
          <circle cx={floorPt(7, 3.2)[0]} cy={floorPt(7, 3.2)[1]} r="3.2" />
        </g>
      </g>
    </>
  );
}

/* ---------- REVIEW: a slowly twisting tunnel of glass rings ---------- */
const CX = 800, CY = 400;
const RINGS = Array.from({ length: 17 }, (_, i) => {
  const z = 0.82 * Math.pow(1.24, i);                           // spaced wider toward the viewer, like a review schedule
  const r = 1000 / z, len = 2 * Math.PI * r;
  const a = rnd(i * 4.1), b = rnd(i * 6.7);
  return {
    z, r, rot: i * 6.5,
    dash: `${len * (0.24 + a * 0.2)} ${len * (0.06 + b * 0.08)} ${len * (0.12 + b * 0.16)} ${len * (0.2 + a * 0.14)}`,
    off: len * rnd(i * 9.3),
  };
});
/* a few markers riding the rings */
const MARKS = RINGS.slice(1, 11).flatMap((g, i) => Array.from({ length: 1 + (i % 2) }, (_, k) => {
  const ang = (rnd(i * 11 + k * 5) * 360) * Math.PI / 180, rot = g.rot * Math.PI / 180;
  const ex = g.r * Math.cos(ang), ey = g.r * 0.93 * Math.sin(ang);
  return { x: CX + ex * Math.cos(rot) - ey * Math.sin(rot), y: CY + ex * Math.sin(rot) + ey * Math.cos(rot), z: g.z };
}));

function Rings() {
  const lit = RINGS[2]!, la = -24 * Math.PI / 180, lr = lit.rot * Math.PI / 180;
  const lx = lit.r * Math.cos(la), ly = lit.r * 0.93 * Math.sin(la);
  return (
    <>
      <circle cx={CX} cy={CY} r="240" fill="url(#b-rm-far)" />
      <g className="b-rm-net" filter="url(#b-rm-bloom)">
        {RINGS.map((g, i) => (
          <g key={i} transform={`rotate(${g.rot} ${CX} ${CY})`} strokeOpacity={Math.min(1, 1.5 / Math.pow(g.z, 0.75))}>
            <ellipse cx={CX} cy={CY} rx={g.r} ry={g.r * 0.93} strokeDasharray={g.dash} strokeDashoffset={g.off} strokeWidth={Math.max(0.6, 1.7 / Math.sqrt(g.z))} />
            {/* the near rings are bands of glass: their second cut edge, fainter */}
            {i < 7 && <ellipse cx={CX} cy={CY} rx={g.r * 0.982} ry={g.r * 0.982 * 0.93} strokeDasharray={g.dash} strokeDashoffset={g.off} strokeOpacity=".4" />}
          </g>
        ))}
        {MARKS.map((m, i) => <circle key={i} cx={m.x} cy={m.y} r={Math.max(1.2, 3 / Math.sqrt(m.z))} className="b-rm-node" fillOpacity={Math.min(1, 1.6 / m.z)} />)}
      </g>
      <circle className="b-rm-lit" filter="url(#b-rm-bloom)" cx={CX + lx * Math.cos(lr) - ly * Math.sin(lr)} cy={CY + lx * Math.sin(lr) + ly * Math.cos(lr)} r="3.4" />
    </>
  );
}

/* ---------- GUIDE: a fan of glass sheets, contour lines running through them ---------- */
const SHEETS = Array.from({ length: 28 }, (_, i) => {
  const t = i / 27, s = 1 / (1 + 2.6 * t);                      // depth: nearer sheets are larger
  const x = 1640 - 1020 * Math.pow(t, 0.82), cy = 470 - 230 * t, h = 940 * s, w = 170 * s;
  const near: [Pt, Pt] = [[x, cy - h / 2], [x, cy + h / 2]];
  const far: [Pt, Pt] = [[x - w, cy - 8 * s - h * 0.43], [x - w, cy - 8 * s + h * 0.43]];
  /* the contour lines: their heights drift smoothly from sheet to sheet, so together they read as one landscape */
  const lines = Array.from({ length: 7 }, (_, k) => {
    const u = (k - 3) / 7.5 + 0.13 * Math.sin(i * 0.3 + k * 0.75) + 0.05 * Math.sin(i * 0.11 - k);
    const a: Pt = [x, cy + u * h], b: Pt = [x - w, cy - 8 * s + u * h * 0.86];
    return `M${a[0].toFixed(1)},${a[1].toFixed(1)} Q${(x - w / 2).toFixed(1)},${((a[1] + b[1]) / 2 + 7 * s * Math.sin(i + k)).toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`;
  });
  return { s, d: poly([near[0], far[0], far[1], near[1]]) + 'Z', edge: poly(near), lines };
});

function Sheets() {
  return (
    <>
      <ellipse cx="640" cy="250" rx="420" ry="260" fill="url(#b-rm-far)" />
      {/* the sheets fade out before the app's glass floor, so there is one floor, not two */}
      <g mask="url(#b-rm-above)">
        <g className="b-rm-net" filter="url(#b-rm-bloom)">
          {SHEETS.slice().reverse().map((g, i) => (
            <g key={i} strokeOpacity={Math.min(1, 0.2 + g.s)}>
              <path d={g.d} className="b-rm-glass" />
              {g.lines.map((d, k) => <path key={k} d={d} strokeOpacity=".5" />)}
              <path d={g.edge} strokeOpacity=".7" strokeWidth={Math.max(0.7, 1.6 * g.s)} />
            </g>
          ))}
        </g>
        <path className="b-rm-lit" filter="url(#b-rm-bloom)" d={SHEETS[3]!.edge} />
      </g>
    </>
  );
}

export function BetaRoom({ page }: { page: string }) {
  const room = (['review', 'handson', 'guide'] as const).includes(page as Room) ? page as Room : null;
  if (!room) return null;
  const body: Record<Room, ReactNode> = { handson: <Circuit />, review: <Rings />, guide: <Sheets /> };
  return (
    <svg className="b-room" data-room={room} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="b-rm-hush" cx="50%" cy="48%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity=".12" /><stop offset=".3" stopColor="#fff" stopOpacity=".26" /><stop offset=".62" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" />
        </radialGradient>
        <mask id="b-rm-mask"><rect width="1600" height="900" fill="url(#b-rm-hush)" /></mask>
        {/* the floor fades into the dark toward the horizon */}
        <linearGradient id="b-rm-fade" x1="0" y1={HZ - 10} x2="0" y2="900" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".12" stopColor="#fff" stopOpacity=".3" /><stop offset=".6" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" />
        </linearGradient>
        <mask id="b-rm-depth"><rect width="1600" height="900" fill="url(#b-rm-fade)" /></mask>
        <linearGradient id="b-rm-top" x1="0" y1="0" x2="0" y2="900" gradientUnits="userSpaceOnUse">
          <stop offset=".62" stopColor="#fff" /><stop offset=".86" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="b-rm-above"><rect width="1600" height="900" fill="url(#b-rm-top)" /></mask>
        <radialGradient id="b-rm-far"><stop offset="0" className="b-rm-farlight" stopOpacity=".32" /><stop offset="1" className="b-rm-farlight" stopOpacity="0" /></radialGradient>
        {/* the glow: the lines' own light, softly spread into the glass around them */}
        <filter id="b-rm-bloom" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <g mask="url(#b-rm-mask)">{body[room]}</g>
    </svg>
  );
}
