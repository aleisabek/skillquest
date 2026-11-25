import { useEffect, useRef, type ReactNode, type SVGProps } from 'react';
import { useGlide } from '../motion/hooks';
import { ThemeSwitcher } from '../theme/ThemeSwitcher';
import { FieldKit } from '../ref/FieldKit';
import { PracticeRank } from './Rank';
import { FlipValue } from './FlipValue';
import type { KeyContext } from '../ref/reference';

/** a number as two digits (01, 02, ...): step and task counters across the screens */
export const pad = (n: number) => String(n).padStart(2, '0');
/** R-11. A card's breadcrumb. A crumb after the first is dropped WHOLE (with its ›) when the header has no room for
    it, never cut to a partial word: the crumbs wrap, and only the first line is shown (styles/shell.css). */
export function Crumbs({ items }: { items: ReactNode[] }) {
  return (
    <span className="sq-crumbs sq-label">
      {items.map((x, i) => i === 0 ? <span key={i}>{x}</span> : <span key={i} className="sq-crumb-more"><i aria-hidden="true">›</i><span>{x}</span></span>)}
    </span>
  );
}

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

/** `short`: a glyph shown instead of the label on a narrow strip (R-11), so the track picker keeps its room; the full label stays for screen readers */
export interface Stat { label: string; value: string; tone?: 'ok' | 'bad'; priority?: 1 | 2; short?: string }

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
  /** v5: today's lessons with their progress (SkillTrack), drawn inside the rail on a wide screen and as a sideways
      row above the stage on a phone. The CSS shows one or the other; both are the same component. */
  track?: (variant: 'rail' | 'row') => ReactNode;
}

/* THE APP SHELL: five regions (nav, telemetry, stage, evidence, dock) in a fixed order. The grid in styles/shell.css
   places them for each layout and screen size. A new screen only supplies `stage` (and optionally evidence and dock).

   The menu button means "open the nav" in every layout that has one, and the CSS decides what that is: on a wide
   screen the rail widens and the stage reflows beside it; on a phone a drawer slides in over a scrim. Either way the
   nav never sits on top of the card undimmed. */
export function AppShell({ screen, onScreen, stats, telemetryEnd, evidence, stage, evidencePanel, dock, navOpen, onNavOpen, kitClosed = false, keysHere, reserve = false, track }: ShellProps) {
  const scrim = useRef<HTMLButtonElement>(null);
  const row = track?.('row');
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
  const isDrawer = () => !!scrim.current && getComputedStyle(scrim.current).display !== 'none';
  const shell = useRef<HTMLDivElement>(null), menuBtn = useRef<HTMLButtonElement>(null), main = useRef<HTMLElement>(null);
  const closeTo = useRef<'menu' | 'stage'>('menu');
  const choose = (id: ScreenId) => {
    onScreen(id);
    if (isDrawer()) { closeTo.current = 'stage'; onNavOpen(false); }
  };
  /* R-09. THE PHONE DRAWER IS MODAL. While it is open over the scrim, everything behind it is inert (out of Tab order
     and unclickable), and focus starts on the current screen's item. Closing returns focus: to the Menu button after
     Esc or the scrim, to the new screen's stage after choosing one. The desktop rail is never modal. */
  const wasOpen = useRef(false);
  useEffect(() => {
    if (navOpen && isDrawer()) {
      wasOpen.current = true; closeTo.current = 'menu';
      const behind = [...(shell.current?.children ?? [])].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.matches('.sq-nav, .sq-scrim'));
      behind.forEach(el => { el.inert = true; });
      (navlist.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? navlist.current?.querySelector<HTMLElement>('button'))?.focus();
      return () => { behind.forEach(el => { el.inert = false; }); };
    }
    if (!navOpen && wasOpen.current) {
      wasOpen.current = false;
      (closeTo.current === 'stage' ? main.current : menuBtn.current)?.focus({ preventScroll: true });
    }
  }, [navOpen]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Sky />
      <div ref={shell} className="sq-shell" data-evidence={evidence} data-reserve={reserve || undefined} data-nav={navOpen ? 'open' : 'closed'}>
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
          {track?.('rail')}
          <FieldKit closed={kitClosed} here={keysHere} />
          <ThemeSwitcher />
        </nav>

        <div className="sq-telemetry sq-panel">
          <button ref={menuBtn} className="sq-btn sq-menubtn" data-kind="quiet" aria-expanded={navOpen} aria-controls="sq-nav" aria-label="Menu" onClick={() => onNavOpen(!navOpen)}>☰</button>
          {stats.map(s => s.label === 'XP' ? <PracticeRank key="xp" stat={s} /> : (
            <span key={s.label} className="sq-stat" data-tone={s.tone} data-priority={s.priority ?? 1}>
              <span className="sq-label">{s.short ? <><span className="sq-statlong">{s.label}</span><span className="sq-statshort" aria-hidden="true">{s.short}</span></> : s.label}</span><FlipValue value={s.value} />
            </span>
          ))}
          <span className="sq-telemetry-end">{telemetryEnd}</span>
        </div>

        {/* the phone's sideways lesson row: a grid region of its own above the stage (shown under 640px only) */}
        {row && <div className="sq-trackrow">{row}</div>}
        {/* data-fit-bounds: the box the fit ladder measures against (study/fit.ts). Its size comes from the grid. */}
        <main ref={main} className="sq-stage" data-fit-bounds tabIndex={-1}>{stage}</main>
        {evidencePanel}
        {dock}
        <button ref={scrim} className="sq-scrim" aria-label="Close menu" onClick={() => onNavOpen(false)} />
      </div>
    </>
  );
}
