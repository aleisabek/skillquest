/* B14 · THE ORBITAL CORE'S ZOOM (the Zoomable Fractal, merged in; ORBITAL-CORE-PLAN.md, approved). Three levels:
     Core   the whole map (OrbitalCore.tsx)
     Skill  one Terminal skill becomes the centre, and its task generators orbit it: Level 1 on the inner ring,
            Level 2 on the outer one (src/generators.js TGEN, the same generators Stable's Terminal drill draws from)
     Task   one generator, showing a task it makes, with the hint and the model answer behind a click
   A breadcrumb (Core › skill › task) and a minimap of the whole map go with every zoomed level. It only READS the
   generators: a sample task is made on screen and never saved, scored or added to any practice record. */
import type { FocusEvent, KeyboardEvent } from 'react';
import { TGEN, type TermTask } from '../../engine/engine';
import { BANDS, CENTER, VIEW, pointAt, shortName } from './config';
import type { Spot } from './layers';
import { KIND, type SkillNode } from './state';

/* ---------- the data ---------- */
type Gen = { sk: string; lv: number; f: () => TermTask | null };
const GENS = TGEN as unknown as readonly Gen[];

export interface GenNode {
  /** its index in TGEN: stable for one build of the app */
  id: number; lv: number;
  /** "Generator 2 of 6": the generators have no names of their own, so they are numbered in the app's order */
  n: number; of: number;
  sample: TermTask | null;
}
/** one task from generator `id`, made now (each call can differ: the generators fill in names and numbers) */
export function sampleOf(id: number): TermTask | null {
  try { return GENS[id]?.f() ?? null; } catch { return null; }
}
/** a skill's generators, in the app's order, each with one sample task */
export function generatorsOf(skill: string): GenNode[] {
  const ids = GENS.map((g, i) => (g.sk === skill ? i : -1)).filter(i => i >= 0);
  return ids.map((id, k) => ({ id, lv: GENS[id]!.lv, n: k + 1, of: ids.length, sample: sampleOf(id) }));
}
/** the first words of a sample task, as a generator's short label ("Count how many…") */
export const genLabel = (g: GenNode) => {
  const t = g.sample?.[0] ?? `Generator ${g.n}`, w = t.split(/\s+/).slice(0, 3).join(' ').replace(/[.,:]$/, '');
  return w.length > 18 ? `${w.slice(0, 17)}…` : w;
};
export const sayGen = (g: GenNode) => `Generator ${g.n} of ${g.of}, Level ${g.lv}${g.sample ? `: for example, ${g.sample[0]}` : ''}`;

/* ---------- the skill level's geometry ---------- */
export const GEN_RINGS: Record<number, number> = { 1: 150, 2: 228 };
export const GEN_R = 21;
const SKILL_R = 58;
export interface GenSpot { g: GenNode; x: number; y: number; angle: number }
/** each level's generators evenly round their ring, Level 2 offset half a step so labels don't stack */
export function genSpots(gens: GenNode[]): GenSpot[] {
  return [1, 2].flatMap(lv => {
    const on = gens.filter(g => g.lv === lv);
    return on.map((g, i) => {
      const a = ((i + (lv === 2 ? 0.5 : 0)) / Math.max(1, on.length)) * Math.PI * 2 - Math.PI / 2, p = pointAt(GEN_RINGS[lv]!, a);
      return { g, x: p.x, y: p.y, angle: a };
    });
  });
}

/* ---------- the skill level: the skill at the centre, its generators in orbit ---------- */
export function SkillLevel({ skill, spots, active, onKey, onOpen, onFocusGen, genRef }: {
  skill: SkillNode; spots: GenSpot[]; active: number | null;
  onKey: (id: number, e: KeyboardEvent) => void; onOpen: (id: number) => void;
  onFocusGen: (id: number, e: FocusEvent) => void; genRef: (id: number, el: SVGGElement | null) => void;
}) {
  /* a crowded ring (more than 8) labels only the generator in focus, so the words never stack */
  const lv = (l: number) => spots.filter(s => s.g.lv === l).length;
  return (
    <>
      <g className="b-orb-bands" aria-hidden="true">
        {[1, 2].map(l => <circle key={l} cx={CENTER.x} cy={CENTER.y} r={GEN_RINGS[l]} data-band={l === 1 ? 'today' : 'later'} />)}
        {[1, 2].map(l => <text key={l} x={CENTER.x} y={CENTER.y - GEN_RINGS[l]! - 30}>{`Level ${l} · ${lv(l)}`}</text>)}
      </g>
      <g className="b-orb-zcentre" data-kind={skill.kind} aria-hidden="true">
        <circle className="b-orb-disc" cx={CENTER.x} cy={CENTER.y} r={SKILL_R} />
        <text className="b-orb-glyph" x={CENTER.x} y={CENTER.y - 12}>{KIND[skill.kind].glyph}</text>
        <text x={CENTER.x} y={CENTER.y + 10}>{shortName(skill.name)}</text>
        <text x={CENTER.x} y={CENTER.y + 26} data-sub="">{KIND[skill.kind].word}</text>
      </g>
      <g className="b-orb-gens">
        {spots.map(({ g, x, y }) => (
          <g key={g.id} ref={el => genRef(g.id, el)} className="b-orb-gen" data-lv={g.lv} role="button"
            tabIndex={active === g.id ? 0 : -1} aria-label={`${sayGen(g)}. Enter opens it.`}
            style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }}
            onClick={() => onOpen(g.id)} onKeyDown={e => onKey(g.id, e)} onFocus={e => onFocusGen(g.id, e)}>
            <line className="b-orb-tether" x1={0} y1={0} x2={(CENTER.x - x) * 0.62} y2={(CENTER.y - y) * 0.62} aria-hidden="true" />
            <g className="b-orb-body">
              <circle className="b-orb-disc" r={GEN_R} />
              <text className="b-orb-glyph" y={4.5} aria-hidden="true">{`L${g.lv}`}</text>
            </g>
            {(lv(g.lv) <= 8 || active === g.id) && <text className="b-orb-label" y={GEN_R + 14} aria-hidden="true">{genLabel(g)}</text>}
          </g>
        ))}
      </g>
    </>
  );
}

/* ---------- the task level ---------- */
export function TaskPanel({ skill, g, task, onAnother, onPractise, headRef }: {
  skill: SkillNode; g: GenNode; task: TermTask | null; onAnother: () => void; onPractise: () => void;
  headRef: (el: HTMLHeadingElement | null) => void;
}) {
  return (
    <section className="b-orb-task" aria-labelledby="b-orb-task-h">
      <p className="b-kicker">{skill.name} · generator {g.n} of {g.of} · Level {g.lv}</p>
      <h3 id="b-orb-task-h" ref={headRef} tabIndex={-1}>A task this generator makes</h3>
      {task ? (
        <>
          <p className="b-orb-task-q"><span aria-hidden="true">$ </span>{task[0]}</p>
          <details><summary>Show a hint</summary><p>{task[3]}</p></details>
          <details><summary>Show the model answer</summary><code>{task[2]}</code></details>
        </>
      ) : <p className="b-small">This generator made no task just now. Try another one.</p>}
      <div className="b-orb-task-do">
        <button type="button" className="b-btn" data-size="s" onClick={onAnother}>Another one</button>
        <button type="button" className="b-btn" data-kind="main" data-size="s" onClick={onPractise} disabled={skill.kind === 'locked'}
          title={`Beta has no Terminal drill yet: this opens Stable. There, pick Hands-on › Terminal › One skill at a time › ${skill.name}.`}>
          Practise in Stable →</button>
      </div>
      <p className="b-small">Nothing here is scored or saved: it shows what the drill would ask. Practise it in Stable to count.</p>
    </section>
  );
}

/* ---------- the breadcrumb: where you are, every step back a button ---------- */
export interface Crumb { label: string; go: (() => void) | null }
export function Breadcrumb({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav className="b-orb-crumbs" aria-label="Zoom level">
      <ol>
        {crumbs.map((c, i) => (
          <li key={i}>
            {c.go ? <button type="button" className="b-orb-crumb" onClick={c.go}>{c.label}</button>
              : <span className="b-orb-crumb" aria-current="location">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** the whole map in miniature, the zoomed skill marked; it is a button home */
export function Minimap({ spots, skill, onHome }: { spots: Spot[]; skill: string; onHome: () => void }) {
  const here = spots.find(s => s.node.id === skill);
  return (
    <button type="button" className="b-orb-mini" onClick={onHome} aria-label="Minimap: back to the whole map">
      <svg viewBox={`0 0 ${VIEW} ${VIEW}`} aria-hidden="true">
        {BANDS.map(b => <circle key={b.id} cx={CENTER.x} cy={CENTER.y} r={b.to} className="b-orb-mini-ring" />)}
        <circle cx={CENTER.x} cy={CENTER.y} r={44} className="b-orb-mini-core" />
        {spots.map(s => <circle key={s.node.id} cx={s.x} cy={s.y} r={s.node.id === skill ? 30 : 16} className="b-orb-mini-dot" data-here={s.node.id === skill || undefined} />)}
        {!here && <circle cx={CENTER.x} cy={VIEW - 30} r={26} className="b-orb-mini-dot" data-here="" />}
      </svg>
    </button>
  );
}

/** the skill level as rows: the List view one level down */
export function GenList({ gens, onOpen }: { gens: GenNode[]; onOpen: (id: number) => void }) {
  return (
    <div className="b-orb-list">
      {[1, 2].map(lv => {
        const rows = gens.filter(g => g.lv === lv);
        return (
          <section key={lv} aria-label={`Level ${lv}, ${rows.length} generator${rows.length === 1 ? '' : 's'}`}>
            <h3 className="b-kicker">Level {lv} · {rows.length}</h3>
            {rows.length ? (
              <ul>
                {rows.map(g => (
                  <li key={g.id} className="b-orb-row">
                    <i className="b-orb-chipglyph" aria-hidden="true">{`L${g.lv}`}</i>
                    <span className="b-orb-row-main"><b>Generator {g.n} of {g.of}</b><span className="b-small">For example: {g.sample?.[0] ?? 'none just now'}</span></span>
                    <button type="button" className="b-btn" data-size="s" onClick={() => onOpen(g.id)} aria-label={`Open generator ${g.n}`}>Open →</button>
                  </li>
                ))}
              </ul>
            ) : <p className="b-small">None.</p>}
          </section>
        );
      })}
    </div>
  );
}
