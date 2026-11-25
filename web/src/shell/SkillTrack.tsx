/* THE SKILL TRACK (v5 combined layout): today's lessons, with each one's progress drawn into the entry itself.

   - In the rail (variant "rail") every lesson is a station: a ring that fills a quarter per chapter read (01 Concept,
     02 See it, 03 Do it, 04 Check), and a check once the engine has recorded the lesson as read. The lesson open in
     the Guide right now steps forward out of the column, toward the stage, and its ring carries the light.
   - On a phone (variant "row") the same stations sit in one sideways row you swipe through; the link between two
     stations is the progress: it is drawn solid up to the furthest station reached (--reached).

   Nothing here decides anything: the list, the read state and the chapter come from today's plan and the Guide
   (App.tsx builds the items). Pressing a station opens that lesson, exactly as the Today list always did. */
import { pad } from './AppShell';
import { CHAPTERS } from '../guide/chapters';

export interface TrackItem {
  id: string; name: string;
  state: 'read' | 'todo' | 'skip';
  /** chapters lit, 0 to 4 (4 = every chapter; a read lesson is always 4) */
  lit: number;
  /** open in the Guide right now: the chapter it is on */
  now?: number;
}

const SAYS = (s: TrackItem) => s.state === 'read' ? 'read today' : s.state === 'skip' ? 'healthy, no need to read it today'
  : s.now !== undefined ? `open, chapter ${pad(s.now + 1)} ${CHAPTERS[s.now as 0] ?? ''}` : s.lit ? `${Math.round(s.lit)} of 4 chapters` : 'to read today';

export function SkillTrack({ items, onOpen, variant }: { items: TrackItem[]; onOpen: (id: string) => void; variant: 'rail' | 'row' }) {
  if (!items.length) return null;
  const reached = items.reduce((n, s, i) => (s.state !== 'todo' || s.lit > 0 || s.now !== undefined ? i : n), -1);
  return (
    <section className="sq-track" data-variant={variant} aria-label="Today’s lessons" style={{ '--reached': Math.max(0, reached), '--n': items.length }}>
      <span className="sq-track-head" aria-hidden="true">{variant === 'rail' ? 'Lessons' : 'Today’s lessons'}</span>
      <ol className="sq-track-list">
        {items.map((s, i) => (
          <li key={s.id} style={{ '--i': i }}>
            <button className="sq-station" data-state={s.state} data-now={s.now !== undefined || undefined}
              style={{ '--lit': s.state === 'read' || s.state === 'skip' ? 4 : s.lit }}
              onClick={() => onOpen(s.id)} title={`${s.name}: ${SAYS(s)}`} aria-current={s.now !== undefined ? 'step' : undefined}>
              <span className="sq-station-ring" aria-hidden="true">
                <span className="sq-station-num">{s.state === 'read' ? '✓' : s.state === 'skip' ? '·' : pad(i + 1)}</span>
              </span>
              <span className="sq-station-text">
                <b>{s.name}</b>
                <span>{s.now !== undefined ? `${pad(s.now + 1)} · ${CHAPTERS[s.now as 0] ?? ''}` : s.state === 'read' ? 'Read' : s.state === 'skip' ? 'Healthy' : s.lit ? `${Math.round(s.lit)}/4` : 'To read'}</span>
              </span>
              {/* the four chapter ticks: the row draws them under the name, the open rail beside it */}
              <span className="sq-station-ticks" aria-hidden="true">{[0, 1, 2, 3].map(c => <i key={c} data-on={c < (s.state === 'todo' ? s.lit : 4) || undefined} data-here={s.now === c || undefined} />)}</span>
              <span className="sr-only">{SAYS(s)}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
