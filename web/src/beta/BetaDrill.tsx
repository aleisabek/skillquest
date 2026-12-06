/* BETA DRILLS (Dec 6): Beta's own runner for everything you DO rather than read or recall, so a study day never leaves
   Beta. The run, its rules and every record it writes are Stable's own (drill/drills.ts, useDrills): the same XP, the
   same practice scores, the same mistake journal and the same saved progress, so switching editions loses nothing.
   Only the card, the dock and the styles (beta.css, "BETA DRILLS") are Beta’s.
     set      Today's mixed practice, a lesson's six problems, a path's short set, a Terminal or SQL set
     ticket   one ticket scenario (Apply)          iv    interview reps (Apply, Job prep)
     exam     a timed practice exam (Job prep)     pbq   performance-based tasks (Job prep, exam focus)
   Typed text (commands, queries, notes, PBQ answers) is always rendered as text; only content HTML goes through Rich. */
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { fromContent, plain, type Html } from '../data/model';
import { DB, IV, PBQ_STATION, SCEN, type Cell } from '../engine/engine';
import { IV_CATS, IV_SECS, PATHS, type Drills, type ExamRun, type IvRun, type Outcome, type PbqRun, type Run, type SetRun, type TicketRun } from '../drill/drills';
import { examLeft, examPace } from '../drill/pace';
import { COMMANDS } from '../ref/reference';
import { pad } from '../shell/AppShell';
import { Rich } from '../study/StudyStage';

/** what a run can hand over to when it ends: a Study track, a lab, the PBQ (Job prep), Review */
export interface DrillActions { onStudy: (trackId: string) => void; onLab: (labId: string) => void; onPbq: () => void; onReview: () => void }

/* Practise from anywhere inside Beta (the Orbital Core's Practise buttons live deep in the Hands-on dock): a Terminal
   drill on one skill, opened on Hands-on. BetaApp provides it. */
export const PractiseCtx = createContext<((skill: string) => void) | null>(null);
export const usePractise = () => useContext(PractiseCtx);

const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${pad(Math.max(0, s) % 60)}`;
function paceText(r: ExamRun, now: number) {
  const p = examPace((now - r.start) / 1000, r.items.filter(x => x.pick !== null).length, r.items.length, r.secs);
  return p.state === 'on' ? 'on pace' : `${clock(p.secs)} ${p.state}`;
}
const MODE = {
  choice: 'Choice', term: 'Terminal', sql: 'SQL', ticket: 'Ticket', iv: 'Interview', exam: 'Exam', pbq: 'PBQ',
} as const;
type ModeId = keyof typeof MODE;
const MARK: Record<string, string> = { picked: '●', right: '✓', wrong: '✕', mid: '◐' };
const SPOKEN: Record<string, string> = { right: 'Right answer.', wrong: 'Your pick. Wrong.', mid: 'Your pick. Partly right.' };
const SEG: Record<Outcome, string> = { right: 'right', assisted: 'assisted', wrong: 'wrong', shown: 'wrong', skipped: 'wrong' };
const HOME: Record<string, string> = { today: 'Today', study: 'Study', handson: 'Hands-on', jobprep: 'Job prep', review: 'Review', guide: 'Guide' };

/** an answer option: keycap, text, status mark (Beta's .b-opt, as on Study) */
function Opt({ n, html, state, onPick, disabled }: { n: number; html: Html; state: string; onPick: () => void; disabled: boolean }) {
  return (
    <button className="b-opt" role="radio" aria-checked={state === 'picked'} aria-pressed={state === 'picked'} data-state={state} data-key={n + 1} disabled={disabled} onClick={onPick}>
      <i aria-hidden="true">{n + 1}</i>
      <span className="b-opt-text"><Rich html={html} /><span className="b-mark" aria-hidden="true">{MARK[state] ?? ''}</span></span>
      {SPOKEN[state] && <span className="b-sr">{SPOKEN[state]}</span>}
    </button>
  );
}

/** a result table (SQL), built from the cells as text: a column name or a value never reaches innerHTML */
function Table({ cols, rows, caption }: { cols: string[]; rows: Cell[][]; caption?: string }) {
  return (
    <div className="b-drtable">
      <table>
        {caption && <caption className="b-kicker">{caption}</caption>}
        <thead><tr>{cols.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} data-null={v === null || undefined}>{v === null ? 'NULL' : String(v)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/* ---------- a set: a question, a terminal task, an SQL challenge, or the debrief ---------- */
function QuizBody({ r, d }: { r: SetRun; d: Drills }) {
  const e = r.entries[r.i]!, ex = e.ex as Extract<typeof e.ex, { kind: 'quiz' }>, w = r.w, q = ex.q;
  const right = q.options.find(o => o.right), picked = w.picked !== null ? q.options[w.picked] : undefined;
  return (
    <div className="b-col">
      <span className="b-kicker" data-tone="signal">{r.set === 'mix' ? `Question ${r.i + 1} of ${r.entries.length}` : 'Question'}</span>
      <Rich html={q.prompt} className="b-q" />
      <div className="b-opts" role="radiogroup" aria-label="Answer options">
        {q.options.map((o, n) => {
          const st = !w.answered ? (n === w.picked ? 'picked' : 'idle') : o.right ? 'right' : n === w.picked ? 'wrong' : 'rest';
          return <Opt key={n} n={n} html={o.html} state={st} disabled={w.answered} onPick={() => d.set.pick(n)} />;
        })}
      </div>
      {w.answered && (
        <div className="b-col b-drfeed">
          <p className="b-verdict" data-tone={w.ok ? 'ok' : 'bad'}><span aria-hidden="true">{w.ok ? '✓' : '✕'}</span>{w.ok ? 'Correct.' : 'Not quite.'}</p>
          {!w.ok && picked?.why && <div className="b-note b-drnote" data-tone="bad"><span className="b-kicker">Why not that one</span><Rich html={picked.why} /></div>}
          {!w.ok && right && <div className="b-note b-drnote" data-tone="ok"><span className="b-kicker">Answer</span><Rich html={right.html} /></div>}
          <div className="b-note b-drnote"><span className="b-kicker">Explanation</span><Rich html={q.explain} /></div>
          {r.set === 'mix' && <p className="b-small">This one was: <b>{e.skill}</b></p>}
        </div>
      )}
    </div>
  );
}

/* REFERENCE: general material only (the command list, the database's tables, the clause order). It never names a
   task's answer, so opening it is not a hint and never rules out a Cold Solve (Stable's rule, drill/Drill.tsx). */
const SQL_CLAUSES: Cell[][] = [['SELECT', 'the columns (or * for all, COUNT(*), AVG(col)...)'], ['FROM', 'the table; JOIN other ON a.col = b.col'], ['WHERE', 'filters rows before grouping'],
  ['GROUP BY', 'one row per group'], ['HAVING', 'filters groups (after GROUP BY)'], ['ORDER BY', 'sorts: ASC or DESC'], ['LIMIT', 'keeps the first N rows']];
function Reference({ kind, open, onToggle }: { kind: 'term' | 'sql'; open: boolean; onToggle: () => void }) {
  return (
    <div className="b-drref" data-open={open || undefined}>
      <button type="button" className="b-btn" data-size="s" data-kind="quiet" aria-expanded={open} aria-controls={`b-ref-${kind}`} onClick={onToggle}
        title="General reference: no hint credit is used">{open ? '▾' : '▸'} Reference</button>
      {open && (
        <div id={`b-ref-${kind}`} className="b-col b-drrefbody" role="region" aria-label={kind === 'term' ? 'Command reference' : 'Database reference'}>
          <p className="b-small">General reference: it does not count as a hint. {kind === 'term' ? 'Commands are typed as in Ubuntu; any correct spelling counts.' : 'Text in quotes must match the data exactly, capital letters included. Any correct query counts: it is graded by the rows it returns.'}</p>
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

const TONE: Record<string, string | undefined> = { ok: 'ok', bad: 'bad', hint: 'hint', cmd: 'cmd', out: undefined };
function TermBody({ r, d }: { r: SetRun; d: Drills }) {
  const e = r.entries[r.i]!, ex = e.ex as Extract<typeof e.ex, { kind: 'term' }>, t = ex.t, w = r.w;
  const log = useRef<HTMLPreElement>(null), input = useRef<HTMLInputElement>(null);
  const [ref, setRef] = useState(false);
  useLayoutEffect(() => { const el = log.current; if (el) el.scrollTop = el.scrollHeight; }, [w.lines.length, r.i, ref]);   // pinned to the newest line
  useEffect(() => { setRef(false); }, [w.lines.length]);   // a command's answer is shown: the Reference closes
  useEffect(() => { if (!w.settled) input.current?.focus({ preventScroll: true }); }, [r.i, w.settled]);
  return (
    <div className="b-col b-drconsole">
      <div className="b-col" data-gap="s">
        <span className="b-kicker" data-tone="signal">{t.chain ? `Scenario: ${t.chain.title} · step ${t.chain.i + 1} of ${t.chain.n}` : r.set === 'mix' ? `Question ${r.i + 1} of ${r.entries.length}` : `Task ${r.i + 1} of ${r.entries.length}`}</span>
        <p className="b-q b-drtask">{t[0]}</p>
      </div>
      <Reference kind="term" open={ref} onToggle={() => setRef(v => !v)} />
      {!ref && (
        <div className="b-drshell">
          <div className="b-term-head" aria-hidden="true"><i /><i /><i /><span>browser terminal · practice</span></div>
          <pre ref={log} className="b-drlog" aria-label="Terminal" aria-live="polite" tabIndex={0}>
            {(t.out ?? []).map((l, i) => <span key={'o' + i} data-tone={/^\$ /.test(l) ? 'cmd' : 'mute'}>{l}</span>)}
            <span data-tone="mute"># TASK: {t[0]}</span>
            {w.lines.map((l, i) => <span key={i} data-tone={l.tone ? TONE[l.tone] : undefined}>{l.text}</span>)}
          </pre>
          {!w.settled && (
            <form className="b-drinput" onSubmit={ev => { ev.preventDefault(); d.set.command(w.draft); }}>
              <label htmlFor="b-cmd">you@skillquest:~$</label>
              <input id="b-cmd" ref={input} value={w.draft} onChange={ev => d.set.draft(ev.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="type a command" />
            </form>
          )}
        </div>
      )}
      {w.settled ? (r.set === 'mix' ? <p className="b-small">This one was: <b>{e.skill}</b></p> : null) : (
        <div className="b-row">
          <button type="button" className="b-btn" data-size="s" data-kind="quiet" onClick={d.set.show} disabled={w.shown} title="Typing it in afterwards is practice only: no XP">Show answer</button>
          <button type="button" className="b-btn" data-size="s" data-kind="quiet" onClick={d.set.skip} title="Counted as a miss, and noted in the journal">Skip</button>
        </div>
      )}
    </div>
  );
}

function SqlBody({ r, d }: { r: SetRun; d: Drills }) {
  const e = r.entries[r.i]!, ex = e.ex as Extract<typeof e.ex, { kind: 'sql' }>, t = ex.t, w = r.w;
  const [tables, setTables] = useState(false);
  useEffect(() => { setTables(false); }, [w.out]);   // a run shows its result: the Reference closes
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (!w.settled) box.current?.focus({ preventScroll: true }); }, [r.i, w.settled]);
  return (
    <div className="b-col b-drconsole">
      <div className="b-col" data-gap="s">
        <span className="b-kicker" data-tone="signal">{r.set === 'mix' ? `Question ${r.i + 1} of ${r.entries.length}` : `Challenge ${r.i + 1} of ${r.entries.length}`} · L{t[0]}</span>
        <p className="b-q b-drtask">{t[1]}</p>
      </div>
      {!w.settled && (
        <div className="b-col" data-gap="s">
          <label className="b-sr" htmlFor="b-sql">Your query</label>
          <textarea id="b-sql" ref={box} className="b-textarea b-drsql" rows={3} value={w.draft} spellCheck={false} placeholder="SELECT …   (Ctrl+Enter runs it)"
            onChange={ev => d.set.draft(ev.target.value)} onKeyDown={ev => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); d.set.query(w.draft); } }} />
          <div className="b-row">
            <button type="button" className="b-btn" data-size="s" data-kind="quiet" onClick={() => { setTables(false); d.set.show(); }} disabled={w.shown} title="Typing it in afterwards is practice only: no XP">Show answer</button>
            <button type="button" className="b-btn" data-size="s" data-kind="quiet" onClick={d.set.skip} title="Counted as a miss, and noted in the journal">Skip</button>
          </div>
        </div>
      )}
      <div className="b-col b-drout" aria-live="polite">
        <Reference kind="sql" open={tables} onToggle={() => setTables(v => !v)} />
        {tables ? null : w.out ? (
          <>
            <p className="b-verdict b-drverdict" data-tone={w.out.tone === 'warn' ? 'due' : w.out.tone}><span aria-hidden="true">{w.out.tone === 'ok' ? '✓' : w.out.tone === 'warn' ? '◐' : '✕'}</span><span>{w.out.text}</span></p>
            {w.out.note && <p className="b-small">{w.out.note}{w.out.table ? ` · ${w.out.table.total} row${w.out.table.total === 1 ? '' : 's'}${w.out.table.total > w.out.table.rows.length ? ` (first ${w.out.table.rows.length} shown)` : ''}` : ''}</p>}
            {w.out.table && <Table cols={w.out.table.cols} rows={w.out.table.rows} />}
            {w.settled && r.set === 'mix' && <p className="b-small">This one was: <b>{e.skill}</b></p>}
          </>
        ) : <p className="b-small">Write a query against the help-desk database (tickets and users), then run it. Any correct query counts: it is graded by the rows it returns, not by how it is written.</p>}
      </div>
    </div>
  );
}

/* the debrief, reported as it happened (Stable's words and counts). Cold Solve: a Terminal or SQL set where every task
   was solved with no hint, no answer shown and no skip. */
const coldSolve = (r: SetRun) => r.set !== 'mix' && r.results.length === r.entries.length && r.results.length > 0 && r.results.every(o => o === 'right');
function SetSummary({ r }: { r: SetRun }) {
  const n = { right: 0, assisted: 0, wrong: 0, skipped: 0 };
  for (const o of r.results) n[o === 'shown' ? 'wrong' : o]++;
  const consoleSet = r.set !== 'mix', cold = coldSolve(r), path = r.spec.set !== 'mix' && r.spec.path ? PATHS[r.spec.path] : null;
  const notCold = [r.results.length < r.entries.length && 'the set was ended early', n.assisted && `${n.assisted} solved with a hint`,
    n.wrong && `${n.wrong} missed or answer shown`, n.skipped && `${n.skipped} skipped`].filter(Boolean).join(', ');
  const per = new Map<string, { skill: string; slot: number; right: number; n: number }>();
  r.entries.forEach((e, i) => { if (i >= r.results.length) return; const g = per.get(e.key) ?? { skill: e.skill, slot: e.slot, right: 0, n: 0 }; g.n++; const o = r.results[i]; if (o === 'right' || o === 'assisted') g.right++; per.set(e.key, g); });
  const missed = [...per.values()].filter(g => g.slot >= 0 && !g.right);
  return (
    <div className="b-col b-debrief">
      <span className="b-kicker" data-tone="signal">Debrief</span>
      <p className="b-h1">{r.spec.set === 'mix' ? 'Mixed practice done' : `${n.right + n.assisted} of ${r.entries.length} solved`}</p>
      {cold && <p className="b-verdict" data-tone="ok" role="status"><span aria-hidden="true">❄</span>Cold Solve</p>}
      <div className="b-score" data-n={consoleSet ? 4 : undefined}>
        <div data-tone="ok"><b>{n.right}</b><span className="b-small">✓ {consoleSet ? 'unaided' : 'right'}</span></div>
        <div data-tone="due"><b>{n.assisted}</b><span className="b-small">◐ {consoleSet ? 'guided' : 'with a hint'}</span></div>
        <div data-tone="bad"><b>{n.wrong}</b><span className="b-small">✕ missed</span></div>
        {consoleSet && <div><b>{n.skipped}</b><span className="b-small">↷ skipped</span></div>}
      </div>
      <p className="b-p">This run awarded <b>+{r.xp} XP</b>.{consoleSet ? (cold ? ' Every task solved with no hint, no answer shown and no skip.' : notCold ? ` No Cold Solve: ${notCold}.` : '') : ''}</p>
      {path && (
        <div className="b-note b-drnote" data-path={r.spec.set !== 'mix' ? r.spec.path : undefined}>
          <span className="b-kicker">{path.title} path · step 2 of 3 done</span>
          <span>You practiced <b>{path.skill}</b>: {path.practiced}.</span>
          {path.lab
            ? <span>Next: the WSL lab <b>{path.labTitle}</b> puts the same skill on a real Ubuntu system. The main button opens it.</span>
            : <><span>{path.bridge}</span><span>Next: the PBQ <b>{path.pbq}</b>. The main button starts it.</span></>}
        </div>
      )}
      {r.spec.set === 'mix' && (
        <>
          <ul className="b-drlist">{[...per.values()].map(g => <li key={g.skill}>{g.right ? '✓' : '✕'} {g.skill}: {g.right} of {g.n}{g.slot < 0 ? ' (older skill, mixed in)' : ''}</li>)}</ul>
          {missed.length > 0 && <p className="b-small"><b>Not counted yet:</b> {missed.map(g => g.skill).join(', ')}. Get one of its exercises right without showing the answer.</p>}
          <p className="b-small">Mixed sets score lower than one-topic sets while you do them. That is expected: working out what each question needs is what makes it stick.</p>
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
      <div className="b-col b-debrief">
        <span className="b-kicker" data-tone="signal">Ticket closed</span>
        <p className="b-h1">{sc.title}</p>
        <p className="b-num b-drbig" data-tone={r.pct >= 90 ? 'ok' : undefined} aria-label={`Practice score ${r.pct} of 100`}>{r.pct}%<small> practice score</small></p>
        <p className="b-p">{r.pct >= 90 ? 'Ticket handled like a pro. This is exactly the thinking interviewers listen for.' : r.pct >= 70 ? 'Solid work. Re-read the feedback on the steps where you lost points, then play it again.' : 'Good practice. Play it again tomorrow; the order of the choices changes each time.'}</p>
        <p className="b-small">Your best is kept. Interview tip: retell this as a “how would you handle…” answer.{r.mission ? ' Today’s Apply step is done.' : ''}</p>
      </div>
    );
  }
  const step = sc.steps[r.step]!, top = Math.max(...step.c.map(c => c[1])), pts = r.pick !== null ? step.c[r.pick]![1] : 0;
  const best = step.c.find(c => c[1] === top);
  return (
    <div className="b-col">
      <span className="b-kicker" data-tone="signal">Decision {r.step + 1} of {sc.steps.length} · {sc.role}</span>
      <Rich html={fromContent(step.s)} className="b-q" />
      <div className="b-opts" role="radiogroup" aria-label="What you would do">
        {r.order.map((k, n) => {
          const c = step.c[k]!;
          const st = r.pick === null ? 'idle' : k === r.pick ? (c[1] >= 8 ? 'right' : c[1] >= 4 ? 'mid' : 'wrong') : c[1] === top ? 'right' : 'rest';
          return <Opt key={k} n={n} html={fromContent(c[0])} state={st} disabled={r.pick !== null} onPick={() => d.ticket.choose(k)} />;
        })}
      </div>
      {r.pick !== null && (
        <div className="b-col b-drfeed">
          <p className="b-verdict" data-tone={pts >= 8 ? 'ok' : pts >= 4 ? 'due' : 'bad'}><span aria-hidden="true">{pts >= 8 ? '✓' : pts >= 4 ? '◐' : '✕'}</span>+{pts} of {top}</p>
          <div className="b-note b-drnote"><Rich html={fromContent(step.c[r.pick]![2])} /></div>
          {pts < top && best && <p className="b-small">Best move: {plain(fromContent(best[0]))}</p>}
        </div>
      )}
    </div>
  );
}

/* ---------- interview reps ---------- */
function IvBody({ r, d }: { r: IvRun; d: Drills }) {
  const q = IV[r.list[r.at] ?? 0]!;
  if (r.done) {
    const n = r.ratings, word = ['', 'Need work', 'Okay', 'Nailed it'];
    return (
      <div className="b-col b-debrief">
        <span className="b-kicker" data-tone="signal">Debrief</span>
        <p className="b-h1">{n.length} rep{n.length === 1 ? '' : 's'} done</p>
        <div className="b-score">
          {[3, 2, 1].map(k => <div key={k} data-tone={k === 3 ? 'ok' : k === 2 ? 'due' : 'bad'}><b>{n.filter(x => x === k).length}</b><span className="b-small">{k === 3 ? '✓' : k === 2 ? '◐' : '✕'} {word[k]}</span></div>)}
        </div>
        <p className="b-small">Your own rating, best one kept per question. Say the next one out loud too: speaking it is the rep.</p>
      </div>
    );
  }
  if (!r.revealed) {
    return (
      <div className="b-col">
        <span className="b-kicker" data-tone="signal">{IV_CATS.find(c => c[0] === q.c)?.[1] ?? 'Interview'}{r.list.length > 1 ? ` · ${r.at + 1} of ${r.list.length}` : ''}</span>
        <p className="b-h1 b-drivq">{q.q}</p>
        <p className="b-hint">◐ {q.tip}</p>
        <label className="b-kicker" htmlFor="b-ivnotes">Your answer, out loud · notes optional (saved on this device)</label>
        <textarea id="b-ivnotes" className="b-textarea" value={r.notes} onChange={ev => d.iv.notes(ev.target.value)} placeholder="Key points, or the whole answer." />
      </div>
    );
  }
  return (
    <div className="b-col">
      <div className="b-anchor"><span className="b-kicker">Question</span><span title={q.q}>{q.q}</span></div>
      <div className="b-col" data-gap="s"><span className="b-kicker" data-tone="signal">Model answer</span><p className="b-p b-drmodel">{q.model}</p>
        <span className="b-small">Anything in [brackets] is yours to fill with a real story. Never say something that did not happen.</span></div>
      <fieldset className="b-drchecks">
        <legend className="b-kicker">Did you cover these?</legend>
        {q.points.map((p, k) => <label key={k}><input type="checkbox" checked={!!r.checked[k]} onChange={() => d.iv.check(k)} /> {p}</label>)}
      </fieldset>
      <div className="b-opts" role="radiogroup" aria-label="How did it go?">
        {['Need work', 'Okay', 'Nailed it'].map((w, k) => {
          const st = r.rated === null ? 'idle' : r.rated === k + 1 ? (k === 2 ? 'right' : k === 1 ? 'mid' : 'wrong') : 'rest';
          return <Opt key={w} n={k} html={fromContent(w)} state={st} disabled={r.rated !== null} onPick={() => d.iv.rate(k + 1)} />;
        })}
      </div>
    </div>
  );
}

/* ---------- a practice exam ---------- */
function nextFlagged(r: ExamRun): number | null {
  const n = r.items.length;
  for (let k = 1; k < n; k++) { const j = (r.i + k) % n; if (r.items[j]!.flag) return j; }
  return null;
}
function ExamBody({ r, d }: { r: ExamRun; d: Drills }) {
  const it = r.items[r.i]!, q = it.d, blank = r.items.filter(x => x.pick === null).length;
  const nextFlag = nextFlagged(r);
  return (
    <div className="b-col">
      <span className="b-kicker" data-tone="signal">Question {r.i + 1} of {r.items.length} · no feedback until you submit</span>
      <Rich html={fromContent(q[2])} className="b-q" />
      <div className="b-opts" role="radiogroup" aria-label="Answer options">
        {it.order.filter(k => q[3][k] !== undefined).map((k, n) => <Opt key={k} n={n} html={fromContent(q[3][k]!)} state={it.pick === k ? 'picked' : 'idle'} disabled={false} onPick={() => d.exam.pick(k)} />)}
      </div>
      {it.flag && <p className="b-small" data-tone="due">⚑ Flagged as unsure: it counts as a guess in the skill’s practice score.</p>}
      {r.confirm && <p className="b-verdict" data-tone="due" role="alert"><span aria-hidden="true">◐</span>{blank} question{blank === 1 ? ' is' : 's are'} unanswered. Submit anyway?</p>}
      {/* every question, as a jump button: answered, flagged, blank, here (B: the next blank, N: the next flagged) */}
      <nav className="b-drjump" aria-label="Jump to a question">
        {r.items.map((x, i) => {
          const st = i === r.i ? 'now' : x.flag ? 'flag' : x.pick !== null ? 'seen' : 'todo';
          return <button key={i} type="button" data-state={st} aria-current={i === r.i ? 'true' : undefined}
            aria-label={`Question ${i + 1}: ${x.flag ? 'flagged' : x.pick !== null ? 'answered' : 'blank'}`} onClick={() => d.exam.go(i)}>{x.flag ? '⚑' : ''}{i + 1}</button>;
        })}
        {nextFlag !== null && <button type="button" className="b-link" data-key="n" onClick={() => d.exam.go(nextFlag)} title="Jump to the next flagged question (N)">⚑ next flagged: {nextFlag + 1}</button>}
      </nav>
    </div>
  );
}
function ExamReport({ r, d }: { r: ExamRun; d: Drills }) {
  const rep = r.report!;
  return (
    <div className="b-drreport">
      <div className="b-col">
        <span className="b-kicker" data-tone="signal">Partial practice results</span>
        <p className="b-h1">{rep.right} / {rep.n} on what this practice covers</p>
        <p className="b-num b-drbig" data-tone={rep.pct >= 85 ? 'ok' : undefined} aria-label={`Practice score ${rep.pct} of 100 on the covered domains. Not a CompTIA score.`}>{rep.pct}%<small> · {Math.floor(rep.used / 60)} min {rep.used % 60} s of {Math.round(r.secs / 60)} min</small></p>
        <p className="b-p">{rep.pct >= 85 ? 'Strong on what was tested.' : rep.pct >= 75 ? 'Good on what was tested. Drill your weakest domain.' : 'Keep building. Read the lessons for your weakest domain and drill it before the next attempt.'} This measures only the covered domains, with questions you may have seen before, and no performance-based questions. It does not predict a CompTIA score.</p>
        <p className="b-small">{plain(fromContent(d.coverage(r.cert)))}</p>
        <div className="b-rowlist" role="list" aria-label="By domain">
          {r.cert.domains.map(dm => { const b = rep.byDom[dm.n];
            return (
              <div key={dm.n} role="listitem" className="b-drrow" data-open={!!b}>
                <span><b>{dm.n}. {dm.name}</b><small>{dm.w}% of the real exam{b ? '' : ' · unmeasured: no questions yet'}</small></span>
                <span className="b-drpct">{b ? `${b.r}/${b.t}` : '—'}</span>
              </div>
            ); })}
        </div>
      </div>
      {r.review && (
        <div className="b-col">
          <span className="b-kicker">Every answer · misses are in the mistake journal</span>
          <ol className="b-drreview">
            {r.items.map((it, j) => { const ok = it.pick === it.d[4];
              return (
                <li key={j} data-ok={ok}>
                  <span className="b-mark" aria-hidden="true">{ok ? '✓' : '✕'}</span>
                  <div><b>{j + 1}. {plain(fromContent(it.d[2].replace(/<table[\s\S]*?<\/table>/g, ' [table] ')))}{it.flag ? ' ⚑' : ''}</b>
                    <span>You: {it.pick === null ? '(no answer)' : plain(fromContent(it.d[3][it.pick] ?? ''))}</span>
                    {!ok && <span>Right: {plain(fromContent(it.d[3][it.d[4]] ?? ''))}</span>}
                    <span className="b-sr">{ok ? 'Right.' : 'Wrong.'}</span></div>
                </li>
              ); })}
          </ol>
        </div>
      )}
    </div>
  );
}

/* ---------- a PBQ ---------- */
function PbqBody({ r, d }: { r: PbqRun; d: Drills }) {
  if (r.done) {
    const pct = Math.round(r.res.reduce((a, b) => a + b, 0) / Math.max(1, r.res.length) * 100);
    return (
      <div className="b-col b-debrief">
        <span className="b-kicker" data-tone="signal">Station status</span>
        <p className="b-num b-drbig" data-tone={pct === 100 ? 'ok' : undefined} aria-label={`Practice score ${pct} of 100`}>{pct}%<small> of items right across {r.res.length} task{r.res.length === 1 ? '' : 's'}: a practice score, not an exam score</small></p>
        <ul className="b-drlist">
          {r.list.map((t, i) => { const v = r.res[i] ?? 0, sys = PBQ_STATION[t.title]?.[0] ?? t.title;
            return <li key={i}>{v === 1 ? '✓' : v >= 0.5 ? '◐' : '✕'} {sys} ({t.title}): {Math.round(v * 100)}%{v === 1 ? ', online' : v >= 0.5 ? ', partly restored' : ', offline'}</li>; })}
        </ul>
        {r.path ? (
          <div className="b-note b-drnote" data-path={r.path}>
            <span className="b-kicker">{PATHS[r.path].title} path · step 3 of 3 done</span>
            <span>You practiced the first moves after a leaked cloud key: contain, investigate, clean up, prevent.</span>
            <span>Review: a policy question you missed is in Review’s mistake journal; it clears after right answers on two different days. The main button opens Review.</span>
          </div>
        ) : <p className="b-small">On the real exam PBQs come first and take longer: many people flag them and come back after the multiple-choice questions.</p>}
      </div>
    );
  }
  const t = r.list[r.i]!, sys = PBQ_STATION[t.title], a = r.after;
  const field = (k: number) => {
    const f = t.fields[k]!, id = `b-pbq-${r.i}-${k}`, v = r.vals[k] ?? '';
    return f.num
      ? <input id={id} className="b-input" type="text" inputMode="decimal" autoComplete="off" spellCheck={false} value={v} disabled={!!a} onChange={e => d.pbq.value(k, e.target.value)} />
      : <select id={id} className="b-select" value={v} disabled={!!a} onChange={e => d.pbq.value(k, e.target.value)}><option value="">Choose…</option>{f.options?.map(o => <option key={o}>{o}</option>)}</select>;
  };
  const rules = t.rows ? [...Array(t.rows).keys()].map(n => n + 1) : [];
  return (
    <div className="b-drpbq">
      <div className="b-col">
        <p className="b-verdict b-drverdict" data-tone={a ? (a.frac === 1 ? 'ok' : 'bad') : 'due'}><span aria-hidden="true">{a ? (a.frac === 1 ? '✓' : '✕') : '◐'}</span>
          <span>{sys ? `${sys[0]} ${a ? (a.revealed ? 'answer shown' : a.frac === 1 ? 'back online' : a.frac >= 0.5 ? 'partly restored' : 'still offline') : 'offline'} · ${sys[2]}` : t.title}</span></p>
        <p className="b-p"><b>What you’re practicing:</b> <Rich html={fromContent(t.goal)} className="b-inline" /></p>
        <Rich html={fromContent(t.html)} className="b-drsituation" />
      </div>
      <div className="b-col">
        <div className="b-note b-drnote"><span className="b-kicker">Your task</span><Rich html={fromContent(t.task)} /></div>
        {t.rows ? rules.map(n => (
          <fieldset key={n} className="b-drrule"><legend className="b-kicker">Rule {n}</legend>
            {t.fields.map((f, k) => (f.rule === n ? <label key={k} htmlFor={`b-pbq-${r.i}-${k}`}><span>{f.part === 'act' ? 'Action' : f.part === 'src' ? 'Source' : f.part === 'dst' ? 'Destination' : 'Port'}</span>{field(k)}</label> : null))}
          </fieldset>
        )) : (
          <div className="b-drfields">{t.fields.map((f, k) => <label key={k} htmlFor={`b-pbq-${r.i}-${k}`}><span>{f.label}</span>{field(k)}</label>)}</div>
        )}
        {r.confirm && <p className="b-verdict" data-tone="due" role="alert"><span aria-hidden="true">◐</span>Some items are still empty. Check anyway?</p>}
        {a && (
          <div className="b-col b-drfeed" aria-live="polite">
            <p className="b-verdict" data-tone={a.revealed ? 'due' : a.frac === 1 ? 'ok' : 'bad'}><span aria-hidden="true">{a.revealed ? '◐' : a.frac === 1 ? '✓' : '✕'}</span>
              {a.revealed ? 'Answer shown (no credit).' : `${a.parts.filter(p => p.ok).length} of ${a.parts.length} right.`}</p>
            <ul className="b-drlist">{a.parts.map((p, i) => <li key={i} data-ok={p.ok}>{p.text}</li>)}</ul>
            {a.model && <p className="b-small">{a.model}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- the card ---------- */
interface Card { size: 'focal' | 'wide'; mode: ModeId; says: string; crumbs: string[]; chips: ReactNode; body: ReactNode; key: string }
function cardFor(r: Run, d: Drills, now: number): Card {
  if (r.kind === 'set') {
    const e = r.entries[r.i], kind = r.done || !e ? 'done' : e.ex.kind;
    const chips = <span className="b-chip">{r.done ? '✓ ' : ''}{r.set === 'mix' ? 'item' : 'task'} <b>{pad(Math.min(r.i + 1, r.entries.length))}/{pad(r.entries.length)}</b></span>;
    const crumbs = [HOME[r.home] ?? '', r.title];
    const mode: ModeId = r.set === 'mix' ? 'choice' : r.set;
    if (kind === 'done') return { size: 'focal', mode, says: 'Summary', crumbs: [...crumbs, 'Debrief'], chips, body: <SetSummary r={r} />, key: 'done' };
    if (kind === 'quiz') return { size: 'focal', mode: 'choice', says: 'Multiple choice: pick one option', crumbs, chips, body: <QuizBody r={r} d={d} />, key: `${r.i}` };
    if (kind === 'term') return { size: 'wide', mode: 'term', says: 'Terminal: type the Linux command and press Enter', crumbs, chips, body: <TermBody key={r.i} r={r} d={d} />, key: `${r.i}` };
    return { size: 'wide', mode: 'sql', says: 'SQL: write the query and run it', crumbs, chips, body: <SqlBody key={r.i} r={r} d={d} />, key: `${r.i}` };
  }
  if (r.kind === 'ticket') {
    const sc = SCEN[r.sc]!;
    return { size: 'focal', mode: 'ticket', says: 'Ticket: pick what you would actually do', crumbs: [r.mission ? 'Apply' : HOME[r.home] ?? '', sc.title],
      chips: <span className="b-chip">points <b>{r.score}</b></span>, body: <TicketBody r={r} d={d} />, key: `${r.sc}:${r.step}:${r.done}` };
  }
  if (r.kind === 'iv') {
    const left = r.timer === null ? null : Math.ceil((r.timer - now) / 1000);
    return { size: 'focal', mode: 'iv', says: 'Interview: answer out loud, then compare', crumbs: [r.mission ? 'Apply' : HOME[r.home] ?? '', r.title],
      chips: <>{left !== null && <span className="b-chip" data-tone={left <= 15 ? 'due' : undefined} role="timer" aria-label={`${Math.max(0, left)} seconds left`}>{left <= 15 ? '◐' : '⏱'} <b>{left > 0 ? clock(left) : 'Time!'}</b></span>}
        <span className="b-chip"><b>{pad(Math.min(r.at + 1, r.list.length))}/{pad(r.list.length)}</b></span></>,
      body: <IvBody r={r} d={d} />, key: `${r.at}:${r.revealed}:${r.done}` };
  }
  if (r.kind === 'exam') {
    if (r.report) return { size: 'wide', mode: 'exam', says: 'Exam results', crumbs: ['Job prep', r.cert.code, 'Results'],
      chips: <span className="b-chip" data-tone={r.report.pct >= 85 ? 'ok' : undefined}><b>{r.report.pct}%</b></span>, body: <ExamReport r={r} d={d} />, key: `report:${r.review}` };
    const left = examLeft(r.start, r.secs, now), flagged = r.items.filter(x => x.flag).length;
    return { size: 'focal', mode: 'exam', says: 'Practice exam: pick one option, no feedback until you submit', crumbs: ['Job prep', r.cert.code],
      chips: <>{flagged > 0 && <span className="b-chip" data-tone="due" aria-label={`${flagged} flagged`}>⚑ <b>{flagged}</b></span>}
        <span className="b-chip" data-tone={left <= 60 ? 'due' : undefined} role="timer" aria-label={`${Math.max(0, left)} seconds left. ${paceText(r, now)}`}>{left <= 60 ? '◐' : '⏱'} <b>{clock(left)}</b> <span className="b-drpace">{paceText(r, now)}</span></span></>,
      body: <ExamBody r={r} d={d} />, key: `${r.i}` };
  }
  const t = r.list[r.i];
  return { size: 'wide', mode: 'pbq', says: 'Performance-based task: fill in every item, then check', crumbs: ['Job prep', 'PBQ', r.done ? 'Results' : t?.title ?? ''],
    chips: <>{!r.done && t && <span className="b-chip b-drwide">SY0-801 <b>{t.obj.join(', ')}</b></span>}<span className="b-chip">task <b>{pad(Math.min(r.i + 1, r.list.length))}/{pad(r.list.length)}</b></span></>,
    body: <PbqBody r={r} d={d} />, key: `${r.i}:${r.done}` };
}

/** a clock that ticks once a second while a run has one (an exam, or an interview timer); nothing else re-renders */
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!on) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [on]);
  return now;
}

export function BetaDrillStage({ drills: d }: { drills: Drills }) {
  const r = d.run!;
  const ticking = (r.kind === 'exam' && !r.report) || (r.kind === 'iv' && r.timer !== null);
  const now = useNow(ticking);
  const c = cardFor(r, d, now);
  /* a new item starts at the top of the page, with focus on the card (not on a button from the item before) */
  const top = useRef<HTMLElement>(null);
  useEffect(() => { top.current?.closest('.b-page')?.scrollTo({ top: 0 }); }, [r.kind, c.key]);
  return (
    <div className="b-drill" data-size={c.size} data-run={r.kind}>
      {/* the card stays mounted for the whole run (its aria-live region); only the item inside it is swapped */}
      <section ref={top} className="b-glass b-col b-drcard" data-z="near" data-settle aria-label={MODE[c.mode]}>
        <div className="b-head">
          <span className="b-chip" data-tone="signal" role="img" aria-label={c.says} title={c.says}>{MODE[c.mode]}</span>
          <span className="b-small b-crumbs">{c.crumbs.filter(Boolean).join(' › ')}</span>
          <span className="b-grow" />
          {c.chips}
        </div>
        <div className="b-drbody" aria-live="polite">
          <div key={`${r.kind}:${c.key}`} className="b-drin">{c.body}</div>
        </div>
      </section>
    </div>
  );
}

/* ---------- the dock: progress, then [quiet] [secondary] [main], the same slots for every run (Stable's) ---------- */
interface Slot { label: ReactNode; aria?: string; on?: () => void; disabled?: boolean; dataKey?: string; pressed?: boolean; title?: string }
const kbd = (k: string) => <kbd>{k}</kbd>;
function slotsFor(r: Run, d: Drills, a: DrillActions): { segs: string[]; at: number; exit?: Slot; quiet: Slot; second: Slot; main: Slot } {
  const end: Slot = { label: '✕ End', on: d.end, title: 'Leave this run. What you did is kept. (Esc)', dataKey: 'escape' };
  if (r.kind === 'set') {
    const segs = r.entries.map((_, i) => (i < r.results.length ? SEG[r.results[i]!] : i === r.i && !r.done ? 'now' : 'todo'));
    if (r.done) {
      const path = r.spec.set !== 'mix' && r.spec.path ? PATHS[r.spec.path] : null;
      if (path?.pbq) { const pbq = path.pbq, id = r.spec.set !== 'mix' ? r.spec.path : undefined;
        return { segs, at: r.results.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Another set', on: d.set.again },
          main: { label: <>Next: the PBQ {kbd('Enter')}</>, aria: `Next: the PBQ ${pbq}`, on: () => { if (d.start.pbqNamed(pbq, id)) a.onPbq(); }, dataKey: 'enter', title: `Start the PBQ "${pbq}"` } }; }
      if (path?.lab) return { segs, at: r.results.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Another set', on: d.set.again },
        main: { label: <>Next: the lab {kbd('Enter')}</>, aria: `Next: open the lab ${path.labTitle}`, on: () => { d.end(); a.onLab(path.lab!); }, dataKey: 'enter', title: `Open the WSL lab "${path.labTitle}" in Hands-on` } };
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
    return { segs, at: r.i, quiet: end,
      second: { label: <>Hint {kbd('H')}</>, on: d.set.hint, disabled: w.hinted, dataKey: 'h' },
      main: { label: <>Run {kbd(ex.kind === 'sql' ? 'Ctrl+Enter' : 'Enter')}</>, on: () => (ex.kind === 'term' ? d.set.command(w.draft) : d.set.query(w.draft)), disabled: !w.draft.trim() } };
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
    if (!r.revealed) return { segs, at: r.at, exit: end, quiet: { label: `⏱ ${IV_SECS}s`, on: d.iv.timer, pressed: r.timer !== null, title: 'A 90-second timer, as in a real interview' },
      second: { label: last ? 'Skip' : 'Skip ›', on: d.iv.next, disabled: last && r.list.length === 1, title: 'Not rated: nothing is recorded' },
      main: { label: <>Reveal answer {kbd('Enter')}</>, on: d.iv.reveal, dataKey: 'enter' } };
    return { segs, at: r.at, quiet: end, second: { label: 'Skip ›', on: d.iv.next, disabled: r.rated !== null || last },
      main: { label: <>{r.rated === null ? 'Rate it: 1 to 3' : last ? 'Finish' : 'Next question'} {r.rated === null ? null : kbd('Enter')}</>, on: d.iv.next, disabled: r.rated === null, dataKey: 'enter' } };
  }
  if (r.kind === 'exam') {
    const segs = r.items.map((x, i) => (r.report ? (x.pick === x.d[4] ? 'right' : 'wrong') : i === r.i ? 'now' : x.flag ? 'assisted' : x.pick !== null ? 'seen' : 'todo'));
    if (r.report) return { segs, at: r.items.length, quiet: { label: '✕ Close', on: d.end }, second: { label: r.review ? 'Hide answers' : 'Every answer', on: d.exam.review, pressed: r.review },
      main: r.report.weakTrack ? { label: <>Drill weakest {kbd('Enter')}</>, on: () => { const t = r.report?.weakTrack; d.end(); if (t) a.onStudy(t); }, dataKey: 'enter', title: 'A Study session on the track of your weakest domain' }
        : { label: <>Done {kbd('Enter')}</>, on: d.end, dataKey: 'enter' } };
    const last = r.i + 1 >= r.items.length, blank = r.items.filter(x => x.pick === null).length;
    const exit: Slot = { label: r.quitAsk ? '✕ End, discard?' : '✕ End', aria: r.quitAsk ? 'End the exam and discard it' : 'End the exam', on: d.exam.quit, dataKey: 'escape', pressed: r.quitAsk,
      title: r.quitAsk ? 'Press again (or Esc) to end. Nothing from this exam is recorded.' : 'End this exam (Esc). Asks first once you have answered anything.' };
    return { segs, at: r.i, exit, quiet: { label: '⚑ Flag', on: d.exam.flag, pressed: !!r.items[r.i]?.flag, title: 'Unsure: it counts as a guess in the practice score' },
      second: { label: '‹ Prev', on: () => d.exam.go(r.i - 1), disabled: r.i === 0 },
      main: last || r.confirm ? { label: <>{r.confirm ? 'Submit anyway' : `Submit${blank ? ` (${blank} blank)` : ''}`} {kbd('Enter')}</>, on: () => d.exam.submit(), dataKey: 'enter' }
        : { label: <>Next › {kbd('Enter')}</>, on: () => d.exam.go(r.i + 1), dataKey: 'enter' } };
  }
  const segs = r.list.map((_, i) => (i < r.res.length ? (r.res[i]! === 1 ? 'right' : r.res[i]! >= 0.5 ? 'assisted' : 'wrong') : i === r.i && !r.done ? 'now' : 'todo'));
  if (r.done && r.path) return { segs, at: r.list.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Done', on: d.end }, main: { label: <>Next: Review {kbd('Enter')}</>, on: () => { d.end(); a.onReview(); }, dataKey: 'enter' } };
  if (r.done) return { segs, at: r.list.length, quiet: { label: '✕ Close', on: d.end }, second: { label: 'Done', on: d.end }, main: { label: <>Another round {kbd('Enter')}</>, on: d.start.pbq, dataKey: 'enter' } };
  return { segs, at: r.i, quiet: { label: 'Show answer', on: () => d.pbq.check(true), disabled: !!r.after, title: 'No credit for this task' }, second: { label: '✕ End round', on: d.end, dataKey: 'escape' },
    main: r.after ? { label: <>{r.i + 1 < r.list.length ? 'Next task' : 'See results'} {kbd('Enter')}</>, on: d.pbq.next, dataKey: 'enter' }
      : { label: <>{r.confirm ? 'Check anyway' : 'Check'} {kbd('Enter')}</>, on: () => d.pbq.check(), dataKey: 'enter' } };
}

const R_OF: Record<string, string | undefined> = { right: 'right', assisted: 'assisted', wrong: 'wrong', seen: 'seen' };
export function BetaDrillDock({ drills: d, actions }: { drills: Drills; actions: DrillActions }) {
  const r = d.run!, s = slotsFor(r, d, actions);
  const btn = (x: Slot, kind?: 'quiet' | 'main') => (
    <button className="b-btn" data-kind={kind} data-key={x.dataKey} disabled={x.disabled || !x.on} onClick={x.on} aria-pressed={x.pressed} aria-label={x.aria} title={x.title}>{x.label}</button>
  );
  const n = s.segs.length, at = Math.min(s.at + (s.at < n ? 1 : 0), n);
  return (
    <>
      <span className="b-count" role="img" aria-label={`${Math.min(s.at, n)} of ${n} done`}><b>{pad(at)}</b>/{pad(n)}</span>
      <div className="b-progress b-grow" aria-hidden="true">
        {s.segs.slice(0, 90).map((st, i) => <i key={i} data-r={R_OF[st]} data-now={st === 'now' || undefined} />)}
      </div>
      {s.exit && btn(s.exit, 'quiet')}{btn(s.quiet, 'quiet')}{btn(s.second)}{btn(s.main, 'main')}
    </>
  );
}

/** the top bar's numbers while a run is going (Stable's drillStats, in Beta's shape) */
export function drillBetaStats(r: Run): { label: string; value: string; tone?: 'ok' | 'bad'; wide?: boolean }[] {
  if (r.kind === 'set') {
    const right = r.results.filter(o => o === 'right' || o === 'assisted').length, wrong = r.results.length - right;
    return [{ label: r.spec.set === 'skill' ? 'Practice' : r.set === 'mix' ? 'Mixed' : r.set === 'term' ? 'Terminal' : 'SQL', value: `${Math.min(r.i + 1, r.entries.length)}/${r.entries.length}` },
      { label: 'Right', value: String(right), tone: 'ok' }, { label: 'Missed', value: String(wrong), tone: 'bad', wide: true }];
  }
  if (r.kind === 'ticket') return [{ label: 'Ticket', value: `${Math.min(r.step + 1, SCEN[r.sc]?.steps.length ?? 0)}/${SCEN[r.sc]?.steps.length ?? 0}` }, { label: 'Points', value: String(r.score), wide: true }];
  if (r.kind === 'iv') return [{ label: 'Interview', value: `${Math.min(r.at + 1, r.list.length)}/${r.list.length}` }, { label: 'Rated', value: String(r.ratings.length), wide: true }];
  if (r.kind === 'exam') return [{ label: r.cert.code, value: r.report ? `${r.report.pct}%` : `${r.items.filter(x => x.pick !== null).length}/${r.items.length} answered` }, { label: 'Flagged', value: String(r.items.filter(x => x.flag).length), wide: true }];
  return [{ label: 'PBQ', value: `${Math.min(r.i + 1, r.list.length)}/${r.list.length}` }, { label: 'Done', value: String(r.res.length), wide: true }];
}
