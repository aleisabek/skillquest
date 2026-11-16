import { useCallback, useEffect, useState } from 'react';
import { counts, tracks } from './data/model';
import { AppShell, SCREENS, type ScreenId, type Stat } from './shell/AppShell';
import { Dock } from './study/Dock';
import { Evidence } from './study/Evidence';
import { StudyStage } from './study/StudyStage';
import { useSession } from './study/useSession';
import { useTheme } from './theme/ThemeProvider';

type EvidenceMode = 'auto' | 'open' | 'closed';
/** In the wide Watchfloor layout the evidence is a column that is shown unless closed; elsewhere it is a sheet that is hidden unless opened. */
const isColumn = (layout: string) => layout === 'watchfloor' && matchMedia('(min-width: 900px)').matches;

function NotBuilt({ screen }: { screen: ScreenId }) {
  const label = SCREENS.find(s => s.id === screen)?.label ?? screen;
  return (
    <section className="sq-frame sq-panel" aria-label={label}>
      <header className="sq-framehead">
        <span className="sq-crumbs sq-label"><span>{label}</span></span>
        <span className="sq-pill">not built</span>
      </header>
      <div className="sq-fit text-center">
        <div className="sq-zone" data-align="center">
          <span className="sq-label sq-kicker">Preview</span>
          <p className="sq-front m-0">{label} isn't in this preview</p>
        </div>
        <p className="m-0 text-[.75em] text-muted">
          This build shows the theme engine, the app shell and the Study screen. The rest is specified in DESIGN_AND_BUILD_SPEC.md.
          Content loaded from the current app: {counts.cards} cards, {counts.questions} questions, {counts.lessons} lessons.
        </p>
      </div>
    </section>
  );
}

export default function App() {
  const { layout, nextTheme } = useTheme();
  const [screen, setScreen] = useState<ScreenId>('study');
  const [trackId, setTrackId] = useState('sec');
  const [evidence, setEvidence] = useState<EvidenceMode>('auto');
  const [navOpen, setNavOpen] = useState(false);
  const session = useSession(trackId);
  const { state: s, dispatch, item, done } = session;
  const studying = screen === 'study';

  const evidenceShown = evidence === 'open' || (evidence === 'auto' && isColumn(layout));
  const toggleEvidence = useCallback(() => setEvidence(evidenceShown ? 'closed' : 'open'), [evidenceShown]);
  const changeTrack = (id: string) => { setTrackId(id); session.restart(id); setEvidence('auto'); };

  // The reason for an answer is shown as soon as there is one; a new item puts the drawer back where the layout wants it.
  const answered = item?.kind === 'quiz' && s.revealed;
  useEffect(() => { setEvidence(e => (answered ? 'open' : e === 'open' ? 'auto' : e)); }, [answered, s.i]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, textarea, select, [contenteditable], [popover]')) return;     // typing, or the look picker
      const k = e.key.toLowerCase();
      if (k === 't') { nextTheme(); return; }
      if (!studying || done || !item) return;
      if (k === 'e') { toggleEvidence(); return; }
      if (k === 'h') { dispatch({ type: 'hint' }); return; }
      if ((k === 'enter' || k === ' ') && el?.closest('button')) return;                    // let the focused button act
      if (item.kind === 'card') {
        if (!s.revealed && (k === ' ' || k === 'enter')) { e.preventDefault(); dispatch({ type: 'flip' }); }
        else if (s.revealed && (k === '1' || k === '2')) dispatch({ type: 'rate', good: k === '2' });
      } else if (k >= '1' && k <= '9') dispatch({ type: 'pick', n: Number(k) - 1 });
      else if (k === 'enter') dispatch({ type: s.revealed ? 'next' : 'answer' });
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
      evidence={studying ? evidence : 'closed'}
      stage={studying ? <StudyStage session={session} /> : <NotBuilt screen={screen} />}
      evidencePanel={studying ? <Evidence session={session} onClose={() => setEvidence('closed')} /> : undefined}
      dock={studying ? <Dock session={session} evidenceShown={evidenceShown} onEvidence={toggleEvidence} onRestart={() => changeTrack(trackId)} /> : undefined}
    />
  );
}
