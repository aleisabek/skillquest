/* THE ROOM BEHIND THE GLASS (round 141, Alei Nov 27): each page stands in its own dark room, barely there, so the
   place feels dark and a little mysterious without pulling the eye off the glass. Review is a data-centre aisle,
   Hands-on a dim operations room with two terminals on a desk, Guide an archive of shelved manuals. Today and Study
   keep the plain room. Drawn as one still SVG per room (no motion: nothing here moves, so Calm has nothing to stop);
   the centre is masked to black so the glass always reads first. A painted plate can replace a drawing later by
   swapping the room's <g> for an <image>. */
import type { ReactNode } from 'react';

type Room = 'review' | 'handson' | 'guide';
const VX = 800, VY = 400;                                    // the vanishing point, a little above the middle

/* a deterministic scatter, so the lights sit in the same places on every visit */
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* one side of an aisle in one-point perspective: blocks between depth z and z + w, mirrored by side */
function Aisle({ side, kind }: { side: 1 | -1; kind: 'rack' | 'shelf' }) {
  const out: ReactNode[] = [];
  const X = (z: number) => VX - side * 900 / z, T = (z: number) => VY - 470 / z, B = (z: number) => VY + 330 / z;
  for (let i = 0; i < 9; i++) {
    const z0 = 1.05 + i * 0.62, z1 = z0 + 0.54;
    const p = `M${X(z0)},${T(z0)} L${X(z1)},${T(z1)} L${X(z1)},${B(z1)} L${X(z0)},${B(z0)} Z`;
    out.push(<path key={'b' + i} d={p} className="b-rm-block" />);
    const rows = kind === 'rack' ? 14 : 6;
    for (let r = 1; r < rows; r++) {                         // the rack units or the shelves
      const f = r / rows, y0 = T(z0) + (B(z0) - T(z0)) * f, y1 = T(z1) + (B(z1) - T(z1)) * f;
      out.push(<line key={`r${i}.${r}`} x1={X(z0)} y1={y0} x2={X(z1)} y2={y1} className="b-rm-line" />);
      if (kind === 'rack') {                                 // a status light or two on some units
        for (let k = 0; k < 2; k++) {
          const s = rnd(i * 97 + r * 13 + k * 7 + (side > 0 ? 0 : 500));
          if (s < 0.55) continue;
          const t = 0.12 + rnd(s * 41) * 0.7, x = X(z0) + (X(z1) - X(z0)) * t, y = y0 + (y1 - y0) * t + (B(z0) - T(z0)) / rows * 0.45;
          out.push(<circle key={`l${i}.${r}.${k}`} cx={x} cy={y} r={Math.max(1.1, 4 / z0)} className={s > 0.93 ? 'b-rm-amber' : 'b-rm-led'} />);
        }
      } else {                                               // binder spines standing on each shelf
        const top = r - 1;
        for (let k = 0; k < 9; k++) {
          const t0 = k / 9 + 0.01, t1 = t0 + 0.07 + rnd(i * 31 + r * 5 + k) * 0.03;
          const ya = (t: number, g: number) => { const fz = (rr: number) => (T(z0) + (B(z0) - T(z0)) * rr / rows) * (1 - t) + (T(z1) + (B(z1) - T(z1)) * rr / rows) * t; return fz(g); };
          const xa = (t: number) => X(z0) + (X(z1) - X(z0)) * t;
          const h = 0.18 + rnd(i * 7 + k * 3 + r) * 0.12;
          out.push(<path key={`s${i}.${r}.${k}`} className={rnd(i + k * 11 + r * 17) > 0.9 ? 'b-rm-spine b-rm-warm' : 'b-rm-spine'}
            d={`M${xa(t0)},${ya(t0, r) - 1} L${xa(t1)},${ya(t1, r) - 1} L${xa(t1)},${ya(t1, top + h)} L${xa(t0)},${ya(t0, top + h)} Z`} />);
        }
      }
    }
  }
  return <>{out}</>;
}

/* two old workstations on a desk, off to the right, their screens holding a few lines of terminal text */
function Desk() {
  const screen = (x: number, y: number, w: number, h: number, seed: number) => (
    <g>
      <rect x={x - 8} y={y - 8} width={w + 16} height={h + 16} rx="8" className="b-rm-block" />
      <rect x={x} y={y} width={w} height={h} rx="3" className="b-rm-screen" />
      {Array.from({ length: 9 }, (_, n) => (
        <rect key={n} x={x + 10} y={y + 12 + n * (h - 24) / 9} height="2.2" rx="1" width={(0.25 + rnd(seed + n) * 0.6) * (w - 20)} className={n === 8 ? 'b-rm-cursor' : 'b-rm-text'} />
      ))}
      <rect x={x + w / 2 - 6} y={y + h + 8} width="12" height="34" className="b-rm-block" />
      <ellipse cx={x + w / 2} cy={y + h + 98} rx={w * 0.75} ry="14" className="b-rm-glow" />
    </g>
  );
  return (
    <>
      <rect x="980" y="606" width="640" height="10" className="b-rm-block" />
      <line x1="980" y1="606" x2="1620" y2="606" className="b-rm-edge" />
      {screen(1050, 426, 210, 140, 3)}
      {screen(1320, 404, 240, 160, 29)}
      {/* a cabinet in the far left corner keeps the room from feeling empty */}
      <path d="M80,250 L250,290 L250,640 L80,700 Z" className="b-rm-block" />
      {Array.from({ length: 7 }, (_, n) => <circle key={n} cx={160 + rnd(n) * 60} cy={320 + n * 42} r="1.6" className={n === 4 ? 'b-rm-amber' : 'b-rm-led'} />)}
    </>
  );
}

export function BetaRoom({ page }: { page: string }) {
  const room = (['review', 'handson', 'guide'] as const).includes(page as Room) ? page as Room : null;
  if (!room) return null;
  return (
    <svg className="b-room" data-room={room} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="b-rm-hush" cx="50%" cy="48%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity=".18" /><stop offset=".3" stopColor="#fff" stopOpacity=".3" /><stop offset=".62" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" />
        </radialGradient>
        <mask id="b-rm-mask"><rect width="1600" height="900" fill="url(#b-rm-hush)" /></mask>
        <radialGradient id="b-rm-lamp"><stop offset="0" stopColor="#e2b765" stopOpacity=".55" /><stop offset="1" stopColor="#e2b765" stopOpacity="0" /></radialGradient>
      </defs>
      {/* the archive's one lamp, far back: outside the hush so its warmth comes through the glass */}
      {room === 'guide' && <circle cx={VX} cy={VY - 30} r="150" fill="url(#b-rm-lamp)" className="b-rm-lamp" />}
      <g mask="url(#b-rm-mask)">
        {room === 'review' && <><Aisle side={1} kind="rack" /><Aisle side={-1} kind="rack" /></>}
        {room === 'guide' && <><Aisle side={1} kind="shelf" /><Aisle side={-1} kind="shelf" /></>}
        {room === 'handson' && <Desk />}
      </g>
    </svg>
  );
}
