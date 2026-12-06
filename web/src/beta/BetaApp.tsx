/* SKILLQUEST BETA: the 3D glass edition. Its own shell, pages and styles (beta.css); it shares only the data with
   Stable: the saved progress, the questions, lessons and labs, and the review schedule. Drills, job prep and practice
   paths run inside Beta too (BetaDrill.tsx, Dec 6) on Stable's own drill logic (drill/drills.ts), so nothing in a study
   day reloads into Stable. Only Settings › Version switches edition, and only when you press it. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { tracks } from '../data/model';
import { engine } from '../engine/engine';
import { useGuide } from '../guide/lessons';
import { useLabs } from '../handson/labs';
import { useReview } from '../review/journal';
import { ToastHost } from '../shell/Toast';
import { pad } from '../shell/AppShell';
import { FieldKit } from '../ref/FieldKit';
import type { KeyContext } from '../ref/reference';
import { useGlide } from '../motion/hooks';
import { buildDueQueue } from '../state/record';
import { useProgress } from '../state/store';
import { useSession } from '../study/useSession';
import { useToday } from '../today/loop';
import { switchEdition } from '../edition';
import { PATHS, useDrills } from '../drill/drills';
import type { FocusStop } from '../today/loop';
import { BetaDrillDock, BetaDrillStage, drillBetaStats, PractiseCtx, type DrillActions } from './BetaDrill';
import { BetaConsoleDock, BetaConsoleStage, consoleBetaStats, HandsModes, type HandsMode } from './BetaConsole';
import { BetaJobPrepDock, BetaJobPrepStage, type JobList } from './BetaJobPrep';
import { useJobPrep } from '../jobprep/goals';
import { BetaStudyDock, BetaStudyStage } from './BetaStudy';
import { BetaTodayDock, BetaTodayStage } from './BetaToday';
import { BetaGuideDock, BetaGuideStage } from './BetaGuide';
import { BetaHandsOnDock, BetaHandsOnStage } from './BetaHandsOn';
import { BetaReviewDock, BetaReviewStage } from './BetaReview';
import { BetaOpening, REPLAY_OPENING } from './BetaOpening';
import { Nameplate } from './BetaNameplate';
import { KitIcon, RailIcon } from './BetaIcons';
import { calmLabel, CalmScene, type CalmFrom, type CalmState, Flap, SoundSection, SoundToggle, useLessonLineFx, useRankUpFx, useUiSound, usePopoverOrigin, TrialsSection, WorldSwitch } from './BetaFx';

export type Page = 'today' | 'study' | 'guide' | 'handson' | 'jobprep' | 'review';
/* the six pages, in Stable's rail order (Job prep has its own Beta page since Dec 6); their rail icons are Beta's own,
   each acting out its page on hover (BetaIcons.tsx) */
export const PAGES: { id: Page; label: string }[] = [
  { id: 'today', label: 'Today' }, { id: 'study', label: 'Study' }, { id: 'handson', label: 'Hands-on' },
  { id: 'jobprep', label: 'Job prep' },   { id: 'review', label: 'Review' }, { id: 'guide', label: 'Guide' },
];
/* THE LOOK (60-30-10): a dark room, Steel Mist as the second colour, and one loud colour that contrasts with the room
   for the one next action. Saved on this device and set on <html> in a layout effect, before the first paint, so the
   page never flashes the wrong one. An old saved choice (emerald, cobalt…) is not in the list, so it falls back to Forest. */
const ACCENTS = [
  // Forest left the picker on 2026-11-26 (Alei: Abyss and Night are the brass looks); a saved 'forest' falls back to Abyss
  { id: 'abyss', name: 'Abyss · brass' }, { id: 'night', name: 'Night · brass' },
  { id: 'midnight', name: 'Midnight · amethyst' }, { id: 'wine', name: 'Wine · teal' }, { id: 'graphite', name: 'Graphite · cobalt' },
] as const;
type Accent = (typeof ACCENTS)[number]['id'];
const ACCENT_KEY = 'skillquest-web:beta-accent';
function readAccent(): Accent {
  try { const v = localStorage.getItem(ACCENT_KEY); if (ACCENTS.some(x => x.id === v)) return v as Accent; } catch { /* blocked: the default */ }
  return 'abyss';
}
function useAccent() {
  const [accent, setRaw] = useState<Accent>(readAccent);
  useLayoutEffect(() => { document.documentElement.dataset.accent = accent; }, [accent]);   // before the first paint, Beta only
  const set = (v: Accent) => { setRaw(v); try { localStorage.setItem(ACCENT_KEY, v); } catch { /* this visit only */ } };
  return [accent, set] as const;
}

export interface BStat { label: string; value: string; tone?: 'ok' | 'bad' | 'due' | 'xp'; wide?: boolean }

/* CALM. Beta has no look picker, so it reads Stable's own motion setting (the same prefs on this device) and the
   system's reduced-motion setting, and its toggle writes back to the same place. */
const PREFS = 'skillquest-web:prefs';
function readPrefs(): Record<string, unknown> {
  try { const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}'); return p && typeof p === 'object' ? p : {}; } catch { return {}; }
}
/* Two sources, kept apart: the OS setting (followed live, so switching it while the app is open takes effect at
   once) and the choice saved in the app. Either one makes the app calm (no motion).
   B10 · Calm §B (Alei, Nov 28): only the app's own Calm silences sound (html[data-calm-from="app"], read by sq-sound);
   the system's setting alone stills motion and leaves sound to the Sound switch and its level. When Calm comes from
   the system, the switch says "Calm (system)". */
function useCalm(): CalmState {
  const os = useMedia('(prefers-reduced-motion: reduce)');
  const [saved, setSaved] = useState(() => readPrefs().motion === 'calm');
  const calm = os || saved;
  const from: CalmFrom = saved ? 'app' : os ? 'system' : '';
  useEffect(() => {
    document.documentElement.dataset.motion = calm ? 'calm' : 'full';
    if (from) document.documentElement.dataset.calmFrom = from; else delete document.documentElement.dataset.calmFrom;
  }, [calm, from]);
  const setCalm = (on: boolean) => {
    try { localStorage.setItem(PREFS, JSON.stringify({ ...readPrefs(), motion: on ? 'calm' : 'full' })); } catch { /* saved for this visit only */ }
    setSaved(on);
  };
  return { calm, from, setCalm };
}

/* B10 · Calm §B 5: a first-load hint, once on this device and only when the system asks for less motion (and the app's
   own Calm is not what made it calm). It waits for the intro to finish, says it in one status line (the toast's look,
   never focus or a click), and is gone after a reading time. */
const CALM_HINT_KEY = 'skillquest-beta:calm-hint';
const CALM_HINT_MS = 6000;
function CalmHint({ from, ready }: { from: CalmFrom; ready: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!ready || from !== 'system') return;
    try { if (localStorage.getItem(CALM_HINT_KEY)) return; localStorage.setItem(CALM_HINT_KEY, '1'); } catch { /* still once per visit */ }
    setShow(true);
    const t = setTimeout(() => setShow(false), CALM_HINT_MS);
    return () => clearTimeout(t);
  }, [ready, from]);
  return show ? <div className="sq-toast b-calmhint" role="status">Calm is on because your system asks for less motion.</div> : null;
}

/* the wide sidebar needs the room: from 1100px wide (Stable opens its rail from 1024px) */
function useMedia(q: string) {
  const [on, setOn] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => setOn(m.matches); m.addEventListener('change', f); f(); return () => m.removeEventListener('change', f); }, [q]);
  return on;
}
/* THE RAIL'S SHAPE, drawn to its real size so the steps stay at 45 degrees at any height: the panel and its lit
   edge are one SVG behind the rail. The edge runs straight, steps out, bows through the middle to a notch at its
   widest point, and steps back in at the foot; a fainter line follows just inside it. */
/* THE PILL IS THE SWITCH (round 147, Nov 28, Alei): the glowing tick at the bow's widest point folds the sidebar to its
   icons and opens it again. It is drawn in the same SVG, with a wider invisible hit area around it, and works from the
   keyboard (Tab, then Enter or Space). */
function RailShape({ rail, wide, onToggle }: { rail: RefObject<HTMLElement | null>; wide: boolean; onToggle?: () => void }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  /* an effect, not a layout effect: the rail is a later sibling, so its ref is only attached once this commit is done */
  useEffect(() => {
    const el = rail.current; if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.offsetWidth, h: el.offsetHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [rail]);
  const { w, h } = box;
  if (!w || h < 300) return null;
  const big = w > 150, step = big ? 12 : 6, bow = big ? 24 : 10, top = big ? 70 : 54;
  const e = w - 1, o = e + step, b = e + bow, m = Math.round(h / 2);
  const run = `V${top} L${o} ${top + step} V${m - 150} C${o} ${m - 80} ${b} ${m - 70} ${b} ${m - 18} L${b - 7} ${m} L${b} ${m + 18} C${b} ${m + 70} ${o} ${m + 80} ${o} ${m + 150} V${h - top - step} L${e} ${h - top} V${h}`;
  return (
    <svg className="b-railshape" width={w + bow + 12} height={h} aria-hidden="true">
      <defs>
        <linearGradient id="b-railfill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--panel)' }} /><stop offset="1" style={{ stopColor: 'var(--deep)' }} />
        </linearGradient>
      </defs>
      <path className="b-railshape-fill" d={`M0 0 L${e} 0 ${run} L0 ${h} Z`} fill="url(#b-railfill)" />
      <path className="b-railshape-inner" d={`M${e} 0 ${run}`} transform="translate(-6 0)" fill="none" />
      <path className="b-railshape-line" d={`M${e} 0 ${run}`} fill="none" />
      <path className="b-railshape-tick" d={`M${o + 5} ${top + step + 10} V${top + step + 34} M${o + 5} ${h - top - step - 34} V${h - top - step - 10}`} fill="none" />
      {onToggle ? (
        <g className="b-railpill" role="button" tabIndex={0} aria-label={wide ? 'Collapse sidebar' : 'Expand sidebar'} aria-expanded={wide}
          onClick={onToggle} onKeyDown={ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onToggle(); } }}>
          <title>{wide ? 'Collapse sidebar' : 'Expand sidebar'}</title>
          <rect className="b-railpill-hit" x={b - 8} y={m - 30} width={28} height={60} rx={8} />
          <path className="b-railshape-tick b-railpill-tick" d={`M${b + 6} ${m - 10} V${m + 10}`} fill="none" />
          <path className="b-railpill-chev" d={wide ? `M${b + 14} ${m - 4} L${b + 11} ${m} L${b + 14} ${m + 4}` : `M${b + 11} ${m - 4} L${b + 14} ${m} L${b + 11} ${m + 4}`} fill="none" />
        </g>
      ) : <path className="b-railshape-tick" d={`M${b + 6} ${m - 10} V${m + 10}`} fill="none" />}
    </svg>
  );
}

const KIT_HERE: Record<Page, KeyContext> = { today: 'today', study: 'study', handson: 'labs', jobprep: 'jobprep', review: 'review', guide: 'guide' };
const TRACK_SAYS = { read: 'Read', skip: 'Healthy', todo: 'To read' } as const;

export function BetaApp() {
  const [accent, setAccent] = useAccent();
  const [page, setPageRaw] = useState<Page>('today');
  const [from, setFrom] = useState<Page | null>(null);
  /* MORE FOR TODAY: open over Today only, and closed whenever you leave it */
  const [more, setMoreRaw] = useState(false);
  const setPage = (p: Page) => { setFrom(null); setPageRaw(p); setMoreRaw(false); };
  /* EVERY WAY IN HAS A WAY OUT (Nov 28, Alei): a page opened from another page (a lesson, a lab, a session, the
     review list from Today) remembers where you came from; the header then offers "‹ Back to …" and Esc takes it */
  const go = (p: Page) => { setFrom(p === page ? from : page); setPageRaw(p); setMoreRaw(false); };
  const [trackId, setTrackId] = useState('sec');
  const session = useSession(trackId);
  const bench = useLabs();
  const guide = useGuide();
  const today = useToday(page === 'today');
  const review = useReview();
  const { S, status } = useProgress();
  const calmState = useCalm();
  const { calm, from: calmFrom, setCalm } = calmState;
  const appCalm = calmFrom === 'app';   // only the app's own Calm keeps the app silent (Calm §B 1)
  const [openingDone, setOpeningDone] = useState(false);

  const changeTrack = (id: string) => { setTrackId(id); session.restart(id); };
  /* a session started from another page remembers it, and the finished session offers the way back */
  const studyTrack = (id: string) => { changeTrack(tracks.some(t => t.id === id) ? id : trackId); setFrom(page === 'study' ? null : page); setPageRaw('study'); setMoreRaw(false); };
  const studyDue = () => { session.restartWith(buildDueQueue()); setFrom(page === 'study' ? null : page); setPageRaw('study'); setMoreRaw(false); };
  /* Hands-on: the WSL labs, or one of the two browser consoles (kept, so a finished set comes back to its console) */
  const [handsMode, setHandsMode] = useState<HandsMode>('labs');
  const openLab = (id: string) => { bench.select(id); setHandsMode('labs'); go('handson'); };
  const openLesson = (id: string) => { guide.select(id); go('guide'); };
  /* DRILLS (Stable's useDrills): a run belongs to the page it was started from and takes that page's card and dock while
     it lasts. It is held here, so an exam's clock or a half-typed query survives a trip to another page. */
  const drills = useDrills();
  const jobs = useJobPrep();
  const [jobList, setJobListRaw] = useState<JobList>('goals');
  /* Practice is a list: on a one-pane layout it must be the pane shown, not hidden behind an open goal */
  const setJobList = (l: JobList) => { setJobListRaw(l); if (l === 'practice') jobs.setView('list'); };
  const drill = drills.run && drills.run.home === page ? drills.run : null;
  const consoleKind = page === 'handson' && !drill && handsMode !== 'labs' ? handsMode : null;
  const drillActions: DrillActions = { onStudy: studyTrack, onLab: openLab, onPbq: () => go('jobprep'), onReview: () => go('review') };
  /* the exam-focus stops: a PBQ round and a practice exam live on Job prep (their home), the weak skill on Today */
  const onFocus = (stop: FocusStop) => {
    if (stop.k === 'weak' && stop.skillId) drills.start.skill(stop.skillId, 'today');
    else if (stop.k === 'pbq') { if (drills.start.pbq()) go('jobprep'); }
    else if (stop.k === 'exam') { if (drills.start.exam('secplus8', 20)) go('jobprep'); }
  };
  /* a learning path's next step: a Terminal set (Hands-on, then its lab) or a policy set (here, then its PBQ) */
  const onPath = (id: keyof typeof PATHS) => { if (drills.start.path(id) && PATHS[id].lab) { setHandsMode('term'); go('handson'); } };
  /* the Orbital Core's Practise: a Terminal drill on that skill, on Hands-on (the skills map closes first) */
  const practise = (skill: string) => {
    document.querySelector<HTMLDialogElement>('dialog[open].b-orb')?.close();
    if (drills.start.term(0, skill)) { setHandsMode('term'); go('handson'); }
  };
  const label = PAGES.find(p => p.id === page)!.label;
  /* THE SIDEBAR: wide (Stable's open rail: names, today's lessons, Kit and Look) when the window has room, narrow
     (icons) on a smaller window. It stays put while More for today is open (motion pass, 2026-11-26): its slide
     re-laid out the whole page on every frame, which made the sheet and the doors stutter at about 30 fps, and the
     tiles fit just as well beside the wide rail (77-100% at every checked size, against 78-99% before). */
  const roomy = useMedia('(min-width: 1100px)');
  /* the rail's glowing pill folds or opens the sidebar by hand; the choice is kept on this device. Folded is always
     allowed; opened only from 1024px, where the pages still have room beside the wide rail. */
  const [railPref, setRailPref] = useState<'wide' | 'narrow' | null>(() => { const r = readPrefs().rail; return r === 'wide' || r === 'narrow' ? r : null; });
  const canWide = useMedia('(min-width: 1024px)');
  const rail = railPref === 'narrow' ? 'narrow' : railPref === 'wide' && canWide ? 'wide' : roomy ? 'wide' : 'narrow';
  const toggleRail = () => {
    const next = rail === 'wide' ? 'narrow' : 'wide';
    setRailPref(next);
    try { localStorage.setItem(PREFS, JSON.stringify({ ...readPrefs(), rail: next })); } catch { /* this visit only */ }
  };
  /* today's lessons as Stable's skill track builds them: the lesson open in the Guide is the one you are on, otherwise
     the first one still to read */
  const openIn = page === 'guide' && guide.view !== 'list' && guide.lesson ? guide.lesson.id : null;
  const nowLesson = openIn ?? today.track.find(l => l.state !== 'read' && l.state !== 'skip')?.id;

  useEffect(() => {
    document.title = `SkillQuest · ${label}${page === 'today' && today.due > 0 ? ` (${today.due} due)` : ''}`;
  }, [label, page, today.due]);

  /* THE LEAN: a card leans away from a real mouse. The pointer's place in the window, -1..1, goes into --mx / --my on
     the shell; beta.css turns it into a small rotation per card, and zeroes it on touch, on a phone and in calm. */
  const app = useRef<HTMLDivElement>(null);
  /* the rail's one current-page marker glides from the page you were on to the one you chose (Stable's useGlide) */
  const navlist = useRef<HTMLDivElement>(null), railEl = useRef<HTMLElement>(null);
  const pill = useGlide<HTMLSpanElement>(navlist, '[aria-current="page"]', `${page}:${rail}`);
  useLessonLineFx(railEl, today.track);
  useRankUpFx(S.xp);
  useUiSound();
  usePopoverOrigin();
  /* while the rail slides wider or narrower (.6s), every frame re-lays out the app; the page holds still meanwhile
     (data-railmoving: Today's fit-to-window waits instead of refitting on every frame, which made More for today
     stutter) and refits once when the rail has settled ('b-refit') */
  const railFirst = useRef(true);
  useEffect(() => {
    const el = app.current; if (!el) return;
    if (railFirst.current) { railFirst.current = false; return; }
    el.dataset.railmoving = '';
    const t = setTimeout(() => { delete el.dataset.railmoving; dispatchEvent(new Event('b-refit')); }, calm ? 0 : 640);
    return () => { clearTimeout(t); delete el.dataset.railmoving; };
  }, [rail]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (calm) { app.current?.style.setProperty('--mx', '0'); app.current?.style.setProperty('--my', '0'); return; }
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    let raf = 0;
    const move = (e: PointerEvent) => {
      if (!fine.matches || e.pointerType !== 'mouse') return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = (e.clientX / innerWidth) * 2 - 1, y = (e.clientY / innerHeight) * 2 - 1;
        app.current?.style.setProperty('--mx', x.toFixed(3));
        app.current?.style.setProperty('--my', y.toFixed(3));
      });
    };
    addEventListener('pointermove', move);
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, [calm]);

  /* KEYS: the same keys as Stable, page by page. A key that belongs to a dock button presses that button. */
  const { state: s, dispatch, item, done } = session;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      /* a key aimed at the document itself has no .closest (ledger B10): treat it as aimed at nothing */
      const el = e.target instanceof Element ? e.target : null;
      if (e.repeat) {
        if ((e.key === 'Enter' || e.key === ' ') && !el?.closest('input, textarea, select, [contenteditable]')) e.preventDefault();
        return;
      }
      /* Esc inside a drill's own answer box (Terminal, SQL, notes) still reaches ✕ End: Esc types nothing there */
      if (drill && e.key === 'Escape' && el?.closest('.b-drill input, .b-drill textarea')) {
        const b = document.querySelector<HTMLButtonElement>('.b-dock [data-key="escape"]');
        if (b && !b.disabled) { e.preventDefault(); b.click(); }
        return;
      }
      /* B12: keys inside an open dialog (the wall's drawer, the skills map) belong to it; Esc closes it natively */
      if (el?.closest('input, textarea, select, [contenteditable], [popover], dialog[open]')) return;
      const k = e.key.toLowerCase();
      /* a drill: the keys press the controls that show them (a keycap on an option, H, N and Enter in the dock), so a
         key does exactly what that click does, and nothing when it is disabled (Stable's rule) */
      if (drill) {
        const onOpt = !!el?.closest('.b-drill .b-opt');
        if ((k === 'enter' || k === ' ') && el?.closest('button, summary') && !(onOpt && k === 'enter')) return;   // the focused control acts
        const press = (sel: string) => { const b = document.querySelector<HTMLButtonElement>(sel); if (b && !b.disabled) b.click(); };
        if (k >= '1' && k <= '9') press(`.b-drill .b-opt[data-key="${k}"]`);
        else if (k === 'h') press('.b-dock [data-key="h"]');
        else if (k === 'n') press('.b-drill [data-key="n"]');                          // an exam's next flagged
        else if (k === 'escape') press('.b-dock [data-key="escape"]');                // ✕ End (an exam asks first)
        else if (k === 'b' && drill.kind === 'exam' && !drill.report) drills.exam.nextBlank();
        else if (k === 'enter') { e.preventDefault(); press('.b-dock [data-kind="main"]'); }
        return;
      }
      if (k === 'escape') {
        /* Esc steps back one level: the sheet or the retry first, then the page you came from */
        if (page === 'today' && more) { setMoreRaw(false); return; }
        if (page === 'review' && review.retry) { review.cancel(); return; }
        if (from) { setPage(from); return; }
      }
      const main = () => { const b = document.querySelector<HTMLButtonElement>('.b-dock [data-kind="main"]'); if (b && !b.disabled) b.click(); };
      if (consoleKind || page === 'jobprep') { if (k === 'enter' && !el?.closest('button, input, a, select')) main(); return; }
      if (page === 'handson') { if (k === 'h') bench.hint(); return; }
      if (page === 'today') {
        if (k === 'enter' && !el?.closest('button, input, a')) main();
        return;
      }
      if (page === 'review') {
        if (el?.closest('button') && (k === 'enter' || k === ' ')) return;
        if (review.retry && !review.retry.answered && k >= '1' && k <= '9') review.pick(Number(k) - 1);
        else if (k === 'enter') main();
        return;
      }
      if (page === 'guide') {
        if ((k === 'enter' || k === ' ') && el?.closest('button, summary')) return;
        /* B11 · the Black Box trial: a sealed step holds the lesson; Enter and → go to the prediction instead */
        const seal = (k === 'enter' || k === 'arrowright') && document.querySelector('.b-bb-frame[data-sealed]');
        if (seal) { e.preventDefault(); document.querySelector<HTMLButtonElement>('.b-bbox .b-asks > .b-btn')?.focus(); }
        else if (k === 'enter' || k === 'arrowright') guide.main();
        else if (k === 'arrowleft') guide.back();
        return;
      }
      if (k === 'e') { document.querySelector<HTMLButtonElement>('.b-hinges')?.click(); return; }   // E opens or folds Evidence
      if (done || !item) return;
      if (k === 'h') { dispatch({ type: 'hint' }); return; }
      if ((k === 'enter' || k === ' ') && el?.closest('button')) return;
      if (item.kind === 'card') {
        if (!s.revealed && (k === ' ' || k === 'enter')) { e.preventDefault(); dispatch({ type: 'flip' }); }
        else if (s.revealed && (k === '1' || k === '2')) dispatch({ type: 'rate', good: k === '2' });
      } else if (k >= '1' && k <= '9') dispatch({ type: 'pick', n: Number(k) - 1 });
      else if (k === 'enter') dispatch({ type: s.revealed ? 'next' : 'answer' });
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [page, from, more, review, bench.hint, guide.main, guide.back, done, item, s.revealed, dispatch, drill, drills.exam, consoleKind]);

  /* THE TOP BAR'S NUMBERS, the same as Stable's per page. Right is green, missed red, due amber: the role colours. */
  const due = (n: number): BStat['tone'] => (n ? 'due' : 'ok');
  const stats: BStat[] = drill ? [...drillBetaStats(drill), { label: 'XP', value: String(S.xp), tone: 'xp', wide: true }]
  : consoleKind ? consoleBetaStats(consoleKind, S.xp) : page === 'jobprep' ? [
    { label: 'Goals', value: String(jobs.goals.length) },
    { label: 'Security+', value: `${jobs.goals[0]?.score ?? 0}% retained`, wide: true },
    { label: 'XP', value: String(S.xp), tone: 'xp', wide: true },
  ] : page === 'study' ? [
    { label: 'Queue', value: `${Math.min(s.i + 1, s.items.length)}/${s.items.length}`, wide: true },
    { label: 'Right', value: String(session.right + session.assisted), tone: 'ok' },
    { label: 'Missed', value: String(session.wrong), tone: 'bad' },
    { label: 'Due', value: String(engine.dueReviewCount()), tone: 'due', wide: true },
    { label: 'XP', value: String(S.xp), tone: 'xp', wide: true },
  ] : page === 'handson' ? [
    { label: 'Labs', value: `${bench.passedCount}/${bench.labs.length} passed`, tone: bench.passedCount ? 'ok' : undefined },
    { label: 'Runs in', value: 'Ubuntu (WSL)', wide: true },
    { label: 'XP', value: String(S.xp), tone: 'xp', wide: true },
  ] : page === 'guide' ? [
    { label: 'Lessons', value: `${guide.readCount}/${guide.lessons.length} read`, tone: guide.readCount ? 'ok' : undefined },
    { label: 'Today', value: `${guide.readTodayCount} read`, wide: true },
    { label: 'XP', value: String(S.xp), tone: 'xp', wide: true },
  ] : page === 'today' ? [
    { label: 'Loop', value: `${today.doneCount}/4`, tone: today.full ? 'ok' : undefined },
    { label: 'Due', value: String(today.due), tone: due(today.due) },
    { label: 'Streak', value: `${today.streak} (best ${today.best})`, wide: true },
    { label: 'SY0-801', value: today.examDays === null ? 'no date' : today.examDays >= 0 ? `T-${today.examDays}d` : 'passed', wide: true },
  ] : [
    { label: 'Due', value: String(review.counts.due), tone: due(review.counts.due) },
    { label: 'Fading', value: String(review.counts.fading), wide: true },
    { label: 'Open', value: String(review.counts.open) },
    { label: 'Cleared', value: String(review.counts.cleared), tone: review.counts.cleared ? 'ok' : undefined, wide: true },
  ];
  /* a save that did not reach storage is never silent: it leads the bar until it is fixed */
  if (status.blocked || status.failed) stats.unshift({ label: 'Save', value: status.blocked ? '⚠ blocked' : '⚠ not saved', tone: 'bad' });

  const back = from ? { label: PAGES.find(p => p.id === from)!.label, on: () => setPage(from) } : undefined;
  const toStable = () => switchEdition('stable');   // Settings › Version only: an edition switch you ask for
  let stage: ReactNode, dock: ReactNode;
  const modes = <HandsModes mode={handsMode} onMode={setHandsMode} />;
  if (drill) {
    stage = <BetaDrillStage drills={drills} />;
    dock = <BetaDrillDock drills={drills} actions={drillActions} />;
  } else if (consoleKind) {
    stage = <BetaConsoleStage kind={consoleKind} drills={drills} modes={modes} />;
    dock = <BetaConsoleDock kind={consoleKind} drills={drills} onLabs={() => setHandsMode('labs')} />;
  } else if (page === 'jobprep') {
    stage = <BetaJobPrepStage jobprep={jobs} drills={drills} onStudy={studyTrack} list={jobList} onList={setJobList} />;
    dock = <BetaJobPrepDock jobprep={jobs} drills={drills} onStudy={studyTrack} list={jobList} onList={setJobList} />;
  } else if (page === 'study') {
    stage = <BetaStudyStage session={session} onToday={() => go('today')} />;
    dock = <BetaStudyDock session={session} onRestart={() => changeTrack(trackId)} back={back} />;
  } else if (page === 'today') {
    const actions = { onLesson: openLesson, onReview: () => go('review'), onStudy: studyTrack, onLab: openLab,
      onPractice: () => { drills.start.mix('today'); }, onApply: () => { drills.start.apply('today'); }, onFocus };
    stage = <BetaTodayStage today={today} actions={actions} more={more} setMore={setMoreRaw} calm={calmState} />;
    dock = <BetaTodayDock today={today} actions={actions} more={more} />;
  } else if (page === 'guide') {
    stage = <BetaGuideStage guide={guide} onLab={openLab} onPractice={id => { drills.start.skill(id, 'guide'); }} onPath={onPath} />;
    dock = <BetaGuideDock guide={guide} />;
  } else if (page === 'handson') {
    stage = <BetaHandsOnStage bench={bench} review={review} onStudy={() => studyTrack('linux')} onBrowser={() => setHandsMode('term')} modes={modes} />;
    dock = <BetaHandsOnDock bench={bench} review={review} />;
  } else {
    stage = <BetaReviewStage review={review} onStudy={() => studyTrack(trackId)} onDueCards={studyDue} />;
    dock = <BetaReviewDock review={review} onStudy={studyTrack} onGoStudy={() => studyTrack(trackId)} onDueCards={studyDue} />;
  }

  return (
    <PractiseCtx.Provider value={practise}>
      <div className="b-haze" aria-hidden="true" />
      <div className="b-light" aria-hidden="true" />
      <div ref={app} className="b-app" data-page={page} data-drill={drill?.kind} data-rail={rail} data-more={(page === 'today' && more) || undefined}>
        {/* Stable's Watchfloor rail, in Beta's materials: full height, the outer edge bowing out, the SQ monogram,
            Stable's line icons over small mono labels, and one marker that glides to the current page */}
        <RailShape rail={railEl} wide={rail === 'wide'} onToggle={rail === 'wide' || canWide ? toggleRail : undefined} />
        <nav ref={railEl} className="b-rail" aria-label="Pages">
          <Nameplate calm={calm} />
          <div className="b-navlist" ref={navlist}>
            <span ref={pill} className="b-navpill" aria-hidden="true" />
            {PAGES.map(p => (
              <button key={p.id} className="b-nav" aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
                <RailIcon id={p.id} /><span>{p.label}</span>
              </button>
            ))}
          </div>
          {/* TODAY'S LESSONS (Stable's skill track): numbered stations on a dotted line; one opens that lesson in the Guide */}
          {today.track.length > 0 && (
            <div className="b-railtrack">
              <span className="b-raillabel">Lessons</span>
              <ol aria-label="Today’s lessons">
                {today.track.map((l, i) => {
                  const state = l.state === 'read' || l.state === 'skip' ? l.state : 'todo';
                  return (
                    <li key={l.id}>
                      <button className="b-station2" data-state={state} data-now={l.id === nowLesson || undefined} aria-current={l.id === openIn ? 'true' : undefined}
                        onClick={() => openLesson(l.id)} title={`${l.name}: ${TRACK_SAYS[state].toLowerCase()}`}>
                        <i aria-hidden="true">{state === 'read' ? '✓' : pad(i + 1)}</i>
                        <span><b>{l.name}</b><small>{TRACK_SAYS[state]}</small></span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          <div className="b-railfoot">
            <FieldKit closed={drills.run?.kind === 'exam' && !drills.run.report} here={drill ? (drill.kind === 'exam' ? 'exam' : 'drill') : consoleKind ? 'console' : KIT_HERE[page]} />
            <KitIcon rail={railEl} />
            <button className="b-railbtn" popoverTarget="b-settings" aria-label="Look and settings"><RailIcon id="look" /><span>Look</span></button>
          </div>
        </nav>

        {/* Stable's telemetry strip: the numbers first, as small mono labels with their values; Beta and settings at the end */}
        <header className="b-top">
          <span className="b-sr">SkillQuest · {label}</span>
          {back && <button className="b-btn b-backto" data-size="s" data-kind="quiet" onClick={back.on} title={`Back to ${back.label} (Esc)`}>‹ <span>Back to</span> {back.label}</button>}
          <div className="b-stats" aria-label="Numbers for this page">
            {stats.map(x => <span key={x.label} className="b-stat" data-tone={x.tone} data-wide={x.wide || undefined}><span className="b-statlabel">{x.label}</span> <Flap value={x.value} sound={x.label === 'XP'} /></span>)}
          </div>
          <span className="b-top-end">
            {page === 'study' && (
              <select aria-label="Track" className="b-select" value={trackId} onChange={e => changeTrack(e.target.value)}>
                {tracks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            )}
            <span className="b-tag" title="The 3D glass version. Same progress as Stable.">Beta</span>
            <SoundToggle calm={appCalm} />
            <button className="b-btn b-gear" data-kind="quiet" popoverTarget="b-settings" aria-label="Settings">⚙</button>
          </span>
        </header>
        <div id="b-settings" popover="auto" className="b-pop" aria-label="Settings">
          <button type="button" className="b-btn b-close b-popx" data-kind="quiet" popoverTarget="b-settings" popoverTargetAction="hide" aria-label="Close settings" title="Close (Esc)">✕</button>
          <section>
            <h2 className="b-kicker">Version</h2>
            <div className="b-seg">
              <button className="b-btn" aria-pressed="false" onClick={toStable}>Stable</button>
              <button className="b-btn" aria-pressed="true">Beta <span className="b-small">(beta)</span></button>
            </div>
            <p className="b-small">Both versions use the same saved progress. Switching reloads the page.</p>
          </section>
          <section>
            <h2 className="b-kicker">Look</h2>
            <div className="b-seg">
              {ACCENTS.map(x => (
                <button key={x.id} className="b-btn b-swatch" data-swatch={x.id} aria-pressed={accent === x.id} onClick={() => setAccent(x.id)}>{x.name}</button>
              ))}
            </div>
            <p className="b-small">The room colour and the loud colour of the one button to press next. Saved on this device.</p>
          </section>
          <section>
            <h2 className="b-kicker">Motion</h2>
            {/* B2: Calm as a real switch, a tiny world (the sea lies flat and the moon comes up). While the system asks
                for reduced motion it stays on and says why (B10: and its name says "Calm (system)"). */}
            <WorldSwitch label={calmLabel(calmFrom)} checked={calm} onChange={setCalm} scene={<CalmScene on={calm} />} disabled={calmFrom === 'system'}
              note={calmFrom === 'system' ? 'On: your system asks for less motion. Sound still plays.' : calm ? 'On: no motion, no sound' : 'Off: full motion'} />
            <button className="b-btn" data-size="s" data-kind="quiet" popoverTarget="b-settings" popoverTargetAction="hide"
              onClick={() => window.dispatchEvent(new Event(REPLAY_OPENING))}>↻ Replay intro</button>
          </section>
          <SoundSection calm={appCalm} />
          <TrialsSection />
        </div>

        <main className="b-stage">
          <div className="b-frame">
            <i className="b-br" aria-hidden="true" />
            <div className="b-page">
              <nav className="b-phonenav" aria-label="Pages">
                {PAGES.map(p => <button key={p.id} aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>{p.label}</button>)}
              </nav>
              {stage}
            </div>
          </div>
        </main>

        <footer className="b-dock">{dock}</footer>
      </div>
      <ToastHost />
      <BetaOpening calm={calm} onEnd={() => setOpeningDone(true)} />
      <CalmHint from={calmFrom} ready={openingDone} />
    </PractiseCtx.Provider>
  );
}
