import { PATHS } from './drill/drills';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { tracks } from './data/model';
import { DrillDock, DrillStage, drillStats } from './drill/Drill';
import { useDrills } from './drill/drills';
import { ConsoleDock, ConsoleStage, consoleStats, HandsTabs, PracticeList, type ConsoleView, type HandsTab } from './drill/Menus';
import { engine } from './engine/engine';
import { takePractiseSkill } from './edition';
import type { JobList } from './jobprep/JobPrep';
import { GuideDock, GuideStage } from './guide/Guide';
import { useGuide } from './guide/lessons';
import { HandsOnDock, HandsOnStage } from './handson/HandsOn';
import { useLabs } from './handson/labs';
import { useAmbient } from './motion/hooks';
import { pressKey } from './motion/motion';
import { JobPrepDock, JobPrepStage } from './jobprep/JobPrep';
import { useJobPrep } from './jobprep/goals';
import { ReviewDock, ReviewStage } from './review/Review';
import { useReview } from './review/journal';
import { TodayDock, TodayStage, type TodayActions } from './today/Today';
import { useToday } from './today/loop';
import { AppShell, SCREENS, type ScreenId, type Stat } from './shell/AppShell';
import { SkillTrack, type TrackItem } from './shell/SkillTrack';
import { CHAPTER_OF, chaptersDone } from './guide/chapters';
import { ToastHost } from './shell/Toast';
import { useProgress } from './state/store';
import { buildDueQueue } from './state/record';
import { Dock } from './study/Dock';
import { Evidence } from './study/Evidence';
import { evidenceMode, type EvidenceMode } from './study/evidenceMode';
import { StudyStage } from './study/StudyStage';
import { useSession } from './study/useSession';
import { useTheme } from './theme/ThemeProvider';

/** A media query as state (a resize or a zoom re-renders). */
function useMedia(query: string) {
  return useSyncExternalStore(cb => { const m = matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); }, () => matchMedia(query).matches);
}
/** THE RESERVED EVIDENCE RAIL: from 1024px Study keeps the evidence column beside the card from the first moment of
    every item, so a flip, a hint or a verdict fills it without moving the card or the dock. Only where the card still
    has room beside it: Classic (one centered column, at most 63rem), Watchfloor with the nav rail closed, or Watchfloor
    from 1200px with it open. Anywhere else the card says the verdict inline and the full evidence opens on demand
    (a column from 900px, a sheet under that). */
function useReservedRail(layout: string, navOpen: boolean) {
  const wide = useMedia('(min-width: 1024px)'), wider = useMedia('(min-width: 1200px)');
  return wide && (layout === 'classic' || !navOpen || wider);
}

export default function App() {
  const { prefs, layout, nextTheme } = useTheme();
  const [screen, setScreen] = useState<ScreenId>('today');
  const [trackId, setTrackId] = useState('sec');
  const [navOpen, setNavOpen] = useState(false);
  const session = useSession(trackId);
  const { state: s, dispatch, item, done } = session;
  const studying = screen === 'study';
  /* The bench is held here, not in the Hands-on screen, so the lab you chose and the code you were typing are still
     there when you come back from another screen. */
  const bench = useLabs();
  const [handsTab, setHandsTab] = useState<HandsTab>('labs');
  const onLabs = screen === 'handson';
  /* The lesson you were reading is kept the same way. */
  const guide = useGuide();
  const onGuide = screen === 'guide';
  /* a lab opens on the Labs tab, whichever console was last shown there (V4 3.1.3) */
  const openLab = useCallback((id: string) => { bench.select(id); setHandsTab('labs'); setScreen('handson'); }, [bench.select]);
  const { S, status } = useProgress();
  /* Today, Review and Job prep. Their state is held here too, so a filter or a chosen goal survives a trip to Study. */
  const onToday = screen === 'today', onReview = screen === 'review', onJobs = screen === 'jobprep';
  const today = useToday(onToday);
  const review = useReview();
  const jobs = useJobPrep();
  /* THE TAB'S TITLE names the screen, so an offline tab among others says where it is; Today adds what is due */
  useEffect(() => {
    const label = SCREENS.find(x => x.id === screen)?.label ?? 'SkillQuest';
    document.title = `SkillQuest · ${label}${onToday && today.due > 0 ? ` (${today.due} due)` : ''}`;
  }, [screen, onToday, today.due]);
  const [jobList, setJobListRaw] = useState<JobList>('goals');
  /* Practice is a list: on a one-pane card it must be the pane shown, not hidden behind an open goal */
  const setJobList = (l: JobList) => { setJobListRaw(l); if (l === 'practice') jobs.setView('list'); };
  /* DRILLS (drill/drills.ts): a run belongs to the screen it was started from and replaces that screen's card and dock
     while it lasts. It is held here, so an exam's clock or a half-typed query survives a trip to another screen. */
  const drills = useDrills();
  const drill = drills.run && drills.run.home === screen ? drills.run : null;
  /* Beta's Orbital asked to practise one Terminal skill: open Hands-on › Terminal on that skill's drill, once */
  useEffect(() => {
    const sk = takePractiseSkill();
    if (!sk || !engine.allSkills().some(x => x.kind === 'term' && x.sk === sk)) return;
    setScreen('handson'); setHandsTab('term'); drills.start.term(0, sk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const consoleKind = onLabs && handsTab !== 'labs' ? handsTab : null;
  /* which console list a narrow card shows (sets or skills); kept here so a finished drill comes back to the same list */
  const [consoleView, setConsoleView] = useState<ConsoleView>('sets');

  /* THE EVIDENCE DRAWER starts every item closed, so the card has the stage to itself. study/evidenceMode.ts says
     what opens it (a hint, a flip, an answer). Why and ✕ are the learner's own choice: a "pin", remembered only for
     the item and state it was made in (pinKey), so the next item starts closed again and a new verdict is always shown. */
  const answered = item?.kind === 'quiz' && s.revealed;
  const pinKey = `${trackId}:${s.i}:${answered}`;
  const [pin, setPin] = useState<{ at: string; mode: EvidenceMode } | null>(null);
  const evidence: EvidenceMode = !studying ? 'closed'
    : evidenceMode({ pinned: pin?.at === pinKey ? pin.mode : null, kind: done || !item ? null : item.kind, hinted: s.hinted, revealed: s.revealed });
  const reserve = useReservedRail(layout, navOpen) && studying;
  const evidenceShown = evidence === 'open' || (evidence === 'auto' && reserve);
  /* who opened the evidence (a Why button, the dock slot, E): the sheet takes the focus, and gives it back here on close */
  const evOpener = useRef<HTMLElement | null>(null);
  const toggleEvidence = useCallback(() => {
    if (!evidenceShown) evOpener.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    setPin({ at: pinKey, mode: evidenceShown ? 'closed' : 'open' });
  }, [pinKey, evidenceShown]);
  const changeTrack = (id: string) => { setTrackId(id); session.restart(id); setPin(null); };
  /* the quick launches on Today, Review and Job prep: a Study session on one track, a lesson, the Review screen */
  /* V3: a session started from another screen (a prerequisite pill on Job prep, Review's Drill, Today's weakest
     track) remembers where it came from, and the finished session's dock offers the way back */
  const [studyFrom, setStudyFrom] = useState<ScreenId | null>(null);
  /* R-08: the due flashcards from every track, in Study (the track picker stays where it was; each card names its track) */
  const studyDue = () => { session.restartWith(buildDueQueue()); setPin(null); setStudyFrom(screen === 'study' ? null : screen); setScreen('study'); };
  const studyTrack = (id: string) => { changeTrack(tracks.some(t => t.id === id) ? id : trackId); setStudyFrom(screen === 'study' ? null : screen); setScreen('study'); };
  const actions: TodayActions = {
    onLesson: id => { guide.select(id); setScreen('guide'); }, onReview: () => setScreen('review'), onStudy: studyTrack, onLab: openLab,
    onPractice: () => drills.start.mix('today'), onApply: () => drills.start.apply('today'),
    /* the exam-focus stops: a PBQ round and a practice exam live on Job prep (their home), the weak skill on Today */
    onFocus: stop => {
      if (stop.k === 'weak' && stop.skillId) drills.start.skill(stop.skillId, 'today');
      else if (stop.k === 'pbq') { if (drills.start.pbq()) setScreen('jobprep'); }
      else if (stop.k === 'exam') { if (drills.start.exam('secplus', 20)) setScreen('jobprep'); }
    },
  };

  /* v5 THE SKILL TRACK: today's lessons, each with its chapters lit. The lesson open in the Guide carries the chapter
     it is on (it steps forward in the rail); one read today is all four. Pressing one opens it, as Today's list did. */
  const openIn = onGuide && guide.view !== 'list' && guide.lesson ? guide.lesson.id : null;
  const trackItems: TrackItem[] = today.track.map(l => {
    const here = l.id === openIn;
    const state = l.state === 'read' || l.state === 'skip' ? l.state : 'todo';
    return { id: l.id, name: l.name, state, lit: state !== 'todo' ? 4 : here ? chaptersDone(guide.pages, guide.furthest) : 0,
      now: here && guide.kind ? CHAPTER_OF[guide.kind] : undefined };
  });
  const track = (variant: 'rail' | 'row') => variant === 'row' && !(onToday || onGuide) ? null
    : <SkillTrack items={trackItems} variant={variant} onOpen={actions.onLesson} />;

  // The sky and the scan line move for a few seconds after any of these change, then go still (motion/motion.ts).
  useAmbient(screen, s.i, s.revealed, navOpen, prefs.theme, layout, guide.key, guide.step);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      /* one press, one action: a held key does not fire again. A focused native button acts on Enter by itself, and
         a held Enter repeats that click (Guide Next turned several pages), so its repeats are cancelled here too. Text
         fields keep their own key repeat. */
      if (e.repeat) {
        if ((e.key === 'Enter' || e.key === ' ') && !el?.closest('input, textarea, select, [contenteditable]')) e.preventDefault();
        return;
      }
      /* Esc inside a drill's own answer box (Terminal, SQL) still reaches ✕ End: Esc types nothing there */
      if (drill && e.key === 'Escape' && el?.closest('.sq-drill input, .sq-drill textarea')) {
        const b = document.querySelector<HTMLButtonElement>('.sq-dock [data-key="escape"]');
        if (b && !b.disabled) { e.preventDefault(); pressKey('escape'); b.click(); }
        return;
      }
      if (el?.closest('input, textarea, select, [contenteditable], [popover]')) return;     // typing, or the look picker
      const k = e.key.toLowerCase();
      if (k === 't') { nextTheme(); return; }
      /* Dec 12 (Alei): [ hides or shows the list on any list page, only where its tab shows (a wide card) */
      if (k === '[' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tab = [...document.querySelectorAll<HTMLButtonElement>('.sq-wb-tab')].find(t => t.getClientRects().length);
        if (tab) { e.preventDefault(); tab.click(); }
        return;
      }
      /* a drill: the keys press the controls that show them (a keycap on an option, H and Enter in the dock), so a
         key does exactly what that click does, and nothing when it is disabled */
      if (drill) {
        /* Enter on an option card that kept focus after a mouse pick means "go on", never "pick this slot again": the
           exam moves to the next question under a focused option, and Enter would answer it for you */
        const onOpt = !!el?.closest('.sq-drill .sq-opt');
        if ((k === 'enter' || k === ' ') && el?.closest('button, summary') && !(onOpt && k === 'enter')) return;   // let the focused control act
        const press = (sel: string, key: string) => { const b = document.querySelector<HTMLButtonElement>(sel); if (b && !b.disabled) { pressKey(key); b.click(); } };
        if (k >= '1' && k <= '9') press(`.sq-drill .sq-opt[data-key="${k}"]`, k);
        else if (k === 'h') press('.sq-dock [data-key="h"]', 'h');
        else if (k === 'n') press('.sq-drill [data-key="n"]', 'n');                       // an exam's "Next flagged"
        else if (k === 'escape') press('.sq-dock [data-key="escape"]', 'escape');          // ✕ End (an exam asks first)
        else if (k === 'b' && drill.kind === 'exam' && !drill.report) drills.exam.nextBlank();   // the next unanswered question
        else if (k === 'enter') { e.preventDefault(); press('.sq-dock [data-kind="primary"]', 'enter'); }
        return;
      }
      if (consoleKind) { if (k === 'enter' && !el?.closest('button')) { pressKey('enter'); document.querySelector<HTMLButtonElement>('.sq-dock [data-kind="primary"]')?.click(); } return; }
      if (onLabs && k === 'h') { pressKey('h'); bench.hint(); return; }
      if (onToday && k === 'enter' && !el?.closest('button, input')) { pressKey('enter'); document.querySelector<HTMLButtonElement>('.sq-dock [data-kind="primary"]')?.click(); return; }
      /* Enter presses the dock's main button, so it starts exactly what that button says in the view shown (Goals or Practice) */
      if (onJobs && k === 'enter' && !el?.closest('button')) { const b = document.querySelector<HTMLButtonElement>('.sq-dock [data-kind="primary"]'); if (b && !b.disabled) { pressKey('enter'); b.click(); } return; }
      if (onReview) {
        if (el?.closest('button') && (k === 'enter' || k === ' ')) return;                  // let the focused control act
        if (review.retry && !review.retry.answered && k >= '1' && k <= '9') { pressKey(k); review.pick(Number(k) - 1); }
        else if (k === 'enter') { pressKey('enter'); document.querySelector<HTMLButtonElement>('.sq-dock [data-kind="primary"]:not(:disabled)')?.click(); }
        return;
      }
      if (onGuide) {
        if ((k === 'enter' || k === ' ') && el?.closest('button, summary')) return;           // let the focused control act
        if (k === 'enter' || k === 'arrowright') { pressKey(k); guide.main(); }
        else if (k === 'arrowleft') { pressKey(k); guide.back(); }
        return;
      }
      if (!studying || done || !item) return;
      if (k === 'e') { toggleEvidence(); return; }
      // pressKey: the control that owns the shortcut shows the same press a click would (it finds it by data-key)
      if (k === 'h') { pressKey('h'); dispatch({ type: 'hint' }); return; }
      if ((k === 'enter' || k === ' ') && el?.closest('button')) return;                    // let the focused button act
      if (item.kind === 'card') {
        if (!s.revealed && (k === ' ' || k === 'enter')) { e.preventDefault(); pressKey(k === ' ' ? 'space' : 'enter'); dispatch({ type: 'flip' }); }
        else if (s.revealed && (k === '1' || k === '2')) { pressKey(k); dispatch({ type: 'rate', good: k === '2' }); }
      } else if (k >= '1' && k <= '9') { pressKey(k); dispatch({ type: 'pick', n: Number(k) - 1 }); }
      else if (k === 'enter') { pressKey('enter'); dispatch({ type: s.revealed ? 'next' : 'answer' }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drill, consoleKind, studying, onLabs, onGuide, onToday, onReview, onJobs, review, jobs.weakest, bench.hint, guide.main, guide.back, guide.menuOpen, guide.setMenuOpen, done, item, s.revealed, dispatch, nextTheme, toggleEvidence]);

  /* The strip shows the session's own counts, then what is SAVED (reviews due and XP come from the engine). The daily
     loop, the streak and the exam countdown arrive with the Today screen. */
  const stats: Stat[] = drill ? [...drillStats(drill), { label: 'XP', value: String(S.xp), priority: 2 }] : studying ? [
    { label: 'Queue', value: `${Math.min(s.i + 1, s.items.length)}/${s.items.length}`, priority: 2 },   // also in the frame's header, so a phone drops it
    { label: 'Right', value: String(session.right + session.assisted), tone: 'ok', short: '✓' },
    { label: 'Missed', value: String(session.wrong), tone: 'bad', short: '✕' },
    { label: 'Due', value: String(engine.dueReviewCount()), priority: 2 },
    { label: 'XP', value: String(S.xp), priority: 2 },
  ] : consoleKind ? consoleStats(consoleKind, S.xp) : onLabs ? [
    { label: 'Labs', value: `${bench.passedCount}/${bench.labs.length} passed`, tone: bench.passedCount ? 'ok' : undefined },
    { label: 'Runs in', value: 'Ubuntu (WSL)', priority: 2 },
    { label: 'XP', value: String(S.xp), priority: 2 },
  ] : onGuide ? [
    { label: 'Lessons', value: `${guide.readCount}/${guide.lessons.length} read`, tone: guide.readCount ? 'ok' : undefined },
    { label: 'Today', value: `${guide.readTodayCount} read`, priority: 2 },
    { label: 'XP', value: String(S.xp), priority: 2 },
  ] : onToday ? [
    { label: 'Loop', value: `${today.doneCount}/4`, tone: today.full ? 'ok' : undefined },
    { label: 'Due', value: String(today.due), tone: today.due ? 'bad' : 'ok' },
    { label: 'Streak', value: `${today.streak} (best ${today.best})`, priority: 2 },
    { label: 'SY0-701', value: today.examDays === null ? 'no date' : today.examDays >= 0 ? `T-${today.examDays}d` : 'passed', priority: 2 },
  ] : onReview ? [
    { label: 'Due', value: String(review.counts.due), tone: review.counts.due ? 'bad' : 'ok' },
    { label: 'Fading', value: String(review.counts.fading), priority: 2 },
    { label: 'Open', value: String(review.counts.open) },
    { label: 'Cleared', value: String(review.counts.cleared), tone: review.counts.cleared ? 'ok' : undefined, priority: 2 },
  ] : [
    { label: 'Goals', value: String(jobs.goals.length) },
    { label: 'Security L1', value: `${jobs.goals[0]?.items[0]?.retained ?? 0}% retained`, priority: 2 },
    { label: 'XP', value: String(S.xp), priority: 2 },
  ];
  /* A save that did not reach storage is never silent (README, "Progress safety"): it leads the strip until it is fixed. */
  if (status.blocked || status.failed) stats.unshift({ label: 'Save', value: status.blocked ? '⚠ blocked' : '⚠ not saved', tone: 'bad' });

  return (
    <>
    <AppShell
      screen={screen} onScreen={id => { setStudyFrom(null); setScreen(id); }} navOpen={navOpen} onNavOpen={setNavOpen}
      kitClosed={drills.run?.kind === 'exam' && !drills.run.report}
      keysHere={drill ? (drill.kind === 'exam' ? 'exam' : 'drill') : consoleKind ? 'console' : onLabs ? 'labs' : screen}
      stats={stats} track={track}
      telemetryEnd={studying && (
        <label className="flex items-center gap-2">
          <span className="sq-label @max-[30rem]:hidden">Track</span>
          <select aria-label="Track" className="bg-well border border-line-strong rounded-s px-2 py-1 text-sm" value={trackId} onChange={e => changeTrack(e.target.value)}>
            {tracks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      )}
      evidence={evidence} reserve={reserve}
      stage={drill ? <DrillStage drills={drills} />
        : studying ? <StudyStage session={session} evidence={evidence} inlineVerdict={!reserve} onWhy={toggleEvidence} />
        : consoleKind ? <ConsoleStage kind={consoleKind} drills={drills} view={consoleView} tabs={<HandsTabs tab={handsTab} onTab={setHandsTab} />} />
        : onLabs ? <HandsOnStage bench={bench} tabs={<HandsTabs tab={handsTab} onTab={setHandsTab} />} onPractice={() => setHandsTab('term')} onStudy={() => studyTrack('linux')} />
        : onGuide ? <GuideStage guide={guide} onLab={openLab} onPractice={id => drills.start.skill(id, 'guide')}
          onPath={id => { if (drills.start.path(id) && PATHS[id].lab) { setHandsTab('term'); setScreen('handson'); } }} /> : onToday ? <TodayStage today={today} actions={actions} />
          : onReview ? <ReviewStage review={review} onStudy={() => studyTrack(trackId)} onDueCards={studyDue} />
          : <JobPrepStage jobprep={jobs} onStudy={studyTrack} list={jobList} onList={setJobList} practice={<PracticeList drills={drills} />} />}
      evidencePanel={studying ? <Evidence session={session} shown={evidenceShown} onOpen={toggleEvidence} opener={evOpener} onClose={() => setPin({ at: pinKey, mode: 'closed' })} /> : undefined}
      dock={drill ? <DrillDock drills={drills} actions={{ onStudy: studyTrack, onLab: openLab, onPbq: () => setScreen('jobprep'), onReview: () => setScreen('review') }} />
        : consoleKind ? <ConsoleDock kind={consoleKind} drills={drills} view={consoleView} onView={setConsoleView} onLabs={() => setHandsTab('labs')} />
        : studying ? <Dock session={session} evidenceShown={evidenceShown} onEvidence={toggleEvidence} onRestart={() => changeTrack(trackId)}
            back={studyFrom ? { label: SCREENS.find(x => x.id === studyFrom)?.label ?? '', on: () => { setScreen(studyFrom); setStudyFrom(null); } } : undefined} />
        : onLabs ? <HandsOnDock bench={bench} /> : onGuide ? <GuideDock guide={guide} /> : onToday ? <TodayDock today={today} actions={actions} />
          : onReview ? <ReviewDock review={review} onStudy={studyTrack} onGoStudy={() => studyTrack(trackId)} onDueCards={studyDue} /> : <JobPrepDock jobprep={jobs} onStudy={studyTrack} list={jobList} onList={setJobList}
              practice={{ pbq: () => { drills.start.pbq(); }, exam: () => { drills.start.exam('secplus', 20); } }} />}
    />
    <ToastHost />
    </>
  );
}
