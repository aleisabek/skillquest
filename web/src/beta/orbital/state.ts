/* B9 · THE ORBITAL CORE, piece 2 of 4: the STATE ENCODING. It only reads what the app already keeps: the skill list,
   the practice score and the status words (src/learning.js: allSkills, skillScore, skillStatus, trackOpen). Nothing is
   written, and no learning rule changes.

   How a skill's status becomes a node state (change the mapping here and the whole view follows):
     New (never practised)          → unmeasured: dark, outlined. Silence, not zero.
     Needs review (weak or faded)   → decaying: dim amber
     Learning / Strong once / Strong → practised: bright cyan, its glow scaled by the practice score
     its track is closed             → locked: muted (the Terminal track is normally open, so this is rare) */
import { engine } from '../../engine/engine';
import type { LegacySkill } from '../../legacy/loadLegacy';

export type NodeState = 'practised' | 'decaying' | 'unmeasured' | 'locked';
export interface SkillNode {
  id: string; name: string; levels: string;
  state: NodeState; status: string; score: number;
  /** 0..1, how strong the glow is: practised nodes scale with the score; the others have fixed looks in beta.css */
  glow: number;
}

/** the words for each state, for the legend and for screen readers */
export const STATE_TEXT: Record<NodeState, string> = {
  practised: 'Practised: bright',
  decaying: 'Needs review: dimming',
  unmeasured: 'Not practised yet: dark',
  locked: 'Locked: muted',
};

export function stateOf(s: LegacySkill): Pick<SkillNode, 'state' | 'status' | 'score' | 'glow'> {
  const score = engine.skillScore(s.id), [status] = engine.skillStatus(s.id);
  if (!engine.trackOpen(s.tid)) return { state: 'locked', status: 'Locked', score, glow: 0 };
  if (status === 'New') return { state: 'unmeasured', status, score, glow: 0 };
  if (status === 'Needs review') return { state: 'decaying', status, score, glow: 0 };
  return { state: 'practised', status, score, glow: Math.max(0.25, score / 100) };
}

/** the Terminal skills, in the app's order */
export function terminalSkills(): SkillNode[] {
  return engine.allSkills().filter(s => s.kind === 'term').map(s => ({
    id: s.id, name: s.sk, levels: s.lvs.map(l => `Level ${l}`).join(' and '), ...stateOf(s),
  }));
}

/** The app's own "practise next" order (src/learning.js recommend), read for Terminal skills only: weak skills you
    have tried come first, then new Level 1 skills, then new Level 2, and strong ones last. */
export function nextUp(nodes: SkillNode[]): SkillNode | undefined {
  const pri = (n: SkillNode) => n.state === 'locked' ? 9999
    : n.status !== 'New' ? (n.score < 85 ? n.score : 999)
    : n.levels.includes('1') ? 55 : 75;
  return nodes.slice().sort((a, b) => pri(a) - pri(b))[0];
}

/* "Completed" since the last look: a skill that reached Strong since the map was last opened pops once, and a line is
   drawn from it to the next skill up. What the map last saw is kept on this device (Beta only); it is a view memory,
   not progress, and losing it only means no pop. */
const SEEN_KEY = 'skillquest-beta:orbital-seen';
export function newlyStrong(nodes: SkillNode[]): string[] {
  let seen: Record<string, string> = {};
  try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}') ?? {}; } catch { /* first look */ }
  const first = Object.keys(seen).length === 0;
  const popped = first ? [] : nodes.filter(n => n.status === 'Strong' && seen[n.id] !== 'Strong').map(n => n.id);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(Object.fromEntries(nodes.map(n => [n.id, n.status])))); } catch { /* this visit only */ }
  return popped;
}
