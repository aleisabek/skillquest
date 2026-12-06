/* BETA TODAY: the same plan as Stable's Today screen (today/Today.tsx, today/loop.ts useToday), with the same words.
   The approved merge (preview-1-today-merged / preview-2-more-for-today, 2026-11-26): a framed stage with a header
   row, two mirrored glass cards (the next step and the loop's orbit dial), and "More for today" as a glass sheet of
   numbered tiles that comes forward from depth while the two cards swing away. Only the layout and the glass are
   Beta's own; every number and button does what Stable's does. */
import { Fragment, useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { lessons } from '../data/model';
import { engine } from '../engine/engine';
import { CalmBadge, type CalmState, Flap, MissionPill, Milestones, useLoopFx, useParallax, useStack } from './BetaFx';
import { lineReveal, popIn } from './sq-motion';
import type { CourseDayStatus } from '../legacy/loadLegacy';
import { Icon, pad } from '../shell/AppShell';
import { selectCourseDay, setExamDate, startCourse } from '../state/record';
import type { DayCell, FocusStop, LoopStep, StepState, Today } from '../today/loop';

export interface BetaTodayActions {
  onLesson: (id: string) => void; onReview: () => void; onStudy: (trackId: string) => void; onLab: (id: string) => void;
  /** Beta's own drills (BetaDrill.tsx, Dec 6): today's mixed practice, the Apply rep, and an exam-focus stop */
  onPractice: () => void; onApply: () => void; onFocus: (stop: FocusStop) => void;
}

/* line icons in Stable's Icon style (24 grid, 1.6 stroke) */
export const ICON = {
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  learn: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z',
  practice: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  apply: 'M4 5h16v5H4zM4 14h16v5H4zM7.5 7.5h.01M7.5 16.5h.01',
  reviews: 'M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z',
  check: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.2l2.8 2.8L16 9.5',
  flask: 'M9 3h6M10 3v6L5 18a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M7.4 14h9.2',
  out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6',
  play: 'M3 5h18v14H3zM10 9l5 3-5 3z',
  term: 'M3 5h18v14H3zM7 10l3 2-3 2M12.5 14H17',
  kit: 'M4 8h16v11H4zM9 8V5.5h6V8M4 12.5h16M11 12.5v2h2v-2',
  look: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8',
} as const;

/* FREE RESOURCES (new in Beta): public pages, opened in your browser. Point at SY0-701, the exam being studied for (Dec 6): CompTIA's SY0-701 (V7) page,
   which links the objectives PDF (the PDF's own address is a download link that can change); Professor Messer's
   SY0-701 course page (the same address src/messer.js links; his /security-plus/ address lands on the old SY0-401 course); OverTheWire Bandit. */
const RESOURCES = [
  { name: 'Exam objectives', note: 'Official SY0-701 exam page and objectives, from CompTIA.', href: 'https://www.comptia.org/en-us/certifications/security/v7/', d: ICON.doc },
  { name: 'Free video course', note: 'Full SY0-701 course, by Professor Messer.', href: 'https://www.professormesser.com/security-plus/sy0-701/sy0-701-video/sy0-701-comptia-security-plus-course/', d: ICON.play },
  { name: 'Practice labs', note: 'Hands-on Linux you can practise: OverTheWire Bandit.', href: 'https://overthewire.org/wargames/bandit/', d: ICON.term },
] as const;

const STEP_SAYS: Record<StepState, string> = { done: 'Done.', clear: 'Nothing due, so it counts as done.', todo: 'To do.' };
const CELL: Record<DayCell, string> = { full: 'done', part: 'part', miss: 'miss', today: 'today' };
const CELL_SAYS: Record<DayCell, string> = { full: 'full day', part: 'partly done', miss: 'nothing done', today: 'today' };
const DAY_MARK: Record<CourseDayStatus, string> = { done: '✓', 'partly learned': '◐', 'partly done': '◔', today: '○', todo: '○', locked: '·' };
const LESSON_MARK = { learned: '✓', 'partly learned': '◐', 'partly done': '◔', todo: '○' } as const;
const lessonTitle = (id: string) => lessons.find(l => l.id === id)?.name ?? engine.skillById(id)?.sk ?? id;
const countdown = (n: number | null) => (n === null ? 'no date' : n > 0 ? `T-${n}d` : n === 0 ? 'today' : 'passed');
const stepIcon = (id: string) => ICON[(id === 'review' ? 'reviews' : id) as 'learn'] ?? ICON.reviews;
/* each loop step's ACTION, so it can wear its action colour (beta.css, "the action colours"); the step ids say "reviews" */
const ACTION_OF: Record<string, string> = { learn: 'learn', practice: 'practice', apply: 'apply', reviews: 'review', review: 'review' };
const SHORT: Record<string, string> = { learn: 'Learn', practice: 'Practice', apply: 'Apply', reviews: 'Review', review: 'Review' };

function stepGo(s: LoopStep, t: Today, a: BetaTodayActions) {
  if (s.id === 'learn') { const l = t.lessons.find(x => x.state === 'todo') ?? t.lessons[0]; if (l) a.onLesson(l.id); }
  else if (s.id === 'practice') a.onPractice();
  else if (s.id === 'apply') a.onApply();
  else a.onReview();
}
function goNext(t: Today, a: BetaTodayActions) {
  const n = t.next;
  if (n.kind === 'lesson') a.onLesson(n.id); else if (n.kind === 'practice') a.onPractice(); else if (n.kind === 'apply') a.onApply();
  else if (n.kind === 'study') a.onStudy(n.trackId); else a.onReview();
}
function dockLabel(t: Today) {
  const n = t.next;
  return n.kind === 'lesson' ? (n.label.startsWith('Reread') ? 'Reread lesson' : 'Start lesson') : n.kind === 'review' ? `Reviews (${t.due})` : n.kind === 'practice' ? 'Mixed practice' : n.label;
}
const taskKey = (t: Today) => t.full ? 'done' : `${t.next.kind}:${t.next.kind === 'lesson' ? t.next.id : t.next.label}`;
/* the step you are on, 1-4 (4 when the loop is full) */
const stepNo = (t: Today) => t.full ? 4 : Math.max(0, t.steps.findIndex(s => s.id === t.nextStep)) + 1;

/* ---------- the two glass cards ---------- */

function Hero({ t, a, more, onMore, moreBtn }: { t: Today; a: BetaTodayActions; more: boolean; onMore: () => void; moreBtn: RefObject<HTMLButtonElement | null> }) {
  const c = engine.courseInfo(), v = c?.days[c.view];
  const resuming = !!v && (v.status === 'partly learned' || v.status === 'partly done');
  const dayNo = c && v ? `Course day ${pad(v.k + 1)} of ${c.total}` : 'Today';
  const n = t.next, head = t.full ? 'Done for today ✓' : n.kind === 'lesson' ? lessonTitle(n.id) : n.label;
  const also = t.lessons.filter(l => l.state === 'todo' && !(n.kind === 'lesson' && l.id === n.id)).map(l => l.name);
  const review = t.due ? `${t.due} due` : t.doneReviews ? 'caught up' : 'nothing due';
  const focusLeft = t.focus?.filter(x => !x.done) ?? [];
  const nowStep = t.steps.find(s => s.id === t.nextStep);
  /* the step being worked on (a reread sits outside the loop: it is Learn's, by name) */
  const nowAction = t.full ? 'review' : t.nextStep ? ACTION_OF[t.nextStep] ?? 'practice' : 'learn';
  const nowWord = t.full ? 'Done' : nowStep ? nowStep.name.split(' ')[0] ?? nowStep.name : 'Reread';
  return (
    <section className="b-glass b-hero b-slab" data-z="near" data-lean="left" aria-label="Next up" data-action={nowAction}>
      {/* B2 · the tracking square: a dotted frame in the current action's colour, on this card only (one colour at a
          time). It locks on again when the task changes. */}
      <i key={taskKey(t)} className="b-track" aria-hidden="true" />
      <div className="b-kickrow">
        <span className="b-kicker" data-tone="act">{resuming ? `Continue · ${dayNo}` : dayNo}</span>
        <MissionPill action={nowAction} word={nowWord} />
      </div>
      <h2 className="b-headline" data-task={taskKey(t)}>{head}</h2>
      <p className="b-p">{t.reason}</p>
      <div className="b-row b-hero-acts">
        <button className="b-btn" data-kind="main" data-shape="pill" onClick={() => goNext(t, a)}>{n.kind === 'lesson' && resuming ? 'Resume lesson' : dockLabel(t)} →</button>
        <button ref={moreBtn} className="b-link" aria-expanded={more} aria-controls="b-more" onClick={onMore}>More for today</button>
      </div>
      {/* the one-line summary (review item 1): kept, under a hairline */}
      <p className="b-summary">
        {also.length > 0 && <span>Also today <b>{also.join(' · ')}</b></span>}
        <span>Review <b data-tone={t.due ? 'due' : 'ok'}>{review}</b></span>
        <span>Streak <b>{t.streak} day{t.streak === 1 ? '' : 's'}</b></span>
        {focusLeft.length > 0 && <button type="button" className="b-link" onClick={() => focusLeft[0] && a.onFocus(focusLeft[0])}>Exam focus <b>{focusLeft.length} left →</b></button>}
      </p>
    </section>
  );
}

/* THE ORBIT DIAL: the loop's four steps as stations on one ring (Learn top, then clockwise). A done step lights its
   quarter of the ring; the step you are on glows in the loud colour and its quarter fades out ahead of it. Each
   station is a button that goes to that step, as the step cards did. */
const R = 112, C = 150;
const at = (i: number) => { const a = (i * 90 - 90) * Math.PI / 180; return [C + R * Math.cos(a), C + R * Math.sin(a)] as const; };
const arc = (i: number) => { const [x1, y1] = at(i), [x2, y2] = at(i + 1); return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
function Orbit({ t, a, size = 'l' }: { t: Today; a?: BetaTodayActions; size?: 'l' | 's' }) {
  const steps = t.steps.slice(0, 4), now = stepNo(t);
  const label = `Today’s loop: step ${now} of 4${t.full ? ', all done' : ''}. ${t.doneCount} of 4 done.`;
  return (
    <div className="b-orbitdial" data-size={size} role={a && size === 'l' ? 'group' : 'img'} aria-label={label}>
      <svg viewBox="0 0 300 300" aria-hidden="true">
        <defs>
          {steps.map((_, i) => {
            const [x1, y1] = at(i), [x2, y2] = at(i + 1);
            return <linearGradient key={i} id={`b-fade-${size}-${i}`} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
              <stop offset="0" stopColor="var(--actInk)" /><stop offset="1" stopColor="var(--actInk)" stopOpacity=".08" />
            </linearGradient>;
          })}
        </defs>
        <circle cx={C} cy={C} r={R} fill="none" stroke="var(--signalDim)" strokeWidth="1.2" />
        <circle cx={C} cy={C} r={R - 16} fill="none" stroke="color-mix(in srgb, var(--signal) 9%, transparent)" strokeWidth="1" strokeDasharray="2 6" />
        {steps.map((s, i) => s.state !== 'todo'
          ? <path key={s.id} d={arc(i)} fill="none" stroke="var(--signal)" strokeWidth="2.4" strokeLinecap="round" className="b-orbit-arc" />
          : s.id === t.nextStep ? <path key={s.id} d={arc(i)} fill="none" stroke={`url(#b-fade-${size}-${i})`} strokeWidth="2.6" strokeLinecap="round" className="b-orbit-arc" data-now /> : null)}
      </svg>
      {/* B4 · progress as a moving number (B14): the step flips over like a departures board when it changes */}
      <span className="b-orbit-c" aria-hidden="true"><Flap value={String(now)} /><i>/4</i></span>
      {steps.map((s, i) => {
        const P = ['top', 'right', 'bottom', 'left'][i];
        const body = <><i className="b-node" /><span>{SHORT[s.id] ?? s.name}</span></>;
        const props = { className: 'b-station', 'data-at': P, 'data-action': ACTION_OF[s.id], 'data-state': s.state, 'data-now': (!t.full && s.id === t.nextStep) || undefined } as const;
        return a
          ? size === 's'
            /* the small dial sits beside the step list, which already has these buttons for keys and screen readers */
            ? <button key={s.id} {...props} onClick={() => stepGo(s, t, a)} title={s.detail} tabIndex={-1} aria-hidden="true">{body}</button>
            : <button key={s.id} {...props} onClick={() => stepGo(s, t, a)} title={s.detail} aria-label={`${s.name}: ${STEP_SAYS[s.state]} ${s.detail}`}>{body}</button>
          : <span key={s.id} {...props} aria-hidden="true">{body}</span>;
      })}
    </div>
  );
}

function Dial({ t, a }: { t: Today; a: BetaTodayActions }) {
  const dial = useRef<HTMLElement>(null);
  useLoopFx(t.steps, t.full, dial);
  return (
    <section ref={dial} className="b-glass b-dial b-slab" data-z="near" data-lean="right" aria-label="Today’s loop">
      <Orbit t={t} a={a} />
      {t.steps.some(s => s.state === 'clear') && <p className="b-small b-dial-note">Reviews: nothing due, so that step counts</p>}
    </section>
  );
}

/* ---------- More for today: the numbered tiles ---------- */

const tile = (i: number) => ({ '--i': i } as CSSProperties);

function LoopTile({ t, a }: { t: Today; a: BetaTodayActions }) {
  return (
    <div className="b-glass b-tile" data-z="far" data-area="loop" style={tile(0)}>
      <span className="b-kicker">1. Today’s loop</span>
      <div className="b-looprow">
        <Orbit t={t} a={a} size="s" />
        <ul className="b-steplist" aria-label="Today’s loop steps">
          {t.steps.map(s => (
            <li key={s.id}>
              <button className="b-steprow" data-action={ACTION_OF[s.id]} data-state={s.state} data-next={(!t.full && s.id === t.nextStep) || undefined} onClick={() => stepGo(s, t, a)}>
                <span className="b-stepicon"><Icon d={stepIcon(s.id)} /></span>
                <span className="b-grow" title={s.detail}><b>{s.name}</b><small>{s.detail}</small></span>
                {s.state !== 'todo' && <span className="b-stepmark" aria-hidden="true">✓</span>}
                {!t.full && s.id === t.nextStep && <span className="b-stepnext" aria-hidden="true">Next →</span>}
                <span className="b-sr">{STEP_SAYS[s.state]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {t.lessons.length > 0 && (
        <div className="b-chips" aria-label="Today’s lessons">
          {t.lessons.map(l => (
            <button key={l.id} className="b-chipbtn" data-state={l.state} onClick={() => a.onLesson(l.id)}
              title={l.state === 'read' ? 'Read today' : l.state === 'skip' ? 'Healthy: no need to read it today' : 'To read today'}>
              {l.state === 'read' ? '✓ ' : ''}{l.name}{l.state === 'skip' ? ' · healthy' : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* MILESTONES (Velotile brief, the filmstrip): what the saved progress has reached, from the engine's own numbers */
function milestones(t: Today): { k: string; v: string }[] {
  const S = engine.getState(), { r, next } = engine.rankOf(S.xp);
  const lessonsRead = Object.keys(S.lessons ?? {}).length, labsPassed = Object.keys(S.labs ?? {}).length;
  return [
    { k: 'Rank', v: r[1] },
    { k: 'Next rank', v: next ? `${next[0] - S.xp} XP to ${next[1]}` : 'top rank' },
    { k: 'XP', v: String(S.xp) },
    { k: 'Best streak', v: `${t.best} day${t.best === 1 ? '' : 's'}` },
    { k: 'Lessons read', v: String(lessonsRead) },
    { k: 'Labs passed', v: String(labsPassed) },
  ];
}

function StreakTile({ t, more }: { t: Today; more: boolean }) {
  const n = { full: 0, part: 0, miss: 0, today: 0 };
  for (const c of t.strip) n[c.cell]++;
  return (
    <div className="b-glass b-tile b-tile-c" data-z="far" data-area="streak" style={tile(1)}>
      <span className="b-kicker">2. Streak · last 14 days</span>
      <span className="b-num"><Flap value={String(t.streak)} /> day{t.streak === 1 ? '' : 's'} <small>· best {t.best}</small></span>
      <div className="b-strip" role="img" aria-label={`Last 14 days: ${n.full} full, ${n.part} partly done, ${n.miss} with nothing done`}>
        {t.strip.map(c => <i key={c.day} data-s={CELL[c.cell]} data-now={c.cell === 'today' || undefined} title={`${c.day}: ${CELL_SAYS[c.cell]}`} />)}
      </div>
      <span className="b-small">A streak day needs the whole loop.</span>
      {/* B4 · sideways achievements (A16): the milestones run as a journey, left to right */}
      <Milestones items={milestones(t)} on={more} axis="x" />
    </div>
  );
}

function ReviewsTile({ t, a }: { t: Today; a: BetaTodayActions }) {
  return (
    <div className="b-glass b-tile b-tile-c" data-z="far" data-area="reviews" style={tile(2)}>
      <span className="b-kicker">3. Reviews due</span>
      {t.due || t.doneReviews ? <>
        <span className="b-num" data-tone={t.due ? 'due' : 'ok'}>{t.due}<small> due · {t.doneReviews}/{t.reviewCap} done today</small></span>
        <span className="b-small">{t.reviewed ? 'Handled for today.' : `Clear them, or do ${t.reviewCap}.`}</span>
      </> : <>
        <span className="b-bigicon" data-tone="ok"><Icon d={ICON.check} /></span>
        <span className="b-small">Nothing due</span>
      </>}
      <button className="b-btn" data-size="s" onClick={a.onReview}>Open Review →</button>
    </div>
  );
}

function TracksTile({ t, a }: { t: Today; a: BetaTodayActions }) {
  const basis = t.weak.some(w => w.tried);
  return (
    <div className="b-glass b-tile" data-z="far" data-area="tracks" style={tile(6)}>
      <span className="b-kicker">4. {basis ? 'Weakest tracks · Level 1' : 'Tracks to start · Level 1'}</span>
      <ul className="b-list">
        {t.weak.map(w => (
          <li key={w.track.id}>
            <button className="b-rowbtn" onClick={() => a.onStudy(w.track.id)} title={`Study ${w.track.name}`}>
              <span className="b-chip">{w.track.tag}</span>
              <b className="b-grow">{w.track.name}</b>
              <span className="b-small">{w.tried ? `${w.retained}% retained` : 'Not practiced yet'}</span>
              <span aria-hidden="true">→</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LabTile({ t, a }: { t: Today; a: BetaTodayActions }) {
  return (
    <div className="b-glass b-tile" data-z="far" data-area="lab" style={tile(3)}>
      <span className="b-kicker">5. Suggested lab · optional</span>
      {t.lab ? <>
        <div className="b-labrow">
          <span className="b-bigicon"><Icon d={ICON.flask} /></span>
          <span className="b-col" data-gap="s"><b>{t.lab.title}</b><span className="b-small">{t.lab.summary}</span></span>
        </div>
        <button className="b-btn" data-size="s" data-wide onClick={() => t.lab && a.onLab(t.lab.id)}>Open in Hands-on →</button>
      </> : <span className="b-small">No lab suggested today. Every lab is in Hands-on, in Ubuntu (WSL).</span>}
    </div>
  );
}

function ResourcesTile() {
  return (
    <div className="b-glass b-tile" data-z="far" data-area="res" style={tile(4)}>
      <span className="b-kicker">6. Free resources</span>
      <ul className="b-list">
        {RESOURCES.map(r => (
          <li key={r.href}>
            <a className="b-rowbtn b-res" href={r.href} target="_blank" rel="noopener noreferrer">
              <span className="b-resicon"><Icon d={r.d} /></span>
              <span className="b-grow" title={r.note}><b>{r.name}</b><small>{r.note}</small></span>
              <Icon d={ICON.out} className="b-out" />
              <span className="b-sr">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ExamTile({ t }: { t: Today }) {
  const id = 'b-examdate';
  return (
    <div className="b-glass b-tile" data-z="far" data-area="count" style={tile(5)}>
      <span className="b-kicker">7. Security+ SY0-701 · countdown</span>
      <div className="b-countrow">
        <span className="b-bigicon"><Icon d={ICON.cal} /></span>
        {/* unset, the countdown is a quiet prompt rather than big "no date" type: the loop row carries the emphasis */}
        {t.examDate
          ? <span className="b-countnum">{countdown(t.examDays)}<small>{t.examDate}</small></span>
          : <span className="b-countnum" data-unset><small>No exam date yet</small>Set one to count down</span>}
        <span className="b-grow" />
        <label className="b-sr" htmlFor={id}>Exam date</label>
        <input id={id} className="b-input" type="date" value={t.examDate} min={t.today} onChange={e => setExamDate(e.target.value)} title="Set target date" />
        {t.examDate && <button className="b-btn" data-size="s" onClick={() => setExamDate('')}>Remove</button>}
      </div>
    </div>
  );
}

/* kept from the old More section: exam focus (only while an exam date is ahead) and the course's day plan */
function Focus({ t, a }: { t: Today; a: BetaTodayActions }) {
  const stops = t.focus; if (!stops) return null;
  const left = stops.filter(x => !x.done), mins = left.reduce((n, x) => n + x.mins, 0), first = left[0];
  return (
    <div className="b-glass b-tile" data-z="far" data-area="wide" style={tile(7)}>
      <span className="b-kicker">8. Security+ exam focus · {left.length ? `about ${mins} min left` : 'done today ✓'}</span>
      <ol className="b-list" aria-label="Exam-focus stops">{stops.map(x => <li key={x.k}>{x.done ? '✓ ' : ''}{x.name}</li>)}</ol>
      {first && <button className="b-btn" data-size="s" onClick={() => a.onFocus(first)}>{stops.some(x => x.done) ? 'Continue' : 'Start'}: {first.name.replace(/^Weakest Security\+ skill: /, 'weakest skill')} →</button>}
    </div>
  );
}

function Path({ t, a }: { t: Today; a: BetaTodayActions }) {
  const c = engine.courseInfo();
  if (!c) return null;
  const from = Math.max(0, Math.min(c.view, c.current) - 5), shown = c.days.slice(from, Math.min(c.total, Math.max(c.view, c.current) + 4));
  const v = c.days[c.view];
  const recentMissed = c.missed.slice(-4).map(m => m.day.slice(5)).join(', ');
  return (
    <details className="b-glass b-tile" data-z="far" data-area="path" style={tile(8)}>
      <summary className="b-kicker">Day plan · Day {Math.min(c.current, c.total - 1) + 1} of {c.total}{c.behind ? ' · catching up: half XP until it’s done' : ''}</summary>
      <div className="b-row" role="list" aria-label="Path days">
        {shown.map(d => (
          <span role="listitem" key={d.k}>
            <button className="b-btn" data-size="s" aria-pressed={d.k === c.view} onClick={() => selectCourseDay(d.k)}
              title={`Day ${d.k + 1}: ${d.status === 'locked' ? 'ahead (you can work on it early)' : d.status}${d.late ? ' (late)' : ''}${d.opened ? ` · opened ${d.opened}` : ''}${d.done ? ` · done ${d.done}` : ''}\n${d.ids.map(lessonTitle).join(' · ')}`}>
              {DAY_MARK[d.status]} Day {d.k + 1}{d.late ? ' · late' : ''}
            </button>
          </span>
        ))}
      </div>
      {v && <span className="b-small"><b>Day {v.k + 1}{v.k === c.current ? ' (current)' : ''}:</b> {v.lessons.map(l => `${LESSON_MARK[l.state]} ${lessonTitle(l.id)} (${l.state})`).join(' · ')}</span>}
      {/* Nov 27 (ported from Stable): lessons marked unread, each one opens; they come back after today's loop */}
      {t.reread.length > 0 && <span className="b-small"><b>Marked unread:</b> {t.reread.map((l, i) => <Fragment key={l.id}>{i > 0 && ' · '}<button type="button" className="b-link" onClick={() => a.onLesson(l.id)}>{l.name} →</button></Fragment>)}. They come back after today’s loop.</span>}
      <span className="b-small">
        {c.missed.length ? `Missed dates: ${c.missed.length}${recentMissed ? ` (latest ${recentMissed})` : ''}. ` : 'No missed dates. '}
        {c.needsWork.length ? `Needs work: ${c.needsWork.map(lessonTitle).join(', ')}.` : ''}
      </span>
    </details>
  );
}

/* THE GLASS FLOOR: one glass plane across the whole floor of the stage, from the pair's feet to the frame. Its grid
   runs to a vanishing point behind the pair, the horizon is a lit line, and each card throws a pool of light on it. */
const FLOOR_V = Array.from({ length: 31 }, (_, i) => i - 15);
const FLOOR_H = Array.from({ length: 10 }, (_, k) => 300 * Math.pow((k + 1) / 10, 1.8));
export function Floor() {
  return (
    <svg className="b-floor" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="b-floorfill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--hover)', stopOpacity: .9 }} />
          <stop offset=".55" style={{ stopColor: 'var(--panel2)', stopOpacity: .55 }} />
          <stop offset="1" style={{ stopColor: 'var(--bg)', stopOpacity: .25 }} />
        </linearGradient>
        <radialGradient id="b-pool-a"><stop offset="0" style={{ stopColor: 'var(--actHi)', stopOpacity: .32 }} /><stop offset="1" style={{ stopColor: 'var(--actHi)', stopOpacity: 0 }} /></radialGradient>
        <radialGradient id="b-pool-b"><stop offset="0" style={{ stopColor: 'var(--signal)', stopOpacity: .28 }} /><stop offset="1" style={{ stopColor: 'var(--signal)', stopOpacity: 0 }} /></radialGradient>
        <linearGradient id="b-floorfade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".1" stopColor="#fff" stopOpacity="1" />
          <stop offset=".9" stopColor="#fff" stopOpacity="1" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="b-floormask"><rect width="1000" height="300" fill="url(#b-floorfade)" /></mask>
      </defs>
      <g mask="url(#b-floormask)">
        <rect width="1000" height="300" fill="url(#b-floorfill)" />
        <ellipse cx="300" cy="34" rx="250" ry="80" fill="url(#b-pool-a)" />
        <ellipse cx="700" cy="34" rx="250" ry="80" fill="url(#b-pool-b)" />
        {FLOOR_V.map(i => <line key={i} className="b-floorline" x1={500 + i * 34} y1="0" x2={500 + i * 130} y2="300" />)}
        {FLOOR_H.map(y => <line key={y} className="b-floorline" x1="0" x2="1000" y1={y} y2={y} />)}
        <polygon points="120,300 330,0 380,0 230,300" fill="#fff" opacity=".025" />
        <polygon points="760,300 640,0 660,0 800,300" fill="#fff" opacity=".02" />
        <line className="b-horizon" x1="0" x2="1000" y1="0.6" y2="0.6" />
      </g>
    </svg>
  );
}

/* ---------- the stage ---------- */

const dayLabel = () => new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/* THE FIT: Today is one view, never a scroll (Alei, 2026-11-26: every tab fits the window, phones included). If the
   stage is taller than the page, the whole scene is zoomed down just enough to fit: never below 62% on a desktop, 76%
   on a phone (where the two cards stack). More for today on a phone is a long column of tiles and scrolls instead. */
const PHONE = '(max-width: 760px)';
/* the rail is sliding (BetaApp sets data-railmoving for its .6s): refitting on each of its frames re-laid out the whole
   page up to 8 times a frame, so the fits wait for the 'b-refit' it sends when it settles */
const railMoving = (el: Element) => !!el.closest('.b-app[data-railmoving]');
function useFitToPage(scene: RefObject<HTMLDivElement | null>, ready: boolean, more: boolean) {
  useLayoutEffect(() => {
    const el = scene.current, page = el?.closest<HTMLElement>('.b-page');
    if (!el || !page) return;
    const fit = () => {
      el.style.zoom = '';
      const phone = matchMedia(PHONE).matches;
      if (phone && more) return;
      // a few passes: the floor, the page's padding and a tilted card's depth don't shrink with the scene, so one guess can fall short
      for (let pass = 0; pass < 8; pass++) {
        const over = page.scrollHeight - page.clientHeight;
        if (over <= 0) return;
        const z = parseFloat(el.style.zoom || '1'), h = el.getBoundingClientRect().height;
        el.style.zoom = String(Math.max(phone ? .76 : .62, z * (h - over - 1) / h));
      }
    };
    fit();
    const ro = new ResizeObserver(() => { if (!railMoving(el)) fit(); });   // the rail's slide: refit once, after it
    ro.observe(page); addEventListener('b-refit', fit);
    return () => { ro.disconnect(); removeEventListener('b-refit', fit); el.style.zoom = ''; };
  }, [scene, ready, more]);
}

/* THE SHEET'S FIT: on a desktop the More tiles are zoomed down to fit the sheet (never below 70%), so the sheet is one
   view like Today. Only a window too short even for that lets the tiles scroll. */
function useFitTiles(tiles: RefObject<HTMLDivElement | null>, on: boolean) {
  useLayoutEffect(() => {
    const el = tiles.current;
    if (!el || !on) return;
    const fit = () => {
      el.style.zoom = '';
      if (matchMedia(PHONE).matches) return;
      for (let pass = 0; pass < 4; pass++) {
        if (el.scrollHeight <= el.clientHeight + 1) return;
        const z = parseFloat(el.style.zoom || '1');
        el.style.zoom = String(Math.max(.7, z * (el.clientHeight - 1) / el.scrollHeight));
      }
    };
    fit();
    const ro = new ResizeObserver(() => { if (!railMoving(el)) fit(); });
    ro.observe(el.parentElement ?? el); addEventListener('b-refit', fit);
    return () => { ro.disconnect(); removeEventListener('b-refit', fit); el.style.zoom = ''; };
  }, [tiles, on]);
}

export function BetaTodayStage({ today: t, actions, more, setMore, calm }: { today: Today; actions: BetaTodayActions; more: boolean; setMore: (on: boolean) => void; calm: CalmState }) {
  useEffect(() => { if (!engine.courseInfo()) startCourse(); }, []);
  /* THE SWITCH: the two cards and the sheet stay in the page; data-view says which is in front and beta.css moves
     them. Focus follows: into the sheet as it opens, back to "More for today" as it closes. */
  const moreBtn = useRef<HTMLButtonElement>(null), close = useRef<HTMLButtonElement>(null), first = useRef(true);
  const scene = useRef<HTMLDivElement>(null), tiles = useRef<HTMLDivElement>(null), pair = useRef<HTMLDivElement>(null);
  /* B4 · the page's one interaction (§3.4): the two cards drift a few pixels against the mouse, by depth */
  useParallax(pair, more || !t.ready);
  /* B4 · TALKING HERO (A14) and REVEAL, DON'T DISPLAY (B15): when Today opens, the room says where you are first (the
     loop's current station lights on the dial), then the words arrive a line at a time (240 ms on, 50 ms apart).
     Silent: opening a page is the tabs' sound. Calm: everything is simply there. */
  useEffect(() => {
    const el = scene.current;
    if (!t.ready || more || !el) return;
    const node = el.querySelector('.b-station[data-now] .b-node');
    if (node) popIn([node], { dur: 260 });
    const hero = el.querySelector('.b-hero');
    if (hero) lineReveal([...hero.children].filter(c => !c.matches('.b-track')), { delay: 240 });
  }, [t.ready]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    (more ? close.current : moreBtn.current)?.focus({ preventScroll: true });
    // while the doors swing and the sheet travels, the glass drops its live blur (re-blurring the room under moving
    // panes every frame is what made this stutter); it comes back once the last tile has landed
    const el = scene.current; if (!el) return;
    el.dataset.moving = ''; const t = setTimeout(() => { delete el.dataset.moving; }, 1450);
    return () => clearTimeout(t);
  }, [more]);
  useFitToPage(scene, t.ready, more);
  useFitTiles(tiles, t.ready && more);
  /* B2 · the loop's steps arrive one after another once the sheet has landed */
  useStack(tiles, '.b-steplist > li', more && t.ready, String(more), 650);
  if (!t.ready) return <p className="b-p">Making today’s plan…</p>;
  return (
    <div ref={scene} className="b-scene" data-view={more ? 'more' : 'today'}>
      <div className="b-todaylayer" inert={more} aria-hidden={more || undefined}>
        <div className="b-framehead">
          <span className="b-badge"><Icon d={ICON.cal} /> Today</span>
          <span className="b-crumb">Today <i aria-hidden="true">›</i> {dayLabel()}</span>
          <span className="b-grow" />
          <span className="b-badge">Streak {t.streak}</span>
          <span className="b-badge">SY0-701 {countdown(t.examDays)}</span>
          <CalmBadge calm={calm} />
        </div>
        <div ref={pair} className="b-pair">
          <Floor />
          {/* each card hangs in a hinge (b-swing) that opens outward like a door when the sheet comes through */}
          <div className="b-swing" data-side="left"><Hero t={t} a={actions} more={more} onMore={() => setMore(true)} moreBtn={moreBtn} /></div>
          <div className="b-swing" data-side="right"><Dial t={t} a={actions} /></div>
        </div>
      </div>
      <section id="b-more" className="b-sheet" inert={!more} aria-hidden={!more || undefined} aria-labelledby="b-more-title">
        <header className="b-sheethead">
          <h2 id="b-more-title" className="b-sheettitle">More for today</h2>
          <button ref={close} className="b-btn b-close" data-kind="quiet" onClick={() => setMore(false)} aria-label="Close More for today" title="Close (Esc)">✕</button>
        </header>
        <div ref={tiles} className="b-tiles">
          <LoopTile t={t} a={actions} />
          <StreakTile t={t} more={more} />
          <ReviewsTile t={t} a={actions} />
          <TracksTile t={t} a={actions} />
          <LabTile t={t} a={actions} />
          <ResourcesTile />
          <ExamTile t={t} />
          <Focus t={t} a={actions} />
          <Path t={t} a={actions} />
        </div>
      </section>
    </div>
  );
}

export function BetaTodayDock({ today: t, actions, more }: { today: Today; actions: BetaTodayActions; more: boolean }) {
  return (
    <>
      <span className="b-count" role="img" aria-label={`Today’s loop: ${t.doneCount} of 4 steps done`}><b>{pad(t.doneCount)}</b>/04</span>
      <div className="b-segs" aria-hidden="true">
        {(t.steps.length ? t.steps : [null, null, null, null]).map((s, i) =>
          <i key={s?.id ?? i} data-done={(s && s.state !== 'todo') || undefined} data-now={(s && !t.full && s.id === t.nextStep) || undefined} />)}
      </div>
      <span className="b-grow" />
      {!more && <>
        <button className="b-btn" data-kind="quiet" onClick={() => actions.onStudy(t.weak[0]?.track.id ?? 'sec')} title="A study session on your weakest track">Study</button>
        <button className="b-btn" onClick={actions.onReview}>Review</button>
      </>}
      {/* while the lit Start lesson button shows in the card, this one is a smoked duplicate (brass outline, fills on
          keyboard focus) so the screen has one lit action; with More open the card is covered and it stays filled */}
      <button className="b-btn" data-kind="main" data-tone={more ? undefined : 'smoked'} disabled={!t.ready} onClick={() => goNext(t, actions)} title={t.next.label}>
        <span data-task={taskKey(t)}>{dockLabel(t)}</span> <kbd>Enter</kbd>
      </button>
    </>
  );
}
