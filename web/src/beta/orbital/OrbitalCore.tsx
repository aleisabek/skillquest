/* B9 · THE ORBITAL CORE, piece 4 of 4: the VIEW. An opt-in trial (Look › Trials › "Orbital Core"), off by default.
   When it is on, Hands-on's dock gains a "Skills map" button that opens this view in a dialog: the Terminal skills on
   rings around a core, each node's glow showing its state (state.ts). Hover or focus lights a node's line to the core;
   click or Enter selects it. A skill that reached Strong since the map was last opened pops once, and a line is drawn
   from it to the next skill up. Under Calm or reduced motion nothing moves: no pop, no drawn line, no hover growth.
   It reads the app's data only; it saves nothing but which statuses it last showed (state.ts, newlyStrong).
   The pieces: config.ts (geometry), state.ts (state encoding), layers.tsx (rings, spokes, core, nodes), this file. */
import { useMemo, useRef, useState } from 'react';
import { motionOn } from '../sq-motion';
import { CENTER, VIEW, place } from './config';
import { DrawnLine, Core, Legend, Nodes, Rings, Spokes } from './layers';
import { STATE_TEXT, newlyStrong, nextUp, terminalSkills } from './state';

const DIALOG_ID = 'b-orbital';

function OrbitMap() {
  // read once per opening: the dialog's contents mount when it opens
  const { placed, next, popped } = useMemo(() => {
    const nodes = terminalSkills();
    return { placed: place(nodes), next: nextUp(nodes)?.id ?? null, popped: newlyStrong(nodes) };
  }, []);
  const [lit, setLit] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const draw = useRef(motionOn()).current;
  const at = (id: string | null) => placed.find(p => p.item.id === id);
  const nextAt = at(next), sel = at(selected)?.item;
  return (
    <div className="b-orb-body-grid">
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="b-orb-svg" role="group" aria-label={`Orbital Core: ${placed.length} Terminal skills on rings around a core`}>
        <Rings />
        <Spokes nodes={placed} lit={lit ?? selected} />
        {nextAt && <DrawnLine className="b-orb-next" from={CENTER} to={nextAt} draw={false} />}
        {nextAt && popped.map(id => { const p = at(id); return p && <DrawnLine key={id} className="b-orb-unlock" from={p} to={nextAt} draw={draw} />; })}
        <Core count={placed.length} />
        <Nodes nodes={placed} selected={selected} next={next} popped={draw ? popped : []} onLight={setLit} onSelect={setSelected} />
      </svg>
      <div className="b-orb-side">
        <div className="b-orb-sel" aria-live="polite">
          <span className="b-kicker">Selected skill</span>
          {sel ? (
            <>
              <b>{sel.name}</b>
              <span>{sel.levels} · {STATE_TEXT[sel.state]}</span>
              <span>{sel.status === 'New' ? 'Not practised yet' : `${sel.status} · practice score ${sel.score}%`}{sel.id === next ? ' · next up' : ''}</span>
              <span className="b-small">Practise it in Stable: Hands-on › Terminal › One skill at a time.</span>
            </>
          ) : <span className="b-small">Hover a node to light its line to the core. Click it, or Tab to it and press Enter, to select it.</span>}
          {popped.length > 0 && <span className="b-small">Strong since your last look: {popped.map(id => at(id)?.item.name).join(', ')}.</span>}
        </div>
        <Legend />
        <p className="b-small b-orb-plain">
          <b>What it would replace:</b> the flat list of Terminal skills, as the one picture of where you stand and what opens next.{' '}
          <b>What it would not change:</b> your progress, scoring, spaced repetition or any lesson; it only redraws what the app already knows.
        </p>
      </div>
    </div>
  );
}

/** the dock button and the dialog it opens; render it only while the trial is on */
export function OrbitalCore() {
  const dlg = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="b-btn" data-kind="quiet" aria-haspopup="dialog" aria-controls={DIALOG_ID}
        onClick={() => { setOpen(true); dlg.current?.showModal(); }}>◎ Skills map</button>
      <dialog ref={dlg} id={DIALOG_ID} className="b-orb" aria-labelledby={`${DIALOG_ID}-t`} onClose={() => setOpen(false)}>
        <header className="b-orb-head">
          <h2 id={`${DIALOG_ID}-t`}>Orbital Core <span className="b-chip">Trial</span></h2>
          <button type="button" className="b-btn" data-size="s" onClick={() => dlg.current?.close()} aria-label="Close the skills map">Close</button>
        </header>
        {open && <OrbitMap />}
      </dialog>
    </>
  );
}
