/* B13 · THE ORBITAL CORE INSTRUMENT, piece 2 of 4: the STATE. It only READS what the app already keeps, and decides
   no learning rule:
     - the skill list, its practice score and status words (src/learning.js: allSkills, skillScore, skillStatus,
       trackOpen), and the saved practice record behind the score (S.mastery: its score at the last practice, how
       many sessions, and the day);
     - the open Terminal notes in the mistake journal (engine.journal, isOpen), for the Missed filter;
     - today's loop (engine.todaySteps, only once Today has made the day's plan), for the core's dial.
   Nothing is written.

   URGENCY (distance from the core) is the engine's own forgetting curve read forwards: a skill's score halves after
   4 + 2 × sessions (up to 10) days without practice (learning.js skillScore). The review line is 60: the engine's own
   line for "Needs review" (skillStatus), which it applies once a skill has 3+ sessions or once scored 60+; before that
   it still says "Learning". Orbital marks every practised skill under 60 "Due" either way (the app's practise-next
   order, recommend, also puts it first), and the card shows the engine's word beside it ("Due · Learning"). So:
     score under 60 now                      → Due now (deeper in the band the further under the line)
     still at 60+ today, under it tomorrow   → Today
     under it within 7 days                  → This week
     later than that                         → Later
     never practised                         → the "Not yet observed" tray: silence, not zero
   This is a picture of the curve, not a second schedule: practising a skill moves it because the engine's score
   moves, and nothing here feeds back into the engine. */
import { engine, daysUntil, type JournalEntry, type LegacySkill } from '../../engine/engine';
import { BANDS, LATER_DAYS, type BandId } from './config';

export const REVIEW_LINE = 60;

/** the icon a node carries (never colour alone): the word, and a one-character glyph drawn in the node */
export type Kind = 'due' | 'learning' | 'decaying' | 'strong' | 'steady' | 'new' | 'locked';
export const KIND: Record<Kind, { word: string; glyph: string }> = {
  due: { word: 'Due', glyph: '!' },
  learning: { word: 'Learning', glyph: '~' },
  decaying: { word: 'Decaying', glyph: '↓' },
  strong: { word: 'Strong', glyph: '✓' },
  steady: { word: 'Holding', glyph: '·' },
  new: { word: 'Not yet observed', glyph: '?' },
  locked: { word: 'Locked', glyph: '×' },
};

export interface SkillNode {
  id: string; name: string; levels: string;
  status: string; score: number; kind: Kind;
  /** null for the tray (never practised, or its track is closed) */
  band: BandId | null;
  /** 0..1 into the band, 1 = its core side */
  depth: number;
  /** where it sat right after its last practice: the start of the decay glide */
  peakBand: BandId | null; peakDepth: number;
  /** whole days until it crosses the review line (0 = it is under it now); null in the tray */
  dueIn: number | null;
  last: string | null;
  /** open Terminal notes in the mistake journal for this skill */
  missed: number;
  /** B14's "what if I skip?" preview: where it would sit, and its score, after SKIP_DAYS more days without practice */
  skipBand: BandId | null; skipDepth: number; skipDueIn: number | null; skipScore: number;
}

/** how far ahead the skip preview looks */
export const SKIP_DAYS = 3;

export interface Mastery { s: number; n: number; last: string | null }
/** the saved practice record behind a skill's score (read only) */
export const masteryOf = (id: string): Mastery | undefined =>
  ((engine.getState() as unknown as { mastery?: Record<string, Mastery> }).mastery ?? {})[id];

/** the band, the depth into it and the days left, for a score of `s` saved `since` days ago (skillScore's own curve) */
export function placeOn(m: Mastery, since: number): { band: BandId; depth: number; dueIn: number } {
  const half = 4 + 2 * Math.min(m.n, 10), at = (d: number) => Math.round(m.s * Math.pow(0.5, d / half));
  const now = at(since);
  if (now < REVIEW_LINE) return { band: 'now', depth: 0.3 + 0.7 * (REVIEW_LINE - now) / REVIEW_LINE, dueIn: 0 };
  let k = 1;
  while (k <= LATER_DAYS && at(since + k) >= REVIEW_LINE) k++;
  if (k === 1) return { band: 'today', depth: 1 - Math.min(1, (now - REVIEW_LINE) / 25), dueIn: 1 };
  if (k <= 7) return { band: 'week', depth: 1 - (k - 2) / 5, dueIn: k };
  return { band: 'later', depth: 1 - (Math.min(k, LATER_DAYS) - 8) / (LATER_DAYS - 8), dueIn: k };
}

function kindOf(s: LegacySkill, m: Mastery | undefined, score: number, status: string): Kind {
  if (!engine.trackOpen(s.tid)) return 'locked';
  if (!m) return 'new';
  /* Codex 150: the engine's own word (src/learning.js skillStatus). Under the line after under 3 sessions and never
     60+ is early practice ("Learning"), not a skill that has faded and is due for review ("Needs review") */
  if (score < REVIEW_LINE) return status === 'Needs review' ? 'due' : 'learning';
  if (status.startsWith('Strong')) return 'strong';
  if (score <= Math.round(m.s) - 10) return 'decaying';
  return 'steady';
}

/** the Terminal skills, in the app's order */
export function terminalSkills(): SkillNode[] {
  const misses = new Map<string, number>();
  for (const e of engine.journal() as JournalEntry[]) if (e.sid && engine.isOpen(e)) misses.set(e.sid, (misses.get(e.sid) ?? 0) + 1);
  return engine.allSkills().filter(s => s.kind === 'term').map(s => {
    const score = engine.skillScore(s.id), [status] = engine.skillStatus(s.id), m = masteryOf(s.id);
    const kind = kindOf(s, m, score, status);
    const base = { id: s.id, name: s.sk, levels: s.lvs.map(l => `Level ${l}`).join(' and '), status, score, kind, last: m?.last ?? null, missed: misses.get(s.id) ?? 0 };
    /* Codex 151: ONE classification. A Learning skill (early practice, not due for review: the engine's own word) is
       off the rings, so the ring counts, the Due filter, the skip forecast, the list and the peek all read it the same
       way: "Learning, not due yet". It sits in its own group beside the tray. */
    if (!m || kind === 'locked' || kind === 'learning') return { ...base, band: null, depth: 0, peakBand: null, peakDepth: 0, dueIn: null, skipBand: null, skipDepth: 0, skipDueIn: null, skipScore: score };
    const since = m.last ? Math.max(0, -daysUntil(m.last)) : 0;
    const now = placeOn(m, since), peak = placeOn(m, 0), skip = placeOn(m, since + SKIP_DAYS);
    /* the same curve skillScore draws, read SKIP_DAYS further on; nothing is saved */
    const skipScore = Math.round(m.s * Math.pow(0.5, (since + SKIP_DAYS) / (4 + 2 * Math.min(m.n, 10))));
    return { ...base, band: now.band, depth: now.depth, dueIn: now.dueIn, peakBand: peak.band, peakDepth: peak.depth,
      skipBand: skip.band, skipDepth: skip.depth, skipDueIn: skip.dueIn, skipScore };
  });
}

/** The app's own "practise next" order (src/learning.js recommend), read for Terminal skills only: weak skills you
    have tried come first, then new Level 1 skills, then new Level 2, and strong ones last. */
export function nextUp(nodes: SkillNode[]): SkillNode | undefined {
  const pri = (n: SkillNode) => n.kind === 'locked' ? 9999
    : n.status !== 'New' ? (n.score < 85 ? n.score : 999)
    : n.levels.includes('1') ? 55 : 75;
  return nodes.slice().sort((a, b) => pri(a) - pri(b))[0];
}

/* ---------- the filter chips ---------- */
export type FilterId = 'due' | 'decaying' | 'strong' | 'missed';
export const FILTERS: readonly { id: FilterId; label: string; says: string; test: (n: SkillNode) => boolean }[] = [
  { id: 'due', label: 'Due', says: 'due now or today', test: n => n.band === 'now' || n.band === 'today' },
  { id: 'decaying', label: 'Decaying', says: 'needing review, or 10 or more points under their last practice', test: n => n.status === 'Needs review' || n.kind === 'decaying' },
  { id: 'strong', label: 'Strong', says: 'Strong, or Strong once', test: n => n.status.startsWith('Strong') },
  { id: 'missed', label: 'Missed', says: 'with an open Terminal miss in the mistake journal', test: n => n.missed > 0 },
];

/* ---------- today's loop, for the core ---------- */
export interface CoreDial { planned: boolean; done: boolean[]; doneCount: number; names: string[] }
const STEP_NAMES = ['Learn', 'Practice', 'Apply', 'Review'];
/** Today's four steps, read the way Today reads them (today/loop.ts): only once Today has made the day's plan, since
    making it is Today's job (the engine's dailyPlan saves). An empty review queue counts, as it does there. */
export function coreDial(): CoreDial {
  const S = engine.getState() as unknown as { plan?: { day?: string } };
  if (S.plan?.day !== engine.dayStr()) return { planned: false, done: [false, false, false, false], doneCount: 0, names: STEP_NAMES };
  const st = engine.todaySteps();
  const done = [st.learn, st.practiced, st.applied, st.reviewed];
  return { planned: true, done, doneCount: done.filter(Boolean).length, names: STEP_NAMES };
}

/* ---------- words ---------- */
export const bandName = (b: BandId | null) => (b ? BANDS.find(x => x.id === b)!.name : 'Not yet observed');
export function lastWords(day: string | null): string {
  if (!day) return 'never';
  const ago = -daysUntil(day);
  return ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`;
}
export function dueWords(n: SkillNode): string {
  if (n.kind === 'locked') return 'Its track is locked';
  if (n.kind === 'learning') return `Learning, not due yet: under ${REVIEW_LINE} after early practice, not due for review`;
  if (n.dueIn === null) return 'Not practised yet, so there is nothing to forget';
  if (n.dueIn === 0) return `Under the review line (${REVIEW_LINE}) now`;
  if (n.dueIn === 1) return 'Drops under the review line tomorrow: practise today to hold it';
  return n.dueIn > LATER_DAYS ? `Holds for more than ${LATER_DAYS} days` : `Drops under the review line in ${n.dueIn} days`;
}
/** everything a screen reader hears for one skill */
/** where a skill stands in time, in words: a Learning skill is never called Due (Codex 150) */
export function whenWords(n: SkillNode): string {
  return n.kind === 'learning' ? 'Learning, not due yet' : n.band ? bandName(n.band) : 'not practised yet';
}

export function sayNode(n: SkillNode, next: boolean): string {
  const parts = [n.name, KIND[n.kind].word, whenWords(n)];
  if (n.status !== 'New' && n.kind !== 'locked') parts.push(`score ${n.score}`, `last practised ${lastWords(n.last)}`);
  if (n.missed) parts.push(`${n.missed} open miss${n.missed === 1 ? '' : 'es'}`);
  if (next) parts.push('next up');
  return parts.join(', ');
}
