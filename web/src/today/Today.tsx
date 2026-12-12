/* THE TODAY SCREEN: one wide card holding a dashboard of tiles (spec section 5.6, Today), and the dock. The state and
   the numbers are in today/today.ts (useToday); this file only draws them.

   ZERO SCROLL: the tiles are in a grid that fills the card. When they do not fit, they give way by priority (useDashFit
   below): the optional lab ("4") first, then the countdown ("3"), then the "2" tiles, then the small print, then the
   steps' second lines. The loop itself
   never goes. The grid scrolls inside the card only if even that is not enough. Only the "Next up" step has an accent
   edge, and the dock's main button is Next up. */
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { lessons } from '../data/model';
import { engine } from '../engine/engine';
import type { CourseDayStatus } from '../legacy/loadLegacy';
import { Dial } from '../motion/primitives';
import { useMilestones } from '../motion/hooks';
import { Crumbs, Icon, pad, SCREENS } from '../shell/AppShell';
import { selectCourseDay, setExamDate, startCourse } from '../state/record';
import { useTheme } from '../theme/ThemeProvider';
import type { DayCell, FocusStop, LoopStep, StepState, Today } from './loop';

const ICON = SCREENS.find(s => s.id === 'today')?.d ?? '';
const STEP_MARK: Record<StepState, string> = { done: '✓', clear: '–', todo: '○' };
const STEP_SAYS: Record<StepState, string> = { done: 'Done.', clear: 'Nothing due, so it counts as done.', todo: 'To do.' };

/* THE DROP-OUT LADDER, the dashboard's version of the card's fit ladder (study/fit.ts). Its steps are in shell.css
   (.sq-dash[data-drop]); this measures, before paint, the first step at which every tile ends inside the grid's box.
   It writes the attribute itself instead of holding state, so a step never costs a render. It watches only the grid's
   own box (its size comes from the card, never from the tiles), so hiding a tile cannot make it measure again. */
const DROP_STEPS = 5;
function useDashFit(key: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const over = () => {
      const room = el.clientHeight - parseFloat(getComputedStyle(el).paddingBottom);
      for (const c of el.children) { const t = c as HTMLElement; if (t.offsetHeight && t.offsetTop + t.offsetHeight > room + 1) return true; }
      return false;
    };
    const fit = () => { let n = 0; el.dataset.drop = '0'; while (n < DROP_STEPS && over()) el.dataset.drop = String(++n); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [key]);
  return ref;
}
/* a day of the strip in the dock's own segment shapes: full = solid, partly = half filled, nothing = a low line, today = hollow */
const CELL: Record<DayCell, string> = { full: 'right', part: 'assisted', miss: 'todo', today: 'now' };
const CELL_SAYS: Record<DayCell, string> = { full: 'full day', part: 'partly done', miss: 'nothing done', today: 'today' };
const dateLabel = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const countdown = (n: number | null) => (n === null ? 'no date' : n > 0 ? `T-${n}d` : n === 0 ? 'today' : 'passed');

export interface TodayActions {
  onLesson: (id: string) => void; onReview: () => void; onStudy: (trackId: string) => void; onLab: (id: string) => void;
  onPractice: () => void; onApply: () => void; onFocus: (stop: FocusStop) => void;
}

/** what pressing a step does: the step's own work, whether or not it is done (practice and reps can always be done again) */
function stepGo(s: LoopStep, t: Today, a: TodayActions) {
  if (s.id === 'learn') { const l = t.lessons.find(x => x.state === 'todo') ?? t.lessons[0]; if (l) a.onLesson(l.id); }
  else if (s.id === 'practice') a.onPractice();
  else if (s.id === 'apply') a.onApply();
  else a.onReview();
}

/** what the one recommendation does. The hero's button, the dock's main button and Enter all call this (Codex review 04). */
function goNext(t: Today, a: TodayActions) {
  const n = t.next;
  if (n.kind === 'lesson') a.onLesson(n.id); else if (n.kind === 'practice') a.onPractice(); else if (n.kind === 'apply') a.onApply();
  else if (n.kind === 'study') a.onStudy(n.trackId); else a.onReview();
}
/** the dock button's words: short enough for a phone, but always naming the task */
function dockLabel(t: Today) {
  const n = t.next;
  return n.kind === 'lesson' ? (n.label.startsWith('Reread') ? 'Reread lesson' : 'Start lesson') : n.kind === 'review' ? `Reviews (${t.due})` : n.kind === 'practice' ? 'Mixed practice'
    : n.label;
}

/* THE SCENE (v5 combined layout). Today is one place with one action: the headline says what is next, one button
   starts it, and everything else waits behind "More for today". The headline, the reason and the button all come from
   one recommendation (today.next), as the hero's did (Codex review 04); data-task names it on both the headline and the
   dock button, so a check can tell they agree.

   The atmosphere is drawn, not loaded: an orbit of the loop's four steps that lights one station per step done, a
   horizon glow and a faint survey grid, all in .sq-scene-sky (clipped to the tile so it can never widen it). The
   stations are buttons that open their step (Nov 27); everything else in the sky is aria-hidden. The pointer leans the sky a few pixels (--px/--py), only with full motion on: calm and reduced motion keep it
   still (styles/v5.css). */
const STEP_NAMES = ['Learn', 'Practice', 'Apply', 'Review'];
/** the one recommendation as a key: the scene's headline and the dock's button both carry it */
const taskKey = (t: Today) => t.full ? 'done' : `${t.next.kind}:${t.next.kind === 'lesson' ? t.next.id : t.next.label}`;
function Scene({ t, a, more, onMore }: { t: Today; a: TodayActions; more: boolean; onMore: () => void }) {
  const c = engine.courseInfo(), v = c?.days[c.view];
  const resuming = !!v && (v.status === 'partly learned' || v.status === 'partly done');
  const dayNo = c && v ? `Course day ${pad(v.k + 1)} of ${c.total}` : 'Today';
  const n = t.next, head = t.full ? 'Done for today ✓' : n.kind === 'lesson' ? lessonTitle(n.id) : n.label;
  const also = t.lessons.filter(l => l.state === 'todo' && !(n.kind === 'lesson' && l.id === n.id)).map(l => l.name);
  const review = t.due ? `${t.due} due` : t.doneReviews ? 'caught up' : 'nothing due';
  const words = head.split(' ');
  const sky = useRef<HTMLDivElement>(null);
  /* the lean is written straight to the sky's style, so a pointer move never costs a render */
  const lean = (e: PointerEvent<HTMLDivElement>) => {
    const el = sky.current; if (!el || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    el.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5).toFixed(3));
    el.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5).toFixed(3));
  };
  const rest = () => { sky.current?.style.setProperty('--px', '0'); sky.current?.style.setProperty('--py', '0'); };
  const focusLeft = t.focus?.filter(x => !x.done) ?? [];
  return (
    <div className="sq-dtile sq-scene" data-span="full" data-full={t.full || undefined} onPointerMove={lean} onPointerLeave={rest}>
      <div ref={sky} className="sq-scene-sky">
        <i className="sq-scene-grid" aria-hidden="true" />
        <i className="sq-scene-horizon" aria-hidden="true" />
        {/* Nov 27 (Alei): the four stations are buttons, so any step can be opened from the dial, back or forward */}
        <span className="sq-scene-orbit" style={{ '--done': t.doneCount }} role="group" aria-label="Today’s loop: open any step">
          <i className="sq-scene-path" aria-hidden="true" />
          {t.steps.map((s, i) => (
            <button key={s.id} type="button" className="sq-scene-node" style={{ '--k': i }} data-step={s.id} data-state={s.state} data-next={s.id === t.nextStep || undefined}
              onClick={() => stepGo(s, t, a)} aria-label={`${STEP_NAMES[i]}: ${STEP_SAYS[s.state]} ${s.detail}`} title={`${STEP_NAMES[i]} · ${s.detail}`}>
              {/* Dec 12 (Alei): the button is a fixed, generous hit circle that never moves or scales; only this dot
                  inside it grows and glows on hover, so the pointer can never fall off it */}
              <i className="sq-scene-dot" aria-hidden="true" />
              <b aria-hidden="true">{STEP_NAMES[i]}</b>
            </button>
          ))}
          <span className="sq-scene-core" aria-hidden="true"><b>{t.doneCount}</b><small>/4</small></span>
        </span>
      </div>
      <div className="sq-scene-body">
        <span className="sq-label sq-scene-eyebrow"><i aria-hidden="true" />{resuming ? `Continue · ${dayNo}` : dayNo}</span>
        <h2 className="sq-dherohead sq-scene-head" data-task={taskKey(t)}>
          {words.map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span style={{ '--w': i }}>{w}</span></Fragment>)}
        </h2>
        <p className="sq-scene-reason">{t.reason}</p>
        <div className="sq-scene-go">
          <button className="sq-btn sq-scene-start" data-kind="primary" onClick={() => goNext(t, a)}>
            <span>{n.kind === 'lesson' && resuming ? 'Resume lesson' : dockLabel(t)}</span><i aria-hidden="true">→</i>
          </button>
          <button className="sq-btn sq-scene-more" data-kind="quiet" aria-expanded={more} aria-controls="sq-dmore" onClick={onMore}>More for today</button>
        </div>
        <p className="sq-scene-also">
          {also.length > 0 && <span>Also today <b>{also.join(' · ')}</b></span>}
          <span>Review <b data-tone={t.due ? 'warn' : 'ok'}>{review}</b></span>
          <span>Streak <b>{t.streak} day{t.streak === 1 ? '' : 's'}</b></span>
          {focusLeft.length > 0 && <button type="button" className="sq-scene-focus" onClick={() => focusLeft[0] && a.onFocus(focusLeft[0])}>Exam focus <b>{focusLeft.length} left →</b></button>}
        </p>
      </div>
    </div>
  );
}

function Loop({ t, a }: { t: Today; a: TodayActions }) {
  const nextStep = t.nextStep;
  /* a step that just turned done bursts once (motion.css, [data-celebrate]); the whole loop at 4/4 bursts the dial */
  const won = useMilestones('today-steps', { ...Object.fromEntries(t.steps.map(s => [s.id, s.state === 'done' ? 1 : 0])), all: t.full ? 1 : 0 });
  return (
    <div className="sq-dtile sq-dloop" data-span="full">
      <Dial value={t.doneCount / 4} tone={t.full ? 'ok' : undefined} burst={won.has('all')} label={`Today’s loop: ${t.doneCount} of 4 steps done`}>{t.doneCount}/4</Dial>
      <p className="sq-dnext"><span className="sq-label">Today’s loop</span><b>{t.full ? 'All four steps done ✓' : 'Learn · Practice · Apply · Review'}</b>{t.steps.some(s => s.state === 'clear') && <small className="sq-dclear">Reviews: nothing due, so that step counts</small>}</p>
      <div className="sq-dsteps" role="list" aria-label="Today’s loop">
        {t.steps.map(s => (
          <div key={s.id} role="listitem">
            <button className="sq-dstep" data-step={s.id} data-state={s.state} data-next={s.id === nextStep || undefined} data-celebrate={won.has(s.id) || undefined} onClick={() => stepGo(s, t, a)} title={s.detail}>
              <span className="sq-mark" aria-hidden="true">{STEP_MARK[s.state]}</span>
              <span className="sq-dsteptext"><b>{s.name}</b><span>{s.detail}</span></span>
              <span className="sr-only">{STEP_SAYS[s.state]}</span>
            </button>
          </div>
        ))}
      </div>
      {t.lessons.length > 0 && (
        <div className="sq-dchips" aria-label="Today’s lessons">
          {t.lessons.map(l => (
            <button key={l.id} className="sq-btn" data-kind="quiet" onClick={() => a.onLesson(l.id)}
              title={l.state === 'read' ? 'Read today' : l.state === 'skip' ? 'Healthy: no need to read it today' : 'To read today'}>
              {l.state === 'read' ? '✓' : l.state === 'skip' ? '·' : '○'} {l.name}{l.state === 'skip' ? ' · healthy' : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* THE DAY PATH (Nov 22, Alei): a fixed path of numbered days, three lessons each. The path waits: the current day stays
   until it is done, and future days are view only. A date with no study is recorded as missed; a day finished after the
   date it opened is late, and XP is halved while you are behind. Pick any day up to the current one to work on it: the
   loop above then runs that day's lessons. Rules: engine.js, "THE COURSE PATH". */
const DAY_MARK: Record<CourseDayStatus, string> = { done: '✓', 'partly learned': '◐', 'partly done': '◔', today: '○', todo: '○', locked: '·' };
const lessonTitle = (id: string) => lessons.find(l => l.id === id)?.name ?? engine.skillById(id)?.sk ?? id;
const LESSON_MARK = { learned: '✓', 'partly learned': '◐', 'partly done': '◔', todo: '○' } as const;
function Path({ t, a }: { t: Today; a: TodayActions }) {
  const c = engine.courseInfo();
  if (!c) return null;
  const from = Math.max(0, Math.min(c.view, c.current) - 5), shown = c.days.slice(from, Math.min(c.total, Math.max(c.view, c.current) + 4));
  const v = c.days[c.view];
  const recentMissed = c.missed.slice(-4).map(m => m.day.slice(5)).join(', ');
  return (
    <details className="sq-dtile sq-dpath" data-span="full">
      <summary className="sq-label">View day plan · Day {Math.min(c.current, c.total - 1) + 1} of {c.total}{c.behind ? ' · catching up: half XP until it’s done' : ''}</summary>
      <div className="sq-dchips" role="list" aria-label="Path days">
        {shown.map(d => (
          <span role="listitem" key={d.k}>
            <button className="sq-btn" data-kind={d.k === c.view ? undefined : 'quiet'} aria-pressed={d.k === c.view}
              onClick={() => selectCourseDay(d.k)}
              title={`Day ${d.k + 1}: ${d.status === "locked" ? "ahead (you can work on it early)" : d.status}${d.late ? ' (late)' : ''}${d.opened ? ` · opened ${d.opened}` : ''}${d.done ? ` · done ${d.done}` : ''}\n${d.ids.map(lessonTitle).join(' · ')}`}>
              {DAY_MARK[d.status]} Day {d.k + 1}{d.late ? ' · late' : ''}
            </button>
          </span>
        ))}
      </div>
      {v && <span className="sq-dsmall">
        <b>Day {v.k + 1}{v.k === c.current ? ' (current)' : ''}:</b> {v.lessons.map(l => `${LESSON_MARK[l.state]} ${lessonTitle(l.id)} (${l.state})`).join(' · ')}
      </span>}
      {t.reread.length > 0 && <span className="sq-dsmall">
        <b>Marked unread:</b> {t.reread.map((l, i) => <Fragment key={l.id}>{i > 0 && ' · '}<button type="button" className="sq-scene-focus" onClick={() => a.onLesson(l.id)}>{l.name} →</button></Fragment>)}. They come back after today’s loop.
      </span>}
      <span className="sq-dsmall">
        {c.missed.length ? `Missed dates: ${c.missed.length}${recentMissed ? ` (latest ${recentMissed})` : ''}. ` : 'No missed dates. '}
        {c.needsWork.length ? `Needs work: ${c.needsWork.map(lessonTitle).join(', ')}.` : ''}
      </span>
    </details>
  );
}

/** THE EXAM-FOCUS SESSION (vanilla sessionCard(true)): first on Today while an SY0-701 date is set and not past. It
    replaces nothing in the loop; it is the first tile, and it never drops out of the ladder (no data-priority). */
function Focus({ t, a }: { t: Today; a: TodayActions }) {
  const stops = t.focus; if (!stops) return null;
  const left = stops.filter(x => !x.done), mins = left.reduce((n, x) => n + x.mins, 0), first = left[0];
  return (
    <div className="sq-dtile sq-dfocus" data-span="full">
      <span className="sq-label">Security+ exam focus · first while your exam date is ahead · {left.length ? `about ${mins} min left` : 'done today ✓'}</span>
      <div className="sq-dfocusrow">
        <ol className="sq-dfocusstops" aria-label="Exam-focus stops">
          {stops.map(x => <li key={x.k} data-state={x.done ? 'done' : 'todo'}>{x.done ? '✓ ' : ''}{x.name}</li>)}
        </ol>
        {first && <button className="sq-btn" data-kind="quiet" onClick={() => a.onFocus(first)}>{stops.some(x => x.done) ? 'Continue' : 'Start'}: {first.name.replace(/^Weakest Security\+ skill: /, 'weakest skill')} →</button>}
      </div>
    </div>
  );
}

function Streak({ t }: { t: Today }) {
  const grew = useMilestones('today-streak', { streak: t.streak }).has('streak');
  const n = { full: 0, part: 0, miss: 0, today: 0 };
  for (const c of t.strip) n[c.cell]++;
  return (
    <div className="sq-dtile" data-priority="2">
      <span className="sq-label">Streak · last 14 days</span>
      <span className="sq-dnum">{t.streak}<small> day{t.streak === 1 ? '' : 's'} · best {t.best}</small></span>
      <div className="sq-segs sq-dstrip" data-celebrate={grew || undefined} role="img" aria-label={`Last 14 days: ${n.full} full, ${n.part} partly done, ${n.miss} with nothing done`}>
        {t.strip.map(c => <i key={c.day} data-state={CELL[c.cell]} title={`${c.day}: ${CELL_SAYS[c.cell]}`} />)}
      </div>
      <span className="sq-dsmall">A streak day needs the whole loop: learn, practice, apply, reviews.</span>
    </div>
  );
}

function Reviews({ t, a }: { t: Today; a: TodayActions }) {
  return (
    <div className="sq-dtile" data-priority="2">
      <span className="sq-label">Reviews due</span>
      {t.due || t.doneReviews ? <>
        <span className="sq-dnum" data-tone={t.due ? 'warn' : 'ok'}>{t.due ? '◐ ' : '✓ '}{t.due}<small> · {t.doneReviews}/{t.reviewCap} done today</small></span>
        <span className="sq-dsmall">{t.reviewed ? 'Handled for today.' : 'Clear them, or do ' + t.reviewCap + '.'} Due cards, mistake retries and fading questions.</span>
      </> : <>
        <span className="sq-dnum" data-tone="ok">✓ <small>Nothing due</small></span>
        <span className="sq-dsmall">An empty queue counts as today’s review step. Cards and questions come due here after you study them.</span>
      </>}
      <button className="sq-btn" data-kind="quiet" onClick={a.onReview}>Open Review →</button>
    </div>
  );
}

function Weakest({ t, a }: { t: Today; a: TodayActions }) {
  /* "weakest" needs a basis: until any open track has an answered or rated item, these are places to start, not gaps */
  const basis = t.weak.some(w => w.tried);
  return (
    <div className="sq-dtile" data-priority="2">
      <span className="sq-label">{basis ? 'Weakest tracks · retained now, Level 1' : 'Tracks to start · Level 1'}</span>
      <div className="sq-dlist">
        {t.weak.map(w => (
          <button key={w.track.id} className="sq-opt sq-row" onClick={() => a.onStudy(w.track.id)} title={`Study ${w.track.name}`}>
            <span className="sq-tag" data-tag={w.track.tag}>{w.track.tag}</span>
            <span className="sq-rowtext"><b>{w.track.name}</b><span>{w.tried ? `${w.retained}% of Level 1 retained` : 'Not practiced yet'}</span></span>
            <span aria-hidden="true">→</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Exam({ t }: { t: Today }) {
  const id = 'sq-examdate';
  return (
    <div className="sq-dtile" data-priority="3">
      <span className="sq-label">Security+ SY0-701 · countdown</span>
      <span className="sq-dnum">{countdown(t.examDays)}{t.examDate && <small> · {t.examDate}</small>}</span>
      <div className="sq-dform">
        <label className="sr-only" htmlFor={id}>Exam date</label>
        <input id={id} type="date" value={t.examDate} min={t.today} onChange={e => setExamDate(e.target.value)} />
        {t.examDate && <button className="sq-btn" data-kind="quiet" onClick={() => setExamDate('')}>Remove</button>}
      </div>
    </div>
  );
}

function Lab({ t, a }: { t: Today; a: TodayActions }) {
  if (!t.lab) return null;
  return (
    <div className="sq-dtile" data-priority="4">
      <span className="sq-label">Suggested lab · optional, in Ubuntu (WSL)</span>
      <b className="sq-dtitle">{t.lab.title}</b>
      <span className="sq-dsmall">{t.lab.summary}</span>
      <button className="sq-btn" data-kind="quiet" onClick={() => t.lab && a.onLab(t.lab.id)}>Open in Hands-on →</button>
    </div>
  );
}

export function TodayStage({ today: t, actions }: { today: Today; actions: TodayActions }) {
  const { prefs } = useTheme();
  const [more, setMore] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!engine.courseInfo()) startCourse(); }, []);
  const close = () => { setMore(false); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.sq-scene-more')?.focus()); };
  /* the sheet opens over the scene, takes focus, and closes on Esc or its ✕, giving focus back to "More for today" */
  useEffect(() => {
    if (!more) return;
    sheet.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [more]);   // eslint-disable-line react-hooks/exhaustive-deps
  /* measured again when what the scene says changes, or the text size does (the grid's box may stay the same size) */
  const dash = useDashFit(`${t.ready}:${t.focus?.map(x => +x.done).join('')}:${t.doneCount}:${t.due}:${t.lessons.length}:${t.next.kind}:${t.next.label}:${t.full}:${prefs.textSize}`);
  return (
    <section className="sq-frame sq-panel" data-size="wide" data-enter="rise" aria-label="Today">
      <header className="sq-framehead">
        <span className="sq-mode" data-mode="today" role="img" aria-label="Today: the daily loop" title="Today: the daily loop"><Icon d={ICON} /><span>Today</span></span>
        <Crumbs items={['Today', dateLabel(t.today)]} />
        <span className="sq-pill" data-tone={t.streak ? 'ok' : undefined} title="Full days in a row">▲<span className="sq-pillword">streak</span><b>{t.streak}</b></span>
        <span className="sq-pill" data-priority="2" title="Security+ SY0-701 exam countdown">SY0-701 <b>{countdown(t.examDays)}</b></span>
      </header>
      <div className="sq-scenewrap">
        <div ref={dash} className="sq-dash sq-dscene" inert={more || undefined}>
          {t.ready ? <Scene t={t} a={actions} more={more} onMore={() => setMore(m => !m)} /> : <p className="sq-dsmall">Making today’s plan…</p>}
        </div>
        {/* MORE FOR TODAY: every tile the old dashboard had, one tap away. It stays mounted while closed, so the loop's
            dial keeps its arc and glides to a new value instead of sweeping in again (V4 2.4). */}
        <div id="sq-dmore" ref={sheet} className="sq-dmore" role="region" aria-label="More for today" tabIndex={-1} hidden={!more}>
          <div className="sq-dmore-head">
            <span className="sq-label">More for today</span>
            <button type="button" className="sq-btn sq-popclose" data-kind="quiet" aria-label="Close More for today" title="Close (Esc)" onClick={close}>✕</button>
          </div>
          <div className="sq-dmore-grid sq-m-stagger">
            {t.ready && <Focus t={t} a={actions} />}
            <Loop t={t} a={actions} />
            {t.ready && <Path t={t} a={actions} />}
            {t.ready && <>
              <Streak t={t} />
              <Reviews t={t} a={actions} />
              <Weakest t={t} a={actions} />
              <Exam t={t} />
              <Lab t={t} a={actions} />
            </>}
          </div>
        </div>
      </div>
    </section>
  );
}

/* THE DOCK: the loop's four steps as segments, then [Lessons] | [Review] [Next up]. */
export function TodayDock({ today: t, actions }: { today: Today; actions: TodayActions }) {
  const nextStep = t.nextStep;
  const go = () => goNext(t, actions);
  const stepped = useMilestones('today-dock', { done: t.doneCount }).has('done');
  return (
    <footer className="sq-dock sq-panel" data-complete={t.full || undefined}>
      <div className="sq-dockrow">
        <div className="sq-progress" role="img" aria-label={`Today’s loop: ${t.doneCount} of 4 steps done`}>
          <span className="sq-count"><b>{pad(t.doneCount)}</b>/04</span>
          <div className="sq-segs" data-celebrate={stepped || undefined}>
            {(t.steps.length ? t.steps : [null, null, null, null]).map((s, i) =>
              <i key={s?.id ?? i} data-state={s?.state === 'done' ? 'right' : s?.state === 'clear' ? 'clear' : s && s.id === nextStep ? 'now' : 'todo'} />)}
          </div>
        </div>
        <div className="sq-actions">
          <button className="sq-btn" data-kind="quiet" onClick={() => actions.onStudy(t.weak[0]?.track.id ?? 'sec')} title="A study session on your weakest track">▸ Study</button>
          <button className="sq-btn" onClick={actions.onReview}>Review</button>
          <button className="sq-btn" data-kind="primary" data-key="enter" disabled={!t.ready} onClick={go} title={t.next.label}>
            <span className="sq-docktask" data-task={taskKey(t)}>{dockLabel(t)}</span> <kbd>Enter</kbd>
          </button>
        </div>
      </div>
    </footer>
  );
}
