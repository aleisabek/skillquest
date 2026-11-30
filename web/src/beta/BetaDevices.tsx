/* B11 · THE DEVICE DIAGRAM on Hands-on (Codex's A17 idea, rebuilt). An opt-in trial (Look › Trials), off by default:
   a Devices tab on the lab card. Four devices on one wire (laptop, router, firewall, server) are buttons; choosing one
   opens its part of THIS lab's own brief, beside the diagram on a desktop and under it on a phone. Esc or "Back to
   overview" closes it and returns the focus to the device. The choice wears the Apply colour (the room's data-action).
   Nothing new is written about a lab: every line shown is the lab's existing text.
   - Laptop, your Windows PC: the one-time setup command and where the completion code goes (the brief's steps 1 and 3).
   - Server, Ubuntu (WSL): where the lab runs: the start command, the mission as `sq-lab start` prints it, the check.
   - Router and firewall: the lines of the lab's own summary, goal and mission that talk about the network or about
     what is let through. A lab with none says so plainly, and its device is drawn quieter (most labs run on one
     machine). Hints are never shown here: they keep their own ladder.
   Better than the blueprint: it works for every lab, not one; it never invents a role for a device; the art is a
   line drawing in the app's own strokes, not product photos. Not copied: Codex's device art, its floor grid, its
   layout and its web-down wording. */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { LAB_SETUP, type Lab } from '../handson/labs';
import { lineReveal } from './sq-motion';

type Dev = 'laptop' | 'router' | 'firewall' | 'server';
const NET = /\b(networks?|router|routes?|gateway|subnet|IPs?|IP address|address(es)?|internet|https?:\/\/\S+|ports?|ssh|remote|sweep)\b/i;
/* B18 (Codex review 150): a line about this same machine (localhost, 127.0.0.1) is the server's business, never the
   router's: a service down on localhost is not a network fault, and the diagram must not teach that it is */
const LOCAL = /\blocalhost\b|\b127\.0\.0\.1\b|\b0\.0\.0\.0\b|::1\b/i;
/* a firewall line is about what is let in or out; a port alone is the network's business, not a rule to change */
const EDGE = /\b(firewall|ufw|iptables|nftables|public|internet|blocked|expos\w*)\b/i;

/* the line drawings: 48 × 48, one stroke weight, currentColor */
const ART: Record<Dev, ReactNode> = {
  laptop: <><rect x="10" y="11" width="28" height="19" rx="2" /><path d="M6 36h36l-3 4H9z" /><path d="M21 33h6" /></>,
  router: <><rect x="7" y="24" width="34" height="11" rx="3" /><path d="M14 24 11 11M34 24l3-13" /><circle cx="14" cy="29.5" r="1" /><circle cx="19" cy="29.5" r="1" /><circle cx="24" cy="29.5" r="1" /><path d="M30 29.5h6" /></>,
  firewall: <><rect x="8" y="11" width="32" height="26" rx="2" /><path d="M8 19.7h32M8 28.3h32M19 11v8.7M29 11v8.7M14 19.7v8.6M24 19.7v8.6M34 19.7v8.6M19 28.3V37M29 28.3V37" /></>,
  server: <><rect x="13" y="6" width="22" height="36" rx="2" /><path d="M17 13h14M17 18h14M17 23h14" /><circle cx="24" cy="34" r="1.6" /></>,
};
const NAME: Record<Dev, string> = { laptop: 'Laptop', router: 'Router', firewall: 'Firewall', server: 'Server' };
const ROLE: Record<Dev, string> = {
  laptop: 'Your Windows PC', router: 'The way between machines', firewall: 'What is let through', server: 'Ubuntu (WSL), where the lab runs',
};
/** the order on the wire, and where each sits in the 2 × 2 drawing */
const WIRE: Dev[] = ['laptop', 'router', 'firewall', 'server'];

/** what the lab's own text gives the router and the firewall (the laptop and the server always have a part) */
function rolesOf(lab: Lab): { net: string[]; edge: string[] } {
  const lines = [lab.summary, lab.goal, ...lab.mission].filter((t): t is string => !!t && !!t.trim());
  /* in a lab whose brief points at localhost, a line that only names a port is about that same machine too */
  const oneBox = lines.some(t => LOCAL.test(t));
  const net = [...new Set(lines.filter(t => NET.test(t) && !LOCAL.test(t) && !(oneBox && !NET.test(t.replace(/\bports?\b/gi, '')))))];
  const edge = [...new Set(lines.filter(t => EDGE.test(t)))];
  return { net, edge };
}
/** Alei, Nov 30 (Codex 150): the diagram is only offered where device roles matter, i.e. the lab's own text gives the
    router or the firewall a part. A lab that runs on one machine keeps its plain brief. */
export const hasDeviceRoles = (lab: Lab): boolean => { const r = rolesOf(lab); return r.net.length > 0 || r.edge.length > 0; };

export function Devices({ lab, copy }: { lab: Lab; copy: (text: string) => void }) {
  const [dev, setDev] = useState<Dev | null>(null);
  const last = useRef<Dev | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const btns = useRef<Partial<Record<Dev, HTMLButtonElement | null>>>({});
  useEffect(() => setDev(null), [lab.id]);
  /* the chosen part's lines arrive one after another (B2's line reveal; still under Calm) */
  useEffect(() => { if (panel.current) lineReveal(panel.current.querySelectorAll(':scope > *')); }, [dev, lab.id]);
  const { net, edge } = rolesOf(lab);
  const has: Record<Dev, boolean> = { laptop: true, server: true, router: net.length > 0, firewall: edge.length > 0 };
  const choose = (d: Dev) => { last.current = d; setDev(cur => (cur === d ? null : d)); };
  const close = () => { setDev(null); const d = last.current; if (d) requestAnimationFrame(() => btns.current[d]?.focus()); };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => { if (e.key === 'Escape' && dev) { e.stopPropagation(); close(); } };
  const cmd = (text: string, what: string) => (
    <p className="b-dev-cmd"><code>{text}</code> <button type="button" className="b-copy" onClick={() => copy(text)} aria-label={`Copy ${what}`} title={`Copy ${what}`}>⧉</button></p>
  );
  const quoted = (list: string[]) => <ul className="b-dev-lines">{list.map((t, i) => <li key={i}>{t.trim()}</li>)}</ul>;
  const part = (d: Dev): ReactNode => {
    switch (d) {
      case 'laptop': return <>
        <p className="b-p"><b>Once, in PowerShell</b> in your SkillQuest folder:</p>
        {cmd(LAB_SETUP, 'setup command')}
        <p className="b-p"><b>When it passes,</b> Ubuntu prints a 6-character code. Enter it in the terminal panel here.</p>
      </>;
      case 'server': return <>
        <p className="b-p"><b>Start it</b> in Ubuntu (WSL):</p>
        {cmd(`sq-lab start ${lab.id}`, 'lab command')}
        {lab.mission.length > 0 && <><span className="b-kicker">The mission, as it prints</span>{quoted(lab.mission)}</>}
        <p className="b-p"><b>Check it:</b></p>
        {cmd(`sq-lab check ${lab.id}`, 'check command')}
      </>;
      case 'router': return net.length
        ? <><span className="b-kicker">What this lab says about the network</span>{quoted(net)}</>
        : <p className="b-p">Nothing in this lab’s brief crosses a network: it all happens on one machine, so there is no router step.</p>;
      case 'firewall': return edge.length
        ? <><span className="b-kicker">What this lab says about what gets through</span>{quoted(edge)}</>
        : <p className="b-p">This lab’s brief has no firewall rule or open port to change.</p>;
    }
  };
  return (
    <div className="b-dev" onKeyDown={onKey}><div className="b-dev-grid">
      <div className="b-dev-map" role="group" aria-label="Lab devices: choose one to open its part of the brief">
        <svg className="b-dev-wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M25 27H75V73H25" vectorEffect="non-scaling-stroke" />
        </svg>
        {WIRE.map(d => (
          <button key={d} ref={el => { btns.current[d] = el; }} type="button" className="b-dev-node" data-dev={d}
            aria-pressed={dev === d} data-quiet={!has[d] || undefined} aria-controls="b-dev-brief"
            aria-label={`${NAME[d]}: ${ROLE[d]}${has[d] ? '' : '. No step in this lab'}`} onClick={() => choose(d)}>
            <svg viewBox="0 0 48 48" aria-hidden="true">{ART[d]}</svg>
            <span className="b-dev-name">{NAME[d]}</span>
            <small aria-hidden="true">{has[d] ? ROLE[d] : 'no step here'}</small>
          </button>
        ))}
      </div>
      <section id="b-dev-brief" className="b-dev-brief" aria-live="polite" aria-label="Lab brief">
        <span className="b-kicker">Lab brief{dev ? ` · ${NAME[dev]}` : ''}</span>
        <div ref={panel} className="b-col" data-gap="s">
          {dev ? <>
            <h3 className="b-dev-h">{ROLE[dev]}</h3>
            {part(dev)}
            <button type="button" className="b-btn b-backto" data-size="s" data-kind="quiet" onClick={close}>‹ Back to overview <kbd>Esc</kbd></button>
          </> : <>
            <p className="b-p b-brief">{lab.summary}</p>
            <p className="b-small">Choose a device to open its part of this lab. The laptop and the server are where you work; a quiet device has no step in this lab.</p>
          </>}
        </div>
        <p className="b-small b-dev-foot">A picture of the roles, not a real network: the lab runs in Ubuntu (WSL) on this PC.</p>
      </section>
    </div></div>
  );
}
