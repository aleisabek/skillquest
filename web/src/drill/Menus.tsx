/* THE MENUS that start a drill: the Terminal and SQL consoles on Hands-on, and the practice list on Job prep.
   Each row is one button that starts one run (drill/drills.ts); the run then takes the screen's card until it ends. */
import { useRef, type ReactNode } from 'react';
import { useGlide } from '../motion/hooks';
import { CERTS, SCEN, SGEN, TGEN } from '../engine/engine';
import { Crumbs, Icon, pad } from '../shell/AppShell';
import { ListTab, useListMenu } from '../shell/ListTab';
import { examHistory, ivCategories, PBQ_ROUND, solvedCount, ticketBest, type Drills } from './drills';

export type HandsTab = 'labs' | 'term' | 'sql';

/** the switch in the Hands-on card's header: the labs bench, or one of the two consoles */
export function HandsTabs({ tab, onTab }: { tab: HandsTab; onTab: (t: HandsTab) => void }) {
  const seg = useRef<HTMLSpanElement>(null), glide = useGlide<HTMLSpanElement>(seg, '[aria-pressed="true"]', tab, 'handson-tabs');
  return (
    <span ref={seg} className="sq-seg sq-dr-tabs sq-glidetabs" role="group" aria-label="Hands-on">
      <span ref={glide} className="sq-navpill sq-m-glide" aria-hidden="true" />
      {([['labs', 'Labs'], ['term', 'Terminal'], ['sql', 'SQL']] as const).map(([id, name]) =>
        <button key={id} type="button" aria-pressed={tab === id} data-tab={id} onClick={() => onTab(id)}>{name}</button>)}
    </span>
  );
}

/** one row: what it is, a line under it, a number on the right, and a Start button */
function Row({ name, sub, value, tone, go, label = 'Start', title, attr, rec }: { name: ReactNode; sub: ReactNode; value?: ReactNode; tone?: 'ok'; go: () => void; label?: string; title?: string; attr?: Record<string, string>; rec?: string }) {
  return (
    <div role="listitem" className="sq-jp-item sq-dr-item" data-rec={rec ? '' : undefined} {...attr}>
      {/* V4 3.2: the recommended row says so in words, and why, in place of its usual line */}
      <span className="sq-jp-name"><b>{name}{rec && <span className="sq-pill sq-recpill" data-tone="ok">★ Recommended next</span>}</b><span>{rec ?? sub}</span></span>
      <span className="sq-jp-pct" data-tone={tone}>{value ?? ''}</span>
      {/* repeated Start / Drill buttons carry the row's name, so a screen reader's button list tells them apart */}
      <button className="sq-btn" data-kind="quiet" onClick={go} title={title} aria-label={typeof name === 'string' ? `${label}: ${name}` : undefined}>{label}</button>
    </div>
  );
}

/* ---------- Hands-on: Terminal and SQL ---------- */
const CONSOLE = {
  term: { name: 'Terminal', mode: 'Terminal: type the Linux command for each task', d: 'M4 17l6-6-6-6M12 19h8', gens: () => TGEN,
    what: 'Linux commands, typed for real. Fixed tasks plus freshly generated ones; a set ends with a multi-step scenario. Any correct spelling of the command counts.' },
  sql: { name: 'SQL', mode: 'SQL: write the query for each challenge', d: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
    gens: () => SGEN, what: 'Queries against a small help-desk database (tickets and users). Graded by the rows your query returns, so any correct query counts.' },
} as const;

/** sets: the eight-task sets; skills: the one-skill drills. A wide card shows both side by side; a narrow one shows the
    chosen one (data-view), and the dock's middle slot switches between them. */
export type ConsoleView = 'sets' | 'skills';
export function ConsoleStage({ kind, drills: d, tabs, view }: { kind: 'term' | 'sql'; drills: Drills; tabs: ReactNode; view: ConsoleView }) {
  const c = CONSOLE[kind], go = kind === 'term' ? d.start.term : d.start.sql;
  const l1 = solvedCount(kind, 1), l2 = solvedCount(kind, 2);
  /* a skill can have several generators, at one level or both: one row per skill (a set draws from all of them) */
  const [menu, setMenu] = useListMenu('console');
  const skills = [...c.gens().reduce((m, s) => m.set(s.sk, [...new Set([...(m.get(s.sk) ?? []), s.lv])].sort()), new Map<string, number[]>())]
    .map(([sk, lvs]) => ({ sk, lv: lvs.join(' and ') }));
  return (
    <section className="sq-frame sq-panel" data-size="wide" data-view={view === 'skills' ? 'lab' : 'list'} data-enter="rise" aria-label={`Hands-on: ${c.name}`}>
      <header className="sq-framehead">
        <span className="sq-mode" data-mode="drill" role="img" aria-label={c.mode} title={c.mode}><Icon d={c.d} /><span>{c.name}</span></span>
        <Crumbs items={['Hands-on', `${c.name} · In-browser practice`]} />
        {tabs}
      </header>
      <div className="sq-wb" data-menu={menu ? 'open' : 'closed'}>
        <div className="sq-wb-list" id="sq-set-list">
          <span className="sq-label">Sets of 8 · by level</span>
          <p className="sq-wb-goal">{c.what}</p>
          <div className="sq-rows sq-m-stagger" role="list" aria-label={`${c.name} sets`}>
            <Row attr={{ 'data-set': `${kind}:1` }} name="Level 1" sub="The everyday basics" value={`${l1.done}/${l1.of}`} tone={l1.done === l1.of && l1.of ? 'ok' : undefined} go={() => go(1, null)}
              rec={l1.done < l1.of ? `${l1.of - l1.done} everyday ${kind === 'term' ? 'tasks' : 'challenges'} left to solve: the basics come first` : undefined} />
            {/* a connector: Level 2 builds on Level 1 (decorative; the order is also said in words on the recommended row) */}
            <div className="sq-connector" aria-hidden="true"><i />then</div>
            <Row attr={{ 'data-set': `${kind}:2` }} name="Level 2" sub="Job-ready" value={`${l2.done}/${l2.of}`} tone={l2.done === l2.of && l2.of ? 'ok' : undefined} go={() => go(2, null)}
              rec={l1.of && l1.done >= l1.of ? `You solved every Level 1 ${kind === 'term' ? 'task' : 'challenge'}: the job-ready set builds on them` : undefined} />
            <Row attr={{ 'data-set': `${kind}:0` }} name="Both levels" sub="Mixed together" go={() => go(0, null)} />
            <Row attr={{ 'data-set': `${kind}:*` }} name="Every skill, generated" sub="Fresh tasks only, all skills mixed" go={() => go(0, '*')} />
          </div>
          <p className="sq-dsmall m-0">The number is fixed tasks solved without showing the answer. Generated tasks are new each time.</p>
        </div>
        <div className="sq-wb-lab sq-dr-skillpane">
          <span className="sq-label">One skill at a time · generated</span>
          <div className="sq-rows sq-dr-skills" role="list" aria-label={`${c.name} skills`}>
            {skills.map(s => <Row key={s.sk} name={s.sk} sub={`Level ${s.lv}`} attr={{ 'data-skill': s.sk }} go={() => go(0, s.sk)} label="Drill" title={`A set of 8 freshly generated ${s.sk} tasks`} />)}
          </div>
        </div>
        <ListTab open={menu} onToggle={setMenu} controls="sq-set-list" noun="list of sets" word="Sets" />
      </div>
    </section>
  );
}

export function ConsoleDock({ kind, drills: d, onLabs, view, onView }: { kind: 'term' | 'sql'; drills: Drills; onLabs: () => void; view: ConsoleView; onView: (v: ConsoleView) => void }) {
  const l1 = solvedCount(kind, 1), l2 = solvedCount(kind, 2), all = l1.of + l2.of, done = l1.done + l2.done;
  const lv = l1.done < l1.of ? 1 : 2, go = kind === 'term' ? d.start.term : d.start.sql;
  /* ☰ Skills: on a wide card the skills are already beside the sets, so it moves focus there; on a narrow one it shows them */
  const skills = () => {
    const pane = document.querySelector<HTMLElement>('.sq-dr-skillpane');
    if (view === 'sets' && pane?.getClientRects().length) pane.querySelector<HTMLElement>('button')?.focus();
    else onView(view === 'skills' ? 'sets' : 'skills');
  };
  return (
    <footer className="sq-dock sq-panel">
      <div className="sq-dockrow">
        <div className="sq-progress" role="img" aria-label={`${done} of ${all} fixed ${kind === 'term' ? 'terminal tasks' : 'SQL challenges'} solved`}>
          <span className="sq-count"><b>{pad(done)}</b>/{pad(all)}</span>
          <div className="sq-segs">{[...Array(Math.min(all, 60)).keys()].map(i => <i key={i} data-state={i < done ? 'right' : 'todo'} />)}</div>
        </div>
        <div className="sq-actions">
          <button className="sq-btn" data-kind="quiet" onClick={onLabs}>‹ Labs</button>
          <button className="sq-btn" onClick={skills} title={view === 'skills' ? 'Back to the sets of eight' : 'Drill one skill at a time'}>{view === 'skills' ? '‹ Sets' : '☰ Browse skills'}</button>
          <button className="sq-btn" data-kind="primary" data-key="enter" onClick={() => go(lv, null)}>Level {lv} set <kbd>Enter</kbd></button>
        </div>
      </div>
    </footer>
  );
}

/** the strip above a console: its own unit (fixed tasks solved), and where it runs (here, not in Ubuntu like the labs) */
export function consoleStats(kind: 'term' | 'sql', xp: number) {
  const l1 = solvedCount(kind, 1), l2 = solvedCount(kind, 2), done = l1.done + l2.done, all = l1.of + l2.of;
  return [
    { label: kind === 'term' ? 'Tasks' : 'Challenges', value: `${done}/${all} solved`, tone: done ? 'ok' as const : undefined },
    { label: 'Runs in', value: 'this browser', priority: 2 as const },
    { label: 'XP', value: String(xp), priority: 2 as const },
  ];
}

/* ---------- Job prep: practice ---------- */
const EXAM_CERTS = ['secplus', 'secplus8', 'netplus'];
export function PracticeList({ drills: d }: { drills: Drills }) {
  const cats = ivCategories();
  return (
    <>
      <span className="sq-label">Practice exams · timed, no feedback until you submit</span>
      <div className="sq-rows" role="list" aria-label="Practice exams">
        {CERTS.filter(c => EXAM_CERTS.includes(c.id)).flatMap(c => {
          const h = examHistory(c.id), best = h.length ? Math.max(...h.map(x => x.pct)) : null;
          return [20, 45].map(n => (
            <Row key={c.id + n} attr={{ 'data-practice': `exam:${c.id}:${n}` }} name={`${c.code} · ${n} questions`} go={() => d.start.exam(c.id, n)}
              sub={`${n} minutes${n === 20 && h.length ? ` · ${h.length} tr${h.length === 1 ? 'y' : 'ies'}` : ''}`} value={n === 20 && best !== null ? `best ${best}%` : undefined} tone={best !== null && best >= 85 ? 'ok' : undefined} />
          ));
        })}
      </div>
      <span className="sq-label">Performance-based</span>
      <div className="sq-rows" role="list" aria-label="Performance-based questions">
        <Row attr={{ 'data-practice': 'pbq' }} name="PBQ round" sub={`${PBQ_ROUND} hands-on tasks: firewall rules, logs, risk math, matching`} go={d.start.pbq} />
      </div>
      <span className="sq-label">Interview reps · say it out loud</span>
      <div className="sq-rows" role="list" aria-label="Interview practice">
        {cats.map(c => <Row key={c.id} attr={{ 'data-practice': `iv:${c.id}` }} name={c.name} sub={`${c.list.length} questions`} value={`${c.okay}/${c.list.length}`} tone={c.okay === c.list.length && c.list.length ? 'ok' : undefined}
          go={() => d.start.iv(c.list, c.name, 'jobprep')} title="Rated Okay or better / questions" />)}
      </div>
      <span className="sq-label">Tickets · what would you actually do?</span>
      <div className="sq-rows" role="list" aria-label="Ticket scenarios">
        {SCEN.map((s, i) => { const b = ticketBest(s.id);
          return <Row key={s.id} attr={{ 'data-practice': `ticket:${i}` }} name={s.title} sub={s.role} value={b === undefined ? undefined : `${b}%`} tone={b !== undefined && b >= 90 ? 'ok' : undefined} go={() => d.start.ticket(i, 'jobprep')} />; })}
      </div>
    </>
  );
}
