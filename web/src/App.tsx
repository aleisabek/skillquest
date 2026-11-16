import { useCallback, useEffect, useState } from 'react';
import { counts, tracks } from './data/model';
import { useAmbient } from './motion/hooks';
import { pressKey } from './motion/motion';
import { MotionSample } from './motion/MotionSamples';
import { AppShell, SCREENS, type ScreenId, type Stat } from './shell/AppShell';
import { Dock } from './study/Dock';
import { Evidence } from './study/Evidence';
import { evidenceMode, type EvidenceMode } from './study/evidenceMode';
import { useFit } from './study/fit';
import { StudyStage } from './study/StudyStage';
import { useSession } from './study/useSession';
import { useTheme } from './theme/ThemeProvider';

/** In the wide Watchfloor layout the evidence is a column beside the stage; elsewhere it is a sheet over the bottom of it. */
const isColumn = (layout: string) => layout === 'watchfloor' && matchMedia('(min-width: 900px)').matches;

/* A screen that is not built yet. It says so, and it carries the live sample of the motion primitives its real
   version will use (motion/MotionSamples.tsx), fitted like any other card. */
function NotBuilt({ screen }: { screen: ScreenId }) {
  const { prefs } = useTheme();
  const label = SCREENS.find(s => s.id === screen)?.label ?? screen;
  const { ref, density } = useFit<HTMLDivElement>(`${screen}:${prefs.textSize}`);
  return (
    <section className="sq-frame sq-panel" aria-label={label}>
      <header className="sq-framehead">
        <span className="sq-crumbs sq-label"><span>{label}</span></span>
        <span className="sq-pill">not built</span>
      </header>
      <div ref={ref} className="sq-fit text-center" data-density={density}>
        <div className="sq-zone" data-align="center">
          <span className="sq-label sq-kicker">Preview</span>
          <p className="sq-front m-0">{label} isn't in this preview</p>
        </div>
        <p className="sq-secondary m-0 text-[.75em] text-muted">
          This build shows the theme engine, the app shell, the Study screen and the motion system. The rest is specified in DESIGN_AND_BUILD_SPEC.md.
          Content loaded from the current app: {counts.cards} cards, {counts.questions} questions, {counts.lessons} lessons.
        </p>
        <MotionSample screen={screen} />
      </div>
    </section>
  );
}

export default function App() {
  const { prefs, layout, nextTheme } = useTheme();
  const [screen, setScreen] = useState<ScreenId>('study');
  const [trackId, setTrackId] = useState('sec');
  const [navOpen, setNavOpen] = useState(false);
  const session = useSession(trackId);
  const { state: s, dispatch, item, done } = session;
  const studying = screen === 'study';

  /* THE EVIDENCE DRAWER starts every item closed, so the card has the stage to itself. study/evidenceMode.ts says
     what opens it (a hint, a flip, an answer). Why and ✕ are the learner's own choice: a "pin", remembered only for
     the item and state it was made in (pinKey), so the next item starts closed again and a new verdict is always shown. */
  const answered = item?.kind === 'quiz' && s.revealed;
  const pinKey = `${trackId}:${s.i}:${answered}`;
  const [pin, setPin] = useState<{ at: string; mode: EvidenceMode } | null>(null);
  const evidence: EvidenceMode = !studying ? 'closed'
    : evidenceMode({ pinned: pin?.at === pinKey ? pin.mode : null, kind: done || !item ? null : item.kind, hinted: s.hinted, revealed: s.revealed });
  const evidenceShown = evidence === 'open' || (evidence === 'auto' && isColumn(layout));
  const toggleEvidence = useCallback(() => setPin({ at: pinKey, mode: evidenceShown ? 'closed' : 'open' }), [pinKey, evidenceShown]);
  const changeTrack = (id: string) => { setTrackId(id); session.restart(id); setPin(null); };

  // The sky and the scan line move for a few seconds after any of these change, then go still (motion/motion.ts).
  useAmbient(screen, s.i, s.revealed, navOpen, prefs.theme, layout);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, textarea, select, [contenteditable], [popover]')) return;     // typing, or the look picker
      const k = e.key.toLowerCase();
      if (k === 't') { nextTheme(); return; }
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
  }, [studying, done, item, s.revealed, dispatch, nextTheme, toggleEvidence]);

  const stats: Stat[] = studying ? [
    { label: 'Queue', value: `${Math.min(s.i + 1, s.items.length)}/${s.items.length}`, priority: 2 },   // also in the frame's header, so a phone drops it
    { label: 'Right', value: String(session.right + session.assisted), tone: 'ok' },
    { label: 'Missed', value: String(session.wrong), tone: 'bad' },
    { label: 'Mode', value: 'preview · not recorded', priority: 2 },
  ] : [{ label: 'Screen', value: screen }];

  return (
    <AppShell
      screen={screen} onScreen={setScreen} navOpen={navOpen} onNavOpen={setNavOpen}
      stats={stats}
      telemetryEnd={studying && (
        <label className="flex items-center gap-2">
          <span className="sq-label @max-[30rem]:hidden">Track</span>
          <select aria-label="Track" className="bg-well border border-line-strong rounded-s px-2 py-1 text-sm" value={trackId} onChange={e => changeTrack(e.target.value)}>
            {tracks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      )}
      evidence={evidence}
      stage={studying ? <StudyStage session={session} evidence={evidence} /> : <NotBuilt key={screen} screen={screen} />}
      evidencePanel={studying ? <Evidence session={session} onClose={() => setPin({ at: pinKey, mode: 'closed' })} /> : undefined}
      dock={studying ? <Dock session={session} evidenceShown={evidenceShown} onEvidence={toggleEvidence} onRestart={() => changeTrack(trackId)} /> : undefined}
    />
  );
}
