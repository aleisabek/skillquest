/* B13 · THE ORBITAL CORE INSTRUMENT, piece 4 of 4: the VIEW. An opt-in trial (Look › Trials › "Orbital Core"), off
   by default; Hands-on's dock gains "Skills map", which opens it in a dialog. SOC Scope is merged in
   (ORBITAL-CORE-PLAN.md, approved): distance from the core is urgency, the rings are Due now, Today, This week and
   Later, decay pulls a skill inward and practice pushes it back out (state.ts reads the engine's forgetting curve).
     - The core mirrors Today's four steps as a dial, with the count in words.
     - The next-up beacon marks the app's own practise-next pick; Enter on the core jumps to it.
     - Hover or focus a skill for its card (name, state, band, last practised, a Practise button); click or Space
       pins it.
     - Filter chips (Due, Decaying, Strong, Missed) dim the skills that don't match, and the list view filters too.
     - Keyboard: arrows go round a ring, PageUp / PageDown go to the ring nearer / further from the core (past Later,
       the tray), Home goes to the core.
     - The List view says the same thing as rows; every node has a label and a glyph, and a live line announces the
       filter and the pinned skill.
   On opening, each skill glides from where it sat after its last practice to where it sits now: decay, made visible.
   B14 adds (zoom.tsx, tour.tsx):
     - ZOOM: Enter on a skill (or a double-click, or the card's "Zoom in") makes it the centre, with its task
       generators in orbit; Enter on a generator opens a task it makes. A breadcrumb (Core › skill › task) and a
       minimap go with every zoomed level. Esc zooms out one level, back to the whole map; then it unpins, then closes.
     - SKIP PREVIEW: hold Shift (or press "What if I skip 3 days?") and every skill drifts to where it would sit after
       3 more days without practice, with a trail from where it is now. Nothing is saved.
     - TOUR: three steps on the first visit (core, rings, beacon), skippable, remembered; "Tour" plays it again.
     - Every level also works as a list.
   Under Calm or reduced motion nothing moves: it opens at rest, the beacon is a still ring, the skip preview and the
   zoom are instant swaps. It reads the app's data only and saves nothing but the tour's "seen".
   B17 adds the mistake DEBRIS (debris.tsx): each open Terminal miss orbits its skill, clustered by level, read from the
   Evidence Wall's own store; a piece, or its row in the card or the List view, opens the wall's retry drawer. The
   Terminal peek beside Hands-on's terminal (peek.tsx) draws the same map small. */
import { useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type SyntheticEvent } from 'react';
import { practiseInStable } from '../../edition';
import type { Review } from '../../review/journal';
import { WallDrawer } from '../BetaReview';
import { motionOn } from '../sq-motion';
import { BANDS, VIEW, type BandId } from './config';
import { DebrisList, DebrisRing, sayDebris, useDebris, type Cluster } from './debris';
import { Bands, Beacon, Core, Legend, Nodes, Trails, spotsOf, type Spot } from './layers';
import { FILTERS, KIND, SKIP_DAYS, bandName, coreDial, dueWords, lastWords, nextUp, sayNode, terminalSkills, type FilterId, type SkillNode } from './state';
import { TourCallout, TourMark, markTourSeen, tourSeen, tourSteps } from './tour';
import { Breadcrumb, GenList, Minimap, SkillLevel, TaskPanel, genSpots, generatorsOf, sampleOf, sayGen, type Crumb } from './zoom';

const DIALOG_ID = 'b-orbital';
const CORE = '·core';
const RING_ORDER: (BandId | 'tray')[] = ['now', 'today', 'week', 'later', 'tray'];
const toStable = (skill: string) => practiseInStable(skill);

/** the pinned or looked-at skill's card: what it is, where it stands, and the one thing to do about it */
function Card({ n, next, spot, floating, onEnter, onLeave, onZoom, debris, onDebris }: {
  n: SkillNode; next: boolean; spot?: Spot; floating: boolean; onEnter: () => void; onLeave: () => void; onZoom?: () => void;
  debris?: Cluster[]; onDebris?: (id: string) => void;
}) {
  const left = spot ? (spot.x / VIEW) * 100 : 0, top = spot ? (spot.y / VIEW) * 100 : 0;
  const style = floating && spot ? { left: `${left}%`, top: `${top}%` } : undefined;
  return (
    <div className="b-orb-card" data-floating={floating || undefined} data-side={spot && spot.x > VIEW / 2 ? 'left' : 'right'} style={style}
      onPointerEnter={onEnter} onPointerLeave={onLeave}>
      <div className="b-orb-card-top">
        <i className="b-orb-chipglyph" data-kind={n.kind} aria-hidden="true">{KIND[n.kind].glyph}</i>
        <b>{n.name}</b>
        {next && <span className="b-chip" data-tone="learn">Next up</span>}
      </div>
      <dl>
        <dt>State</dt><dd>{KIND[n.kind].word}{n.status !== 'New' && n.kind !== 'locked' ? ` · ${n.status} · score ${n.score}` : ''}</dd>
        <dt>Due</dt><dd>{n.kind === 'learning' ? dueWords(n) : `${bandName(n.band)}: ${dueWords(n)}`}</dd>
        <dt>Last practised</dt><dd>{lastWords(n.last)}</dd>
        {n.missed > 0 && <><dt>Misses</dt><dd>{n.missed} open in the mistake journal, in orbit as debris</dd></>}
        <dt>Levels</dt><dd>{n.levels}</dd>
      </dl>
      {onDebris && <DebrisList clusters={debris} onOpen={onDebris} compact />}
      <div className="b-orb-card-do">
        {onZoom && <button type="button" className="b-btn" data-size="s" onClick={onZoom}>Zoom in ⤢</button>}
        <button type="button" className="b-btn" data-kind="main" data-size="s" onClick={() => toStable(n.name)} disabled={n.kind === 'locked'}
          title={`Beta has no Terminal drill yet: this opens Stable on a ${n.name} drill.`}>
          Practise in Stable →
        </button>
      </div>
    </div>
  );
}

interface Zoom { skill: string | null; gen: number | null }
/** which way the last zoom went and where from (in view units), so the new level grows out of, or back into, it */
interface ZoomFx { dir: 'in' | 'out'; x: number; y: number; k: number }

function Instrument({ apiRef, review }: { apiRef: { current: { esc: () => boolean } | null }; review: Review }) {
  // read once per opening: the dialog's contents mount when it opens
  const { nodes, next, dial } = useMemo(() => {
    const ns = terminalSkills();
    return { nodes: ns, next: nextUp(ns)?.id ?? null, dial: coreDial() };
  }, []);
  const spots: Spot[] = useMemo(() => spotsOf(nodes), [nodes]);
  /* B17 · the debris: the Evidence Wall's store, live (a miss cleared in the drawer leaves the map at once) */
  const debris = useDebris();
  const [drawer, setDrawer] = useState<string | null>(null);
  const openDebris = (id: string) => setDrawer(id);
  /* off the rings: Learning skills first (practised, not due yet), then the never-practised tray */
  const learning = nodes.filter(n => n.kind === 'learning'), unseen = nodes.filter(n => !n.band && n.kind !== 'learning');
  const tray = [...learning, ...unseen];
  const byId = useMemo(() => new Map(nodes.map(n => [n.id, n])), [nodes]);
  const spotOf = (id: string | null) => spots.find(s => s.node.id === id);

  const moves = useRef(motionOn()).current;
  const [settled, setSettled] = useState(!moves);
  useEffect(() => {
    if (settled) return;
    /* two frames, so the start positions are painted before the glide; a timer too, since a hidden tab runs no frames
       and the map must still come to rest where the skills really are */
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setSettled(true)); });
    const t = window.setTimeout(() => setSettled(true), 150);
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); window.clearTimeout(t); };
  }, [settled]);

  const [view, setView] = useState<'map' | 'list'>('map');
  const [filter, setFilter] = useState<FilterId | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [active, setActive] = useState<string>(CORE);
  const [focusIn, setFocusIn] = useState(false);
  const [say, setSay] = useState('');
  const els = useRef(new Map<string, HTMLElement | SVGGElement>());
  const leave = useRef(0);

  /* ---------- B14: zoom ---------- */
  const [zoom, setZoom] = useState<Zoom>({ skill: null, gen: null });
  const [fx, setFx] = useState<ZoomFx | null>(null);
  const [genActive, setGenActive] = useState<number | null>(null);
  const [task, setTask] = useState<ReturnType<typeof sampleOf>>(null);
  const zSkill = zoom.skill ? byId.get(zoom.skill) : undefined;
  const gens = useMemo(() => (zSkill ? generatorsOf(zSkill.name) : []), [zSkill]);
  const gSpots = useMemo(() => genSpots(gens), [gens]);
  const zGen = zoom.gen === null ? undefined : gens.find(g => g.id === zoom.gen);
  const taskHead = useRef<HTMLHeadingElement | null>(null);
  const fxAt = (dir: ZoomFx['dir'], x: number, y: number) => { if (moves) setFx({ dir, x, y, k: (fx?.k ?? 0) + 1 }); };

  const zoomTo = (id: string) => {
    const n = byId.get(id); if (!n) return;
    const s = spotOf(id), g = generatorsOf(n.name);
    fxAt('in', s?.x ?? VIEW / 2, s?.y ?? VIEW - 30);
    setZoom({ skill: id, gen: null }); setHover(null); setPreview(false);
    const first = genSpots(g)[0]?.g.id ?? null;
    setGenActive(first);
    setSay(`Zoomed in to ${n.name}: ${g.length} task generator${g.length === 1 ? '' : 's'} in orbit, Level 1 inside, Level 2 outside. Enter opens one; Esc zooms out.`);
    if (first !== null && view === 'map') requestAnimationFrame(() => (els.current.get(`g:${first}`) as SVGGElement | undefined)?.focus());
  };
  const opener = useRef<string | null>(null);
  const openGen = (gid: number) => {
    const g = gens.find(x => x.id === gid); if (!g) return;
    const s = gSpots.find(x => x.g.id === gid);
    /* Codex 150 §1.8: remember the List's Open button that opened it, so Esc comes back to it */
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement.getAttribute('aria-label') : null;
    fxAt('in', s?.x ?? VIEW / 2, s?.y ?? VIEW / 2);
    setZoom(z => ({ ...z, gen: gid })); setGenActive(gid); setTask(g.sample);
    setSay(`Opened ${sayGen(g)}. Esc goes back to ${zSkill?.name ?? 'the skill'}.`);
  };
  /* focus lands on the task's heading once the task level has rendered */
  useEffect(() => { if (zoom.gen !== null) taskHead.current?.focus(); }, [zoom.gen]);
  const zoomOut = () => {
    if (zoom.gen !== null) {
      const gid = zoom.gen, s = gSpots.find(x => x.g.id === gid);
      fxAt('out', s?.x ?? VIEW / 2, s?.y ?? VIEW / 2);
      setZoom(z => ({ ...z, gen: null }));
      setSay(`Back to ${zSkill?.name}.`);
      const label = opener.current; opener.current = null;
      if (view === 'map') requestAnimationFrame(() => (els.current.get(`g:${gid}`) as SVGGElement | undefined)?.focus());
      /* the List's button is re-rendered when the task closes: find it again by its name once it is back */
      else requestAnimationFrame(() => (label ? document.querySelector<HTMLElement>(`button[aria-label="${CSS.escape(label)}"]`) : null)?.focus());
      return;
    }
    home();
  };
  const home = () => {
    const from = zoom.skill; if (!from) return;
    const s = spotOf(from);
    fxAt('out', s?.x ?? VIEW / 2, s?.y ?? VIEW - 30);
    setZoom({ skill: null, gen: null });
    setSay('Back to the whole map.');
    setActive(from);
    requestAnimationFrame(() => (els.current.get(from) as HTMLElement | undefined)?.focus());
  };

  /* ---------- B14: the "what if I skip?" preview ---------- */
  const [preview, setPreview] = useState(false);
  const [held, setHeld] = useState(false);
  const skip = (preview || held) && !zoom.skill;
  useEffect(() => {
    /* Shift held on its own for a moment (so Shift+Tab doesn't flash it), released, or the window left */
    let t = 0;
    const down = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Shift' && !e.repeat) t = window.setTimeout(() => setHeld(true), 250);
      else if (e.key !== 'Shift') { window.clearTimeout(t); setHeld(false); }
    };
    const up = (e: globalThis.KeyboardEvent) => { if (e.key === 'Shift') { window.clearTimeout(t); setHeld(false); } };
    const off = () => { window.clearTimeout(t); setHeld(false); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', off);
    return () => { window.clearTimeout(t); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', off); };
  }, []);
  const bandAt = (n: SkillNode) => (skip ? n.skipBand : n.band);
  const dueNow = nodes.filter(n => n.band === 'now').length, dueSkip = nodes.filter(n => n.skipBand === 'now').length;
  useEffect(() => {
    if (!skip) return;
    setSay(`What if you skip ${SKIP_DAYS} days: ${dueSkip} skill${dueSkip === 1 ? '' : 's'} would be due now, against ${dueNow} today. Nothing is saved.`);
  }, [skip, dueNow, dueSkip]);

  /* ---------- B14: the tour ---------- */
  const [tour, setTour] = useState<number | null>(() => (tourSeen() ? null : 0));
  const nextSpot = spotOf(next);
  const shownAt = (s: Spot | undefined) => (s && skip ? { x: s.sx, y: s.sy } : s);
  const steps = tourSteps(shownAt(nextSpot), next ? byId.get(next)?.name ?? null : null);
  const endTour = (said: string) => { setTour(null); markTourSeen(); setSay(said); requestAnimationFrame(() => (els.current.get(CORE) as SVGGElement | undefined)?.focus()); };
  const startTour = () => { setView('map'); if (zoom.skill) setZoom({ skill: null, gen: null }); setTour(0); };

  const f = FILTERS.find(x => x.id === filter);
  const matches = (n: SkillNode) => !f || f.test(n);
  const matchCount = nodes.filter(matches).length;

  const hoverOn = (id: string | null) => { window.clearTimeout(leave.current); if (id) setHover(id); else leave.current = window.setTimeout(() => setHover(null), 160); };
  const pick = (id: string | null) => {
    setSelected(id);
    const n = id ? byId.get(id) : undefined;
    setSay(n ? `Pinned: ${sayNode(n, n.id === next)}. Enter zooms in; Tab goes to its card.` : 'Unpinned.');
  };
  const focusId = (id: string) => { setActive(id); requestAnimationFrame(() => (els.current.get(id) as HTMLElement | undefined)?.focus()); };
  apiRef.current = {
    esc: () => {
      if (drawer) return true;   // the drawer's own Esc closes it (a guard: its cancel is not this dialog's)
      if (tour !== null) { endTour('Tour skipped.'); return true; }
      if (zoom.skill) { zoomOut(); return true; }
      if (!selected) return false;
      pick(null); return true;
    },
  };

  /* the rings in keyboard order: each ring's skills clockwise from the top, and the tray in its own order */
  const ring = (b: BandId | 'tray') => b === 'tray' ? tray.map(n => n.id)
    : spots.filter(s => s.node.band === b).sort((p, q) => p.angle - q.angle).map(s => s.node.id);
  const ringOf = (id: string): BandId | 'tray' => byId.get(id)?.band ?? 'tray';
  const nearestIn = (b: BandId | 'tray', from: string) => {
    const ids = ring(b), a = spotOf(from)?.angle;
    if (!ids.length) return null;
    if (a === undefined || b === 'tray') return ids[0]!;
    return ids.slice().sort((p, q) => Math.abs(spotOf(p)!.angle - a) - Math.abs(spotOf(q)!.angle - a))[0]!;
  };
  const onKey = (id: string, e: KeyboardEvent) => {
    const k = e.key;
    if (k === 'Enter') { e.preventDefault(); zoomTo(id); return; }
    if (k === ' ') { e.preventDefault(); pick(selected === id ? null : id); return; }
    if (k === 'Home') { e.preventDefault(); focusId(CORE); return; }
    const here = ringOf(id), ids = ring(here), i = ids.indexOf(id);
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowUp') {
      e.preventDefault();
      const step = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1;
      focusId(ids[(i + step + ids.length) % ids.length]!);
      return;
    }
    if (k === 'PageUp' || k === 'PageDown') {
      e.preventDefault();
      const dir = k === 'PageUp' ? -1 : 1;
      for (let r = RING_ORDER.indexOf(here) + dir; r >= 0 && r < RING_ORDER.length; r += dir) {
        const to = nearestIn(RING_ORDER[r]!, id);
        if (to) { focusId(to); return; }
      }
      if (dir < 0) focusId(CORE);
    }
  };
  const onCoreKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!next) return;
      if (filter && !matches(byId.get(next)!)) setFilter(null);
      focusId(next); pick(next);
      return;
    }
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'PageDown'].includes(e.key)) {
      e.preventDefault();
      for (const b of RING_ORDER) { const ids = ring(b); if (ids.length) { focusId(ids[0]!); return; } }
    }
  };
  /* the generators' ring order: Level 1 round the inner ring, then Level 2 round the outer */
  const onGenKey = (gid: number, e: KeyboardEvent) => {
    const k = e.key, order = gSpots.map(s => s.g.id), i = order.indexOf(gid);
    if (k === 'Enter' || k === ' ') { e.preventDefault(); openGen(gid); return; }
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(k)) {
      e.preventDefault();
      const to = order[(i + (k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1) + order.length) % order.length]!;
      setGenActive(to); requestAnimationFrame(() => (els.current.get(`g:${to}`) as SVGGElement | undefined)?.focus());
    }
  };
  const onFocusNode = (id: string, _e: FocusEvent) => setActive(id);
  const wrapFocus = (e: FocusEvent<HTMLDivElement>) => setFocusIn(e.currentTarget.contains(e.target as Node));
  const wrapBlur = (e: FocusEvent<HTMLDivElement>) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusIn(false); };

  const chooseFilter = (id: FilterId) => {
    const to = filter === id ? null : id, ff = FILTERS.find(x => x.id === to);
    setFilter(to);
    setSay(ff ? `${nodes.filter(ff.test).length} of ${nodes.length} skills ${ff.says}.` : `Showing all ${nodes.length} skills.`);
  };

  const shown = hover ?? (focusIn && active !== CORE ? active : null) ?? selected;
  const card = shown ? byId.get(shown) : undefined;
  const counts = Object.fromEntries(BANDS.map(b => [b.id, nodes.filter(n => bandAt(n) === b.id).length]));
  const nextNode = next ? byId.get(next) : undefined;
  const shownSpots = spots.map(s => (skip ? { ...s, x: s.sx, y: s.sy } : s));
  const shownSpotOf = (id: string | null) => shownSpots.find(s => s.node.id === id);

  const crumbs: Crumb[] = [{ label: 'Core', go: zoom.skill ? home : null }];
  if (zSkill) crumbs.push({ label: zSkill.name, go: zGen ? zoomOut : null });
  if (zGen) crumbs.push({ label: `Generator ${zGen.n}`, go: null });
  const fxStyle = fx ? { transformOrigin: `${((fx.x / VIEW) * 100).toFixed(1)}% ${((fx.y / VIEW) * 100).toFixed(1)}%` } : undefined;
  const level = zGen ? 'task' : zSkill ? 'skill' : 'core';

  return (
    <div className="b-orb-inst" onFocus={wrapFocus} onBlur={wrapBlur}>
      <div className="b-orb-bar">
        {level === 'core' ? (
          <div className="b-orb-chips" role="group" aria-label="Filter the skills">
            {FILTERS.map(x => {
              const n = nodes.filter(x.test).length;
              return <button key={x.id} type="button" className="b-chip b-orb-fchip" aria-pressed={filter === x.id} onClick={() => chooseFilter(x.id)}
                title={`Skills ${x.says}`}>{x.label} <b>{n}</b></button>;
            })}
          </div>
        ) : <Breadcrumb crumbs={crumbs} />}
        <div className="b-orb-views" role="group" aria-label="View">
          {level === 'core' && <button type="button" className="b-btn" data-size="s" aria-pressed={preview} onClick={() => setPreview(p => !p)}
            title="Or hold Shift">What if I skip {SKIP_DAYS} days?</button>}
          {level !== 'task' && <>
            <button type="button" className="b-btn" data-size="s" aria-pressed={view === 'map'} onClick={() => setView('map')}>Map</button>
            <button type="button" className="b-btn" data-size="s" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
          </>}
          <button type="button" className="b-btn" data-size="s" data-kind="quiet" onClick={startTour}>Tour</button>
        </div>
      </div>
      <p className="b-sr" aria-live="polite">{say}</p>
      {level === 'core' && f && <p className="b-small b-orb-fnote">{matchCount} of {nodes.length} skills {f.says}{matchCount === 0 ? ': none right now' : ''}.</p>}
      {skip && <p className="b-small b-orb-skipnote" data-on="">
        Preview: where each skill would sit after <b>{SKIP_DAYS} more days</b> without practice. {dueSkip} would be due now (today {dueNow}).
        A line runs from where it is now. Nothing is saved.</p>}

      {level === 'task' && zSkill && zGen ? (
        <div className="b-orb-grid">
          <div className="b-orb-stage b-orb-zoomed" key={`t${fx?.k ?? 0}`} data-zoom={fx?.dir} style={fxStyle}>
            <TaskPanel skill={zSkill} g={zGen} task={task} headRef={el => { taskHead.current = el; }}
              onAnother={() => { setTask(sampleOf(zGen.id)); setSay('A new task from the same generator.'); }} onPractise={() => toStable(zSkill.name)} />
            <Minimap spots={spots} skill={zSkill.id} onHome={home} />
          </div>
          <div className="b-orb-side">
            <Card n={zSkill} next={zSkill.id === next} floating={false} onEnter={() => undefined} onLeave={() => undefined} debris={debris.map.get(zSkill.id)} onDebris={openDebris} />
            <p className="b-small b-orb-hint">Esc, or the breadcrumb, goes back to the skill’s generators.</p>
          </div>
        </div>
      ) : level === 'skill' && zSkill ? (
        view === 'map' ? (
          <div className="b-orb-grid">
            <div className="b-orb-stage">
              <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="b-orb-svg" role="group"
                aria-label={`${zSkill.name} at the centre, with ${gens.length} task generators in orbit: Level 1 on the inner ring, Level 2 on the outer. Arrows go round them; Enter opens one; Esc zooms out.`}>
                <g className="b-orb-zoomed" key={`s${fx?.k ?? 0}`} data-zoom={fx?.dir} style={fxStyle}>
                  <SkillLevel skill={zSkill} spots={gSpots} active={genActive} onKey={onGenKey} onOpen={openGen}
                    onFocusGen={gid => setGenActive(gid)} genRef={(gid, el) => { if (el) els.current.set(`g:${gid}`, el); else els.current.delete(`g:${gid}`); }} />
                </g>
              </svg>
              <Minimap spots={spots} skill={zSkill.id} onHome={home} />
            </div>
            <div className="b-orb-side">
              <Card n={zSkill} next={zSkill.id === next} floating={false} onEnter={() => undefined} onLeave={() => undefined} debris={debris.map.get(zSkill.id)} onDebris={openDebris} />
              <p className="b-small b-orb-hint">Each generator makes a fresh task every time, the same way Stable’s Terminal drill does. Enter or click one to see a task it makes.</p>
            </div>
          </div>
        ) : <GenList gens={gens} onOpen={openGen} />
      ) : view === 'map' ? (
        <div className="b-orb-grid">
          <div className="b-orb-stage">
            <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="b-orb-svg" role="group" data-skip={skip || undefined}
              aria-label={`Orbital Core: ${spots.length} practised Terminal skills on four rings, nearer the core is more urgent; ${tray.length} not yet observed. ${debris.total ? `${debris.total} open Terminal miss${debris.total === 1 ? '' : 'es'} orbit their skills as debris: each skill's card lists them. ` : ''}Arrows go round a ring, Page Up and Page Down change rings, Enter zooms in. Hold Shift to preview ${SKIP_DAYS} days ahead.`}>
              <g className="b-orb-zoomed" key={`c${fx?.k ?? 0}`} data-zoom={fx?.dir} style={fxStyle}>
                <Bands counts={counts} />
                {tour !== null && <TourMark step={steps[tour]!} />}
                {skip && <Trails spots={spots} />}
                <Core dial={dial} nextName={nextNode?.name ?? null} active={active === CORE} onKey={onCoreKey}
                  onFocus={() => setActive(CORE)} coreRef={el => { if (el) els.current.set(CORE, el); }} />
                <Beacon at={shownSpotOf(next)} />
                <Nodes spots={spots} settled={settled} skip={skip} active={active} selected={selected} next={next} dim={n => !matches(n)}
                  onHover={hoverOn} onSelect={id => { setActive(id); pick(selected === id ? null : id); }} onZoom={zoomTo} onKey={onKey} onFocusNode={onFocusNode}
                  nodeRef={(id, el) => { if (el) els.current.set(id, el); else els.current.delete(id); }}
                  extra={n => { const c = debris.map.get(n.id); return c && !skip ? <DebrisRing clusters={c} onOpen={openDebris} /> : null; }} />
              </g>
            </svg>
            {card && card.band && !skip && tour === null && <Card n={card} next={card.id === next} spot={spotOf(card.id)} floating
              onEnter={() => hoverOn(card.id)} onLeave={() => hoverOn(null)} onZoom={() => zoomTo(card.id)} debris={debris.map.get(card.id)} onDebris={openDebris} />}
            {tour !== null && <TourCallout steps={steps} i={tour} onSkip={() => endTour('Tour skipped. Tour, in the bar, plays it again.')}
              onNext={() => (tour + 1 < steps.length ? setTour(tour + 1) : endTour('Tour done. Tour, in the bar, plays it again.'))} />}
          </div>
          <div className="b-orb-side">
            {[{ name: 'Learning, not due yet', rows: learning, none: 'No skill is in early practice.' },
              { name: 'Not yet observed', rows: unseen, none: 'Every Terminal skill has been practised at least once.' }].map(grp => (
            <section key={grp.name} className="b-orb-tray" aria-label={grp.name}>
              <h3 className="b-kicker">{grp.name} · {grp.rows.length}</h3>
              {grp.rows.length ? (
                <ul>
                  {grp.rows.map(n => (
                    <li key={n.id}>
                      <button type="button" ref={el => { if (el) els.current.set(n.id, el); else els.current.delete(n.id); }}
                        className="b-orb-tnode" data-kind={n.kind} data-next={n.id === next || undefined} data-dim={!matches(n) || undefined}
                        aria-pressed={selected === n.id} aria-label={`${sayNode(n, n.id === next)}. Enter zooms in.`}
                        onPointerEnter={() => hoverOn(n.id)} onPointerLeave={() => hoverOn(null)} onFocus={() => setActive(n.id)}
                        onClick={() => pick(selected === n.id ? null : n.id)} onDoubleClick={() => zoomTo(n.id)}
                        onKeyDown={e => { if (e.key !== ' ') onKey(n.id, e); }}>
                        <i aria-hidden="true">{KIND[n.kind].glyph}</i>{n.name}
                        {n.missed > 0 && <small className="b-orb-tdeb" aria-hidden="true"> · {n.missed} debris</small>}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="b-small">{grp.none}</p>}
            </section>
            ))}
            {card && !card.band && <Card n={card} next={card.id === next} floating={false} onEnter={() => hoverOn(card.id)} onLeave={() => hoverOn(null)} onZoom={() => zoomTo(card.id)} debris={debris.map.get(card.id)} onDebris={openDebris} />}
            {!card && (
              <p className="b-small b-orb-hint">
                {nextNode ? <>Next up: <b>{nextNode.name}</b>. Press Enter on the core to jump to it. </> : null}
                Hover or focus a skill for its card; click it, or press Space, to pin it; Enter or a double-click zooms in.
                Hold Shift to see {SKIP_DAYS} days ahead.
              </p>
            )}
            <Legend />
          </div>
        </div>
      ) : (
        <ListView nodes={nodes} next={next} matches={matches} skip={skip} onZoom={zoomTo} debris={debris.map} onDebris={openDebris} />
      )}
      {drawer && <WallDrawer key={drawer} r={review} id={drawer} onClose={() => setDrawer(null)} />}
      <p className="b-small b-orb-plain">
        Distance is the engine’s own forgetting curve read forwards: a skill comes nearer as its score fades toward the review line
        (60), and moves out when practice lifts it. It only redraws what the app already knows; it changes no progress, scoring or
        spaced repetition.
      </p>
    </div>
  );
}

/** the same instrument as rows: each band in order of urgency (most urgent first), then the tray. Under the skip
    preview the rows regroup by where they would be in SKIP_DAYS days. */
function ListView({ nodes, next, matches, skip, onZoom, debris, onDebris }: {
  nodes: SkillNode[]; next: string | null; matches: (n: SkillNode) => boolean; skip: boolean; onZoom: (id: string) => void;
  debris: Map<string, Cluster[]>; onDebris: (id: string) => void;
}) {
  const band = (n: SkillNode) => (skip ? n.skipBand : n.band), depth = (n: SkillNode) => (skip ? n.skipDepth : n.depth);
  const groups: { id: BandId | 'learning' | 'tray'; name: string; rows: SkillNode[] }[] = [
    ...BANDS.map(b => ({ id: b.id, name: b.name, rows: nodes.filter(n => band(n) === b.id && matches(n)).sort((p, q) => depth(q) - depth(p)) })),
    { id: 'learning', name: 'Learning, not due yet', rows: nodes.filter(n => n.kind === 'learning' && matches(n)) },
    { id: 'tray', name: 'Not yet observed', rows: nodes.filter(n => !n.band && n.kind !== 'learning' && matches(n)) },
  ];
  return (
    <div className="b-orb-list">
      {groups.map(g => (
        <section key={g.id} aria-label={`${g.name}${skip ? ` in ${SKIP_DAYS} days` : ''}, ${g.rows.length} skill${g.rows.length === 1 ? '' : 's'}`}>
          <h3 className="b-kicker">{g.name}{skip && g.id !== 'tray' && g.id !== 'learning' ? ` in ${SKIP_DAYS} days` : ''} · {g.rows.length}</h3>
          {g.rows.length ? (
            <ul>
              {g.rows.map(n => (
                <li key={n.id} className="b-orb-row" data-kind={n.kind} data-next={n.id === next || undefined}>
                  <i className="b-orb-chipglyph" data-kind={n.kind} aria-hidden="true">{KIND[n.kind].glyph}</i>
                  <span className="b-orb-row-main">
                    <b>{n.name}</b>{n.id === next && <span className="b-chip" data-tone="learn">Next up</span>}
                    <span className="b-small">{KIND[n.kind].word} · {skip && n.band && n.skipBand !== n.band ? `now ${bandName(n.band)}, score ${n.score} → ${n.skipScore}` : dueWords(n)} · last practised {lastWords(n.last)}{n.missed ? ` · ${sayDebris(debris.get(n.id))}` : ''}</span>
                    <DebrisList clusters={debris.get(n.id)} onOpen={onDebris} compact />
                  </span>
                  <span className="b-orb-row-do">
                    <button type="button" className="b-btn" data-size="s" onClick={() => onZoom(n.id)} aria-label={`Zoom in to ${n.name}’s generators`}>Zoom ⤢</button>
                    <button type="button" className="b-btn" data-size="s" onClick={() => toStable(n.name)} disabled={n.kind === 'locked'}
                      aria-label={`Practise ${n.name} in Stable`}>Practise →</button>
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="b-small">None.</p>}
        </section>
      ))}
    </div>
  );
}

/** the dock button and the dialog it opens; render it only while the trial is on */
export function OrbitalCore({ review }: { review: Review }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const api = useRef<{ esc: () => boolean } | null>(null);
  const [open, setOpen] = useState(false);
  /* Esc ends the tour, then zooms out a level, then unpins; only an Esc with none of those left closes the map */
  const onCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    if (e.target !== e.currentTarget) return;   // B17: the retry drawer's own cancel (a dialog inside this one)
    if (api.current?.esc()) e.preventDefault();
  };
  return (
    <>
      <button type="button" className="b-btn" data-kind="quiet" aria-haspopup="dialog" aria-controls={DIALOG_ID}
        onClick={() => { setOpen(true); dlg.current?.showModal(); }}>◎ Skills map</button>
      <dialog ref={dlg} id={DIALOG_ID} className="b-orb" aria-labelledby={`${DIALOG_ID}-t`} onCancel={onCancel}
        /* the close event can land after a quick reopen (it arrived ~200 ms late in testing): only a dialog that is still
           closed empties the map */
        onClose={e => { if (e.target === e.currentTarget && !dlg.current?.open) setOpen(false); }}>
        <header className="b-orb-head">
          <h2 id={`${DIALOG_ID}-t`}>Orbital Core <span className="b-chip">Trial</span></h2>
          <button type="button" className="b-btn" data-size="s" onClick={() => dlg.current?.close()} aria-label="Close the skills map">Close</button>
        </header>
        {open && <Instrument apiRef={api} review={review} />}
      </dialog>
    </>
  );
}
