import { useEffect, useRef, type ReactNode, type SVGProps } from 'react';
import { useGlide } from '../motion/hooks';
import { ThemeSwitcher } from '../theme/ThemeSwitcher';
import { FieldKit } from '../ref/FieldKit';
import { PracticeRank } from './Rank';
import type { KeyContext } from '../ref/reference';

/** a number as two digits (01, 02, ...): step and task counters across the screens */
export const pad = (n: number) => String(n).padStart(2, '0');

/* ---------- icons: one 24px stroke set, colored by the text color ---------- */
export const Icon = ({ d, ...p }: { d: string } & SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}><path d={d} /></svg>
);
export const SCREENS = [
  { id: 'today', label: 'Today', d: 'M12 4v2M12 18v2M4 12h2M18 12h2M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  { id: 'study', label: 'Study', d: 'M4 8h13v11H4zM7 8V5h13v11h-3' },
  { id: 'handson', label: 'Hands-on', d: 'M3 5h18v14H3zM7 10l3 2-3 2M12.5 14H16' },
  { id: 'jobprep', label: 'Job prep', d: 'M3 8h18v11H3zM9 8V5h6v3M3 13h18' },
  { id: 'review', label: 'Review', d: 'M5 12a7 7 0 1 1 2.2 5.1M5 18v-4h4' },
  { id: 'guide', label: 'Guide', d: 'M12 7v12M4 5h5a3 3 0 0 1 3 2 3 3 0 0 1 3-2h5v12h-5a3 3 0 0 0-3 2 3 3 0 0 0-3-2H4z' },
] as const;
export type ScreenId = (typeof SCREENS)[number]['id'];

/** The sky behind the glass looks. Pure CSS; the matte family hides it with --sq-sky-display. */
const Sky = () => <><div className="sq-sky" aria-hidden="true"><i className="sq-orbs" /><i className="sq-planet" /><i className="sq-ring" /></div><div className="sq-motif" aria-hidden="true"><i className="sq-motif-a" /><i className="sq-motif-b" /></div></>;

export interface Stat { label: string; value: string; tone?: 'ok' | 'bad'; priority?: 1 | 2 }

interface ShellProps {
  screen: ScreenId;
  onScreen: (id: ScreenId) => void;
  stats: Stat[];
  /** right-hand end of the telemetry strip */
  telemetryEnd?: ReactNode;
  evidence: 'auto' | 'open' | 'closed';
  stage: ReactNode;
  evidencePanel?: ReactNode;
  /** the evidence rail is reserved beside the stage (Study, wide enough): the card never moves when it fills */
  reserve?: boolean;
  dock?: ReactNode;
  navOpen: boolean;
  onNavOpen: (open: boolean) => void;
  /** true while a practice exam is running: the Field kit is closed book, as the real exam is */
  kitClosed?: boolean;
  /** which Keys group is the active screen's (the Field Kit lists it first) */
  keysHere?: KeyContext;
}

/* THE APP SHELL: five regions (nav, telemetry, stage, evidence, dock) in a fixed order. The grid in styles/shell.css
   places them for each layout and screen size. A new screen only supplies `stage` (and optionally evidence and dock).

   The menu button means "open the nav" in every layout that has one, and the CSS decides what that is: on a wide
   screen the rail widens and the stage reflows beside it; on a phone a drawer slides in over a scrim. Either way the
   nav never sits on top of the card undimmed. */
export function AppShell({ screen, onScreen, stats, telemetryEnd, evidence, stage, evidencePanel, dock, navOpen, onNavOpen, kitClosed = false, keysHere, reserve = false }: ShellProps) {
  const scrim = useRef<HTMLButtonElement>(null);
  /* One active marker for the whole nav. It glides from the screen you were on to the one you chose. */
  const navlist = useRef<HTMLDivElement>(null);
  const pill = useGlide<HTMLSpanElement>(navlist, '[aria-current="page"]', screen);
  /* When the nav row is wider than its strip (narrow screens, larger text), say which way there is more to scroll, so
     the cut tab reads as "more this way" instead of "clipped". The CSS fades that edge. */
  useEffect(() => {
    const el = navlist.current; if (!el) return;
    const mark = () => {
      const max = el.scrollWidth - el.clientWidth, x = Math.abs(el.scrollLeft);
      const more = max <= 1 ? '' : x <= 1 ? 'end' : x >= max - 1 ? 'start' : 'both';
      if (more) el.dataset.more = more; else delete el.dataset.more;
    };
    mark();
    el.addEventListener('scroll', mark, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(mark);
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', mark); ro?.disconnect(); };
  }, []);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onNavOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen, onNavOpen]);
  /* A drawer closes once you choose a screen; a widened rail stays as you set it. The scrim is only displayed while
     the nav is a drawer, so this asks the CSS instead of repeating its breakpoint here. */
  const choose = (id: ScreenId) => {
    onScreen(id);
    if (scrim.current && getComputedStyle(scrim.current).display !== 'none') onNavOpen(false);
  };
  return (
    <>
      <Sky />
      <div className="sq-shell" data-evidence={evidence} data-reserve={reserve || undefined} data-nav={navOpen ? 'open' : 'closed'}>
        <nav id="sq-nav" className="sq-nav sq-panel" aria-label="Main">
          <span className="sq-wordmark">SKILLQUEST</span>
          <span className="sq-monogram" aria-hidden="true">SQ</span>
          <div className="sq-navlist" ref={navlist}>
            <span ref={pill} className="sq-navpill sq-m-glide" aria-hidden="true" />
            {SCREENS.map(s => (
              <button key={s.id} className="sq-navitem" aria-current={screen === s.id ? 'page' : undefined} onClick={() => choose(s.id)}>
                <Icon d={s.d} />{s.label}
              </button>
            ))}
          </div>
          <FieldKit closed={kitClosed} here={keysHere} />
          <ThemeSwitcher />
        </nav>

        <div className="sq-telemetry sq-panel">
          <button className="sq-btn sq-menubtn" data-kind="quiet" aria-expanded={navOpen} aria-controls="sq-nav" aria-label="Menu" onClick={() => onNavOpen(!navOpen)}>☰</button>
          {stats.map(s => s.label === 'XP' ? <PracticeRank key="xp" stat={s} /> : (
            <span key={s.label} className="sq-stat" data-tone={s.tone} data-priority={s.priority ?? 1}>
              <span className="sq-label">{s.label}</span><b>{s.value}</b>
            </span>
          ))}
          <span className="sq-telemetry-end">{telemetryEnd}</span>
        </div>

        {/* data-fit-bounds: the box the fit ladder measures against (study/fit.ts). Its size comes from the grid. */}
        <main className="sq-stage" data-fit-bounds>{stage}</main>
        {evidencePanel}
        {dock}
        <button ref={scrim} className="sq-scrim" aria-label="Close menu" onClick={() => onNavOpen(false)} />
      </div>
    </>
  );
}
