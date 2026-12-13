/* DRILLS, the view: one card for whatever run is going (drill/drills.ts has the state and every rule), and its dock.
   The card STAYS MOUNTED for the whole run (its body holds the aria-live region, spec section 12 item 16) and changes
   size with what it holds: a focal card for one thing to answer (a question, a ticket decision, an interview question,
   an exam question), a wide card for a console, a PBQ or a report (spec 5.6). Typed text (commands, queries, notes,
   PBQ answers) is always rendered as text; only content-file HTML goes through <Rich>. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { fromContent, plain } from '../data/model';
import { DB, IV, PBQ_STATION, SCEN, type Cell } from '../engine/engine';
import { trailingRight, useEnter, useMilestones, type Enter } from '../motion/hooks';
import { Dial } from '../motion/primitives';
import { Crumbs, Icon, pad, SCREENS } from '../shell/AppShell';
import { ListTab, useListMenu } from '../shell/ListTab';
import { hasArtifact, Rich } from '../study/StudyStage';
import { useFit } from '../study/fit';
import { useTheme } from '../theme/ThemeProvider';
import { examLeft, examPace } from './pace';
import { IV_CATS, IV_SECS, PATHS, type Drills, type ExamRun, type IvRun, type Outcome, type PbqRun, type Run, type SetRun, type TicketRun } from './drills';
import { COMMANDS } from '../ref/reference';

/** pace: drill/pace.ts (the question you are on keeps its allowance, so question 1 never starts "behind") */
export const EXAM_PACE = 60;
function paceText(r: ExamRun, now: number) {
  const p = examPace((now - r.start) / 1000, r.items.filter(x => x.pick !== null).length, r.items.length, r.secs);
  return p.state === 'on' ? 'on pace' : `${clock(p.secs)} ${p.state}`;
}
const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${pad(Math.max(0, s) % 60)}`;
/* 24px stroke icons (the shell's set) for the mode badge: how you answer this card */
const MODE = {
  choice: { label: 'Choice', d: 'M10 6h10M10 12h10M10 18h10M5 6h.01M5 18h.01M3.4 12a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0' },
  term: { label: 'Terminal', d: 'M4 17l6-6-6-6M12 19h8' },
  sql: { label: 'SQL', d: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' },
  ticket: { label: 'Ticket', d: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10' },
  iv: { label: 'Interview', d: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3' },
  exam: { label: 'Exam', d: 'M9 3h6v3H9zM6 5h12v16H6zM9 11h6M9 15h4' },
  pbq: { label: 'PBQ', d: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4' },
} as const;
type ModeId = keyof typeof MODE;
const MARK: Record<string, string> = { picked: '●', right: '✓', wrong: '✕', mid: '◐' };
const SPOKEN: Record<string, string> = { right: 'Right answer.', wrong: 'Your pick. Wrong.', mid: 'Your pick. Partly right.' };
const SEG: Record<Outcome, string> = { right: 'right', assisted: 'assisted', wrong: 'wrong', shown: 'wrong', skipped: 'wrong' };

function Mode({ id, says }: { id: ModeId; says: string }) {
  const m = MODE[id];
  return <span className="sq-mode" data-mode={id === 'choice' ? 'choice' : 'drill'} role="img" aria-label={says} title={says}><Icon d={m.d} /><span>{m.label}</span></span>;
}

/** An option card (spec 5.4): keycap, text, status mark. */
function Opt({ n, html, state, onPick, disabled }: { n: number; html: string; state: string; onPick: () => void; disabled: boolean }) {
  return (
    <button className="sq-opt" role="radio" aria-checked={state === 'picked'} data-state={state} data-key={n + 1} disabled={disabled} onClick={onPick}>
      <span className="sq-key" aria-hidden="true">{n + 1}</span>
      <Rich html={fromContent(html)} />
      <span className="sq-mark" aria-hidden="true">{MARK[state] ?? ''}</span>
      {SPOKEN[state] && <span className="sr-only">{SPOKEN[state]}</span>}
    </button>
  );
}

/** A result table (SQL), built from the cells as text: a column name or a value never reaches innerHTML. */
function Table({ cols, rows, caption }: { cols: string[]; rows: Cell[][]; caption?: string }) {
  return (
    <div className="sq-dr-table">
      <table>
        {caption && <caption className="sq-label">{caption}</caption>}
        <thead><tr>{cols.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} data-null={v === null || undefined}>{v === null ? 'NULL' : String(v)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/* ---------- a set: a question, a terminal task, an SQL challenge, or the summary ---------- */
function QuizBody({ r, d }: { r: SetRun; d: Drills }) {
  const e = r.entries[r.i]!, ex = e.ex as Extract<typeof e.ex, { kind: 'quiz' }>, w = r.w, q = ex.q;
  const right = q.options.find(o => o.right), picked = w.picked !== null ? q.options[w.picked] : undefined;
  return (
    <div className="sq-ask" data-artifact={hasArtifact(q.prompt) || undefined}>
      <div className="sq-zone">
        <span className="sq-label sq-kicker">{r.set === 'mix' ? `Question ${r.i + 1} of ${r.entries.length}` : 'Question'}</span>
        <Rich html={q.prompt} className="sq-question" />
      </div>
      <div className="sq-dr-answer">
        <div className="sq-opts sq-m-stagger" role="radiogroup" aria-label="Answer options">
          {q.options.map((o, n) => {
            const st = !w.answered ? (n === w.picked ? 'picked' : 'idle') : o.right ? 'right' : n === w.picked ? 'wrong' : 'rest';
            return <Opt key={n} n={n} html={o.html} state={st} disabled={w.answered} onPick={() => d.set.pick(n)} />;
          })}
        </div>
        {w.answered && (
          <div className="sq-dr-feedback sq-m-rise">
            <p className="sq-verdict m-0" data-tone={w.ok ? 'ok' : 'bad'}><span className="sq-mark" aria-hidden="true">{w.ok ? '✓' : '✕'}</span>{w.ok ? 'Correct.' : 'Not quite.'}</p>
            {!w.ok && picked?.why && <div className="sq-note" data-tone="bad"><span className="sq-label">Why not that one</span><Rich html={picked.why} /></div>}
            {!w.ok && right && <div className="sq-note" data-tone="ok"><span className="sq-label">Answer</span><Rich html={right.html} /></div>}
            <div className="sq-note"><span className="sq-label">Explanation</span><Rich html={q.explain} /></div>
            {r.set === 'mix' && <p className="sq-dsmall">This one was: <b>{e.skill}</b></p>}
          </div>
        )}
      </div>
    </div>
  );
}

/* REFERENCE (V4 3.4): a collapsed control in the console's output region. It holds GENERAL material only: the
   command reference from the Field kit (Terminal), the database's tables and the clause order (SQL), and how input is
   read. None of it names a task's answer, so opening it is not a hint and never changes Cold Solve. The task's own
   clue stays behind Hint (H), which does count. Expected columns are never listed here: a task that needs them
   already says so in its own words. Grading is unchanged (Terminal: any accepted spelling; SQL: the rows returned). */
const SQL_CLAUSES: Cell[][] = [['SELECT', 'the columns (or * for all, COUNT(*), AVG(col)...)'], ['FROM', 'the table; JOIN other ON a.col = b.col'], ['WHERE', 'filters rows before grouping'],
  ['GROUP BY', 'one row per group'], ['HAVING', 'filters groups (after GROUP BY)'], ['ORDER BY', 'sorts: ASC or DESC'], ['LIMIT', 'keeps the first N rows']];
function Reference({ kind, open, onToggle }: { kind: 'term' | 'sql'; open: boolean; onToggle: () => void }) {
  return (
    <div className="sq-dr-ref" data-open={open || undefined}>
      <button type="button" className="sq-btn" data-kind="quiet" aria-expanded={open} aria-controls={`sq-ref-${kind}`} onClick={onToggle}
        title="General reference: no hint credit is used">{open ? '▾' : '▸'} Reference</button>
      {open && (
        <div id={`sq-ref-${kind}`} className="sq-dr-refbody" role="region" aria-label={kind === 'term' ? 'Command reference' : 'Database reference'}>
          <p className="sq-dsmall m-0">General reference: it does not count as a hint. {kind === 'term' ? 'Commands are typed as in Ubuntu; any correct spelling counts.' : 'Text in quotes must match the data exactly, capital letters included. Any correct query counts: it is graded by the rows it returns.'}</p>
          {kind === 'sql' ? (
            <>
              <Table cols={DB.tickets.cols} rows={DB.tickets.rows} caption="tickets (assigned_to points to users.id)" />
              <Table cols={DB.users.cols} rows={DB.users.rows} caption="users" />
              <Table cols={['Clause', 'What it does (in this order)']} rows={SQL_CLAUSES} caption="Clause order" />
            </>
          ) : COMMANDS.map(g => <Table key={g.group} cols={['Command', 'What it does']} rows={g.items.map(c => [c.cmd, c.does])} caption={g.group} />)}
        </div>
      )}
    </div>
  );
}

function TermBody({ r, d }: { r: SetRun; d: Drills }) {
  const e = r.entries[r.i]!, ex = e.ex as Extract<typeof e.ex, { kind: 'term' }>, t = ex.t, w = r.w;
  const log = useRef<HTMLPreElement>(null), input = useRef<HTMLInputElement>(null);
  const [ref, setRef] = useState(false);
  useLayoutEffect(() => { const el = log.current; if (el) el.scrollTop = el.scrollHeight; }, [w.lines.length, r.i, ref]);   // pinned to the newest line
  useEffect(() => { setRef(false); }, [w.lines.length]);   // a command's answer is shown: the Reference closes
  useEffect(() => { if (!w.settled) input.current?.focus({ preventScroll: true }); }, [r.i, w.settled]);
  return (
    <div className="sq-dr-console">
      <div className="sq-zone sq-dr-task">
        <span className="sq-label sq-kicker">{t.chain ? `Scenario: ${t.chain.title} · step ${t.chain.i + 1} of ${t.chain.n}` : r.set === 'mix' ? `Question ${r.i + 1} of ${r.entries.length}` : `Task ${r.i + 1} of ${r.entries.length}`}</span>
        <p className="sq-question m-0">{t[0]}</p>
      </div>
      {/* the Reference shares the output region with the log: open, it takes the log's place (the input stays) */}
      <Reference kind="term" open={ref} onToggle={() => setRef(v => !v)} />
      {!ref && (
        <pre ref={log} className="sq-term sq-dr-pane sq-dr-log" aria-label="Terminal" aria-live="polite" tabIndex={0}>
          {(t.out ?? []).map((l, i) => <span key={'o' + i} className={/^\$ /.test(l) ? 'c' : 'm'}>{l}</span>)}
          <span className="m"># TASK: {t[0]}</span>
          {w.lines.map((l, i) => <span key={i} className={l.tone === 'ok' ? 'k' : l.tone === 'bad' ? 'e' : l.tone === 'hint' ? 'n' : l.tone === 'cmd' ? 'c' : undefined}>{l.text}</span>)}
        </pre>
      )}
      {w.settled ? (
        r.set === 'mix' ? <p className="sq-dsmall m-0">This one was: <b>{e.skill}</b></p> : null
      ) : (
        <form className="sq-dr-input" onSubmit={ev => { ev.preventDefault(); d.set.command(w.draft); }}>
          <label className="sq-label" htmlFor="sq-cmd">you@skillquest:~$</label>
          <input id="sq-cmd" ref={input} value={w.draft} onChange={ev => d.set.draft(ev.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Command" placeholder="type a command" />
          <button type="button" className="sq-btn" data-kind="quiet" data-show onClick={d.set.show} disabled={w.shown} title="Typing it in afterwards is practice only: no XP">Show answer</button>
          <button type="button" className="sq-btn" data-kind="quiet" onClick={d.set.skip} title="Counted as a miss, and noted in the journal">Skip</button>
        </form>
      )}
    </div>
  );
}

function SqlBody({ r, d }: { r: SetRun; d: Drills }) {
  const e = r.entries[r.i]!, ex = e.ex as Extract<typeof e.ex, { kind: 'sql' }>, t = ex.t, w = r.w;
  const [tables, setTables] = useState(false);   // the Reference, open
  useEffect(() => { setTables(false); }, [w.out]);   // a run shows its result: the Reference closes
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (!w.settled) box.current?.focus({ preventScroll: true }); }, [r.i, w.settled]);
  return (
    <div className="sq-dr-console">
      <div className="sq-zone sq-dr-task">
        <span className="sq-label sq-kicker">{r.set === 'mix' ? `Question ${r.i + 1} of ${r.entries.length}` : `Challenge ${r.i + 1} of ${r.entries.length}`} · L{t[0]}</span>
        <p className="sq-question m-0">{t[1]}</p>
      </div>
      {!w.settled && (
        <div className="sq-dr-sqlin">
          <label className="sr-only" htmlFor="sq-sql">Your query</label>
          <textarea id="sq-sql" ref={box} rows={3} value={w.draft} spellCheck={false} placeholder="SELECT …   (Ctrl+Enter runs it)"
            onChange={ev => d.set.draft(ev.target.value)} onKeyDown={ev => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); d.set.query(w.draft); } }} />
          <div className="sq-dr-row">
            <span className="flex-1" />
            <button type="button" className="sq-btn" data-kind="quiet" data-show onClick={() => { setTables(false); d.set.show(); }} disabled={w.shown} title="Typing it in afterwards is practice only: no XP">Show answer</button>
            <button type="button" className="sq-btn" data-kind="quiet" onClick={d.set.skip} title="Counted as a miss, and noted in the journal">Skip</button>
          </div>
        </div>
      )}
      <div className="sq-dr-pane sq-dr-out" aria-live="polite">
        <Reference kind="sql" open={tables} onToggle={() => setTables(v => !v)} />
        {tables ? null : w.out ? (
          <>
            <p className="sq-verdict m-0" data-tone={w.out.tone}><span className="sq-mark" aria-hidden="true">{w.out.tone === 'ok' ? '✓' : w.out.tone === 'warn' ? '◐' : '✕'}</span><span>{w.out.text}</span></p>
            {w.out.note && <p className="sq-dsmall m-0">{w.out.note}{w.out.table ? ` · ${w.out.table.total} row${w.out.table.total === 1 ? '' : 's'}${w.out.table.total > w.out.table.rows.length ? ` (first ${w.out.table.rows.length} shown)` : ''}` : ''}</p>}
            {w.out.table && <Table cols={w.out.table.cols} rows={w.out.table.rows} />}
            {w.settled && r.set === 'mix' && <p className="sq-dsmall m-0">This one was: <b>{e.skill}</b></p>}
          </>
        ) : <p className="sq-dsmall m-0">Write a query against the help-desk database (tickets and users), then run it. Any correct query counts: it is graded by the rows it returns, not by how it is written.</p>}
      </div>
    </div>
  );
}

/* COMPLETION, reported as it happened (V4 3.3). Unaided: solved with no hint and no answer shown. Guided: solved after
   a hint. Missed: a wrong answer, a task left unsolved, or the answer shown and typed in (the engine counts that as not
   solved, and awards nothing). Skipped: Skip pressed. COLD SOLVE is a Terminal or SQL set where every task was solved
   unaided: one hint, shown answer or skip, or an ended set, rules it out. General Reference use does not count against
   it (only the task's own Hint does). The XP line is the run's own award events (drills.ts `awarded`). */
export function coldSolve(r: SetRun): boolean {
  return r.set !== 'mix' && r.results.length === r.entries.length && r.results.length > 0 && r.results.every(o => o === 'right');
}
function SetSummary({ r }: { r: SetRun }) {
  const n = { right: 0, assisted: 0, wrong: 0, skipped: 0 };
  for (const o of r.results) n[o === 'shown' ? 'wrong' : o]++;
  const consoleSet = r.set !== 'mix', cold = coldSolve(r), path = r.spec.set !== 'mix' && r.spec.path ? PATHS[r.spec.path] : null;
  const notCold = [r.results.length < r.entries.length && 'the set was ended early', n.assisted && `${n.assisted} solved with a hint`,
    n.wrong && `${n.wrong} missed or answer shown`, n.skipped && `${n.skipped} skipped`].filter(Boolean).join(', ');
  /* per skill, for a mixed set: how many right, and which of today's skills still need a right answer */
  const per = new Map<string, { skill: string; slot: number; right: number; n: number }>();
  r.entries.forEach((e, i) => { if (i >= r.results.length) return; const g = per.get(e.key) ?? { skill: e.skill, slot: e.slot, right: 0, n: 0 }; g.n++; const o = r.results[i]; if (o === 'right' || o === 'assisted') g.right++; per.set(e.key, g); });
  const missed = [...per.values()].filter(g => g.slot >= 0 && !g.right);
  return (
    <div className="grid gap-[.9em] content-center">
      <div className="sq-zone" data-align="center">
        <span className="sq-label sq-kicker">Debrief</span>
        <p className="sq-front m-0">{r.spec.set === 'mix' ? 'Mixed practice done' : `${n.right + n.assisted} of ${r.entries.length} solved`}</p>
        {cold && <p className="sq-stamp m-0" data-tone="ok" role="status"><span aria-hidden="true">❄</span> Cold Solve</p>}
      </div>
      <div className="sq-tally sq-m-stagger" data-n={consoleSet ? 4 : undefined}>
        <div data-tone="ok"><b>{n.right}</b><span className="sq-label">✓ {consoleSet ? 'unaided' : 'right'}</span></div>
        <div data-tone="warn"><b>{n.assisted}</b><span className="sq-label">◐ {consoleSet ? 'guided' : 'with a hint'}</span></div>
        <div data-tone="bad"><b>{n.wrong}</b><span className="sq-label">✕ missed</span></div>
        {consoleSet && <div><b>{n.skipped}</b><span className="sq-label">↷ skipped</span></div>}
      </div>
      <p className="sq-dsmall m-0 sq-tnum" data-xp={r.xp}>This run awarded <b>+{r.xp} XP</b>.{consoleSet ? (cold ? ' Every task solved with no hint, no answer shown and no skip.' : notCold ? ` No Cold Solve: ${notCold}.` : '') : ''}</p>
      {path && (
        <div className="sq-note sq-pathnote" data-path={r.spec.set !== 'mix' ? r.spec.path : undefined}>
          <span className="sq-label">{path.title} path · step 2 of 3 done</span>
          <span>You practiced <b>{path.skill}</b>: {path.practiced}.</span>
          {path.lab
            ? <span>Next: the WSL lab <b>{path.labTitle}</b> puts the same skill on a real Ubuntu system. The dock’s main button opens it.</span>
            : <><span>{path.bridge}</span><span>Next: the PBQ <b>{path.pbq}</b>. The dock’s main button starts it.</span></>}
        </div>
      )}
      {r.spec.set === 'mix' && (
        <>
          <ul className="sq-dr-list">{[...per.values()].map(g => <li key={g.skill}>{g.right ? '✓' : '✕'} {g.skill}: {g.right} of {g.n}{g.slot < 0 ? ' (older skill, mixed in)' : ''}</li>)}</ul>
          {missed.length > 0 && <p className="sq-dsmall m-0"><b>Not counted yet:</b> {missed.map(g => g.skill).join(', ')}. Get one of its exercises right without showing the answer.</p>}
          <p className="sq-dsmall m-0 sq-secondary">Mixed sets score lower than one-topic sets while you do them. That is expected: working out what each question needs is what makes it stick.</p>
        </>
      )}
    </div>
  );
}

/* ---------- a ticket ---------- */
function TicketBody({ r, d }: { r: TicketRun; d: Drills }) {
  const sc = SCEN[r.sc]!;
  if (r.done) {
    return (
      <div className="grid gap-[.9em] content-center">
        <div className="sq-zone" data-align="center"><span className="sq-label sq-kicker">Ticket closed</span><p className="sq-front m-0">{sc.title}</p>
          <p className="sq-stamp m-0" data-tone="ok" role="status"><span aria-hidden="true">✓</span> Case Closed</p></div>
        <div className="sq-dr-score"><Dial key={r.pct} value={r.pct / 100} tone={r.pct >= 90 ? 'ok' : undefined} burst label={`Practice score ${r.pct} of 100`}>{r.pct}%</Dial>
          <p className="m-0">{r.pct >= 90 ? 'Ticket handled like a pro. This is exactly the thinking interviewers listen for.' : r.pct >= 70 ? 'Solid work. Re-read the feedback on the steps where you lost points, then play it again.' : 'Good practice. Play it again tomorrow; the order of the choices changes each time.'}</p></div>
        <p className="sq-dsmall m-0">A practice score: your best is kept. Interview tip: retell this as a “how would you handle…” answer.{r.mission ? ' Today’s Apply step is done.' : ''}</p>
      </div>
    );
  }
  const step = sc.steps[r.step]!, top = Math.max(...step.c.map(c => c[1])), pts = r.pick !== null ? step.c[r.pick]![1] : 0;
  const best = step.c.find(c => c[1] === top);
  return (
    <div className="sq-ask">
      <div className="sq-zone">
        <span className="sq-label sq-kicker">Decision {r.step + 1} of {sc.steps.length} · {sc.role}</span>
        <Rich html={fromContent(step.s)} className="sq-question" />
      </div>
      <div className="sq-dr-answer">
        <div className="sq-opts sq-m-stagger" role="radiogroup" aria-label="What you would do">
          {r.order.map((k, n) => {
            const c = step.c[k]!;
            const st = r.pick === null ? 'idle' : k === r.pick ? (c[1] >= 8 ? 'right' : c[1] >= 4 ? 'mid' : 'wrong') : c[1] === top ? 'right' : 'rest';
            return <Opt key={k} n={n} html={c[0]} state={st} disabled={r.pick !== null} onPick={() => d.ticket.choose(k)} />;
          })}
        </div>
        {r.pick !== null && (
          <div className="sq-dr-feedback sq-m-rise">
            <p className="sq-verdict m-0" data-tone={pts >= 8 ? 'ok' : pts >= 4 ? 'warn' : 'bad'}><span className="sq-mark" aria-hidden="true">{pts >= 8 ? '✓' : pts >= 4 ? '◐' : '✕'}</span>+{pts} of {top}</p>
            <div className="sq-note"><Rich html={fromContent(step.c[r.pick]![2])} /></div>
            {pts < top && best && <p className="sq-dsmall m-0">Best move: {plain(fromContent(best[0]))}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- interview reps ---------- */
function IvBody({ r, d }: { r: IvRun; d: Drills }) {
  const q = IV[r.list[r.at] ?? 0]!, notes = r.notes;
  if (r.done) {
    const n = r.ratings, word = ['', 'Need work', 'Okay', 'Nailed it'];
    return (
      <div className="grid gap-[.9em] content-center">
        <div className="sq-zone" data-align="center"><span className="sq-label sq-kicker">Debrief</span><p className="sq-front m-0">{n.length} rep{n.length === 1 ? '' : 's'} done</p></div>
        <div className="sq-tally sq-m-stagger">
          {[3, 2, 1].map(k => <div key={k} data-tone={k === 3 ? 'ok' : k === 2 ? 'warn' : 'bad'}><b>{n.filter(x => x === k).length}</b><span className="sq-label">{k === 3 ? '✓' : k === 2 ? '◐' : '✕'} {word[k]}</span></div>)}
        </div>
        <p className="sq-dsmall m-0">Your own rating, best one kept per question. Say the next one out loud too: speaking it is the rep.</p>
      </div>
    );
  }
  if (!r.revealed) {
    return (
      <div className="sq-dr-iv">
        <div className="sq-zone">
          <span className="sq-label sq-kicker">{IV_CATS.find(c => c[0] === q.c)?.[1] ?? 'Interview'}{r.list.length > 1 ? ` · ${r.at + 1} of ${r.list.length}` : ''}</span>
          <p className="sq-front m-0">{q.q}</p>
          <p className="sq-dsmall m-0">◐ {q.tip}</p>
        </div>
        <div className="sq-ls-recall">
          <label className="sq-label" htmlFor="sq-ivnotes">Your answer, out loud · notes optional (saved on this device)</label>
          <textarea id="sq-ivnotes" value={notes} onChange={ev => d.iv.notes(ev.target.value)} placeholder="Key points, or the whole answer." />
        </div>
      </div>
    );
  }
  return (
    <div className="sq-dr-iv" data-face="back">
      <div className="sq-anchor" data-kind="prompt"><span className="sq-label">Question</span><span className="sq-anchor-text" title={q.q}>{q.q}</span></div>
      <div className="sq-answer" data-state="shown"><span className="sq-label">Model answer</span><span className="sq-dr-model">{q.model}</span>
        <span className="sq-dsmall">Anything in [brackets] is yours to fill with a real story. Never say something that did not happen.</span></div>
      <fieldset className="sq-dr-checks">
        <legend className="sq-label">Did you cover these?</legend>
        {q.points.map((p, k) => <label key={k}><input type="checkbox" checked={!!r.checked[k]} onChange={() => d.iv.check(k)} /> {p}</label>)}
      </fieldset>
      <div className="sq-opts" role="radiogroup" aria-label="How did it go?">
        {['Need work', 'Okay', 'Nailed it'].map((w, k) => {
          const st = r.rated === null ? 'idle' : r.rated === k + 1 ? (k === 2 ? 'right' : k === 1 ? 'mid' : 'wrong') : 'rest';
          return <Opt key={w} n={k} html={w} state={st} disabled={r.rated !== null} onPick={() => d.iv.rate(k + 1)} />;
        })}
      </div>
    </div>
  );
}

/* ---------- a practice exam ---------- */
/** the next flagged question after this one, wrapping round; null when no other question is flagged */
export function nextFlagged(r: ExamRun): number | null {
  const n = r.items.length;
  for (let k = 1; k < n; k++) { const j = (r.i + k) % n; if (r.items[j]!.flag) return j; }
  return null;
}
function ExamBody({ r, d }: { r: ExamRun; d: Drills }) {
  if (r.report) return null;   // the report is a wide card of its own (ExamReport)
  const it = r.items[r.i]!, q = it.d, blank = r.items.filter(x => x.pick === null).length;
  const nextFlag = nextFlagged(r);
  return (
    <div className="sq-ask">
      <div className="sq-zone">
        <span className="sq-label sq-kicker">Question {r.i + 1} of {r.items.length} · no feedback until you submit</span>
        <Rich html={fromContent(q[2])} className="sq-question" />
      </div>
      <div className="sq-dr-answer">
        <div className="sq-opts" role="radiogroup" aria-label="Answer options">
          {it.order.filter(k => q[3][k] !== undefined).map((k, n) => <Opt key={k} n={n} html={q[3][k]!} state={it.pick === k ? 'picked' : 'idle'} disabled={false} onPick={() => d.exam.pick(k)} />)}
        </div>
        {it.flag && <p className="sq-dsmall m-0" data-tone="warn">⚑ Flagged as unsure: it counts as a guess in the skill’s practice score.</p>}
        {nextFlag !== null && <button className="sq-btn sq-nextflag" data-kind="quiet" data-key="n" onClick={() => d.exam.go(nextFlag)} title="Jump to the next flagged question (N)">⚑ Next flagged: {nextFlag + 1} <kbd>N</kbd></button>}
        {r.confirm && <p className="sq-verdict m-0" data-tone="warn" role="alert"><span className="sq-mark" aria-hidden="true">◐</span>{blank} question{blank === 1 ? ' is' : 's are'} unanswered. Submit anyway?</p>}
      </div>
    </div>
  );
}
function ExamReport({ r, d }: { r: ExamRun; d: Drills }) {
  const rep = r.report!;
  const [menu, setMenu] = useListMenu('exam-report');
  return (
    <div className="sq-wb" data-menu={menu ? 'open' : 'closed'}>
      <ListTab open={menu} onToggle={setMenu} controls="sq-exam-summary" noun="results summary" word="Summary" />
      <div className="sq-wb-list" id="sq-exam-summary">
        <div className="sq-wb-head">
          <div className="sq-zone"><span className="sq-label">Partial practice results</span>
            <h2 className="sq-wb-title">{rep.right} / {rep.n} on what this practice covers</h2>
            <span className="sq-dsmall">Time used: {Math.floor(rep.used / 60)} min {rep.used % 60} s of {Math.round(r.secs / 60)} min</span></div>
          <Dial key={rep.pct} value={rep.pct / 100} tone={rep.pct >= 85 ? 'ok' : undefined} burst label={`Practice score ${rep.pct} of 100 on the covered domains. Not a CompTIA score.`}>{rep.pct}%</Dial>
        </div>
        <p className="sq-wb-goal">{rep.pct >= 85 ? 'Strong on what was tested.' : rep.pct >= 75 ? 'Good on what was tested. Drill your weakest domain.' : 'Keep building. Read the lessons for your weakest domain and drill it before the next attempt.'} This measures only the covered domains, with questions you may have seen before, and no performance-based questions. It does not predict a CompTIA score.</p>
        <p className="sq-dsmall m-0">{plain(fromContent(d.coverage(r.cert)))}</p>
        <div className="sq-rows" role="list" aria-label="By domain">
          {r.cert.domains.map(dm => { const b = rep.byDom[dm.n];
            return (
              <div key={dm.n} role="listitem" className="sq-jp-item sq-jp-dom" data-open={!!b}>
                <span className="sq-jp-name"><b>{dm.n}. {dm.name}</b><span>{dm.w}% of the real exam{b ? '' : ' · unmeasured: no questions yet'}</span></span>
                <span className="sq-jp-pct">{b ? `${b.r}/${b.t}` : '—'}</span>
              </div>
            ); })}
        </div>
      </div>
      <div className="sq-wb-lab">
        <span className="sq-label">Every answer · misses are in the mistake journal</span>
        <ol className="sq-dr-review">
          {r.items.map((it, j) => { const ok = it.pick === it.d[4];
            return (
              <li key={j} data-ok={ok}>
                <span className="sq-mark" aria-hidden="true">{ok ? '✓' : '✕'}</span>
                <div><b>{j + 1}. {plain(fromContent(it.d[2].replace(/<table[\s\S]*?<\/table>/g, ' [table] ')))}{it.flag ? ' ⚑' : ''}</b>
                  <span>You: {it.pick === null ? '(no answer)' : plain(fromContent(it.d[3][it.pick] ?? ''))}</span>
                  {!ok && <span>Right: {plain(fromContent(it.d[3][it.d[4]] ?? ''))}</span>}
                  <span className="sr-only">{ok ? 'Right.' : 'Wrong.'}</span></div>
              </li>
            ); })}
        </ol>
      </div>
    </div>
  );
}

/* ---------- a PBQ ---------- */
function PbqBody({ r, d }: { r: PbqRun; d: Drills }) {
  if (r.done) {
    const pct = Math.round(r.res.reduce((a, b) => a + b, 0) / Math.max(1, r.res.length) * 100);
    return (
      <div className="sq-dr-pbq sq-dr-pane" data-done>
        <div className="sq-dr-score"><Dial key={pct} value={pct / 100} tone={pct === 100 ? 'ok' : undefined} burst label={`Practice score ${pct} of 100`}>{pct}%</Dial>
          <p className="m-0"><b>Station status.</b> {pct}% of items right across {r.res.length} tasks: a practice score, not an exam score.</p></div>
        <ul className="sq-dr-list">
          {r.list.map((t, i) => { const v = r.res[i] ?? 0, sys = PBQ_STATION[t.title]?.[0] ?? t.title;
            return <li key={i}>{v === 1 ? '✓' : v >= 0.5 ? '◐' : '✕'} {sys} ({t.title}): {Math.round(v * 100)}%{v === 1 ? ', online' : v >= 0.5 ? ', partly restored' : ', offline'}</li>; })}
        </ul>
        {r.path ? (
          <div className="sq-note sq-pathnote" data-path={r.path}>
            <span className="sq-label">{PATHS[r.path].title} path · step 3 of 3 done</span>
            <span>You practiced the first moves after a leaked cloud key: contain, investigate, clean up, prevent.</span>
            <span>Review: a policy question you missed is in Review’s mistake journal; it clears after right answers on two different days. The dock’s main button opens Review.</span>
          </div>
        ) : <p className="sq-dsmall m-0">On the real exam PBQs come first and take longer: many people flag them and come back after the multiple-choice questions.</p>}
      </div>
    );
  }
  const t = r.list[r.i]!, sys = PBQ_STATION[t.title], a = r.after;
  const field = (k: number) => {
    const f = t.fields[k]!, id = `sq-pbq-${r.i}-${k}`, v = r.vals[k] ?? '';
    return f.num
      ? <input id={id} type="text" inputMode="decimal" autoComplete="off" spellCheck={false} value={v} disabled={!!a} onChange={e => d.pbq.value(k, e.target.value)} aria-label={f.label} />
      : <select id={id} value={v} disabled={!!a} onChange={e => d.pbq.value(k, e.target.value)} aria-label={f.label}><option value="">Choose…</option>{f.options?.map(o => <option key={o}>{o}</option>)}</select>;
  };
  const rules = t.rows ? [...Array(t.rows).keys()].map(n => n + 1) : [];
  return (
    <div className="sq-dr-pbq">
      <div className="sq-dr-pane">
        <p className="sq-verdict m-0" data-tone={a ? (a.frac === 1 ? 'ok' : 'bad') : 'warn'}><span className="sq-mark" aria-hidden="true">{a ? (a.frac === 1 ? '✓' : '✕') : '◐'}</span>
          {sys ? `${sys[0]} ${a ? (a.revealed ? 'answer shown' : a.frac === 1 ? 'back online' : a.frac >= 0.5 ? 'partly restored' : 'still offline') : 'offline'} · ${sys[2]}` : t.title}</p>
        <p className="sq-wb-goal"><b>What you’re practicing:</b> <Rich html={fromContent(t.goal)} className="inline" /></p>
        <Rich html={fromContent(t.html)} className="sq-dr-situation" />
      </div>
      <div className="sq-dr-pane">
        <div className="sq-note"><span className="sq-label">Your task</span><Rich html={fromContent(t.task)} /></div>
        {t.rows ? rules.map(n => (
          <fieldset key={n} className="sq-dr-rule"><legend className="sq-label">Rule {n}</legend>
            {t.fields.map((f, k) => (f.rule === n ? <label key={k} htmlFor={`sq-pbq-${r.i}-${k}`}><span>{f.part === 'act' ? 'Action' : f.part === 'src' ? 'Source' : f.part === 'dst' ? 'Destination' : 'Port'}</span>{field(k)}</label> : null))}
          </fieldset>
        )) : (
          <div className="sq-dr-fields">{t.fields.map((f, k) => <label key={k} htmlFor={`sq-pbq-${r.i}-${k}`}><span>{f.label}</span>{field(k)}</label>)}</div>
        )}
        {r.confirm && <p className="sq-verdict m-0" data-tone="warn" role="alert"><span className="sq-mark" aria-hidden="true">◐</span>Some items are still empty. Check anyway?</p>}
        {a && (
          <div className="sq-dr-feedback sq-m-rise" aria-live="polite">
            <p className="sq-verdict m-0" data-tone={a.revealed ? 'warn' : a.frac === 1 ? 'ok' : 'bad'}><span className="sq-mark" aria-hidden="true">{a.revealed ? '◐' : a.frac === 1 ? '✓' : '✕'}</span>
              {a.revealed ? 'Answer shown (no credit).' : `${a.parts.filter(p => p.ok).length} of ${a.parts.length} right.`}</p>
            <ul className="sq-dr-list">{a.parts.map((p, i) => <li key={i} data-ok={p.ok}>{p.text}</li>)}</ul>
            {a.model && <p className="sq-dsmall m-0">{a.model}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- the card ---------- */
interface Card { size: 'focal' | 'wide'; mode: ModeId; says: string; crumbs: string[]; pills: ReactNode; body: ReactNode; fit: boolean; key: string; enter: Enter | null; view?: string }
function cardFor(r: Run, d: Drills, now: number): Card {
  if (r.kind === 'set') {
    const e = r.entries[r.i], kind = r.done || !e ? 'done' : e.ex.kind;
    const pills = <span className="sq-pill">{r.done ? '✓' : ''}<span className="sq-pillword">{r.set === 'mix' ? 'item' : 'task'}</span><b>{Math.min(r.i + 1, r.entries.length)}/{r.entries.length}</b></span>;
    const crumbs = [SCREENS.find(x => x.id === r.home)?.label ?? '', r.title];
    if (kind === 'done') return { size: 'focal', mode: r.set === 'mix' ? 'choice' : r.set, says: 'Summary', crumbs: [...crumbs, 'Summary'], pills, body: <SetSummary r={r} />, fit: true, key: 'done', enter: 'rise' };
    const key = `${r.i}`, enter: Enter | null = r.i === 0 ? null : 'next';
    if (kind === 'quiz') return { size: 'focal', mode: 'choice', says: 'Multiple choice: pick one option', crumbs, pills, body: <QuizBody r={r} d={d} />, fit: true, key, enter };
    if (kind === 'term') return { size: 'wide', mode: 'term', says: 'Terminal: type the Linux command and press Enter', crumbs, pills, body: <TermBody key={r.i} r={r} d={d} />, fit: false, key, enter };
    return { size: 'wide', mode: 'sql', says: 'SQL: write the query and run it', crumbs, pills, body: <SqlBody key={r.i} r={r} d={d} />, fit: false, key, enter };
  }
  if (r.kind === 'ticket') {
    const sc = SCEN[r.sc]!;
    return { size: 'focal', mode: 'ticket', says: 'Ticket: pick what you would actually do', crumbs: [r.mission ? 'Apply' : 'Job prep', sc.title],
      pills: <span className="sq-pill"><span className="sq-pillword">points</span><b>{r.score}</b></span>, body: <TicketBody r={r} d={d} />, fit: true, key: `${r.sc}:${r.step}:${r.done}`, enter: r.done ? 'rise' : r.step ? 'next' : null };
  }
  if (r.kind === 'iv') {
    const left = r.timer === null ? null : Math.ceil((r.timer - now) / 1000);
    return { size: 'focal', mode: 'iv', says: 'Interview: answer out loud, then compare', crumbs: [r.mission ? 'Apply' : 'Job prep', r.title],
      pills: <>{left !== null && <span className="sq-pill" data-tone={left <= 15 ? 'warn' : undefined} role="timer" aria-label={`${Math.max(0, left)} seconds left`}>{left <= 15 ? '◐' : '⏱'} <b>{left > 0 ? clock(left) : 'Time!'}</b></span>}
        <span className="sq-pill" data-priority="2"><b>{Math.min(r.at + 1, r.list.length)}/{r.list.length}</b></span></>,
      body: <IvBody r={r} d={d} />, fit: true, key: `${r.at}:${r.revealed}:${r.done}`, enter: r.done ? 'rise' : r.revealed ? 'flip' : r.at ? 'next' : null };
  }
  if (r.kind === 'exam') {
    if (r.report) return { size: 'wide', mode: 'exam', says: 'Exam results', crumbs: ['Job prep', r.cert.code, 'Results'], view: r.review ? 'lab' : 'list',
      pills: <span className="sq-pill" data-tone={r.report.pct >= 85 ? 'ok' : undefined}><b>{r.report.pct}%</b></span>, body: <ExamReport r={r} d={d} />, fit: false, key: 'report', enter: 'rise' };
    const left = examLeft(r.start, r.secs, now), flagged = r.items.filter(x => x.flag).length;
    return { size: 'focal', mode: 'exam', says: 'Practice exam: pick one option, no feedback until you submit', crumbs: ['Job prep', r.cert.code],
      /* the flagged count stays on every screen size (it is what you come back to before submitting); pace is
         60 s a question, the content's "up to 90 questions in 90 minutes" (src/exam.js) */
      pills: <>{flagged > 0 && <span className="sq-pill" data-tone="warn" aria-label={`${flagged} flagged`}>⚑ <b>{flagged}</b></span>}
        <span className="sq-pill" data-tone={left <= 60 ? 'warn' : undefined} role="timer" aria-label={`${Math.max(0, left)} seconds left. ${paceText(r, now)}`}>{left <= 60 ? '◐' : '⏱'} <b>{clock(left)}</b><span className="sq-pillword sq-pace"> {paceText(r, now)}</span></span></>,
      body: <ExamBody r={r} d={d} />, fit: true, key: `${r.i}`, enter: null };
  }
  const t = r.list[r.i];
  return { size: 'wide', mode: 'pbq', says: 'Performance-based task: fill in every item, then check', crumbs: ['Job prep', 'PBQ', r.done ? 'Results' : t?.title ?? ''],
    pills: <>{!r.done && t && <span className="sq-pill" data-priority="2">SY0-801 <b>{t.obj.join(', ')}</b></span>}<span className="sq-pill"><span className="sq-pillword">task</span><b>{Math.min(r.i + 1, r.list.length)}/{r.list.length}</b></span></>,
    body: <PbqBody r={r} d={d} />, fit: false, key: `${r.i}:${r.done}`, enter: r.done ? 'rise' : r.i ? 'next' : null };
}

/** a clock that ticks once a second while a run has one (an exam, or an interview timer); nothing else re-renders */
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!on) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [on]);
  return now;
}

export function DrillStage({ drills: d }: { drills: Drills }) {
  const r = d.run!;
  const { prefs } = useTheme();
  const ticking = (r.kind === 'exam' && !r.report) || (r.kind === 'iv' && r.timer !== null);
  const now = useNow(ticking);
  const c = cardFor(r, d, now);
  const frame = useRef<HTMLElement>(null);
  useEnter(frame, `${r.kind}:${c.key}`, c.enter);
  const { ref, density } = useFit<HTMLDivElement>(`${r.kind}:${c.key}:${JSON.stringify(r.kind === 'set' ? [r.w.answered, r.w.picked] : r.kind === 'ticket' ? r.pick : r.kind === 'iv' ? [r.rated, r.checked.length] : r.kind === 'exam' ? [r.confirm, r.items[r.i]?.flag] : 0)}:${prefs.textSize}`);
  return (
    <section ref={frame} className="sq-frame sq-panel sq-drill" data-size={c.size === 'wide' ? 'wide' : undefined} data-view={c.view} data-enter="rise" data-run={r.kind} aria-label={MODE[c.mode].label}>
      <header className="sq-framehead">
        <Mode id={c.mode} says={c.says} />
        {c.view && <button className="sq-btn sq-wb-back" data-kind="quiet" onClick={d.exam.review}>‹ Results</button>}
        <Crumbs items={c.crumbs} />
        {c.pills}
      </header>
      {c.fit
        ? <div ref={ref} className="sq-fit" data-density={density} data-side="quiz" aria-live="polite">{c.body}</div>
        : <div className="sq-dr-body" aria-live="polite">{c.body}</div>}
    </section>
  );
}

/* ---------- the dock: progress, then [quiet] | [secondary] [main], the same three slots for every run ---------- */
interface Slot { label: ReactNode; aria?: string; on?: () => void; disabled?: boolean; dataKey?: string; pressed?: boolean; title?: string }
const kbd = (k: string) => <kbd>{k}</kbd>;
function slotsFor(r: Run, d: Drills, a: DrillActions): { segs: string[]; at: number; exit?: Slot; quiet: Slot; second: Slot; main: Slot; jump?: (i: number) => void } {
  const end: Slot = { label: '✕ End', on: d.end, title: 'Leave this run. What you did is kept. (Esc)', dataKey: 'escape' };
  if (r.kind === 'set') {
    const segs = r.entries.map((_, i) => (i < r.results.length ? SEG[r.results[i]!] : i === r.i && !r.done ? 'now' : 'todo'));
    if (r.done) {
      /* a learning path's step hands over to the next one (V4 3.1): the main button opens the matching lab */
      const path = r.spec.set !== 'mix' && r.spec.path ? PATHS[r.spec.path] : null;
      if (path?.pbq) { const pbq = path.pbq, id = r.spec.set !== 'mix' ? r.spec.path : undefined;
        return { segs, at: r.results.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Another set', on: d.set.again },
          main: { label: <>Next: the PBQ {kbd('Enter')}</>, aria: `Next: the PBQ ${pbq}`, on: () => { if (d.start.pbqNamed(pbq, id)) a.onPbq?.(); }, dataKey: 'enter', title: `Start the PBQ "${pbq}"` } }; }
      if (path?.lab && a.onLab) return { segs, at: r.results.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Another set', on: d.set.again },
        main: { label: <>Next: the lab {kbd('Enter')}</>, aria: `Next: open the lab ${path.labTitle}`, on: () => { d.end(); a.onLab?.(path.lab!); }, dataKey: 'enter', title: `Open the WSL lab "${path.labTitle}" in Hands-on` } };
      const again = r.spec.set !== 'mix' || r.entries.some((e, i) => e.slot >= 0 && r.results[i] !== 'right' && r.results[i] !== 'assisted');
      return { segs, at: r.results.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Done', on: d.end, disabled: !again },
        main: again ? { label: <>{r.spec.set === 'mix' ? 'Another mixed set' : 'Another set'} {kbd('Enter')}</>, on: d.set.again, dataKey: 'enter' } : { label: <>Done {kbd('Enter')}</>, on: d.end, dataKey: 'enter' } };
    }
    const ex = r.entries[r.i]!.ex, w = r.w, last = r.i + 1 >= r.entries.length;
    const next: Slot = { label: <>{last ? 'See results' : 'Next'} {kbd('Enter')}</>, on: d.set.next, dataKey: 'enter' };
    if (ex.kind === 'quiz') {
      const hint: Slot = { label: <>Hint {kbd('H')}</>, disabled: true, title: 'Questions have no hint: pick, then read why.' };
      if (!w.answered) return { segs, at: r.i, quiet: end, second: hint, main: { label: <>Answer {kbd('Enter')}</>, on: d.set.answer, disabled: w.picked === null, dataKey: 'enter' } };
      if (w.ok && ex.sid) return { segs, at: r.i, quiet: end, second: { label: 'I guessed', on: () => d.set.sure(false), title: 'A guess barely raises the practice score' },
        main: { label: <>{last ? 'Finish' : 'Next'} · I was sure {kbd('Enter')}</>, on: () => d.set.sure(true), dataKey: 'enter' } };
      return { segs, at: r.i, quiet: end, second: hint, main: next };
    }
    if (w.settled) return { segs, at: r.i, quiet: end, second: { label: <>Hint {kbd('H')}</>, disabled: true }, main: next };
    /* the quiet slot is ✕ End here too: a console set must be leavable mid-task (Show answer sits beside Skip in the card) */
    return { segs, at: r.i, quiet: end,
      second: { label: <>Hint {kbd('H')}</>, on: d.set.hint, disabled: w.hinted, dataKey: 'h' },
      main: { label: <>Run {kbd(ex.kind === 'sql' ? 'Ctrl+Enter' : 'Enter')}</>, on: () => (ex.kind === 'term' ? d.set.command(w.draft) : d.set.query(w.draft)), disabled: !w.draft.trim() } };   // Enter in the input runs it already
  }
  if (r.kind === 'ticket') {
    const sc = SCEN[r.sc]!, segs = sc.steps.map((_, i) => (i < r.marks.length ? (r.marks[i]! >= 8 ? 'right' : r.marks[i]! >= 4 ? 'assisted' : 'wrong') : i === r.step && !r.done ? 'now' : 'todo'));
    if (r.done) return { segs, at: sc.steps.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Play again', on: () => d.ticket.again(r.sc) },
      main: r.mission ? { label: <>Done {kbd('Enter')}</>, on: d.end, dataKey: 'enter' } : { label: <>Next scenario {kbd('Enter')}</>, on: () => d.ticket.again((r.sc + 1) % SCEN.length), dataKey: 'enter' } };
    return { segs, at: r.step, quiet: end, second: { label: 'Play again', disabled: true },
      main: { label: <>{r.step + 1 < sc.steps.length ? 'Next decision' : 'See result'} {kbd('Enter')}</>, on: d.ticket.next, disabled: r.pick === null, dataKey: 'enter' } };
  }
  if (r.kind === 'iv') {
    const segs = r.list.map((_, i) => (i < r.ratings.length ? (r.ratings[i]! >= 3 ? 'right' : r.ratings[i]! >= 2 ? 'assisted' : 'wrong') : i === r.at && !r.done ? 'now' : 'todo'));
    if (r.done) return { segs, at: r.list.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Again', on: () => d.ivAgain() }, main: { label: <>Done {kbd('Enter')}</>, on: d.end, dataKey: 'enter' } };
    const last = r.at + 1 >= r.list.length;
    if (!r.revealed) return { segs, at: r.at, quiet: { label: `⏱ ${IV_SECS}s`, on: d.iv.timer, pressed: r.timer !== null, title: 'A 90-second timer, as in a real interview' },
      second: { label: last ? 'Skip' : 'Skip ›', on: d.iv.next, disabled: last && r.list.length === 1, title: 'Not rated: nothing is recorded' },
      main: { label: <>Reveal answer {kbd('Enter')}</>, on: d.iv.reveal, dataKey: 'enter' } };
    return { segs, at: r.at, quiet: end, second: { label: 'Skip ›', on: d.iv.next, disabled: r.rated !== null || last },
      main: { label: <>{r.rated === null ? 'Rate it: 1 to 3' : last ? 'Finish' : 'Next question'} {r.rated === null ? null : kbd('Enter')}</>, on: d.iv.next, disabled: r.rated === null, dataKey: 'enter' } };
  }
  if (r.kind === 'exam') {
    const segs = r.items.map((x, i) => (r.report ? (x.pick === x.d[4] ? 'right' : 'wrong') : i === r.i ? 'now' : x.flag ? 'assisted' : x.pick !== null ? 'seen' : 'todo'));
    if (r.report) return { segs, at: r.items.length, quiet: { label: '✕ Close', on: d.end }, second: { label: r.review ? 'Results' : 'Every answer', on: d.exam.review, pressed: r.review },
      main: r.report.weakTrack ? { label: <>Drill weakest {kbd('Enter')}</>, on: () => { const t = r.report?.weakTrack; d.end(); if (t) a.onStudy(t); }, dataKey: 'enter', title: 'A Study session on the track of your weakest domain' }
        : { label: <>Done {kbd('Enter')}</>, on: d.end, dataKey: 'enter' } };
    const last = r.i + 1 >= r.items.length, blank = r.items.filter(x => x.pick === null).length;
    const exit: Slot = { label: r.quitAsk ? <>✕<span className="sq-endword"> End, discard?</span></> : <>✕<span className="sq-endword"> End</span></>, aria: r.quitAsk ? 'End the exam and discard it' : 'End the exam', on: d.exam.quit, dataKey: 'escape', pressed: r.quitAsk,
      title: r.quitAsk ? 'Press again (or Esc) to end. Nothing from this exam is recorded.' : 'End this exam (Esc). Asks first once you have answered anything.' };
    return { segs, at: r.i, exit, jump: (i: number) => d.exam.go(i), quiet: { label: '⚑ Flag', on: d.exam.flag, pressed: !!r.items[r.i]?.flag, title: 'Unsure: it counts as a guess in the practice score' },
      second: { label: '‹ Prev', on: () => d.exam.go(r.i - 1), disabled: r.i === 0 },
      main: last || r.confirm ? { label: <>{r.confirm ? 'Submit anyway' : `Submit${blank ? ` (${blank} blank)` : ''}`} {kbd('Enter')}</>, on: () => d.exam.submit(), dataKey: 'enter' }
        : { label: <>Next › {kbd('Enter')}</>, on: () => d.exam.go(r.i + 1), dataKey: 'enter' } };
  }
  const segs = r.list.map((_, i) => (i < r.res.length ? (r.res[i]! === 1 ? 'right' : r.res[i]! >= 0.5 ? 'assisted' : 'wrong') : i === r.i && !r.done ? 'now' : 'todo'));
  if (r.done && r.path) return { segs, at: r.list.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Done', on: d.end }, main: { label: <>Next: Review {kbd('Enter')}</>, on: () => { d.end(); a.onReview?.(); }, dataKey: 'enter' } };
  if (r.done) return { segs, at: r.list.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Done', on: d.end }, main: { label: <>Another round {kbd('Enter')}</>, on: d.start.pbq, dataKey: 'enter' } };
  return { segs, at: r.i, quiet: { label: 'Show answer', on: () => d.pbq.check(true), disabled: !!r.after, title: 'No credit for this task' }, second: { label: '✕ End round', on: d.end },
    main: r.after ? { label: <>{r.i + 1 < r.list.length ? 'Next task' : 'See results'} {kbd('Enter')}</>, on: d.pbq.next, dataKey: 'enter' }
      : { label: <>{r.confirm ? 'Check anyway' : 'Check'} {kbd('Enter')}</>, on: () => d.pbq.check(), dataKey: 'enter' } };
}

export interface DrillActions { onStudy: (trackId: string) => void; onLab?: (labId: string) => void; onPbq?: () => void; onReview?: () => void }
export function DrillDock({ drills: d, actions }: { drills: Drills; actions: DrillActions }) {
  const r = d.run!, s = slotsFor(r, d, actions);
  const [grid, setGrid] = useState(false);
  const jump = s.jump;
  /* a combo (3+ right in a row) shimmers the strip's leading edge; never in an exam, which gives no feedback until you submit */
  const combo = r.kind === 'exam' ? 0 : trailingRight(s.segs);
  const hot = useMilestones('drill-combo', { combo: combo >= 3 ? combo : 0 }).has('combo');
  useEffect(() => { if (!jump) setGrid(false); }, [jump]);
  /* R-12: the grid opens with focus on the current question, so Tab, Enter and Esc work in it at once */
  const countBtn = useRef<HTMLButtonElement>(null), gridRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (grid) gridRef.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus(); }, [grid]);
  /* G toggles the grid, Esc closes it before it ever reaches ✕ End (App.tsx leaves both keys to this dock while it is open) */
  useEffect(() => {
    if (!jump) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable]')) return;
      /* R-12: a held G toggles once (repeats are ignored); closing from the keyboard returns focus to the count button */
      if (e.key.toLowerCase() === 'g') { e.preventDefault(); if (!e.repeat) { if (grid) countBtn.current?.focus(); setGrid(g => !g); } }
      else if (e.key === 'Escape' && grid) { e.preventDefault(); e.stopImmediatePropagation(); setGrid(false); countBtn.current?.focus(); }
    };
    /* a tap or click anywhere outside the grid (and its count button) closes it */
    const onDown = (e: PointerEvent) => { if (grid && !(e.target as HTMLElement | null)?.closest('.sq-jumpgrid, .sq-countbtn')) setGrid(false); };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown, true);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onDown, true); };
  }, [jump, grid]);
  const btn = (x: Slot, kind?: 'quiet' | 'primary') => (
    <button className="sq-btn" data-kind={kind} data-key={x.dataKey} disabled={x.disabled || !x.on} onClick={x.on} aria-pressed={x.pressed} aria-label={x.aria} title={x.title}>{x.label}</button>
  );
  const exam = r.kind === 'exam' && !r.report ? r : null;
  return (
    <footer className="sq-dock sq-panel">
      {grid && exam && jump && (
        <div ref={gridRef} className="sq-jumpgrid sq-m-rise" role="dialog" aria-label="Jump to a question">
          <div className="sq-jumpgrid-head"><span className="sq-label">Jump to</span>
            <span className="sq-jumpgrid-key"><i data-state="seen" />answered <i data-state="assisted" />flagged <i data-state="todo" />blank <i data-state="now" />here</span></div>
          <div className="sq-jumpgrid-cells">
            {exam.items.map((x, i) => {
              const st = i === exam.i ? 'now' : x.flag ? 'assisted' : x.pick !== null ? 'seen' : 'todo';
              return <button key={i} type="button" data-state={st} aria-current={i === exam.i ? 'true' : undefined}
                aria-label={`Question ${i + 1}: ${x.flag ? 'flagged' : x.pick !== null ? 'answered' : 'blank'}`}
                onClick={() => { jump(i); setGrid(false); countBtn.current?.focus(); }}>{x.flag ? '⚑' : ''}{i + 1}</button>;
            })}
          </div>
        </div>
      )}
      <div className="sq-dockrow">
        <div className="sq-progress" role={exam ? "group" : "img"} aria-label={`${Math.min(s.at, s.segs.length)} of ${s.segs.length} done`}>
          {exam
            ? <button ref={countBtn} type="button" className="sq-countbtn" aria-expanded={grid} aria-label={`Question grid, question ${Math.min(s.at + 1, s.segs.length)} of ${s.segs.length}`} onClick={() => setGrid(g => !g)} title="Question grid (G)"><span className="sq-count"><b>{pad(Math.min(s.at + 1, s.segs.length))}</b>/{pad(s.segs.length)}</span><span aria-hidden="true"> ▴</span></button>
            : <span className="sq-count"><b>{pad(Math.min(s.at + (s.at < s.segs.length ? 1 : 0), s.segs.length))}</b>/{pad(s.segs.length)}</span>}
          {/* in an exam each segment is a jump target (mouse; the keyboard has Prev/Next, N for the next flagged, G for the grid) */}
          <div className="sq-segs" data-jump={s.jump ? '' : undefined} data-combo={hot || undefined}>{s.segs.slice(0, s.jump ? 90 : 60).map((st, i) => <i key={i} data-state={st}
            onClick={s.jump ? () => s.jump!(i) : undefined} title={s.jump ? `Question ${i + 1}` : undefined} />)}</div>
        </div>
        <div className="sq-actions" data-slots={s.exit ? 4 : undefined}>
          {s.exit && btn(s.exit, 'quiet')}{btn(s.quiet, 'quiet')}{btn(s.second)}{btn(s.main, 'primary')}
        </div>
      </div>
    </footer>
  );
}

/** the telemetry strip while a run is going */
export function drillStats(r: Run): { label: string; value: string; tone?: 'ok' | 'bad'; priority?: 2 }[] {
  if (r.kind === 'set') {
    const right = r.results.filter(o => o === 'right' || o === 'assisted').length, wrong = r.results.length - right;
    return [{ label: r.spec.set === 'skill' ? 'Practice' : r.set === 'mix' ? 'Mixed' : r.set === 'term' ? 'Terminal' : 'SQL', value: `${Math.min(r.i + 1, r.entries.length)}/${r.entries.length}` },
      { label: 'Right', value: String(right), tone: 'ok' }, { label: 'Missed', value: String(wrong), tone: 'bad', priority: 2 }];
  }
  if (r.kind === 'ticket') return [{ label: 'Ticket', value: `${Math.min(r.step + 1, SCEN[r.sc]?.steps.length ?? 0)}/${SCEN[r.sc]?.steps.length ?? 0}` }, { label: 'Points', value: String(r.score), priority: 2 }];
  if (r.kind === 'iv') return [{ label: 'Interview', value: `${Math.min(r.at + 1, r.list.length)}/${r.list.length}` }, { label: 'Rated', value: String(r.ratings.length), priority: 2 }];
  if (r.kind === 'exam') return [{ label: r.cert.code, value: r.report ? `${r.report.pct}%` : `${r.items.filter(x => x.pick !== null).length}/${r.items.length} answered` }, { label: 'Flagged', value: String(r.items.filter(x => x.flag).length), priority: 2 }];
  return [{ label: 'PBQ', value: `${Math.min(r.i + 1, r.list.length)}/${r.list.length}` }, { label: 'Done', value: String(r.res.length), priority: 2 }];
}
