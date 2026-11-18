import { teachBack } from './teachBack';
import { useLayoutEffect, useRef } from 'react';
import type { DomainTag, Flashcard, Html, StudyItem } from '../data/model';
import { plain } from '../data/model';
import { cardFacts, quizFacts } from '../engine/engine';
import { useEnter, useFlip } from '../motion/hooks';
import { Icon, pad } from '../shell/AppShell';
import { STORAGE_KEY, useProgress } from '../state/store';
import { useTheme } from '../theme/ThemeProvider';
import type { EvidenceMode } from './evidenceMode';
import { highlightIn } from './highlight';
import { useFit } from './fit';
import type { Session } from './useSession';

/** The ONLY place content HTML is rendered. It accepts the branded Html type, never a plain string. */
export function Rich({ html, className = '', title }: { html: Html; className?: string; title?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  /* code in the content (JSON, HTTP, SQL, a command line) gets meaning colors; see study/highlight.ts */
  useLayoutEffect(() => { if (ref.current) highlightIn(ref.current); }, [html]);
  return <div ref={ref} className={`sq-rich ${className}`} title={title} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** A prompt that carries an artifact to read (a log, a table, a block of code or JSON). On a wide screen such a
 *  question splits 50/50: the artifact on the left, the options on the right (see .sq-ask[data-artifact]). */
export const hasArtifact = (h: Html) => /<(pre|table)/i.test(h);

/** The first few words of an answer, for the flashcard hint. */
const opening = (h: Html) => plain(h).split(' ').slice(0, 4).join(' ') + ' …';

function optionState(s: Session['state'], n: number, right: boolean): string {
  if (!s.revealed) return n === s.out ? 'out' : n === s.picked ? 'picked' : 'idle';
  return right ? 'right' : n === s.picked ? 'wrong' : 'rest';
}
/* The status mark at the end of an option. The keycap in front always keeps its number. */
const MARK: Record<string, string> = { picked: '●', right: '✓', wrong: '✕', out: '–' };
const SPOKEN: Record<string, string> = { right: 'Right answer.', wrong: 'Your pick. Wrong.', out: 'Ruled out by the hint.' };

/* HOW YOU ANSWER THIS ITEM, said by the first badge in the header bar: an icon and a word, so the eye knows whether
   to recall or to choose before it has read anything. (Icons are path data for the shell's 24px stroke set.) */
const MODES = {
  card: { mode: 'recall', label: 'Recall', says: 'Recall card: say the answer, then flip', d: 'M8 4h12v12H8zM16 16v4H4V8h4' },
  quiz: { mode: 'choice', label: 'Choice', says: 'Multiple choice: pick one option', d: 'M10 6h10M10 12h10M10 18h10M5 6h.01M5 18h.01M3.4 12a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0' },
} as const;
const DOMAIN: Record<DomainTag, string> = { RT: 'Red team', CL: 'Cloud security', CERT: 'Certification', OPS: 'Operations' };

/* THE ANCHOR STRIP of a recall card's front: where the card belongs (domain, track and level, topic), as a small inset plate along the top of the body.
   With it a two-word prompt sits between two fixed things instead of alone in an empty card. It is .sq-secondary:
   when space is short the fit ladder drops it before it shrinks anything that matters. */
function Anchor({ item }: { item: Flashcard }) {
  return (
    <div className="sq-anchor sq-secondary">
      <span data-priority="2"><span className="sq-label">Domain</span><b>{DOMAIN[item.track.tag]}</b></span>
      <span><span className="sq-label">Track</span><b>{item.track.name} · L{item.level}</b></span>
      {item.topic && <span><span className="sq-label">Topic</span><b>{item.topic}</b></span>}
    </div>
  );
}

/* THE BODY OF THE CARD. A question is a prompt zone, then tactile option cards. A recall card is an anchor strip, the
   prompt, then the answer panel; on its back the strip carries the prompt (two lines at most) and the answer has the rest. */
function Body({ item, session }: { item: StudyItem; session: Session }) {
  const { state: s, dispatch } = session;
  const at = `${item.id}:${s.i}`;   // in the keys below: every item mounts fresh, so its entrance plays
  if (item.kind === 'card') {
    return s.revealed ? (
      <div key={at + ':back'} className="sq-ask" data-face="back">
        <div className="sq-anchor sq-secondary" data-kind="prompt">
          <span className="sq-label">Prompt</span>
          <Rich html={item.front} className="sq-anchor-text" title={plain(item.front)} />
        </div>
        <div className="sq-answer" data-state="shown">
          <span className="sq-label">Answer</span>
          <Rich html={item.back} />
          {/* V4 3.5, Teach It Back (pilot cards only): what a spoken or silent answer should have covered. The rating stays yours. */}
          {teachBack(item) && (
            <div className="sq-teachback" data-teachback>
              <span className="sq-label">Your answer should include</span>
              <ul>{teachBack(item)!.map(pt => <li key={pt}>{pt}</li>)}</ul>
            </div>
          )}
        </div>
      </div>
    ) : (
      <div key={at + ':front'} className="sq-ask sq-flip" data-face="front" onClick={() => dispatch({ type: 'flip' })}>
        <Anchor item={item} />
        <div className="sq-zone" data-align="center">
          <span className="sq-label sq-kicker">Recall</span>
          <Rich html={item.front} className="sq-front" />
          {s.hinted && <p className="sq-m-rise m-0 text-[.8em] text-warn">◐ Hint: {item.topic ? item.topic + '. ' : ''}It starts “{opening(item.back)}”</p>}
        </div>
        <div className="sq-answer sq-secondary" data-state="hidden">
          <span className="sq-label">Answer hidden</span>
          <span>Say it out loud, then flip.</span>
        </div>
      </div>
    );
  }
  return (
    <div key={at + ':quiz'} className="sq-ask" data-artifact={hasArtifact(item.prompt) || undefined}>
      <div className="sq-zone">
        <span className="sq-label sq-kicker">Question</span>
        <Rich html={item.prompt} className="sq-question" />
      </div>
      <div className="sq-opts sq-m-stagger" role="radiogroup" aria-label="Answer options">
        {item.options.map((o, n) => {
          const st = optionState(s, n, o.right);
          return (
            <button key={n} className="sq-opt" role="radio" aria-checked={s.picked === n} data-state={st} data-key={n + 1}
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

/* THE VERDICT ON THE CARD, where the evidence has no reserved rail (under 1024px, or a narrow Watchfloor stage): the
   result and the right answer in words, the picked option's reason when it was wrong (clamped, so it gives way before
   the card scrolls), and Why this answer? for the whole explanation. A hinted right answer says it is practice only. */
const INLINE = { right: ['ok', '✓', 'Right'], assisted: ['warn', '◐', 'Right, with a hint · practice only, not recorded'], wrong: ['bad', '✕', 'Not this time'] } as const;
function InlineVerdict({ session, onWhy }: { session: Session; onWhy: () => void }) {
  const { state: s, item } = session;
  if (item?.kind !== 'quiz') return null;
  const [tone, mark, text] = INLINE[s.results[s.i] ?? 'right'];
  const picked = s.picked !== null ? item.options[s.picked] : undefined, right = item.options.find(o => o.right);
  return (
    <div className="sq-inverdict" data-tone={tone} role="status">
      <p className="sq-verdict m-0" data-tone={tone}><span className="sq-mark" aria-hidden="true">{mark}</span>{text}</p>
      {tone === 'bad' && right && <div className="m-0 sq-inv-right"><span className="sq-label">Right answer</span> <Rich html={right.html} /></div>}
      {tone === 'bad' && picked?.why && <div className="m-0 sq-inv-why"><Rich html={picked.why} /></div>}
      <button className="sq-btn" data-kind="quiet" onClick={onWhy}>Why this answer? <kbd>E</kbd></button>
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
      <div className="sq-tally sq-m-stagger">
        <div data-tone="ok"><b>{session.right}</b><span className="sq-label">✓ right</span></div>
        <div data-tone="warn"><b>{session.assisted}</b><span className="sq-label">◐ with a hint</span></div>
        <div data-tone="bad"><b>{session.wrong}</b><span className="sq-label">✕ missed</span></div>
      </div>
      <p className="sq-secondary m-0 text-[.72em] text-muted">
        Recorded in this app's own save (<span className="font-mono">{STORAGE_KEY}</span>). A right answer after a hint is practice only. The current app's progress is not touched.
      </p>
    </div>
  );
}

/* THE SAVED STATE of the item, as a pill: a card's box and when it is due next, a question's place in the 30-day rule
   (new, learning, retained, fading, missed). It is read from the saved progress, so it changes when an answer is
   recorded. A glyph carries the tone as well as the color, and a fading item breathes three times when it appears. */
function DecayBadge({ item }: { item: StudyItem }) {
  useProgress();
  const f = item.kind === 'card' ? cardFacts(item.id) : quizFacts(item.id);
  return (
    <span className={`sq-pill${f.fading ? ' sq-m-cool' : ''}`} data-decay data-priority="2" data-tone={f.tone} title={`Saved: ${f.history}. ${f.decay}`}>
      {f.tone === 'warn' ? '◐' : f.tone === 'ok' ? '●' : '○'} {f.state}
    </span>
  );
}

/* THE HEADER BAR OF THE CARD: mode badge, domain badge, breadcrumb (track › level › topic), then pills.
   The run pill is this session's own count; the DecayBadge beside it is what is saved about the item. */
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
  const mode = MODES[item.kind];
  return (
    <header className="sq-framehead">
      <span className="sq-mode" data-mode={mode.mode} role="img" aria-label={mode.says} title={mode.says}><Icon d={mode.d} /><span>{mode.label}</span></span>
      <span className="sq-tag" data-tag={item.track.tag}>{item.track.tag}</span>
      <span className="sq-crumbs sq-label">
        <span>{item.track.name}</span><i aria-hidden="true">›</i><span>L{item.level}</span>
        {topic && <><i aria-hidden="true">›</i><span>{topic}</span></>}
      </span>
      <span className="sq-pill" data-priority="3" data-tone={session.run >= 2 ? 'ok' : undefined} title="Right answers in a row in this session, without a hint. A count for this session only.">
        ▲ run <b>{session.run}</b>
      </span>
      <DecayBadge item={item} />
      {/* the word is dropped on a narrow card (the mode badge already says it); the ↺ of a second try never is */}
      <span className="sq-pill" data-tone={retry ? 'warn' : undefined}>
        {retry && <>↺<span className="sq-pillword">2nd try</span></>}<b className="font-mono">{pad(s.i + 1)}/{pad(s.items.length)}</b>
      </span>
    </header>
  );
}

/** The stage: one focal card that always fits the well. The action buttons are NOT here; they live in the dock. */
export function StudyStage({ session, evidence, inlineVerdict, onWhy }: { session: Session; evidence: EvidenceMode; inlineVerdict: boolean; onWhy: () => void }) {
  const { prefs } = useTheme();
  const { state: s, item, done } = session;
  const frame = useRef<HTMLElement>(null);
  const { ref, density } = useFit<HTMLDivElement>(`${item?.id ?? 'done'}:${s.i}:${s.revealed}:${s.hinted}:${prefs.textSize}`);
  const side = done || !item ? 'summary' : item.kind === 'quiz' ? 'quiz' : s.revealed ? 'back' : 'front';

  /* MOTION, all on the outer card, which the stage well clips (spec section 14).
     1. When the evidence drawer opens or closes around the same item, the card glides to its new place.
     2. The card enters as a whole: turned over to its back, slid in for the next item, risen for a new session or the
        summary. Answering a question is not an entrance: the card stays and its options react.
     The order matters: the glide measures the card before an entrance starts to turn it. */
  useFlip(frame, evidence, s.i);
  useEnter(frame, `${item?.id ?? 'done'}:${s.i}:${side}`, side === 'back' ? 'flip' : side === 'summary' || s.i === 0 ? 'rise' : 'next');

  return (
    <section ref={frame} className="sq-frame sq-panel" aria-label="Study card">
      <Head session={session} />
      <div ref={ref} className="sq-fit" data-density={density} data-side={side} data-hinted={s.hinted || undefined} aria-live="polite">
        {done || !item ? <Summary session={session} /> : <Body item={item} session={session} />}
        {inlineVerdict && item?.kind === 'quiz' && s.revealed && !done && <InlineVerdict session={session} onWhy={onWhy} />}
      </div>
    </section>
  );
}
