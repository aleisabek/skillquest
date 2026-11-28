/* BETA HANDS-ON: the labs (flat list), the task card (glass, leaning in from the left) and the terminal: a front glass
   panel that floats over the stage and settles flat while you type in it (data-settle, :focus-within). On a phone a
   row of tabs (Labs, Task, Terminal) shows one at a time, and the Terminal tab is how the terminal is opened.
   Same state (handson/labs.ts useLabs) and the same words as Stable's Hands-on (handson/HandsOn.tsx). It keeps the rwx
   readout (PermInspector: Start state / After the fix), the run sheet, the Unverified badge and the 6-character code. */
import { Floor } from './BetaToday';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { hintStage } from '../handson/HandsOn';
import { LAB_SETUP, type Lab, type Labs, type TermLine } from '../handson/labs';
import { TermLines, VerifyBadge } from '../motion/primitives';
import { PERM, PermInspector, PermLabStep } from '../paths/perm';
import { pad } from '../shell/AppShell';
import { useFlash } from './flash';

const CODE_ID = 'sq-labcode';
type RowState = 'new' | 'started' | 'done';
const ROW: Record<RowState, { mark: string; says: string }> = {
  new: { mark: '', says: 'Not started.' },
  started: { mark: '◐', says: 'Started: a hint was opened here.' },
  done: { mark: '✓', says: 'Passed.' },
};
const rowState = (bench: Labs, id: string): RowState => (bench.passedOn(id) ? 'done' : bench.hintsOpened(id) > 0 ? 'started' : 'new');

function termLine(l: TermLine): ReactNode {
  switch (l.kind) {
    case 'note': return <span className="m">{l.text}</span>;
    case 'cmd': return <><span className="p">$ </span><span className="c">{l.text}</span></>;
    case 'in': return <><span className="p">&gt; </span>{l.text}</>;
    case 'ok': return <span className="k">✓ {l.text}</span>;
    case 'err': return <span className="e">✕ {l.text}</span>;
    case 'out': return l.text || ' ';
  }
}

function LabList({ bench, onStable }: { bench: Labs; onStable: () => void }) {
  return (
    <div className="b-flat b-lessons b-labs" aria-label="Labs">
      <div role="list" aria-label="Labs">
        {bench.labs.map(l => {
          const st = rowState(bench, l.id), chosen = l.id === bench.lab?.id;
          return (
            <div key={l.id} role="listitem">
              <button className="b-lesson" data-lab={l.id} data-read={st === 'done' ? '' : undefined} data-state={st} aria-current={chosen ? 'true' : undefined} title={l.summary} onClick={() => bench.select(l.id)}>
                <span>{st === 'started' && <i aria-hidden="true" className="b-half">◐ </i>}<b>{l.title}</b> <i className="b-pill">{l.level}</i></span>
                <small>{l.credits.join(' · ')}</small>
                <span className="b-sr">{ROW[st].says}</span>
              </button>
            </div>
          );
        })}
      </div>
      <div className="b-note">
        <span className="b-kicker">One-time setup · Windows</span>
        <span>Open PowerShell in your SkillQuest folder: the folder you downloaded or cloned, the one that contains <code>labs\install.sh</code>. In File Explorer, open that folder, type <b>powershell</b> in the address bar and press Enter. Then run:</span>
        <code>{LAB_SETUP}</code>
        <button className="b-btn" data-size="s" data-kind="quiet" onClick={() => bench.copy(LAB_SETUP)}>⧉ Copy setup command</button>
        <span className="b-small">No Ubuntu (WSL)? <button type="button" className="b-link" onClick={onStable}>Practice the commands in the browser ›</button></span>
      </div>
    </div>
  );
}

function Hints({ bench, lab }: { bench: Labs; lab: Lab }) {
  const n = bench.hintsShown, total = lab.hints.length;
  const opened = useFlash(n, (was, now) => (now as number) > (was as number));   // a hint just opened: it lights once
  return (
    <div className="b-col" data-gap="s">
      <span className="b-small">{n === 0 ? 'None opened. Try it cold first.' : n < total ? 'Each one gives away more.' : 'That was the last one.'}</span>
      {/* round 141: the whole ladder is on show, every rung named by its level; only opened rungs say their hint.
          The next closed rung opens it (same as Hint / H); the ones past it stay shut, so the order still holds. */}
      <ol className="b-hintlist" aria-live="polite">
        {lab.hints.map((h, i) => i < n ? (
          <li key={i} data-age={i === n - 1 ? 'new' : 'old'} data-flash={(opened && i === n - 1) || undefined}>
            <span className="b-rung"><i aria-hidden="true">{i + 1}</i><b>{hintStage(i, total)}</b></span>
            <span>{h}</span>
          </li>
        ) : (
          <li key={i} data-age="shut">
            {i === n
              ? <button type="button" className="b-rung" onClick={bench.hint} aria-label={`Open hint ${i + 1}: ${hintStage(i, total)}`}><i aria-hidden="true">{i + 1}</i><b>{hintStage(i, total)}</b><span className="b-rung-open" aria-hidden="true">Open ▾</span></button>
              : <span className="b-rung" aria-label={`Hint ${i + 1}: ${hintStage(i, total)}, opens after hint ${i}`}><i aria-hidden="true">{i + 1}</i><b>{hintStage(i, total)}</b><span className="b-rung-lock" aria-hidden="true">▾</span></span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* the access bits: switching Start state / After the fix lights the bits that change, once (Stable's PermInspector,
   shared, is untouched; Beta only notes that the view was switched) */
function PermBits({ passed, labId }: { passed: string | undefined; labId: string }) {
  const [switched, setSwitched] = useState(0);
  const flash = useFlash(switched);
  return (
    <div className="b-permbits" data-flash={flash || undefined} onClickCapture={e => { const b = (e.target as HTMLElement).closest('.sq-seg button'); if (b && b.getAttribute('aria-pressed') !== 'true') setSwitched(n => n + 1); }}>
      <PermInspector key={labId + (passed ? ':done' : '')} passed={!!passed} />
    </div>
  );
}

/* THE TRAY on the task card (round 145, Nov 28. Alei: Hands-on must fit one screen, and grow only when something opens).
   The brief is always there; the extras sit in one row of cut tabs at its foot (the Guide's chapter tabs, in small),
   each naming what is inside and how far along it is. One opens at a time, below the row, and the card and the page
   grow to hold it; pressing the open tab again folds it away. */
type TrayId = 'bits' | 'hints' | 'path';
function Copy({ text, what, bench }: { text: string; what: string; bench: Labs }) {
  return <button type="button" className="b-copy" onClick={() => bench.copy(text)} aria-label={`Copy ${what}`} title={`Copy ${what}`}>⧉</button>;
}

function Task({ bench, lab, onStudy, onStable }: { bench: Labs; lab: Lab; onStudy: () => void; onStable: () => void }) {
  const [tray, setTray] = useState<TrayId | null>(null);
  /* a new lab starts with the tray shut; a hint opened from the dock (Hint / H) opens the hints */
  useEffect(() => setTray(null), [lab.id]);
  const shown = bench.hintsShown, total = lab.hints.length;
  const last = useRef(shown);
  useEffect(() => { if (shown > last.current) setTray('hints'); last.current = shown; }, [shown]);
  const hints = total > 0 && !(bench.passed && shown === 0);
  const perm = lab.id === PERM.lab;
  const tabs: { id: TrayId; name: ReactNode; meta: ReactNode }[] = [];
  if (perm) tabs.push({ id: 'bits', name: 'Access bits', meta: null });
  if (hints) tabs.push({ id: 'hints', name: 'Hints', meta: <><b>{shown}</b>/{total}</> });
  if (perm) tabs.push({ id: 'path', name: 'Path', meta: bench.passed ? '3/3 ✓' : '3/3' });
  const open = tabs.some(t => t.id === tray) ? tray : null;
  return (
    <article className="b-glass b-deep b-col b-task" data-z="near" data-lean="left" data-tray={open || undefined} aria-label={lab.title}>
      <div className="b-head">
        <div className="b-col" data-gap="s">
          <span className="b-kicker">{lab.level} · {lab.credits.join(' · ')}</span>
          <h2 className="b-h1">{lab.title}</h2>
        </div>
        <span className="b-grow" />
        <VerifyBadge state={bench.state} />
      </div>
      <p className="b-p b-brief">{lab.summary}</p>
      <ol className="b-labsteps" aria-label="How to do this lab">
        <li><b>Windows, once</b> <span>(PowerShell in your SkillQuest folder):</span> <code>{LAB_SETUP}</code> <Copy text={LAB_SETUP} what="setup command" bench={bench} /></li>
        <li><b>Ubuntu (WSL):</b> <code>sq-lab start {lab.id}</code> <Copy text={`sq-lab start ${lab.id}`} what="lab command" bench={bench} /></li>
        <li><b>Pass:</b> <code>sq-lab check {lab.id}</code> <span>prints <b>Lab passed!</b> and a 6-character code. Enter it in the terminal panel.</span></li>
      </ol>
      {lab.goal && <p className="b-p b-goal"><span className="b-kicker">You'll show</span> <span>{lab.goal}</span></p>}
      {/* (on a desktop the way to practise without WSL is in the lab list's setup note) */}
      <p className="b-small b-nowsl">No Ubuntu (WSL)? <button type="button" className="b-link" onClick={onStable}>Practice the same commands in the browser terminal ›</button></p>
      {tabs.length > 0 && (
        <div className="b-tray">
          <div className="b-traytabs" role="group" aria-label="More for this lab">
            {tabs.map(t => (
              <button key={t.id} type="button" className="b-traytab" aria-expanded={open === t.id} aria-controls="b-traybody" onClick={() => setTray(open === t.id ? null : t.id)}>
                <span>{t.name}</span><small>{t.meta}</small><i aria-hidden="true" />
              </button>
            ))}
          </div>
          {open && (
            <div id="b-traybody" className="b-traybody">
              {open === 'bits' && <PermBits passed={bench.passed} labId={lab.id} />}
              {open === 'hints' && <Hints bench={bench} lab={lab} />}
              {open === 'path' && <PermLabStep passed={bench.passed} onStudy={onStudy} />}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function Terminal({ bench, lab }: { bench: Labs; lab: Lab }) {
  const term = useRef<HTMLPreElement>(null);
  const { lines, from, state } = bench;
  useEffect(() => { const el = term.current; if (el) el.scrollTop = from > 0 ? el.scrollHeight : 0; }, [lab.id, lines.length, from]);
  return (
    <section className="b-glass b-deep b-term" data-z="front" data-settle aria-label="Terminal">
      <div className="b-term-head" aria-hidden="true"><span className="b-term-name">Terminal</span><span>sq-lab · {lab.id}</span><span className="b-grow" /><i /><i /><i /></div>
      <TermLines key={lab.id} ref={term} lines={lines.map(termLine)} from={from} label={`Run sheet for ${lab.title}`} />
      {bench.passed ? (
        <p className="b-verdict b-term-entry" data-tone="ok" data-code="accepted">
          <span aria-hidden="true">✓</span><span className="b-p"><b>Code accepted.</b> Passed on {bench.passed}. Saved in this app. Hints used in Ubuntu are not known here, so this is not rated Cold Solve.</span>
        </p>
      ) : (
        <form className="b-term-entry" onSubmit={e => { e.preventDefault(); bench.verify(); }}>
          <label className="b-kicker" htmlFor={CODE_ID}>Completion code</label>
          <input id={CODE_ID} className="b-code" value={bench.code} onChange={e => bench.setCode(e.target.value)}
            maxLength={6} size={6} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="6 chars"
            readOnly={state === 'verifying'} aria-invalid={bench.rejected ? true : undefined} aria-describedby={CODE_ID + '-note'} />
          <span id={CODE_ID + '-note'} className="b-small" data-tone={bench.rejected ? 'bad' : undefined} role={bench.rejected ? 'alert' : undefined}>
            {bench.rejected ? '✕ ' + bench.rejected : `A pass in Ubuntu prints it: sq-lab check ${lab.id}`}
          </span>
        </form>
      )}
    </section>
  );
}

type Tab = 'labs' | 'task' | 'term';
export function BetaHandsOnStage({ bench, onStudy, onStable }: { bench: Labs; onStudy: () => void; onStable: () => void }) {
  const { lab } = bench;
  const [tab, setTab] = useState<Tab>('task');
  // Stable's "Enter code" asks for the lab view; on a phone that means the Terminal tab, where the code input is
  useEffect(() => { if (bench.view === 'list') setTab('labs'); }, [bench.view]);
  useEffect(() => {
    const open = () => setTab('term');
    window.addEventListener('b-open-term', open);
    return () => window.removeEventListener('b-open-term', open);
  }, []);
  const show = (t: Tab) => { setTab(t); bench.setView(t === 'labs' ? 'list' : 'lab'); };
  return (
    <div className="b-hands" data-tab={tab}>
      <Floor feet />
      <div className="b-hands-tabs b-seg" role="group" aria-label="Show">
        <button className="b-btn" data-size="s" aria-pressed={tab === 'labs'} onClick={() => show('labs')}>Labs</button>
        <button className="b-btn" data-size="s" aria-pressed={tab === 'task'} disabled={!lab} onClick={() => show('task')}>Task</button>
        <button className="b-btn" data-size="s" aria-pressed={tab === 'term'} disabled={!lab} onClick={() => show('term')}>Terminal</button>
        <span className="b-chip" data-tone={bench.passedCount ? 'ok' : undefined}>{bench.passedCount ? '✓' : '○'} passed <b>{bench.passedCount}/{bench.labs.length}</b></span>
      </div>
      <LabList bench={bench} onStable={onStable} />
      {lab && <Task bench={bench} lab={lab} onStudy={onStudy} onStable={onStable} />}
      {lab && <Terminal bench={bench} lab={lab} />}
    </div>
  );
}

export function BetaHandsOnDock({ bench }: { bench: Labs }) {
  const { lab, labs, nextOpen } = bench;
  const total = lab?.hints.length ?? 0;
  const toCode = () => {
    bench.setView('lab');
    window.dispatchEvent(new Event('b-open-term'));
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(CODE_ID)?.focus()));
  };
  let primary = <button className="b-btn" data-kind="main" onClick={toCode}>Enter code</button>;
  if (!lab) primary = <button className="b-btn" data-kind="main" disabled>No labs</button>;
  else if (bench.passed) {
    primary = nextOpen
      ? <button className="b-btn" data-kind="main" onClick={() => bench.select(nextOpen.id)}>Next lab →</button>
      : <button className="b-btn" data-kind="main" disabled>All passed ✓</button>;
  } else if (bench.state === 'verifying') primary = <button className="b-btn" data-kind="main" disabled>Verifying …</button>;
  else if (bench.code.length === 6) primary = <button className="b-btn" data-kind="main" onClick={bench.verify}>Verify code</button>;
  return (
    <>
      <span className="b-count" role="img" aria-label={`${bench.passedCount} of ${labs.length} labs passed`}><b>{pad(bench.passedCount)}</b>/{pad(labs.length)}</span>
      <div className="b-progress b-grow" aria-hidden="true">
        {labs.map(l => <i key={l.id} data-r={bench.passedOn(l.id) ? 'right' : bench.hintsOpened(l.id) > 0 ? 'assisted' : undefined} data-now={(l.id === lab?.id && !bench.passedOn(l.id)) || undefined} />)}
      </div>
      <button className="b-btn" data-kind="quiet" disabled={!lab} onClick={() => lab && bench.copy(`sq-lab start ${lab.id}`)} title="Copy the command that starts this lab" aria-label="Copy lab command">⧉ Copy</button>
      <button className="b-btn" disabled={!lab || bench.hintsShown >= total} onClick={bench.hint} aria-label={total > 0 ? `Hint, ${bench.hintsShown} of ${total} shown` : 'Hint'}>
        Hint {total > 0 && <b>{bench.hintsShown}/{total}</b>} <kbd>H</kbd>
      </button>
      {primary}
    </>
  );
}
