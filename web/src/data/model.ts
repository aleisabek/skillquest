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

/* Ids match the vanilla app (cardId, quizId: array position), so the engine adapter can key progress the same way. */
const cards: Flashcard[] = legacy.CARDS.map((c, i) => ({
  kind: 'card', id: 'c' + i, track: trackOf(c[0]), level: c[1], front: trusted(c[2]), back: trusted(c[3]),
  topic: c[4] ? legacy.CARD_TOPICS[c[4]] : undefined,
}));
const questions: Question[] = legacy.QUIZ.map((q, i) => ({
  kind: 'quiz', id: 'q' + i, track: trackOf(q[0]), level: q[1], prompt: trusted(q[2]), explain: trusted(q[5]),
  options: q[3].map((o, n) => ({ html: trusted(o), right: n === q[4], why: q[6]?.[n] ? trusted(q[6][n] ?? '') : undefined })),
}));

export function shuffle<T>(list: readonly T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j] as T, a[i] as T]; }
  return a;
}

/** A mixed session for one track: half flashcards, half questions, lower levels first, options shuffled. */
export function buildQueue(trackId: string, size = 12): StudyItem[] {
  const byLevel = (a: StudyItem, b: StudyItem) => a.level - b.level;
  const qs = shuffle(questions.filter(q => q.track.id === trackId)).sort(byLevel).slice(0, Math.floor(size / 2))
    .map(q => ({ ...q, options: shuffle(q.options) }));
  const cs = shuffle(cards.filter(c => c.track.id === trackId)).sort(byLevel).slice(0, size - qs.length);
  return shuffle<StudyItem>([...cs, ...qs]);
}

/** Plain text of a piece of content, for hints and labels (rendered as text, never as HTML). */
export function plain(h: Html): string {
  const named: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'" };
  return h.replace(/<[^>]+>/g, ' ').replace(/&(lt|gt|amp|quot|#39);/g, m => named[m] ?? m).replace(/\s+/g, ' ').trim();
}

export const counts = { cards: cards.length, questions: questions.length, lessons: Object.keys(legacy.LESSONS).length };
