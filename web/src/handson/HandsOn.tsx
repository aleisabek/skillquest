/* THE HANDS-ON SCREEN: the lab workbench. The state and the rules are in handson/labs.ts (useLabs); this file only
   draws them. One wide card with two panes (the list of labs, the bench for the chosen one) and the dock's three slots.

   The labs run in Ubuntu (WSL) through `sq-lab`. Nothing here runs a command: the bench shows what to type there,
   gives the same hints, takes the completion code and shows the pass once the engine has recorded it.

   Every string that comes from a lab script or from the keyboard is a React text child, never HTML (spec rule 6). */
import { useEffect, useRef, type ReactNode } from 'react';
import { useMilestones } from '../motion/hooks';
import { TermLines, VerifyBadge } from '../motion/primitives';
import { Crumbs, Icon, pad, SCREENS } from '../shell/AppShell';
import { ListTab, useListMenu } from '../shell/ListTab';
import { LAB_SETUP, type Lab, type Labs, type TermLine } from './labs';
import { PERM, PermInspector, PermLabStep } from '../paths/perm';

const ICON = SCREENS.find(s => s.id === 'handson')?.d ?? '';
const CODE_ID = 'sq-labcode';

/* ---------- the list ---------- */
type RowState = 'new' | 'started' | 'done';
const ROW: Record<RowState, { mark: string; says: string }> = {
  new: { mark: '', says: 'Not started.' },        // the mark itself is the empty ring
  started: { mark: '◐', says: 'Started: a hint was opened here.' },
  done: { mark: '✓', says: 'Passed.' },
};
const rowState = (bench: Labs, id: string): RowState => (bench.passedOn(id) ? 'done' : bench.hintsOpened(id) > 0 ? 'started' : 'new');

/* THE ONE-TIME SETUP, portable: where the learner's checkout is cannot be known here (the app may be a copy in
   another folder), so the steps say how to find it, and the command is relative to it. Each step names where it runs. */
function Setup({ bench, onPractice }: { bench: Labs; onPractice?: () => void }) {
  return (
    <div className="sq-note sq-setup">
      <span className="sq-label">One-time setup · Windows</span>
      <span>Open PowerShell in your SkillQuest folder: the folder you downloaded or cloned, the one that contains <code>labs\install.sh</code>. In File Explorer, open that folder, type <b>powershell</b> in the address bar and press Enter. Then run:</span>
      <code>{LAB_SETUP}</code>
      <button className="sq-btn" data-kind="quiet" onClick={() => bench.copy(LAB_SETUP)}>⧉ Copy setup command</button>
      {onPractice && <span className="sq-setup-alt">No Ubuntu (WSL)? <button type="button" className="sq-linkbtn" onClick={onPractice}>Practice the commands in the browser ›</button></span>}
    </div>
  );
}

function LabList({ bench, onPractice }: { bench: Labs; onPractice?: () => void }) {
  return (
    <div className="sq-wb-list" id="sq-lab-list">
      {/* rows arrive one after another; --i is set here because the list is longer than the twelve motion.css numbers */}
      <div className="sq-rows sq-m-stagger" role="list" aria-label="Labs">
        {bench.labs.map((l, n) => {
          const st = rowState(bench, l.id), chosen = l.id === bench.lab?.id;
          return (
            <div key={l.id} role="listitem" style={{ '--i': n }}>
              <button className="sq-opt sq-row" data-lab={l.id} data-state={chosen ? 'picked' : 'idle'} data-progress={st}
                aria-current={chosen ? 'true' : undefined} title={l.summary} onClick={() => bench.select(l.id)}>
                <span className="sq-mark sq-rowmark" aria-hidden="true">{ROW[st].mark}</span>
                <span className="sq-rowtext"><b>{l.title}</b><span>{l.credits.join(' · ')}</span></span>
                <span className="sq-pill">{l.level}</span>
                <span className="sr-only">{ROW[st].says}</span>
              </button>
            </div>
          );
        })}
      </div>
      <Setup bench={bench} onPractice={onPractice} />
    </div>
  );
}

/* ---------- the bench ---------- */
/* One line of the run sheet. The glyph in front says what kind of line it is, so the color is never the only cue. */
function termLine(l: TermLine): ReactNode {
  switch (l.kind) {
    case 'note': return <span className="m">{l.text}</span>;
    case 'cmd': return <><span className="p">$ </span><span className="c">{l.text}</span></>;
    case 'in': return <><span className="p">&gt; </span>{l.text}</>;
    case 'ok': return <span className="k">✓ {l.text}</span>;
    case 'err': return <span className="e">✕ {l.text}</span>;
    case 'out': return l.text || ' ';   // an empty mission line keeps its height
  }
}

/**
 * What a hint is for, by its place in the lab's own list. Since Nov 27 (Alei) every lab with hints has five levels,
 * each more specific: where to look, what it means, the narrowed-down cause, the shape of the fix, the exact fix. A
 * lab with fewer keeps the ends (first = where to look, last = the exact fix). The order lives in each lab.sh (HINTS).
 */
export function hintStage(i: number, total: number): string {
  if (i === 0) return 'Where to look';
  if (i === total - 1) return 'The exact fix';
  if (i === total - 2 && total >= 4) return 'How to fix it';
  if (i === 1) return 'What it means';
  return 'Narrow it down';
}

function Hints({ bench, lab }: { bench: Labs; lab: Lab }) {
  const n = bench.hintsShown, total = lab.hints.length;
  const list = useRef<HTMLOListElement>(null);
  // the hint just opened is the one in view, however many came before it
  useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [n, lab.id]);
  if (!total || (bench.passed && n === 0)) return null;   // a lab passed without a hint has nothing to show here
  return (
    <div className="sq-hints">
      <span className="sq-label">
        Hints <b>{n}/{total}</b> · {n === 0 ? 'none opened. Try it cold first.' : n < total ? 'each one gives away more' : 'that was the last one'}
      </span>
      {n > 0 && (
        <ol ref={list} aria-live="polite">
          {lab.hints.slice(0, n).map((h, i) => (
            <li key={i} className={i === n - 1 ? 'sq-m-rise' : undefined} data-age={i === n - 1 ? 'new' : 'old'}>
              <span className="sq-label">{i === n - 1 ? '◐' : '·'} Hint {i + 1} · {hintStage(i, total)}</span>
              <span>{h}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Bench({ bench, lab, onPractice, onStudy }: { bench: Labs; lab: Lab; onPractice?: () => void; onStudy?: () => void }) {
  const term = useRef<HTMLPreElement>(null);
  const { lines, from, state } = bench;
  /* the moment a lab flips to VERIFIED, one accent scanline sweeps its header (per lab, so opening a lab passed long ago plays nothing) */
  const swept = useMilestones(`lab:${lab.id}`, { ok: state === 'verified' ? 1 : 0 }).has('ok');
  // A lab opens at the top of its run sheet (the start command and the mission). A code attempt adds lines at the
  // bottom, and the log follows them, as a terminal does.
  useEffect(() => { const el = term.current; if (el) el.scrollTop = from > 0 ? el.scrollHeight : 0; }, [lab.id, lines.length, from]);
  return (
    <div className="sq-wb-lab">
      <div className="sq-wb-head sq-m-scanhost" data-celebrate={swept || undefined}>
        <div className="sq-zone">
          <span className="sq-label">{lab.level} · Requires Ubuntu (WSL) · {lab.credits.join(' · ')}</span>
          <h2 className="sq-wb-title">{lab.title}</h2>
        </div>
        <VerifyBadge state={state} />
      </div>
      <p className="sq-wb-goal">{lab.summary}</p>
      {/* the order a lab is done in, with its two copy actions kept apart: the once-only setup, then this lab's own command */}
      <ol className="sq-labsteps" aria-label="How to do this lab">
        <li><b>Windows, once:</b> <span>PowerShell in your SkillQuest folder,</span> <code>{LAB_SETUP}</code> <button type="button" className="sq-linkbtn" onClick={() => bench.copy(LAB_SETUP)}>⧉ Copy setup command</button></li>
        <li><b>Ubuntu (WSL):</b> <code>sq-lab start {lab.id}</code> <button type="button" className="sq-linkbtn" onClick={() => bench.copy(`sq-lab start ${lab.id}`)}>⧉ Copy lab command</button></li>
        <li><b>Pass looks like:</b> <code>sq-lab check {lab.id}</code> <span>prints <b>Lab passed!</b> and a 6-character completion code. Enter that code below.</span></li>
      </ol>
      {/* the evidence, before the run: what the lab proves you can do, and the way in when there is no Ubuntu (a phone, a borrowed PC) */}
      {lab.goal && <p className="sq-wb-proof"><span className="sq-label">You'll show</span> <span>{lab.goal}</span></p>}
      {onPractice && <p className="sq-wb-proof"><span className="sq-label">On a phone or without WSL</span> <button type="button" className="sq-linkbtn" onClick={onPractice}>Practice the same commands in the browser terminal ›</button></p>}
      {lab.id === PERM.lab && <PermInspector key={lab.id + (bench.passed ? ':done' : '')} passed={!!bench.passed} />}
      <TermLines key={lab.id} ref={term} lines={lines.map(termLine)} from={from} label={`Run sheet for ${lab.title}`} />
      <Hints bench={bench} lab={lab} />
      {lab.id === PERM.lab && <PermLabStep passed={bench.passed} onStudy={onStudy} />}
      {/* V4 3.3: a matched code is reported as what it is. It says nothing about hints used in Ubuntu, so a lab never
          shows Cold Solve from a code alone (that needs attempt evidence covering both browser and shell hints). */}
      {bench.passed ? (
        <p className="sq-verdict m-0" data-tone="ok" data-code="accepted">
          <span className="sq-mark" aria-hidden="true">✓</span><span><b>Code accepted.</b> Passed on {bench.passed}. Saved in this app. Hints used in Ubuntu are not known here, so this is not rated Cold Solve.</span>
        </p>
      ) : (
        <form className="sq-codeform" onSubmit={e => { e.preventDefault(); bench.verify(); }}>
          <label className="sq-label" htmlFor={CODE_ID}>Completion code</label>
          <input id={CODE_ID} className="sq-codeinput" value={bench.code} onChange={e => bench.setCode(e.target.value)}
            maxLength={6} size={6} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="6 chars"
            readOnly={state === 'verifying'} aria-invalid={bench.rejected ? true : undefined} aria-describedby={CODE_ID + '-note'} />
          <span id={CODE_ID + '-note'} className="sq-codenote" data-tone={bench.rejected ? 'bad' : undefined} role={bench.rejected ? 'alert' : undefined}>
            {bench.rejected ? '✕ ' + bench.rejected : `A pass in Ubuntu prints it: sq-lab check ${lab.id}`}
          </span>
        </form>
      )}
    </div>
  );
}

/** The stage: one wide card. The list and the bench sit side by side when the card is wide, one at a time when it is not. */
export function HandsOnStage({ bench, tabs, onPractice, onStudy }: { bench: Labs; tabs?: ReactNode; onPractice?: () => void; onStudy?: () => void }) {
  const { lab } = bench;
  const [menu, setMenu] = useListMenu('labs');
  return (
    // data-enter is set once, here: the card rises when the screen is opened (spec section 14.5, Labs)
    <section className="sq-frame sq-panel" data-size="wide" data-view={bench.view} data-enter="rise" aria-label="Hands-on labs">
      <header className="sq-framehead">
        <span className="sq-mode" data-mode="lab" role="img" aria-label="Lab: you fix it in Ubuntu, the lab checks it there" title="Lab: you fix it in Ubuntu, the lab checks it there">
          <Icon d={ICON} /><span>Lab</span>
        </span>
        <button className="sq-btn sq-wb-back" data-kind="quiet" onClick={() => bench.setView('list')} aria-label="All labs" title="All labs">‹<span className="sq-pillword"> All labs</span></button>
        <Crumbs items={['Hands-on', 'Break-and-fix labs']} />
        <span className="sq-pill" data-priority="2" data-tone={bench.passedCount ? 'ok' : undefined}>
          {bench.passedCount ? '✓' : '○'}<span className="sq-pillword">passed</span><b>{bench.passedCount}/{bench.labs.length}</b>
        </span>
        {tabs}
      </header>
      <div className="sq-wb" data-menu={menu ? 'open' : 'closed'}>
        <LabList bench={bench} onPractice={onPractice} />
        {lab && <Bench bench={bench} lab={lab} onPractice={onPractice} onStudy={onStudy} />}
        <ListTab open={menu} onToggle={setMenu} controls="sq-lab-list" noun="lab list" word="Labs" />
      </div>
    </section>
  );
}

/* THE DOCK, same three slots as Study: [Copy] | [Hint] [the one main button]. The main button is always the next
   step for the chosen lab: type the code, verify it, or move on to the next lab that is not passed yet. */
export function HandsOnDock({ bench }: { bench: Labs }) {
  const { lab, labs, nextOpen } = bench;
  const total = lab?.hints.length ?? 0;
  const toCode = () => { bench.setView('lab'); requestAnimationFrame(() => document.getElementById(CODE_ID)?.focus()); };

  let primary = <button className="sq-btn" data-kind="primary" onClick={toCode}>Enter code</button>;
  if (!lab) primary = <button className="sq-btn" data-kind="primary" disabled>No labs</button>;
  else if (bench.passed) {
    primary = nextOpen
      ? <button className="sq-btn" data-kind="primary" onClick={() => bench.select(nextOpen.id)}>Next lab →</button>
      : <button className="sq-btn" data-kind="primary" disabled>All passed ✓</button>;
  } else if (bench.state === 'verifying') primary = <button className="sq-btn" data-kind="primary" disabled>Verifying …</button>;
  else if (bench.code.length === 6) primary = <button className="sq-btn" data-kind="primary" onClick={bench.verify}>Verify code</button>;

  return (
    <footer className="sq-dock sq-panel">
      <div className="sq-dockrow">
        {/* one segment per lab, in the dock's own shapes: passed = solid, the chosen one = hollow box, hinted = half filled */}
        <div className="sq-progress" role="img" aria-label={`${bench.passedCount} of ${labs.length} labs passed`}>
          <span className="sq-count"><b>{pad(bench.passedCount)}</b>/{pad(labs.length)}</span>
          <div className="sq-segs">
            {labs.map(l => <i key={l.id} data-state={bench.passedOn(l.id) ? 'right' : l.id === lab?.id ? 'now' : bench.hintsOpened(l.id) > 0 ? 'assisted' : 'todo'} />)}
          </div>
        </div>
        <div className="sq-actions">
          <button className="sq-btn" data-kind="quiet" disabled={!lab} onClick={() => lab && bench.copy(`sq-lab start ${lab.id}`)} title="Copy the command that starts this lab" aria-label="Copy lab command">⧉ Copy</button>
          <button className="sq-btn sq-hintbtn" data-key="h" disabled={!lab || bench.hintsShown >= total} onClick={bench.hint}
            aria-label={total > 0 ? `Hint, ${bench.hintsShown} of ${total} shown` : 'Hint'}>
            {/* R-11: the count is the first thing to go on a tight dock (it is also in the lab's Hints line); "Hint" never breaks */}
            Hint {total > 0 && <b className="sq-hintn">{bench.hintsShown}/{total}</b>} <kbd>H</kbd>
          </button>
          {primary}
        </div>
      </div>
    </footer>
  );
}
