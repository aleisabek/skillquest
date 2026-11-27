/* The typed study model. Views import from here, never from legacy/. */
import { legacy } from '../legacy/loadLegacy';

/* HTML that came from the content files (first-party, checked by ../tests). The brand means a plain string can't be
   passed to <Rich>: only this file can make an Html value, so user-typed text can never reach innerHTML by accident. */
declare const htmlBrand: unique symbol;
export type Html = string & { readonly [htmlBrand]: true };
const trusted = (s: string) => s as Html;

/** RT = red team, CL = cloud security, CERT = certification tracks, OPS = everything else */
export type DomainTag = 'RT' | 'CL' | 'CERT' | 'OPS';
const TAGS: Record<string, DomainTag> = { offsec: 'RT', cloud: 'CL', sec: 'CERT', net: 'CERT' };

export interface Track { id: string; name: string; icon: string; blurb: string; tag: DomainTag }
export interface Flashcard { kind: 'card'; id: string; track: Track; level: number; front: Html; back: Html; topic?: string }
export interface QuizOption { html: Html; right: boolean; why?: Html }
export interface Question { kind: 'quiz'; id: string; track: Track; level: number; prompt: Html; options: QuizOption[]; explain: Html }
export type StudyItem = Flashcard | Question;

export const tracks: Track[] = legacy.TRACKS.map(t => ({ ...t, tag: TAGS[t.id] ?? 'OPS' }));
const trackById = new Map(tracks.map(t => [t.id, t]));
const trackOf = (id: string): Track => trackById.get(id) ?? { id, name: id, icon: '', blurb: '', tag: 'OPS' };

/* Ids match the vanilla app (cardId, quizId: array position), so the engine keys progress the same way.
   The session queue is built from these in state/record.ts, because what comes first depends on the saved progress. */
export const cards: Flashcard[] = legacy.CARDS.map((c, i) => ({
  kind: 'card', id: 'c' + i, track: trackOf(c[0]), level: c[1], front: trusted(c[2]), back: trusted(c[3]),
  topic: c[4] ? legacy.CARD_TOPICS[c[4]] : undefined,
}));
export const questions: Question[] = legacy.QUIZ.map((q, i) => ({
  kind: 'quiz', id: 'q' + i, track: trackOf(q[0]), level: q[1], prompt: trusted(q[2]), explain: trusted(q[5]),
  options: q[3].map((o, n) => ({ html: trusted(o), right: n === q[4], why: q[6]?.[n] ? trusted(q[6][n] ?? '') : undefined })),
}));

/**
 * HTML that comes from ../src content and generators (tickets, PBQ situations, generated questions), as Html. Only for
 * strings those files wrote: never for anything typed, pasted or imported (rule 6). Generated values (an IP address, a
 * dollar figure) are made and escaped by the generator itself.
 */
export const fromContent = (s: string): Html => trusted(s);
/** a generated question as Study's Question: options shuffled, each with its reason when the generator gave one */
export function generatedQuestion(d: [string, number, string, string[], number, string, string[]?], id: string): Question {
  return {
    kind: 'quiz', id, track: trackOf(d[0]), level: d[1], prompt: trusted(d[2]), explain: trusted(d[5]),
    options: shuffle(d[3].map((o, n) => ({ html: trusted(o), right: n === d[4], why: d[6]?.[n] ? trusted(d[6][n] ?? '') : undefined }))),
  };
}

/** A question rebuilt from a SAVED journal entry (Nov 27: a mistake from a generated question has no bank index, so
    Review could not retry it). Saved data can come from an import, so its text is never trusted as HTML: tags are
    dropped and the rest is escaped. Option order is kept; a retry shuffles it. */
export function savedQuestion(d: unknown, id: string): Question | undefined {
  if (!Array.isArray(d) || typeof d[2] !== 'string' || !Array.isArray(d[3]) || typeof d[4] !== 'number' || !d[3].every(o => typeof o === 'string')) return undefined;
  const safe = (s: unknown) => trusted(String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&(lt|gt|amp|quot|#39);/g, m => ({ '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'" })[m] ?? m)
    .replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c).replace(/\s+/g, ' ').trim());
  const opts = d[3] as string[];
  if (d[4] < 0 || d[4] >= opts.length) return undefined;
  return { kind: 'quiz', id, track: trackOf(String(d[0] ?? '')), level: Number(d[1]) || 1, prompt: safe(d[2]), explain: safe(d[5]),
    options: opts.map((o, n) => ({ html: safe(o), right: n === d[4] })) };
}

export function shuffle<T>(list: readonly T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j] as T, a[i] as T]; }
  return a;
}

/** Plain text of a piece of content, for hints and labels (rendered as text, never as HTML). */
export function plain(h: Html): string {
  const named: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'" };
  return h.replace(/<[^>]+>/g, ' ').replace(/&(lt|gt|amp|quot|#39);/g, m => named[m] ?? m).replace(/\s+/g, ' ').trim();
}

/* ---------- lessons: one per skill that has one. A lesson's id is its skill's id ('quiz:sec:CIA triad'). ---------- */
export interface Lesson {
  id: string; name: string; area: string; track: Track; levels: number[];
  why: Html; idea: Html; example: Html; mistakes: Html[]; say: Html; plain?: Html;
  seen?: Html; spot?: { q: Html; a: Html }; prevent?: Html; detect?: Html;
}
function lessonOf(id: string): Lesson | null {
  const L = legacy.LESSONS[id];
  if (!L) return null;
  const skill = legacy.engine.allSkills().find(s => s.id === id);
  const [, tid = '', name = id] = id.split(':');   // a lesson whose skill is gone still opens, under the name in its key
  const track = trackOf(skill?.tid ?? tid);
  return {
    id, name: skill?.sk ?? name, area: skill?.area ?? track.name, track, levels: skill?.lvs ?? [],
    why: trusted(L.why), idea: trusted(L.idea), example: trusted(L.example), mistakes: L.mistakes.map(trusted), say: trusted(L.say), plain: L.plain ? trusted(L.plain) : undefined,
    seen: L.seen ? trusted(L.seen) : undefined, spot: L.spot ? { q: trusted(L.spot.q), a: trusted(L.spot.a) } : undefined,
    prevent: L.prevent ? trusted(L.prevent) : undefined, detect: L.detect ? trusted(L.detect) : undefined,
  };
}
/** Every lesson, in the order of the skills map (track by track), then any whose skill no longer exists. */
export const lessons: Lesson[] = [...new Set([...legacy.engine.allSkills().map(s => s.id), ...Object.keys(legacy.LESSONS)])]
  .map(lessonOf).filter((l): l is Lesson => l !== null);

export const counts = { cards: cards.length, questions: questions.length, lessons: Object.keys(legacy.LESSONS).length };
