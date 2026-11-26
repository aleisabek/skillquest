/* SKILLQUEST BETA: the 3D glass edition. Its own shell, pages and styles (beta.css); it shares only the data with
   Stable: the saved progress, the questions, lessons and labs, and the review schedule. Features that live only in
   Stable (drills, job prep, practice paths) hand over to Stable with switchEdition('stable'). */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { tracks } from '../data/model';
import { engine } from '../engine/engine';
import { useGuide } from '../guide/lessons';
import { useLabs } from '../handson/labs';
import { useReview } from '../review/journal';
import { ToastHost } from '../shell/Toast';
import { buildDueQueue } from '../state/record';
import { useProgress } from '../state/store';
import { useSession } from '../study/useSession';
import { useToday } from '../today/loop';
import { switchEdition } from '../edition';
import { BetaStudyDock, BetaStudyStage } from './BetaStudy';
import { BetaTodayDock, BetaTodayStage } from './BetaToday';
import { BetaGuideDock, BetaGuideStage } from './BetaGuide';
import { BetaHandsOnDock, BetaHandsOnStage } from './BetaHandsOn';
import { BetaReviewDock, BetaReviewStage } from './BetaReview';

export type Page = 'today' | 'study' | 'guide' | 'handson' | 'review';
/* the five pages, in the rail's order; the icons are plain text glyphs, so they need no icon set */
export const PAGES: { id: Page; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: '◇' },
  { id: 'study', label: 'Study', icon: '▣' },
  { id: 'guide', label: 'Guide', icon: '▤' },
  { id: 'handson', label: 'Hands-on', icon: '⌨' },
  { id: 'review', label: 'Review', icon: '↻' },
];
/* THE SCAN LIGHT, still on trial: two candidates over the haze, to compare side by side before one is kept.
   ?light=glow (the default: a centred radial glow that slowly breathes) or ?light=band (a soft band that drifts down the
   page). ?light=none turns it off. A link is remembered on this device, like ?edition. Calm holds either one still. */
export type Light = 'glow' | 'band' | 'none';
const LIGHT_KEY = 'skillquest-web:beta-light';
const isLight = (v: string | null): v is Light => v === 'glow' || v === 'band' || v === 'none';
function readLight(): Light {
  try {
    const q = new URLSearchParams(location.search).get('light');
    if (isLight(q)) { localStorage.setItem(LIGHT_KEY, q); return q; }
    const s = localStorage.getItem(LIGHT_KEY); if (isLight(s)) return s;
  } catch { /* storage blocked: the default */ }
  return 'glow';
}
const LIGHT = readLight();

export interface BStat { label: string; value: string; tone?: 'ok' | 'bad' | 'due'; wide?: boolean }

/* CALM. Beta has no look picker, so it reads Stable's own motion setting (the same prefs on this device) and the
   system's reduced-motion setting, and its toggle writes back to the same place. */
const PREFS = 'skillquest-web:prefs';
function readPrefs(): Record<string, unknown> {
  try { const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}'); return p && typeof p === 'object' ? p : {}; } catch { return {}; }
}
const osCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function useCalm() {
  const [calm, setCalmRaw] = useState(() => osCalm() || readPrefs().motion === 'calm');
  useEffect(() => { document.documentElement.dataset.motion = calm ? 'calm' : 'full'; }, [calm]);
  const setCalm = (on: boolean) => {
    try { localStorage.setItem(PREFS, JSON.stringify({ ...readPrefs(), motion: on ? 'calm' : 'full' })); } catch { /* saved for this visit only */ }
    setCalmRaw(on || osCalm());
  };
  return [calm, setCalm] as const;
}

export function BetaApp() {
  const [page, setPageRaw] = useState<Page>('today');
  const [from, setFrom] = useState<Page | null>(null);
  const setPage = (p: Page) => { setFrom(null); setPageRaw(p); };
  const [trackId, setTrackId] = useState('sec');
  const session = useSession(trackId);
  const bench = useLabs();
  const guide = useGuide();
  const today = useToday(page === 'today');
  const review = useReview();
  const { S, status } = useProgress();
  const [calm, setCalm] = useCalm();

  const changeTrack = (id: string) => { setTrackId(id); session.restart(id); };
  /* a session started from another page remembers it, and the finished session offers the way back */
  const studyTrack = (id: string) => { changeTrack(tracks.some(t => t.id === id) ? id : trackId); setFrom(page === 'study' ? null : page); setPageRaw('study'); };
  const studyDue = () => { session.restartWith(buildDueQueue()); setFrom(page === 'study' ? null : page); setPageRaw('study'); };
  const openLab = useCallback((id: string) => { bench.select(id); setPage('handson'); }, [bench.select]);
  const openLesson = (id: string) => { guide.select(id); setPage('guide'); };
  const label = PAGES.find(p => p.id === page)!.label;

  useEffect(() => {
    document.title = `SkillQuest · ${label}${page === 'today' && today.due > 0 ? ` (${today.due} due)` : ''}`;
  }, [label, page, today.due]);

  /* THE LEAN: a card leans away from a real mouse. The pointer's place in the window, -1..1, goes into --mx / --my on
     the shell; beta.css turns it into a small rotation per card, and zeroes it on touch, on a phone and in calm. */
  const app = useRef<HTMLDivElement>(null);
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
      const el = e.target as HTMLElement | null;
      if (e.repeat) {
        if ((e.key === 'Enter' || e.key === ' ') && !el?.closest('input, textarea, select, [contenteditable]')) e.preventDefault();
        return;
      }
      if (el?.closest('input, textarea, select, [contenteditable], [popover]')) return;
      const k = e.key.toLowerCase();
      const main = () => { const b = document.querySelector<HTMLButtonElement>('.b-dock [data-kind="main"]'); if (b && !b.disabled) b.click(); };
      if (page === 'handson') { if (k === 'h') bench.hint(); return; }
      if (page === 'today') { if (k === 'enter' && !el?.closest('button, input')) main(); return; }
      if (page === 'review') {
        if (el?.closest('button') && (k === 'enter' || k === ' ')) return;
        if (review.retry && !review.retry.answered && k >= '1' && k <= '9') review.pick(Number(k) - 1);
        else if (k === 'enter') main();
        return;
      }
      if (page === 'guide') {
        if ((k === 'enter' || k === ' ') && el?.closest('button, summary')) return;
        if (k === 'enter' || k === 'arrowright') guide.main();
        else if (k === 'arrowleft') guide.back();
        return;
      }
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
  }, [page, review, bench.hint, guide.main, guide.back, done, item, s.revealed, dispatch]);

  /* THE TOP BAR'S NUMBERS, the same as Stable's per page. Right is green, missed red, due amber: the role colours. */
  const due = (n: number): BStat['tone'] => (n ? 'due' : 'ok');
  const stats: BStat[] = page === 'study' ? [
    { label: 'Queue', value: `${Math.min(s.i + 1, s.items.length)}/${s.items.length}`, wide: true },
    { label: 'Right', value: String(session.right + session.assisted), tone: 'ok' },
    { label: 'Missed', value: String(session.wrong), tone: 'bad' },
    { label: 'Due', value: String(engine.dueReviewCount()), tone: 'due', wide: true },
    { label: 'XP', value: String(S.xp), wide: true },
  ] : page === 'handson' ? [
    { label: 'Labs', value: `${bench.passedCount}/${bench.labs.length} passed`, tone: bench.passedCount ? 'ok' : undefined },
    { label: 'Runs in', value: 'Ubuntu (WSL)', wide: true },
    { label: 'XP', value: String(S.xp), wide: true },
  ] : page === 'guide' ? [
    { label: 'Lessons', value: `${guide.readCount}/${guide.lessons.length} read`, tone: guide.readCount ? 'ok' : undefined },
    { label: 'Today', value: `${guide.readTodayCount} read`, wide: true },
    { label: 'XP', value: String(S.xp), wide: true },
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
  const toStable = () => switchEdition('stable');
  let stage: ReactNode, dock: ReactNode;
  if (page === 'study') {
    stage = <BetaStudyStage session={session} />;
    dock = <BetaStudyDock session={session} onRestart={() => changeTrack(trackId)} back={back} />;
  } else if (page === 'today') {
    const actions = { onLesson: openLesson, onReview: () => setPage('review'), onStudy: studyTrack, onLab: openLab, onStable: toStable };
    stage = <BetaTodayStage today={today} actions={actions} />;
    dock = <BetaTodayDock today={today} actions={actions} />;
  } else if (page === 'guide') {
    stage = <BetaGuideStage guide={guide} onLab={openLab} onStable={toStable} />;
    dock = <BetaGuideDock guide={guide} />;
  } else if (page === 'handson') {
    stage = <BetaHandsOnStage bench={bench} onStudy={() => studyTrack('linux')} onStable={toStable} />;
    dock = <BetaHandsOnDock bench={bench} />;
  } else {
    stage = <BetaReviewStage review={review} onStudy={() => studyTrack(trackId)} onDueCards={studyDue} />;
    dock = <BetaReviewDock review={review} onStudy={studyTrack} onGoStudy={() => studyTrack(trackId)} />;
  }

  return (
    <>
      <div className="b-haze" aria-hidden="true" />
      {LIGHT !== 'none' && <div className="b-light" data-light={LIGHT} aria-hidden="true" />}
      <div ref={app} className="b-app" data-page={page}>
        <nav className="b-rail" aria-label="Pages">
          <span className="b-logo" aria-hidden="true">SQ</span>
          {PAGES.map(p => (
            <button key={p.id} className="b-nav" aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
              <i aria-hidden="true">{p.icon}</i><span>{p.label}</span>
            </button>
          ))}
        </nav>

        <header className="b-top">
          <span className="b-brand"><b>SkillQuest</b> · {label}</span>
          <span className="b-tag" title="The 3D glass version. Same progress as Stable.">Beta</span>
          {page === 'study' && (
            <select aria-label="Track" className="b-select" value={trackId} onChange={e => changeTrack(e.target.value)}>
              {tracks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
          <div className="b-stats" aria-label="Numbers for this page">
            {stats.map(x => <span key={x.label} className="b-stat" data-tone={x.tone} data-wide={x.wide || undefined}>{x.label} <b>{x.value}</b></span>)}
          </div>
          <button className="b-btn" data-kind="quiet" popoverTarget="b-settings" aria-label="Settings">⚙</button>
        </header>
        <div id="b-settings" popover="auto" className="b-pop" aria-label="Settings">
          <section>
            <h2 className="b-kicker">Version</h2>
            <div className="b-seg">
              <button className="b-btn" aria-pressed="false" onClick={toStable}>Stable</button>
              <button className="b-btn" aria-pressed="true">Beta <span className="b-small">(beta)</span></button>
            </div>
            <p className="b-small">Both versions use the same saved progress. Switching reloads the page.</p>
          </section>
          <section>
            <h2 className="b-kicker">Motion</h2>
            <div className="b-seg">
              <button className="b-btn" aria-pressed={!calm} disabled={osCalm()} onClick={() => setCalm(false)}>Full</button>
              <button className="b-btn" aria-pressed={calm} onClick={() => setCalm(true)}>Calm</button>
            </div>
          </section>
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
    </>
  );
}
