/* BETA CONSOLES (Dec 6): Hands-on's in-browser Terminal and SQL practice, for when there is no Ubuntu (WSL) or no time
   for a lab. The same sets, skills and counts as Stable's consoles (drill/Menus.tsx); a row starts a run on Stable's own
   drill logic (drill/drills.ts), which then takes Hands-on's card until it ends (BetaDrill.tsx). */
import type { ReactNode } from 'react';
import { SGEN, TGEN } from '../engine/engine';
import { solvedCount, type Drills } from '../drill/drills';
import { pad } from '../shell/AppShell';

export type HandsMode = 'labs' | 'term' | 'sql';

/** the switch at the top of Hands-on: the WSL labs, or one of the two browser consoles */
export function HandsModes({ mode, onMode }: { mode: HandsMode; onMode: (m: HandsMode) => void }) {
  return (
    <div className="b-handsmodes b-seg" role="group" aria-label="Practice in">
      {([['labs', 'WSL labs'], ['term', 'Terminal · browser'], ['sql', 'SQL · browser']] as const).map(([id, name]) =>
        <button key={id} type="button" className="b-btn" data-size="s" aria-pressed={mode === id} data-mode={id} onClick={() => onMode(id)}>{name}</button>)}
    </div>
  );
}

const CONSOLE = {
  term: { name: 'Terminal', gens: () => TGEN, unit: 'tasks',
    what: 'Linux commands, typed for real. Fixed tasks plus freshly generated ones; a set ends with a multi-step scenario. Any correct spelling of the command counts.' },
  sql: { name: 'SQL', gens: () => SGEN, unit: 'challenges',
    what: 'Queries against a small help-desk database (tickets and users). Graded by the rows your query returns, so any correct query counts.' },
} as const;

function Row({ name, sub, value, tone, go, label = 'Start', title, rec, attr }: { name: string; sub: string; value?: string; tone?: 'ok'; go: () => void; label?: string; title?: string; rec?: string; attr?: Record<string, string> }) {
  return (
    <div role="listitem" className="b-drrow b-conrow" data-rec={rec ? '' : undefined} {...attr}>
      <span><b>{name}{rec && <span className="b-chip" data-tone="ok">★ Recommended next</span>}</b><small>{rec ?? sub}</small></span>
      {value !== undefined && <span className="b-drpct" data-tone={tone}>{value}</span>}
      <button className="b-btn" data-size="s" onClick={go} title={title} aria-label={`${label}: ${name}`}>{label}</button>
    </div>
  );
}

export function BetaConsoleStage({ kind, drills: d, modes }: { kind: 'term' | 'sql'; drills: Drills; modes: ReactNode }) {
  const c = CONSOLE[kind], go = kind === 'term' ? d.start.term : d.start.sql;
  const l1 = solvedCount(kind, 1), l2 = solvedCount(kind, 2);
  /* one row per skill (a set draws from all of its generators, at one level or both) */
  const skills = [...c.gens().reduce((m, s) => m.set(s.sk, [...new Set([...(m.get(s.sk) ?? []), s.lv])].sort()), new Map<string, number[]>())]
    .map(([sk, lvs]) => ({ sk, lv: lvs.join(' and ') }));
  return (
    <div className="b-console" data-kind={kind}>
      {modes}
      <section className="b-glass b-col" data-z="near" aria-label={`${c.name} sets`}>
        <span className="b-kicker" data-tone="signal">{c.name} · sets of 8 · by level</span>
        <p className="b-p">{c.what}</p>
        <div className="b-rowlist" role="list" aria-label={`${c.name} sets`}>
          <Row attr={{ 'data-set': `${kind}:1` }} name="Level 1" sub="The everyday basics" value={`${l1.done}/${l1.of}`} tone={l1.done === l1.of && l1.of ? 'ok' : undefined} go={() => go(1, null)}
            rec={l1.done < l1.of ? `${l1.of - l1.done} everyday ${c.unit} left to solve: the basics come first` : undefined} />
          <Row attr={{ 'data-set': `${kind}:2` }} name="Level 2" sub="Job-ready" value={`${l2.done}/${l2.of}`} tone={l2.done === l2.of && l2.of ? 'ok' : undefined} go={() => go(2, null)}
            rec={l1.of && l1.done >= l1.of ? `You solved every Level 1 ${kind === 'term' ? 'task' : 'challenge'}: the job-ready set builds on them` : undefined} />
          <Row attr={{ 'data-set': `${kind}:0` }} name="Both levels" sub="Mixed together" go={() => go(0, null)} />
          <Row attr={{ 'data-set': `${kind}:*` }} name="Every skill, generated" sub="Fresh tasks only, all skills mixed" go={() => go(0, '*')} />
        </div>
        <p className="b-small">The number is fixed {c.unit} solved without showing the answer. Generated ones are new each time. Runs in this browser: no Ubuntu needed.</p>
      </section>
      <section className="b-flat b-col" aria-label={`${c.name} skills`}>
        <span className="b-kicker">One skill at a time · generated</span>
        <div className="b-rowlist" role="list" aria-label={`${c.name} skills`}>
          {skills.map(s => <Row key={s.sk} name={s.sk} sub={`Level ${s.lv}`} attr={{ 'data-skill': s.sk }} go={() => go(0, s.sk)} label="Drill" title={`A set of 8 freshly generated ${s.sk} ${c.unit}`} />)}
        </div>
      </section>
    </div>
  );
}

export function BetaConsoleDock({ kind, drills: d, onLabs }: { kind: 'term' | 'sql'; drills: Drills; onLabs: () => void }) {
  const l1 = solvedCount(kind, 1), l2 = solvedCount(kind, 2), all = l1.of + l2.of, done = l1.done + l2.done;
  const lv = l1.done < l1.of ? 1 : 2, go = kind === 'term' ? d.start.term : d.start.sql;
  return (
    <>
      <span className="b-count" role="img" aria-label={`${done} of ${all} fixed ${kind === 'term' ? 'terminal tasks' : 'SQL challenges'} solved`}><b>{pad(done)}</b>/{pad(all)}</span>
      <div className="b-progress b-grow" aria-hidden="true">{[...Array(Math.min(all, 60)).keys()].map(i => <i key={i} data-r={i < done ? 'right' : undefined} />)}</div>
      <button className="b-btn" data-kind="quiet" onClick={onLabs}>‹ WSL labs</button>
      <button className="b-btn" data-kind="main" onClick={() => go(lv, null)}>Level {lv} set <kbd>Enter</kbd></button>
    </>
  );
}

/** the top bar above a console: its own unit (fixed tasks solved), and where it runs */
export function consoleBetaStats(kind: 'term' | 'sql', xp: number) {
  const l1 = solvedCount(kind, 1), l2 = solvedCount(kind, 2), done = l1.done + l2.done, all = l1.of + l2.of;
  return [
    { label: kind === 'term' ? 'Tasks' : 'Challenges', value: `${done}/${all} solved`, tone: done ? 'ok' as const : undefined },
    { label: 'Runs in', value: 'this browser', wide: true },
    { label: 'XP', value: String(xp), tone: 'xp' as const, wide: true },
  ];
}
