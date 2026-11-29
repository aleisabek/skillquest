/* B13 · THE ORBITAL CORE INSTRUMENT, piece 4 of 4: the VIEW. An opt-in trial (Look › Trials › "Orbital Core"), off
   by default; Hands-on's dock gains "Skills map", which opens it in a dialog. SOC Scope is merged in
   (ORBITAL-CORE-PLAN.md, approved): distance from the core is urgency, the rings are Due now, Today, This week and
   Later, decay pulls a skill inward and practice pushes it back out (state.ts reads the engine's forgetting curve).
     - The core mirrors Today's four steps as a dial, with the count in words.
     - The next-up beacon marks the app's own practise-next pick; Enter on the core jumps to it.
     - Hover or focus a skill for its card (name, state, band, last practised, a Practise button); click or Enter
       pins it, Esc unpins (and a second Esc closes the map).
     - Filter chips (Due, Decaying, Strong, Missed) dim the skills that don't match, and the list view filters too.
     - Keyboard: arrows go round a ring, PageUp / PageDown go to the ring nearer / further from the core (past Later,
       the tray), Home goes to the core.
     - The List view says the same thing as rows; every node has a label and a glyph, and a live line announces the
       filter and the pinned skill.
   On opening, each skill glides from where it sat after its last practice to where it sits now: decay, made visible.
   Under Calm or reduced motion nothing moves: it opens at rest, the beacon is a still ring, and it is a static map.
   It reads the app's data only and saves nothing. Left for B14: zoom, the skip preview and the tour; for B17: the
   Terminal peek and the mistake debris. */
import { useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type SyntheticEvent } from 'react';
import { switchEdition } from '../../edition';
import { motionOn } from '../sq-motion';
import { BANDS, VIEW, angleOf, pointAt, radiusOf, type BandId } from './config';
import { Bands, Beacon, Core, Legend, Nodes, type Spot } from './layers';
import { FILTERS, KIND, bandName, coreDial, dueWords, lastWords, nextUp, sayNode, terminalSkills, type FilterId, type SkillNode } from './state';

const DIALOG_ID = 'b-orbital';
const CORE = '·core';
const RING_ORDER: (BandId | 'tray')[] = ['now', 'today', 'week', 'later', 'tray'];
const toStable = () => switchEdition('stable');

/** the pinned or looked-at skill's card: what it is, where it stands, and the one thing to do about it */
function Card({ n, next, spot, floating, onEnter, onLeave }: {
  n: SkillNode; next: boolean; spot?: Spot; floating: boolean; onEnter: () => void; onLeave: () => void;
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
        <dt>Due</dt><dd>{bandName(n.band)}: {dueWords(n)}</dd>
        <dt>Last practised</dt><dd>{lastWords(n.last)}</dd>
        {n.missed > 0 && <><dt>Misses</dt><dd>{n.missed} open in the mistake journal</dd></>}
        <dt>Levels</dt><dd>{n.levels}</dd>
      </dl>
      <button type="button" className="b-btn" data-kind="main" data-size="s" onClick={toStable} disabled={n.kind === 'locked'}
        title={`Beta has no Terminal drill yet: this opens Stable. There, pick Hands-on › Terminal › One skill at a time › ${n.name}.`}>
        Practise in Stable →
      </button>
    </div>
  );
}

function Instrument({ apiRef }: { apiRef: { current: { esc: () => boolean } | null } }) {
  // read once per opening: the dialog's contents mount when it opens
  const { nodes, next, dial } = useMemo(() => {
    const ns = terminalSkills();
    return { nodes: ns, next: nextUp(ns)?.id ?? null, dial: coreDial() };
  }, []);
  const spots: Spot[] = useMemo(() => nodes.map((n, i) => {
    if (!n.band) return null;
    const a = angleOf(i + 0.5, nodes.length), now = pointAt(radiusOf(n.band, n.depth), a), was = pointAt(radiusOf(n.peakBand!, n.peakDepth), a);
    return { node: n, x: now.x, y: now.y, px: was.x, py: was.y, angle: a };
  }).filter((s): s is Spot => !!s), [nodes]);
  const tray = nodes.filter(n => !n.band);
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

  const f = FILTERS.find(x => x.id === filter);
  const matches = (n: SkillNode) => !f || f.test(n);
  const matchCount = nodes.filter(matches).length;

  const hoverOn = (id: string | null) => { window.clearTimeout(leave.current); if (id) setHover(id); else leave.current = window.setTimeout(() => setHover(null), 160); };
  const pick = (id: string | null) => {
    setSelected(id);
    const n = id ? byId.get(id) : undefined;
    setSay(n ? `Pinned: ${sayNode(n, n.id === next)}. Tab to its Practise button.` : 'Unpinned.');
  };
  const focusId = (id: string) => { setActive(id); requestAnimationFrame(() => (els.current.get(id) as HTMLElement | undefined)?.focus()); };
  apiRef.current = { esc: () => { if (!selected) return false; pick(null); return true; } };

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
    if (k === 'Enter' || k === ' ') { e.preventDefault(); pick(selected === id ? null : id); return; }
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
  const counts = Object.fromEntries(BANDS.map(b => [b.id, nodes.filter(n => n.band === b.id).length]));
  const nextNode = next ? byId.get(next) : undefined;

  return (
    <div className="b-orb-inst" onFocus={wrapFocus} onBlur={wrapBlur}>
      <div className="b-orb-bar">
        <div className="b-orb-chips" role="group" aria-label="Filter the skills">
          {FILTERS.map(x => {
            const n = nodes.filter(x.test).length;
            return <button key={x.id} type="button" className="b-chip b-orb-fchip" aria-pressed={filter === x.id} onClick={() => chooseFilter(x.id)}
              title={`Skills ${x.says}`}>{x.label} <b>{n}</b></button>;
          })}
        </div>
        <div className="b-orb-views" role="group" aria-label="View">
          <button type="button" className="b-btn" data-size="s" aria-pressed={view === 'map'} onClick={() => setView('map')}>Map</button>
          <button type="button" className="b-btn" data-size="s" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
        </div>
      </div>
      <p className="b-sr" aria-live="polite">{say}</p>
      {f && <p className="b-small b-orb-fnote">{matchCount} of {nodes.length} skills {f.says}{matchCount === 0 ? ': none right now' : ''}.</p>}

      {view === 'map' ? (
        <div className="b-orb-grid">
          <div className="b-orb-stage">
            <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="b-orb-svg" role="group"
              aria-label={`Orbital Core: ${spots.length} practised Terminal skills on four rings, nearer the core is more urgent; ${tray.length} not yet observed. Arrows go round a ring, Page Up and Page Down change rings.`}>
              <Bands counts={counts} />
              <Core dial={dial} nextName={nextNode?.name ?? null} active={active === CORE} onKey={onCoreKey}
                onFocus={() => setActive(CORE)} coreRef={el => { if (el) els.current.set(CORE, el); }} />
              <Beacon at={spotOf(next)} />
              <Nodes spots={spots} settled={settled} active={active} selected={selected} next={next} dim={n => !matches(n)}
                onHover={hoverOn} onSelect={id => { setActive(id); pick(selected === id ? null : id); }} onKey={onKey} onFocusNode={onFocusNode}
                nodeRef={(id, el) => { if (el) els.current.set(id, el); else els.current.delete(id); }} />
            </svg>
            {card && card.band && <Card n={card} next={card.id === next} spot={spotOf(card.id)} floating onEnter={() => hoverOn(card.id)} onLeave={() => hoverOn(null)} />}
          </div>
          <div className="b-orb-side">
            <section className="b-orb-tray" aria-label="Not yet observed">
              <h3 className="b-kicker">Not yet observed · {tray.length}</h3>
              {tray.length ? (
                <ul>
                  {tray.map(n => (
                    <li key={n.id}>
                      <button type="button" ref={el => { if (el) els.current.set(n.id, el); else els.current.delete(n.id); }}
                        className="b-orb-tnode" data-kind={n.kind} data-next={n.id === next || undefined} data-dim={!matches(n) || undefined}
                        aria-pressed={selected === n.id} aria-label={sayNode(n, n.id === next)}
                        onPointerEnter={() => hoverOn(n.id)} onPointerLeave={() => hoverOn(null)} onFocus={() => setActive(n.id)}
                        onClick={() => pick(selected === n.id ? null : n.id)} onKeyDown={e => { if (e.key !== 'Enter' && e.key !== ' ') onKey(n.id, e); }}>
                        <i aria-hidden="true">{KIND[n.kind].glyph}</i>{n.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="b-small">Every Terminal skill has been practised at least once.</p>}
            </section>
            {card && !card.band && <Card n={card} next={card.id === next} floating={false} onEnter={() => hoverOn(card.id)} onLeave={() => hoverOn(null)} />}
            {!card && (
              <p className="b-small b-orb-hint">
                {nextNode ? <>Next up: <b>{nextNode.name}</b>. Press Enter on the core to jump to it. </> : null}
                Hover or focus a skill for its card; click it, or press Enter, to pin it.
              </p>
            )}
            <Legend />
          </div>
        </div>
      ) : (
        <ListView nodes={nodes} next={next} matches={matches} />
      )}
      <p className="b-small b-orb-plain">
        Distance is the engine’s own forgetting curve read forwards: a skill comes nearer as its score fades toward the review line
        (60), and moves out when practice lifts it. It only redraws what the app already knows; it changes no progress, scoring or
        spaced repetition.
      </p>
    </div>
  );
}

/** the same instrument as rows: each band in order of urgency (most urgent first), then the tray */
function ListView({ nodes, next, matches }: { nodes: SkillNode[]; next: string | null; matches: (n: SkillNode) => boolean }) {
  const groups: { id: BandId | 'tray'; name: string; rows: SkillNode[] }[] = [
    ...BANDS.map(b => ({ id: b.id, name: b.name, rows: nodes.filter(n => n.band === b.id && matches(n)).sort((p, q) => q.depth - p.depth) })),
    { id: 'tray', name: 'Not yet observed', rows: nodes.filter(n => !n.band && matches(n)) },
  ];
  return (
    <div className="b-orb-list">
      {groups.map(g => (
        <section key={g.id} aria-label={`${g.name}, ${g.rows.length} skill${g.rows.length === 1 ? '' : 's'}`}>
          <h3 className="b-kicker">{g.name} · {g.rows.length}</h3>
          {g.rows.length ? (
            <ul>
              {g.rows.map(n => (
                <li key={n.id} className="b-orb-row" data-kind={n.kind} data-next={n.id === next || undefined}>
                  <i className="b-orb-chipglyph" data-kind={n.kind} aria-hidden="true">{KIND[n.kind].glyph}</i>
                  <span className="b-orb-row-main">
                    <b>{n.name}</b>{n.id === next && <span className="b-chip" data-tone="learn">Next up</span>}
                    <span className="b-small">{KIND[n.kind].word} · {dueWords(n)} · last practised {lastWords(n.last)}{n.missed ? ` · ${n.missed} open miss${n.missed === 1 ? '' : 'es'}` : ''}</span>
                  </span>
                  <button type="button" className="b-btn" data-size="s" onClick={toStable} disabled={n.kind === 'locked'}
                    aria-label={`Practise ${n.name} in Stable`}>Practise →</button>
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
export function OrbitalCore() {
  const dlg = useRef<HTMLDialogElement>(null);
  const api = useRef<{ esc: () => boolean } | null>(null);
  const [open, setOpen] = useState(false);
  /* Esc unpins a pinned skill first; only an Esc with nothing pinned closes the map */
  const onCancel = (e: SyntheticEvent<HTMLDialogElement>) => { if (api.current?.esc()) e.preventDefault(); };
  return (
    <>
      <button type="button" className="b-btn" data-kind="quiet" aria-haspopup="dialog" aria-controls={DIALOG_ID}
        onClick={() => { setOpen(true); dlg.current?.showModal(); }}>◎ Skills map</button>
      <dialog ref={dlg} id={DIALOG_ID} className="b-orb" aria-labelledby={`${DIALOG_ID}-t`} onCancel={onCancel}
        /* the close event can land after a quick reopen (it arrived ~200 ms late in testing): only a dialog that is still
           closed empties the map */
        onClose={() => { if (!dlg.current?.open) setOpen(false); }}>
        <header className="b-orb-head">
          <h2 id={`${DIALOG_ID}-t`}>Orbital Core <span className="b-chip">Trial</span></h2>
          <button type="button" className="b-btn" data-size="s" onClick={() => dlg.current?.close()} aria-label="Close the skills map">Close</button>
        </header>
        {open && <Instrument apiRef={api} />}
      </dialog>
    </>
  );
}
