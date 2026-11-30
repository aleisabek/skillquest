/* B17 · THE TERMINAL ORBIT PEEK (ORBITAL-CORE-PLAN.md #1, approved). Not a background (every page background was
   rejected): a small glass panel docked beside Hands-on's terminal. It opens with its glass tab or the O key (only
   then: the automatic peek was dropped after Codex's review 150): it shows where the skill landed on the rings (the node glides there
   from where it sat before), any new misses as debris, and a line that draws itself to the app's next-up skill. Then it
   tucks away, unless the pointer or focus is in it.

   WHAT "A TASK LANDED" MEANS. Beta has no Terminal drill of its own (that runs in Stable), so the peek compares what the
   app has saved with what it saw last: a Terminal skill's practice record (S.mastery) changed, or a new open Terminal
   miss is in the mistake journal. That catches a drill finished in Stable (seen when Hands-on next opens) and a lab pass
   that credits a Terminal skill (seen at once). What it saw last is a display marker on this device
   (sq-beta-orbit-peek), never progress; the first visit only records it.

   PLACE. It sits to the terminal's left when there is room, and otherwise over the terminal's run sheet, always ending
   above the completion-code input, so it never covers it. Its words are a list (landed, next up, the debris as buttons
   that open the Evidence Wall's retry drawer), and the sentence is announced. Motion is transform and opacity only;
   under Calm or reduced motion it appears and goes without moving, and the line is already drawn. */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type RefObject } from 'react';
import { daysUntil, engine, type JournalEntry } from '../../engine/engine';
import type { Review } from '../../review/journal';
import { useProgress } from '../../state/store';
import { WallDrawer } from '../BetaReview';
import { motionOn } from '../sq-motion';
import { CENTER, CORE_R, NODE_R, VIEW, shortName } from './config';
import { DebrisList, DebrisRing, levelWord, useDebris } from './debris';
import { Bands, spotsOf, type Spot } from './layers';
import { KIND, bandName, whenWords, coreDial, masteryOf, nextUp, placeOn, terminalSkills, type Mastery, type SkillNode } from './state';
import { levelOf } from '../BetaWall';

const PANEL_ID = 'b-peek';
const SNAP_KEY = 'sq-beta-orbit-peek';
const WORD = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

/* ---------- what landed ---------- */
interface Snap { m: Record<string, [number, number, string | null]>; j: string[] }
export interface Landing { skill: string; kind: 'done' | 'missed'; from: Mastery | null; misses: JournalEntry[]; key: number }

const termIds = () => new Set(engine.allSkills().filter(s => s.kind === 'term').map(s => s.id));
function snapNow(): Snap {
  const ids = termIds(), m: Snap['m'] = {};
  for (const id of ids) { const x = masteryOf(id); if (x) m[id] = [x.s, x.n, x.last]; }
  const j = (engine.journal() as JournalEntry[]).filter(e => e.sid && ids.has(e.sid) && engine.isOpen(e)).map(e => e.id);
  return { m, j };
}
const readSnap = (): Snap | null => { try { const v = JSON.parse(localStorage.getItem(SNAP_KEY) ?? 'null'); return v && v.m && Array.isArray(v.j) ? v : null; } catch { return null; } };
const writeSnap = (s: Snap) => { try { localStorage.setItem(SNAP_KEY, JSON.stringify(s)); } catch { /* this visit only */ } };

function diff(was: Snap, now: Snap, key: number): Landing | null {
  const seen = new Set(was.j);
  const fresh = (engine.journal() as JournalEntry[]).filter(e => now.j.includes(e.id) && !seen.has(e.id))
    .sort((a, b) => (b.at > a.at ? 1 : b.at < a.at ? -1 : 0));
  const moved = Object.keys(now.m).filter(id => String(was.m[id]) !== String(now.m[id]));
  const skill = fresh[0]?.sid ?? moved[0];
  if (!skill) return null;
  const p = was.m[skill];
  return {
    skill, key,
    kind: moved.includes(skill) ? 'done' : 'missed',
    from: moved.includes(skill) && p ? { s: p[0], n: p[1], last: p[2] } : null,
    misses: fresh.filter(e => e.sid === skill),
  };
}

/** watches the saved progress while Hands-on is open; a change to a Terminal skill or a new Terminal miss lands */
function useLanding(): Landing | null {
  const { version } = useProgress();
  const last = useRef<Snap | null | undefined>(undefined);
  const [landing, setLanding] = useState<Landing | null>(null);
  useEffect(() => {
    const now = snapNow();
    if (last.current === undefined) last.current = readSnap();
    const was = last.current;
    last.current = now;
    writeSnap(now);
    if (!was) return;   // the first visit: only remember what is there
    const l = diff(was, now, Date.now());
    if (l) setLanding(l);
  }, [version]);
  return landing;
}

/* ---------- where it sits next to the terminal ---------- */
interface Place { mode: 'side' | 'over'; tab: CSSProperties; panel: CSSProperties }
const SIDE_W = 300;
function usePlace(root: RefObject<HTMLElement | null>, deps: unknown[]): Place | null {
  const [place, setPlace] = useState<Place | null>(null);
  const measure = useCallback(() => {
    const host = root.current, term = host?.querySelector<HTMLElement>(':scope > .b-term');
    if (!host || !term) { setPlace(null); return; }
    const h = host.getBoundingClientRect(), t = term.getBoundingClientRect();
    if (t.width < 40 || t.height < 40) { setPlace(null); return; }   // the terminal is hidden (a phone's other tab)
    const head = term.querySelector('.b-term-head')?.getBoundingClientRect();
    const entry = term.querySelector('.b-term-entry')?.getBoundingClientRect();
    const foot = (entry?.top ?? t.bottom) - 8;
    const top = t.top - h.top, left = t.left - h.left;
    const room = left - 12;
    if (room >= 240) {
      const w = Math.min(SIDE_W, room);
      setPlace({
        mode: 'side',
        tab: { left: `${left - 6}px`, top: `${top + 46}px` },
        panel: { left: `${left - 12 - w}px`, top: `${top}px`, width: `${w}px`, maxHeight: `${Math.max(180, foot - t.top)}px` },
      });
    } else {
      const ht = (head?.bottom ?? t.top + 34) - h.top;
      setPlace({
        mode: 'over',
        tab: { left: `${left + t.width - 10}px`, top: `${ht + 8}px` },
        panel: { left: `${left + 8}px`, top: `${ht + 6}px`, width: `${t.width - 16}px`, maxHeight: `${Math.max(140, foot - h.top - ht - 12)}px` },
      });
    }
  }, [root]);
  /* Codex 150: on first entry the host's ref is not attached yet when a child's layout effect runs, and the terminal
     can mount after the host, so the tab used to stay missing until a resize. A passive effect runs once every ref is
     attached; a MutationObserver re-measures (and watches the new terminal) whenever the host's children change. */
  useEffect(() => {
    const host = root.current;
    const ro = new ResizeObserver(measure);
    const watch = () => {
      ro.disconnect();
      if (host) { ro.observe(host); host.querySelectorAll(':scope > .b-term, :scope > .b-term .b-term-entry').forEach(el => ro.observe(el)); }
      measure();
    };
    watch();
    const mo = new MutationObserver(watch);
    if (host) mo.observe(host, { childList: true });
    const page = host?.closest('.b-page');
    let raf = requestAnimationFrame(measure);
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    page?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { ro.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); page?.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);
  return place;
}

/* ---------- the small map ---------- */
function MiniMap({ nodes, spots, landed, next, landing, debris, onDebris }: {
  nodes: SkillNode[]; spots: Spot[]; landed: string | null; next: SkillNode | undefined; landing: Landing | null;
  debris: ReturnType<typeof useDebris>; onDebris: (id: string) => void;
}) {
  const moves = useRef(motionOn()).current;
  const [settled, setSettled] = useState(!moves || !landing?.from);
  useEffect(() => {
    if (settled) return;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setSettled(true)); });
    const t = window.setTimeout(() => setSettled(true), 150);
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); window.clearTimeout(t); };
  }, [settled]);
  const dial = useMemo(coreDial, []);
  const a = spots.find(s => s.node.id === landed), b = spots.find(s => s.node.id === next?.id);
  const line = a && b && a !== b ? { x: a.x, y: a.y, len: Math.hypot(b.x - a.x, b.y - a.y) - NODE_R - 6, deg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI } : null;
  const fresh = landing?.misses[0]?.id ?? null;
  const counts = { now: 0, today: 0, week: 0, later: 0 } as Record<string, number>;
  for (const n of nodes) if (n.band) counts[n.band]!++;
  return (
    <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="b-peek-map" aria-hidden="true" data-moves={moves || undefined}>
      <Bands counts={counts} />
      <g className="b-orb-core">
        <circle className="b-orb-core-disc" cx={CENTER.x} cy={CENTER.y} r={CORE_R} />
        <text x={CENTER.x} y={CENTER.y + 9} className="b-peek-coretext">{dial.planned ? `${dial.doneCount}/4` : 'Today'}</text>
      </g>
      {line && (
        <g transform={`translate(${line.x.toFixed(1)} ${line.y.toFixed(1)}) rotate(${line.deg.toFixed(1)})`}>
          <line key={landing?.key ?? 0} className="b-peek-line" x1={NODE_R + 4} y1="0" x2={Math.max(NODE_R + 6, line.len).toFixed(1)} y2="0" />
        </g>
      )}
      {b && <circle className="b-orb-beacon" cx={b.x} cy={b.y} r={NODE_R + 9} />}
      <g className="b-orb-nodes">
        {spots.map(({ node: n, x, y, px, py }) => {
          const go = !settled && n.id === landed;
          const c = debris.map.get(n.id);
          const named = n.id === landed || n.id === next?.id;
          return (
            <g key={n.id} className="b-orb-node" data-kind={n.kind} data-landed={n.id === landed || undefined} data-missed={n.missed > 0 || undefined}
              style={{ transform: `translate(${(go ? px : x).toFixed(1)}px, ${(go ? py : y).toFixed(1)}px)` }}>
              <g className="b-orb-body">
                {n.id === landed && <circle className="b-peek-halo" r={NODE_R + 6} />}
                <circle className="b-orb-disc" r={NODE_R} />
                <text className="b-orb-glyph" y={4.5}>{KIND[n.kind].glyph}</text>
              </g>
              {named && <text className="b-peek-label" y={NODE_R + 30}>{shortName(n.name)}</text>}
              {c && <DebrisRing clusters={c} onOpen={onDebris} fresh={fresh} />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/* ---------- the sentence ---------- */
const misses = (k: number) => `${WORD[k] ?? k} new miss${k === 1 ? '' : 'es'}`;
function sentence(l: Landing, n: SkillNode | undefined, next: SkillNode | undefined): string {
  if (!n) return '';
  const where = n.band || n.kind === 'learning' ? `${whenWords(n)}, score ${n.score}` : 'not on the rings yet';
  const lv = [...new Set(l.misses.map(e => levelWord(levelOf(e))))];
  const deb = l.misses.length ? ` ${misses(l.misses.length)}${lv.length === 1 ? ` at ${lv[0]}` : ''} became debris.` : '';
  let was = '';
  if (l.kind === 'done' && l.from) {
    const since = l.from.last ? Math.max(0, -daysUntil(l.from.last)) : 0, p = placeOn(l.from, since);
    if (p.band !== n.band) was = ` It was in ${bandName(p.band)}.`;
  }
  const head = l.kind === 'done' ? `${n.name} practised: it landed in ${where}.${was}` : `${n.name}:${deb} It sits in ${where}.`;
  return `${head}${l.kind === 'done' ? deb : ''}${next && next.id !== n.id ? ` Next up: ${next.name}.` : ''}`;
}

/** the tab and the panel; render only while the Orbital Core trial is on, as the last child of the Hands-on stage */
export function TerminalPeek({ review, root, labId }: { review: Review; root: RefObject<HTMLDivElement | null>; labId: string | undefined }) {
  const { version } = useProgress();
  const landing = useLanding();
  const debris = useDebris();
  const [open, setOpen] = useState(false);
  const [auto, setAuto] = useState(false);
  const [drawer, setDrawer] = useState<string | null>(null);
  const [say, setSay] = useState('');
  const held = useRef(false), timer = useRef(0);
  const tab = useRef<HTMLButtonElement>(null), panel = useRef<HTMLElement>(null);
  const place = usePlace(root, [labId, open]);

  /* the map's data, read again whenever the saved progress changes */
  const { nodes, spots, next, landed } = useMemo(() => {
    const ns = terminalSkills();
    const landedId = landing?.skill ?? null;
    let from: Parameters<typeof spotsOf>[1];
    if (landing?.kind === 'done' && landedId) {
      if (landing.from) { const since = landing.from.last ? Math.max(0, -daysUntil(landing.from.last)) : 0, p = placeOn(landing.from, since); from = { id: landedId, band: p.band, depth: p.depth }; }
      else from = { id: landedId, band: null, depth: 0 };
    }
    const nx = nextUp(ns.filter(n => n.id !== landedId));
    return { nodes: ns, spots: spotsOf(ns, from), next: nx, landed: landedId };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, landing]);
  const landedNode = nodes.find(n => n.id === landed);
  const summary = landing ? sentence(landing, landedNode, next) : '';

  const tuck = useCallback(() => { window.clearTimeout(timer.current); setOpen(false); setAuto(false); }, []);
  /* Codex 150: no automatic peek (it competed with reading the terminal's result). A landing only fills the panel,
     shown when the learner opens it with its tab or O. */
  const toggle = useCallback((from: 'tab' | 'key') => {
    window.clearTimeout(timer.current);
    setAuto(false);
    setOpen(o => {
      setSay(o ? 'Terminal orbit closed.' : `Terminal orbit open.${summary ? ` ${summary}` : ''} Press O or Esc to close it.`);
      return !o;
    });
    if (from === 'key') tab.current?.focus({ preventScroll: true });
  }, [summary]);
  /* O opens and closes it, from anywhere on Hands-on but a field or an open dialog */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.key.toLowerCase() !== 'o') return;
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest('input, textarea, select, [contenteditable], dialog[open]') || document.querySelector('dialog[open]')) return;
      e.preventDefault(); toggle('key');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);
  /* hovering or focusing it holds an automatic peek open; leaving lets it tuck away */
  const hold = (on: boolean) => {
    held.current = on;
    if (!on && auto) { window.clearTimeout(timer.current); timer.current = window.setTimeout(tuck, 700); }
  };
  const onPanelKey = (e: RKeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tuck(); setSay('Terminal orbit closed.'); tab.current?.focus(); } };

  if (!place) return null;
  const landedDebris = landed ? debris.map.get(landed) : undefined;
  const mostDebris = [...debris.map.entries()].sort((a, b) => b[1].reduce((s, c) => s + c.pins.length, 0) - a[1].reduce((s, c) => s + c.pins.length, 0))[0];
  const listSkill = landedDebris ? landed : mostDebris?.[0] ?? null;
  const listName = listSkill ? nodes.find(n => n.id === listSkill)?.name : undefined;
  const listClusters = listSkill ? debris.map.get(listSkill) : undefined;
  return (
    <>
      <button ref={tab} type="button" className="b-peek-tab" data-mode={place.mode} style={place.tab}
        aria-expanded={open} aria-controls={PANEL_ID} onClick={() => toggle('tab')}
        title="Terminal orbit: where your Terminal skills stand (O)">
        <span aria-hidden="true">◎</span><span>Orbit</span><kbd>O</kbd>
        {debris.total > 0 && <small aria-label={`${debris.total} open Terminal miss${debris.total === 1 ? '' : 'es'}`}>{debris.total}</small>}
      </button>
      <p className="b-sr" role="status" aria-live="polite">{say}</p>
      <section ref={panel} id={PANEL_ID} className="b-peek" data-mode={place.mode} data-open={open || undefined} data-auto={auto || undefined}
        style={place.panel} aria-label="Terminal orbit" aria-hidden={!open || undefined} inert={!open || undefined}
        onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)} onFocus={() => hold(true)}
        onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hold(false); }} onKeyDown={onPanelKey}>
        <header className="b-peek-head">
          <span className="b-kicker">Terminal orbit <span className="b-chip">Trial</span></span>
          <button type="button" className="b-btn b-close" data-size="s" data-kind="quiet" onClick={() => { tuck(); tab.current?.focus(); }} aria-label="Close the Terminal orbit" title="Close (O or Esc)">✕</button>
        </header>
        <MiniMap key={landing?.key ?? 0} nodes={nodes} spots={spots} landed={landed} next={next} landing={landing} debris={debris} onDebris={setDrawer} />
        <ul className="b-peek-facts">
          {landedNode ? (
            <li><span className="b-peek-k">Landed</span><span><b>{landedNode.name}</b> · {landedNode.band || landedNode.kind === 'learning' ? `${whenWords(landedNode)}, score ${landedNode.score}` : 'not on the rings yet'}
              {landing?.misses.length ? <> · {misses(landing.misses.length)}</> : null}</span></li>
          ) : (
            <li><span className="b-peek-k">Since last time</span><span>Nothing new has landed. A Terminal drill in Stable, or a lab that credits a Terminal skill, shows here.</span></li>
          )}
          {next && <li><span className="b-peek-k">Next up</span><span><b>{next.name}</b> · {whenWords(next)}</span></li>}
          <li><span className="b-peek-k">Debris</span><span>{debris.total ? `${debris.total} open Terminal miss${debris.total === 1 ? '' : 'es'} in orbit` : 'None: no open Terminal misses.'}</span></li>
        </ul>
        {listClusters && <div className="b-peek-deb"><span className="b-small">{listName}</span><DebrisList clusters={listClusters} onOpen={setDrawer} compact /></div>}
        <p className="b-small b-peek-plain">The same rings as ◎ Skills map: nearer the core is sooner due. Misses are the Evidence Wall’s, in orbit.</p>
      </section>
      {drawer && <WallDrawer key={drawer} r={review} id={drawer} onClose={() => setDrawer(null)} />}
    </>
  );
}
