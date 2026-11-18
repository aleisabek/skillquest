/* THE FIELD KIT: ports, defender commands, ATT&CK tactics and OWASP risks, and the keyboard, one search box over all
   of it. A native popover like the Look picker (Esc and a click outside close it, focus goes back to the button).
   Opened by its nav button or "?". CLOSED BOOK during a running practice exam: the button is disabled and "?" does
   nothing, because the real exam has no reference sheet. Content: ref/reference.ts. */
import { PopClose } from '../shell/PopClose';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { COMMANDS, KEYS, matches, PORTS, RISKS, TACTICS, type KeyContext } from './reference';

type Tab = 'ports' | 'cmds' | 'attack' | 'keys';
const TABS: [Tab, string][] = [['ports', 'Ports'], ['cmds', 'Commands'], ['attack', 'ATT&CK · OWASP'], ['keys', 'Keys']];

export function FieldKit({ closed, here }: { closed: boolean; here?: KeyContext }) {
  const pop = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), btn = useRef<HTMLButtonElement>(null);
  /* where focus was when "?" opened it: the button's own popoverTarget hands focus back by itself, a key press does not */
  const from = useRef<HTMLElement | null>(null);
  const [tab, setTab] = useState<Tab>('ports');
  const [q, setQ] = useState('');
  /* PRINT: the print copy exists from the click until the browser says printing is over (afterprint fires when the
     dialog or preview closes, printed or not), so the kit is left open on the same section and search */
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener('afterprint', done);
    const t = requestAnimationFrame(() => window.print());
    return () => { cancelAnimationFrame(t); window.removeEventListener('afterprint', done); };
  }, [printing]);
  const print = () => setPrinting(true);
  /* "?" opens it from anywhere that is not a text box; an exam starting closes it */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || closed) return;
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault(); from.current = document.activeElement as HTMLElement | null; pop.current?.showPopover();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closed]);
  useEffect(() => { if (closed && pop.current?.matches(':popover-open')) pop.current.hidePopover(); }, [closed]);
  /* the popover's own focusing steps put focus on its autofocus element as it opens (React would only focus on mount) */
  useEffect(() => { input.current?.setAttribute('autofocus', ''); }, []);
  /* the native toggle event (React's onToggle does not reach popovers in every engine): opening focuses the search box */
  useEffect(() => {
    const el = pop.current; if (!el) return;
    const on = (e: Event) => {
      if ((e as ToggleEvent).newState === 'open') { input.current?.focus(); return; }
      /* closed: if focus was left on nothing (it was inside the kit), put it back where "?" was pressed, or on the button */
      const back = from.current; from.current = null;
      if (document.activeElement === document.body || !document.activeElement) (back?.isConnected ? back : btn.current)?.focus({ preventScroll: true });
    };
    el.addEventListener('toggle', on);
    return () => el.removeEventListener('toggle', on);
  }, []);

  const ports = PORTS.filter(p => matches(q, p.port, p.name, p.note, p.insecure ?? ''));
  const cmds = COMMANDS.map(g => ({ ...g, items: g.items.filter(c => matches(q, c.cmd, c.does, g.group)) })).filter(g => g.items.length);
  const tactics = TACTICS.filter(t => matches(q, t.id, t.name, t.catch)), risks = RISKS.filter(r => matches(q, r.name, r.prevent));
  /* the active screen's keys first, marked; Anywhere next; the rest after, in their usual order */
  const rank = (id: KeyContext) => id === here ? 0 : id === 'any' ? 1 : 2;
  const keys = KEYS.map(k => ({ ...k, keys: k.keys.filter(([a, b]) => matches(q, a, b, k.where)) })).filter(k => k.keys.length)
    .sort((a, b) => rank(a.id) - rank(b.id));
  const data = { ports, cmds, tactics, risks, keys };
  const count: Record<Tab, number> = { ports: ports.length, cmds: cmds.reduce((n, g) => n + g.items.length, 0), attack: tactics.length + risks.length, keys: keys.reduce((n, k) => n + k.keys.length, 0) };

  /* R-13: the section tabs follow the ARIA tabs pattern: one Tab stop (the selected tab), Left/Right (and Home/End)
     move the selection and the focus together */
  const onTabKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const ids = TABS.map(t => t[0]), i = ids.indexOf(tab);
    const to = e.key === 'ArrowRight' ? (i + 1) % ids.length : e.key === 'ArrowLeft' ? (i - 1 + ids.length) % ids.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    const next = ids[to] as Tab;
    setTab(next);
    requestAnimationFrame(() => document.getElementById(`sq-kit-tab-${next}`)?.focus());
  };
  return (
    <>
      <button ref={btn} className="sq-btn sq-kitbtn" data-kind="quiet" popoverTarget="sq-kit" disabled={closed} aria-label="Field Kit"
        title={closed ? 'Closed book during a practice exam, as on the real one' : 'Field kit: ports, commands, ATT&CK, OWASP, keys (?)'}>
        ⌗ <span>Kit</span>
      </button>
      {/* portalled to <body>: the button sits in the nav, and a closed phone drawer is visibility: hidden, which a popover
          inside it would inherit (opened by "?", it would be there but invisible and unfocusable) */}
      {createPortal(<div ref={pop} id="sq-kit" popover="auto" className="sq-popover sq-panel sq-kit" aria-label="Field kit">
        <div className="sq-kit-head">
          <div className="sq-kit-searchrow">
          <input ref={input} type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search: 445, ssh, ldap, lateral…" aria-label="Search the field kit" spellCheck={false} />
          <PopClose target="sq-kit" label="the Field Kit" />
          </div>
          <div className="sq-seg sq-kit-tabs" role="tablist" aria-label="Section">
            {TABS.map(([id, name]) => (
              <button key={id} id={`sq-kit-tab-${id}`} role="tab" aria-selected={tab === id} aria-controls="sq-kit-panel" tabIndex={tab === id ? 0 : -1}
                onClick={() => setTab(id)} onKeyDown={onTabKey}>
                {name}{q && <b className="sq-kit-n"> {count[id]}</b>}
              </button>
            ))}
          </div>
        </div>
        <div className="sq-kit-body" id="sq-kit-panel" role="tabpanel" aria-labelledby={`sq-kit-tab-${tab}`}>
          <KitSection tab={tab} data={data} here={here} />
          {count[tab] === 0 && <p className="sq-dsmall">Nothing here matches “{q}”.{(Object.keys(count) as Tab[]).filter(t => count[t]).map(t => <> <button key={t} className="sq-linkbtn" onClick={() => setTab(t)}>{TABS.find(x => x[0] === t)![1]} has {count[t]}</button></>)}</p>}
        </div>
        <div className="sq-kit-foot">
          <button className="sq-btn" data-kind="quiet" onClick={print} disabled={count[tab] === 0}
            title="Print this section, or choose Save as PDF in the print dialog">⎙ Print / Save PDF</button>
        </div>
      </div>, document.body)}
      {/* THE PRINT COPY: the active section with every row the search keeps, in normal page flow (not the popover's
          top layer, which cannot run across pages). Rendered only while printing; styles/shell.css @media print. */}
      {printing && createPortal(
        <div className="sq-kit-print">
          <h1>SkillQuest Field Kit · {TABS.find(x => x[0] === tab)![1]}</h1>
          <p className="sq-kit-print-filter">{q.trim() ? `Filtered by “${q.trim()}”: ${count[tab]} matching ${count[tab] === 1 ? 'entry' : 'entries'}.` : `All ${count[tab]} entries.`}</p>
          <KitSection tab={tab} data={data} />
        </div>, document.body)}
    </>
  );
}

type KitData = { ports: typeof PORTS; cmds: typeof COMMANDS; tactics: typeof TACTICS; risks: typeof RISKS; keys: (typeof KEYS)[number][] };
/** One section's rows, the same on screen and in the print copy. */
function KitSection({ tab, data, here }: { tab: Tab; data: KitData; here?: KeyContext }) {
  const { ports, cmds, tactics, risks, keys } = data;
  return <>
    {tab === 'ports' && (
      <table className="sq-kit-table">
        {/* a wide kit is a table; a narrow one (styles/shell.css, @container sq-kit) stacks each description under its port */}
        <thead><tr><th>Port</th><th>Protocol</th><th>What it is</th></tr></thead>
        <tbody>{ports.map(p => (
          <tr key={p.port + p.name} data-secure={p.secure || undefined}>
            <td><b>{p.port}</b><small>{p.proto}</small></td>
            <td>{p.name}{p.secure && <small className="sq-kit-tls">encrypted</small>}</td>
            <td>{p.note}{p.insecure && <small> · replaces {p.insecure}</small>}</td>
          </tr>))}
        </tbody>
      </table>
    )}
    {tab === 'cmds' && cmds.map(g => (
      <section key={g.group} className="sq-kit-group">
        <span className="sq-label">{g.group}</span>
        <dl>{g.items.map(c => <div key={c.cmd}><dt><code>{c.cmd}</code></dt><dd>{c.does}</dd></div>)}</dl>
      </section>
    ))}
    {tab === 'attack' && <>
      <section className="sq-kit-group">
        <span className="sq-label">MITRE ATT&CK tactics · what a defender watches for</span>
        <dl>{tactics.map(t => <div key={t.id}><dt><b>{t.name}</b> <small>{t.id}</small></dt><dd>{t.catch}</dd></div>)}</dl>
      </section>
      <section className="sq-kit-group">
        <span className="sq-label">OWASP Top 10 risks · first line of prevention</span>
        <dl>{risks.map(r => <div key={r.name}><dt><b>{r.name}</b></dt><dd>{r.prevent}</dd></div>)}</dl>
      </section>
    </>}
    {tab === 'keys' && keys.map(k => (
      <section key={k.id} className="sq-kit-group" data-keys={k.id} data-here={k.id === here || undefined}>
        <span className="sq-label">{k.id === here ? `On this screen · ${k.where}` : k.where}</span>
        <dl className="sq-kit-keys">{k.keys.map(([a, b]) => <div key={a}><dt><kbd>{a}</kbd></dt><dd>{b}</dd></div>)}</dl>
      </section>
    ))}
  </>;
}
