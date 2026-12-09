/* THE LESSONS, and the state of the Guide screen. Three sources, all first-party and fixed at build time:
     data/model.ts            the 102 lessons (../../src/lessons/*.js), typed, their HTML branded
     ../../src/scenes.js      the animated scene six of them have, as data (els + steps) and sceneState()
     ../../src/links.js       how lessons connect; ../../src/labs.js: the lab that practices a lesson

   A lesson is PAGED, never scrolled (spec section 6): one section per page, in the vanilla app's order. A section that
   is too long for the room it has is split into more pages by the layout itself (guide/Guide.tsx, Paged), so "Next"
   means the same thing everywhere: the next page, then the next step of a scene, then the next section.

   What is recorded: a lesson read to the end is stamped with today's date through state/record.ts (recordLesson), the
   vanilla app's own sequence. Whether a visit counts is one policy function there, countsAsRead(). A lesson in a
   track that is still locked is a preview: it can be read, and nothing is recorded. */
import { useCallback, useMemo, useState } from 'react';
import { lessons, type Lesson } from '../data/model';
import { engine } from '../engine/engine';
import { legacy, type LegacyLab, type LegacyScene } from '../legacy/loadLegacy';
import { countsAsRead, markLessonRead, markLessonUnread, recordLesson } from '../state/record';
import { showToast, useProgress } from '../state/store';

export type PageKind = 'recall' | 'why' | 'idea' | 'watch' | 'seen' | 'example' | 'prevent' | 'detect' | 'mistakes' | 'spot' | 'connects' | 'say' | 'next';
/** The sections in the order the vanilla lesson shows them. `recall` leads a lesson you come back to; `next` closes every lesson. */
const ORDER: readonly PageKind[] = ['recall', 'why', 'idea', 'watch', 'seen', 'example', 'prevent', 'detect', 'mistakes', 'spot', 'connects', 'say', 'next'];
export const PAGE_TITLE: Record<PageKind, string> = {
  recall: 'First: what do you remember?', why: 'Why it matters at work', idea: 'The core idea', watch: 'Watch it',
  seen: 'You’ll see this as', example: 'Worked example', prevent: 'How to prevent it', detect: 'How to detect it',
  mistakes: 'Common mistakes', spot: 'Spot the problem', connects: 'How it connects', say: 'Explain it with the lesson closed', next: 'What next',
};

const byId = new Map(lessons.map(l => [l.id, l]));
/* Dec 8 (Alei): on a wide card the lesson list can be hidden, so the lesson gets the whole card. Saved on this device. */
const MENU_KEY = 'skillquest-web:guide-menu';
const menuSaved = () => { try { return localStorage.getItem(MENU_KEY) !== 'closed'; } catch { return true; } };
export const sceneFor = (id: string): LegacyScene | undefined => legacy.SCENES[id];
export const SCENE_REPLY = legacy.SCENE_REPLY;
const isOpen = (l: Lesson) => engine.trackOpen(l.track.id);

/** The areas of the list, in list order, with how many lessons each has. */
export const areas: { name: string; count: number }[] = [...new Set(lessons.map(l => l.area))].map(name => ({ name, count: lessons.filter(l => l.area === name).length }));

export interface LessonLink { lesson: Lesson; why: string }

/** "the last page of this section", for a section that is entered backwards before its pages have been counted */
const LAST = Number.MAX_SAFE_INTEGER;

/* One visit to one lesson. It lives in memory only: where you are, what you have revealed, what you predicted. */
interface Visit {
  id: string;
  /** read on an earlier day: the visit starts with the recall page (decided once, when the lesson is opened) */
  returning: boolean;
  page: number; sub: number;
  /** the furthest section opened so far (sections are opened in order) */
  furthest: number;
  /** the scene's step, and the predictions made at its question steps (never saved, never scored) */
  step: number; picks: Record<number, number>;
  spot: boolean; say: boolean;
  recall: string;
  /** how the page now showing arrived: the entrance it gets */
  dir: 'rise' | 'next' | 'prev';
}
const open = (id: string): Visit => {
  const l = byId.get(id), read = engine.getState().lessons?.[id];
  return { id, returning: !!l && isOpen(l) && !!read && read !== engine.dayStr(), page: 0, sub: 0, furthest: 0, step: 0, picks: {}, spot: false, say: false, recall: '', dir: 'rise' };
};

export function useGuide() {
  const { S } = useProgress();
  const readOn = useCallback((id: string) => S.lessons?.[id], [S]);
  const [visit, setVisit] = useState<Visit>(() => open((lessons.find(l => !engine.getState().lessons?.[l.id] && isOpen(l)) ?? lessons[0])?.id ?? ''));
  /** which pane a narrow card shows; a wide card shows both (CSS decides, see .sq-wb in shell.css). 'list' is only ever set from a narrow card. */
  const [view, setView] = useState<'list' | 'lesson'>('lesson');
  /** whether the lesson list shows beside the lesson on a wide card (a narrow card ignores it: it shows one pane at a time) */
  const [menuOpen, setMenuState] = useState(menuSaved);
  const setMenuOpen = useCallback((on: boolean) => {
    setMenuState(on);
    try { localStorage.setItem(MENU_KEY, on ? 'open' : 'closed'); } catch { /* storage blocked: it holds for this visit */ }
  }, []);
  const [area, setArea] = useState('all');
  /* topic search over the 102 lessons: name, area and track, every word must match (case ignored). Held with the
     guide in App, so it is still there when you come back from a lesson. */
  const [query, setQuery] = useState('');
  /** how many pages the layout split the section now showing into (reported by Paged; 1 until it has measured) */
  const [counted, setCounted] = useState<{ at: string; n: number }>({ at: '', n: 1 });

  const lesson = byId.get(visit.id) ?? lessons[0];
  const locked = lesson ? !isOpen(lesson) : false;
  const scene = lesson ? sceneFor(lesson.id) : undefined;
  const lab: LegacyLab | null = lesson ? engine.labForLesson(lesson.id) : null;
  const links = useMemo<LessonLink[]>(() => (lesson ? engine.lessonLinks(lesson.id) : []).flatMap(([id, why]) => { const o = byId.get(id); return o ? [{ lesson: o, why }] : []; }), [lesson]);
  const pages = useMemo<PageKind[]>(() => {
    if (!lesson) return [];
    const has: Record<PageKind, boolean> = {
      recall: visit.returning, why: true, idea: true, watch: !!scene, seen: !!lesson.seen, example: true, prevent: !!lesson.prevent,
      detect: !!lesson.detect, mistakes: true, spot: !!lesson.spot, connects: links.length > 0, say: true, next: true,
    };
    return ORDER.filter(k => has[k]);
  }, [lesson, visit.returning, scene, links]);

  const page = Math.min(visit.page, Math.max(0, pages.length - 1));
  const kind: PageKind = pages[page] ?? 'why';
  const at = `${visit.id}:${page}`;
  const parts = counted.at === at ? counted.n : 1;
  const sub = Math.min(visit.sub, parts - 1);
  const setParts = useCallback((n: number) => setCounted(c => (c.at === at && c.n === n ? c : { at, n })), [at]);
  const lastStep = scene ? scene.steps.length - 1 : 0;
  const step = Math.min(visit.step, lastStep);
  /** a locked lesson is a preview: its model answer is simply shown, as in the vanilla app */
  const sayShown = visit.say || locked;
  const today = engine.dayStr();
  const readToday = !!lesson && readOn(lesson.id) === today;

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return lessons.filter(l => (area === 'all' || l.area === area) && words.every(w => `${l.name} ${l.area} ${l.track.name}`.toLowerCase().includes(w)));
  }, [area, query]);
  /** the next lesson in the list that was never read and can be (it wraps round; the one showing is skipped) */
  const nextUp = useMemo(() => {
    const i = shown.findIndex(l => l.id === lesson?.id);
    return [...shown.slice(i + 1), ...shown.slice(0, Math.max(i, 0))].find(l => !readOn(l.id) && isOpen(l));
    // S is changed in place, so the list is re-read whenever the lesson or the list changes, and on every finish (visit)
  }, [shown, lesson, readOn, visit]);

  /* Leaving a lesson (another one is opened, or it is finished): this is the one place a read is recorded. */
  const leave = (pagesSeen: number) => {
    if (lesson && !locked && engine.getState().lessons?.[lesson.id] !== engine.dayStr() && countsAsRead(pagesSeen, pages.length)) recordLesson(lesson.id);
  };
  const select = (id: string) => {
    if (id !== visit.id) { leave(visit.furthest + 1); setVisit(open(id)); }
    setView('lesson');
  };
  const finish = () => {
    leave(pages.length);
    if (nextUp) setVisit(open(nextUp.id));
    else {
      /* R-14: the message claims only the scope it checked. A search narrows the list, so "every lesson" is said only
         when the unfiltered list (the area, or everything) has no unread open lesson either. */
      const inArea = lessons.filter(l => area === 'all' || l.area === area);
      const areaDone = !inArea.some(l => !readOn(l.id) && isOpen(l));
      showToast(query.trim() && !areaDone ? 'Lesson complete. No unread lessons match this search; clear the search to see the rest.'
        : area === 'all' ? 'Lesson complete. Every open lesson has been read.' : `Lesson complete. Every open lesson in ${area} has been read.`);
    }
  };

  /* NEXT, in one order everywhere: show what is hidden, then the next page of a long section, then the next step of a
     scene, then the next section, then finish. */
  const advance = () => {
    if (!lesson) return;
    if (kind === 'spot' && !visit.spot) setVisit(v => ({ ...v, spot: true }));
    else if (kind === 'say' && !sayShown) setVisit(v => ({ ...v, say: true }));
    else if (sub < parts - 1) setVisit(v => ({ ...v, sub: sub + 1, dir: 'next' }));
    else if (kind === 'watch' && step < lastStep) setVisit(v => ({ ...v, step: step + 1 }));
    else if (page < pages.length - 1) setVisit(v => ({ ...v, page: page + 1, sub: 0, furthest: Math.max(v.furthest, page + 1), dir: 'next' }));
    else finish();
  };
  const canBack = sub > 0 || (kind === 'watch' && step > 0) || page > 0;
  const back = () => {
    if (sub > 0) setVisit(v => ({ ...v, sub: sub - 1, dir: 'prev' }));
    else if (kind === 'watch' && step > 0) setVisit(v => ({ ...v, step: step - 1 }));
    else if (page > 0) setVisit(v => ({ ...v, page: page - 1, sub: LAST, dir: 'prev' }));
  };

  /* MARK AS UNREAD: the lesson starts over as a fresh visit (so leaving it does not record the pages already seen as a
     read), and the date it had is held for this visit, so the same button can undo it */
  const [unread, setUnread] = useState<{ id: string; was: string } | null>(null);
  const markUnread = () => {
    if (!lesson || locked) return;
    const was = markLessonUnread(lesson.id);
    if (!was) return;
    setUnread({ id: lesson.id, was }); setVisit(open(lesson.id));
    showToast(`Marked unread: ${lesson.name}. It comes back on your day plan.`);
  };
  const undoUnread = () => {
    if (!unread || unread.id !== lesson?.id) return;
    markLessonRead(unread.id, unread.was); setUnread(null); setVisit(open(unread.id));
    showToast(`Read again: ${lesson.name}.`);
  };
  const canUndoUnread = !!unread && unread.id === lesson?.id && !readOn(unread.id);

  /** What "Open lesson" opens from the list: the lesson showing if the filter still lists it, else the first match. */
  const listTarget = lesson && shown.some(l => l.id === lesson.id) ? lesson : shown[0];
  /** What the main button does next, in a word the dock can label. */
  const onLast = page === pages.length - 1 && sub === parts - 1;
  const mainStep: 'open' | 'no-match' | 'reveal-spot' | 'reveal-say' | 'demo' | 'next' | 'finish' | 'next-lesson' | 'done' =
    view === 'list' ? (listTarget ? 'open' : 'no-match')
      : kind === 'spot' && !visit.spot ? 'reveal-spot'
        : kind === 'say' && !sayShown ? 'reveal-say'
          /* the scene's own steps get their own word, so the button says it moves the demo, not the lesson */
          : kind === 'watch' && sub === parts - 1 && step < lastStep ? 'demo'
          : !onLast ? 'next'
            : !locked && !readToday ? 'finish' : nextUp ? 'next-lesson' : 'done';
  const main = () => {
    if (view === 'list') { if (listTarget) select(listTarget.id); }
    else if (mainStep !== 'done') advance();
  };

  return {
    lessons, shown, areas, area, setArea, query, setQuery, lesson, locked, scene, lab, links,
    view, setView, menuOpen, setMenuOpen, select, readOn, readToday, markUnread, undoUnread, canUndoUnread,
    pages, page, kind, sub, parts, setParts, furthest: visit.furthest, dir: visit.dir,
    step, lastStep, picked: visit.picks[step], pick: (option: number) => setVisit(v => ({ ...v, picks: { ...v.picks, [step]: option } })),
    /* B11 (Beta's Black Box trial): every prediction made on this visit, and a jump to one scene step (clamped). Stable
       reads neither, so its Guide is unchanged. */
    picks: visit.picks, goStep: (n: number) => setVisit(v => ({ ...v, step: Math.max(0, Math.min(lastStep, n)) })),
    spotShown: visit.spot, sayShown, recall: visit.recall, setRecall: (text: string) => setVisit(v => ({ ...v, recall: text })),
    returning: visit.returning, main, mainStep, back, canBack, nextUp,
    readCount: lessons.filter(l => readOn(l.id)).length,
    readTodayCount: lessons.filter(l => readOn(l.id) === today).length,
    /** changes whenever what is on the stage changes (for the entrance and the ambient layers) */
    key: `${at}:${sub}`,
  };
}
export type Guide = ReturnType<typeof useGuide>;
