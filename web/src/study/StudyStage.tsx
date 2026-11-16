import type { Html, StudyItem } from '../data/model';
import { plain } from '../data/model';
import { useTheme } from '../theme/ThemeProvider';
import { useFit } from './fit';
import type { Session } from './useSession';

/** The ONLY place content HTML is rendered. It accepts the branded Html type, never a plain string. */
export function Rich({ html, className = '' }: { html: Html; className?: string }) {
  return <div className={`sq-rich ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The first few words of an answer, for the flashcard hint. */
const opening = (h: Html) => plain(h).split(' ').slice(0, 4).join(' ') + ' …';

function optionState(s: Session['state'], n: number, right: boolean): string {
  if (!s.revealed) return n === s.out ? 'out' : n === s.picked ? 'picked' : 'idle';
  return right ? 'right' : n === s.picked ? 'wrong' : 'rest';
}
/* The status mark at the end of an option. The keycap in front always keeps its number. */
const MARK: Record<string, string> = { picked: '●', right: '✓', wrong: '✕', out: '–' };
const SPOKEN: Record<string, string> = { right: 'Right answer.', wrong: 'Your pick. Wrong.', out: 'Ruled out by the hint.' };

/* THE BODY OF THE CARD. Every kind of item has the same two parts: a labelled prompt zone, then the answer
   (a raised panel for a flashcard, tactile option cards for a question). */
function Body({ item, session }: { item: StudyItem; session: Session }) {
  const { state: s, dispatch } = session;
  if (item.kind === 'card') {
    return s.revealed ? (
      <div key="back" className="grid gap-[.8em]">
        <div className="sq-zone sq-secondary">
          <span className="sq-label sq-kicker">Prompt</span>
          <Rich html={item.front} className="text-muted text-[.82em]" />
        </div>
        <div className="sq-answer" data-state="shown">
          <span className="sq-label">Answer</span>
          <Rich html={item.back} />
        </div>
      </div>
    ) : (
      <div key="front" className="sq-ask sq-flip" onClick={() => dispatch({ type: 'flip' })}>
        <div className="sq-zone" data-align="center">
          <span className="sq-label sq-kicker">Recall</span>
          <Rich html={item.front} className="sq-front" />
          {s.hinted && <p className="m-0 text-[.8em] text-warn">◐ Hint: {item.topic ? item.topic + '. ' : ''}It starts “{opening(item.back)}”</p>}
        </div>
        <div className="sq-answer sq-secondary" data-state="hidden">
          <span className="sq-label">Answer hidden</span>
          <span>Say it out loud, then flip.</span>
        </div>
      </div>
    );
  }
  return (
    <div key="quiz" className="sq-ask">
      <div className="sq-zone">
        <span className="sq-label sq-kicker">Question</span>
        <Rich html={item.prompt} className="sq-question" />
      </div>
      <div className="sq-opts" role="radiogroup" aria-label="Answer options">
        {item.options.map((o, n) => {
          const st = optionState(s, n, o.right);
          return (
            <button key={n} className="sq-opt" role="radio" aria-checked={s.picked === n} data-state={st}
              disabled={s.revealed || st === 'out'} onClick={() => dispatch({ type: 'pick', n })}>
              <span className="sq-key" aria-hidden="true">{n + 1}</span>
              <Rich html={o.html} />
              <span className="sq-mark" aria-hidden="true">{MARK[st] ?? ''}</span>
              {SPOKEN[st] && <span className="sr-only">{SPOKEN[st]}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Summary({ session }: { session: Session }) {
  return (
    <div className="grid gap-[.9em] text-center">
      <div className="sq-zone" data-align="center">
        <span className="sq-label sq-kicker">Debrief</span>
        <p className="sq-front m-0">Session done</p>
      </div>
      <div className="sq-tally">
        <div data-tone="ok"><b>{session.right}</b><span className="sq-label">✓ right</span></div>
        <div data-tone="warn"><b>{session.assisted}</b><span className="sq-label">◐ with a hint</span></div>
        <div data-tone="bad"><b>{session.wrong}</b><span className="sq-label">✕ missed</span></div>
      </div>
      <p className="sq-secondary m-0 text-[.72em] text-muted">This preview doesn't record progress. Your real progress stays in the current app.</p>
    </div>
  );
}

/* THE HEADER BAR OF THE CARD: domain badge, breadcrumb (track › level › topic), then pills.
   The run pill is this session's own count. Saved mastery and decay are not connected in this preview, so no pill
   claims them; the engine adapter adds that pill (DecayBadge) in the same place. */
function Head({ session }: { session: Session }) {
  const { state: s, item } = session;
  if (!item) {
    return (
      <header className="sq-framehead">
        <span className="sq-crumbs sq-label"><span>Summary</span></span>
        <span className="sq-pill"><b>{s.items.length}</b> items</span>
      </header>
    );
  }
  const retry = s.i >= s.first;
  const topic = item.kind === 'card' ? item.topic : undefined;
  return (
    <header className="sq-framehead">
      <span className="sq-tag" data-tag={item.track.tag}>{item.track.tag}</span>
      <span className="sq-crumbs sq-label">
        <span>{item.track.name}</span><i aria-hidden="true">›</i><span>L{item.level}</span>
        {topic && <><i aria-hidden="true">›</i><span>{topic}</span></>}
      </span>
      <span className="sq-pill" data-priority="2" data-tone={session.run >= 2 ? 'ok' : undefined} title="Right answers in a row in this session, without a hint. Not recorded.">
        ▲ run <b>{session.run}</b>
      </span>
      <span className="sq-pill" data-tone={retry ? 'warn' : undefined}>
        {retry ? '↺ 2nd try' : item.kind === 'card' ? 'card' : 'question'} <b>{s.i + 1}/{s.items.length}</b>
      </span>
    </header>
  );
}

/** The stage: one focal card that always fits the well. The action buttons are NOT here; they live in the dock. */
export function StudyStage({ session }: { session: Session }) {
  const { prefs } = useTheme();
  const { state: s, item, done } = session;
  const { ref, density } = useFit<HTMLDivElement>(`${item?.id ?? 'done'}:${s.i}:${s.revealed}:${s.hinted}:${prefs.textSize}`);
  const side = done || !item ? 'summary' : item.kind === 'quiz' ? 'quiz' : s.revealed ? 'back' : 'front';
  return (
    <section className="sq-frame sq-panel" aria-label="Study card">
      <Head session={session} />
      <div ref={ref} className="sq-fit" data-density={density} data-side={side} aria-live="polite">
        {done || !item ? <Summary session={session} /> : <Body item={item} session={session} />}
      </div>
    </section>
  );
}
