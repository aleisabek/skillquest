/* B12 · THE EVIDENCE WALL on Review (B7 direction #31, Codex's still rebuilt). An opt-in trial (Look › Trials), off by
   default. Alei, Nov 30: retries lead until a real pattern exists (three open misses sharing a skill and a level);
   only then does the wall lead the panel, its lanes grouped by level, empty lanes hidden. With it on, the wall is the mistake journal's view and replaces B4's "Waiting to clear" strip (the strip on
   Today's milestones stays). The list under it stays too: it is the accessible view and holds every other miss.

   What it reads, and nothing else: the app's own mistake journal (engine.journal, isOpen) and the skill list
   (engine.allSkills, skillById). Nothing is written; what counts as a miss, clearing and retries are unchanged.
     · a LANE is one of the Terminal skills, in the app's order;
     · a PIN is a journal entry whose skill is that Terminal skill (its sid), open or cleared;
     · its LEVEL is the saved question's level, the Terminal note's saved level (B16), or the skill's only level. A note
       saved before B16 has no level, so in a skill taught at two levels it shows none and is never strung (no guessing);
     · a STRING joins two open pins that share a skill AND a level; three or more raise a PATTERN note, which names the
       shared skill and level only, never a cause.
   Not copied from Codex's still: no paging arrows ("Skills 1–4 of 12"), no separate pattern card beside the wall,
   no red-filled cards. Here every lane is one sideways scroll with masked edges, the pattern note sits above the
   lanes it is about, and an open pin is dark glass marked only by its coral dot and string. */
import { useEffect, useMemo, useRef } from 'react';
import { engine, type JournalEntry } from '../engine/engine';
import { useProgress } from '../state/store';
import { popIn } from './sq-motion';

export const WALL = 'wall';
/** open misses sharing a skill and a level before a pattern note appears */
const PATTERN_MIN = 3;
const WORD = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const count = (n: number) => WORD[n] ?? String(n);

export interface Pin { e: JournalEntry; level: number | null; open: boolean; title: string; tilt: number; linkNext: boolean }
export interface Lane { id: string; name: string; pins: Pin[] }
export interface Pattern { skill: string; level: number; n: number }

const text = (s: string | undefined) => (s ?? '').replace(/<[^>]+>/g, ' ').replace(/&(lt|gt|amp|quot|#39);/g,
  m => ({ '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'" })[m] ?? m).replace(/\s+/g, ' ').trim();
/** a small, steady lean per pin (−1.2° … 1.2°), from its id: open pins hang a little crooked, cleared ones are straight */
const tiltOf = (id: string) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(h) % 5) - 2) * 0.6; };

/** a pin's level: the saved question's level, the note's saved level, or its skill's only level; null when none says
    (a note saved before levels were kept, in a skill taught at two levels) */
export function levelOf(e: JournalEntry): number | null {
  if (e.kind === 'quiz') return Number(e.d?.[1]) || null;
  if (typeof e.lv === 'number' && e.lv > 0) return e.lv;
  const skill = e.sid ? engine.skillById(e.sid) : undefined;
  return skill && skill.lvs.length === 1 ? Number(skill.lvs[0]) || null : null;
}

/** The wall's data: the Terminal skills as lanes, each with its pins, plus the pattern notes and what is not on it. */
export function useWall() {
  const { S, version } = useProgress();
  return useMemo(() => {
    const skills = engine.allSkills().filter(s => s.kind === 'term');
    const lanes: Lane[] = skills.map(s => ({ id: s.id, name: s.sk, pins: [] }));
    const byId = new Map(lanes.map(l => [l.id, l]));
    let elsewhere = 0;
    for (const e of engine.journal()) {
      const lane = e.sid ? byId.get(e.sid) : undefined;
      const open = engine.isOpen(e);
      if (!lane) { if (open) elsewhere++; continue; }
      const level = levelOf(e);
      lane.pins.push({ e, level, open, title: (e.kind === 'quiz' ? text(e.d?.[2]) : text(e.task)) || 'A saved miss', tilt: open ? tiltOf(e.id) : 0, linkNext: false });
    }
    const patterns: Pattern[] = [];
    for (const lane of lanes) {
      /* level first (not saved last), open before cleared, newest first: open pins of one level sit together */
      lane.pins.sort((a, b) => (a.level ?? 9) - (b.level ?? 9) || Number(b.open) - Number(a.open) || (b.e.at > a.e.at ? 1 : b.e.at < a.e.at ? -1 : 0));
      lane.pins.forEach((p, i) => {
        const n = lane.pins[i + 1];
        p.linkNext = !!n && p.open && n.open && p.level !== null && p.level === n.level;
      });
      const open = new Map<number, number>();
      for (const p of lane.pins) if (p.open && p.level !== null) open.set(p.level, (open.get(p.level) ?? 0) + 1);
      for (const [level, n] of open) if (n >= PATTERN_MIN) patterns.push({ skill: lane.name, level, n });
    }
    const pins = lanes.flatMap(l => l.pins);
    return { lanes, patterns, elsewhere, open: pins.filter(p => p.open).length, cleared: pins.filter(p => !p.open).length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [S, version]);
}

/** a lane's pins in level groups, in the lane's order (L1, L2, then the notes with no saved level) */
function groups(pins: Pin[]): { level: number | null; pins: Pin[] }[] {
  const out: { level: number | null; pins: Pin[] }[] = [];
  for (const p of pins) {
    const last = out[out.length - 1];
    if (last && last.level === p.level) last.pins.push(p); else out.push({ level: p.level, pins: [p] });
  }
  return out;
}

/** the wall itself; `current` is the pin whose drawer is open */
export function EvidenceWall({ current, onOpen }: { current: string | null; onOpen: (id: string) => void }) {
  const w = useWall();
  const root = useRef<HTMLElement>(null);
  /* the pins land once, when the wall first shows (transform and opacity only; silent, the page's own sound is enough).
     Calm and reduced motion: popIn does nothing, and every pin is already there */
  useEffect(() => { if (root.current) popIn(root.current.querySelectorAll('.b-pin'), { stagger: 40, budget: 420 }); }, []);
  const empty = !w.open && !w.cleared;
  return (
    <section ref={root} className="b-wall" aria-labelledby="b-wall-h" data-empty={empty || undefined}>
      <div className="b-wall-head">
        <h3 id="b-wall-h" className="b-kicker">Evidence wall <span className="b-chip">Trial</span></h3>
        {!empty && <span className="b-small"><b>{w.open}</b> open · <b>{w.cleared}</b> cleared</span>}
      </div>
      {w.patterns.map(p => (
        <p key={`${p.skill}|${p.level}`} className="b-wall-pattern" data-action="wrong">
          <b>{count(p.n)} misses in {p.skill} at L{p.level}.</b> <span>The string joins them: the same idea may be tripping you.</span>
        </p>
      ))}
      {empty && (
        <p className="b-small b-wall-empty">No Terminal misses yet. When you show the answer to a Terminal task or skip it, the
          task is pinned here in its skill’s lane, and it fades once that skill’s practice reaches 70%.</p>
      )}
      <div className="b-wall-scroll" tabIndex={-1}>
        <div className="b-wall-lanes">
          {/* Alei, Nov 30: lanes with nothing pinned are hidden, and each lane groups its misses by level; notes saved
              before levels were kept sit in their own ungrouped heap at the end (never strung, no guessing) */}
          {w.lanes.filter(l => l.pins.length).map(l => (
            <section key={l.id} className="b-wall-lane" aria-label={`${l.name}: ${l.pins.filter(p => p.open).length} open, ${l.pins.filter(p => !p.open).length} cleared`}>
              <h4>{l.name}</h4>
              {groups(l.pins).map(g => (
              <div key={g.level ?? 'none'} className="b-wall-lv" role="group" aria-label={g.level ? `Level ${g.level}` : 'Level not saved'} data-unlevelled={g.level === null || undefined}>
              <span className="b-wall-lvname" aria-hidden="true">{g.level ? `L${g.level}` : 'Level not saved'}</span>
              {g.pins.map(p => {
                /* a note with no saved level shows none (the drawer says why it is not strung) */
                const lv = p.level ? `L${p.level}` : '';
                /* a missed question retries in the drawer; a Terminal note has nothing to retry there (it clears with
                   practice), so it opens as a note */
                const act = !p.open ? 'Cleared' : p.e.kind !== 'quiz' ? 'Open note' : engine.isDue(p.e) ? 'Open retry' : 'Retry tomorrow';
                return (
                  <button key={p.e.id} type="button" className="b-pin" data-pin={p.e.id} data-action={p.open ? 'wrong' : 'practice'}
                    data-state={p.open ? 'open' : 'cleared'} data-link={p.linkNext || undefined} style={{ ['--tilt' as string]: `${p.tilt}deg` }}
                    aria-haspopup="dialog" aria-expanded={current === p.e.id}
                    aria-label={`${p.title}${/[.?!]$/.test(p.title) ? '' : '.'} ${l.name}, ${p.level ? `level ${p.level}` : 'level not saved'}, ${p.open ? 'open' : 'cleared'}${p.linkNext ? ', strung to the next miss' : ''}. Open it.`}
                    onClick={() => onOpen(p.e.id)}>
                    <i className="b-pin-dot" aria-hidden="true" />
                    <span className="b-pin-t">{p.title}</span>
                    <small><span>{lv}</span><span>{!p.open ? <>✓ {act}</> : act.startsWith('Open') ? <>{act}{' '}<span aria-hidden="true">→</span></> : act}</span></small>
                  </button>
                );
              })}
              </div>
              ))}
            </section>
          ))}
        </div>
      </div>
      {w.elsewhere > 0 && <p className="b-small">{count(w.elsewhere)} other open {w.elsewhere === 1 ? 'miss isn’t' : 'misses aren’t'} tied to a Terminal skill: see the list below.</p>}
    </section>
  );
}

/** the journal entry behind a pin (for the drawer) */
export const wallEntry = (id: string | null) => (id ? engine.journal().find(e => e.id === id) : undefined);
