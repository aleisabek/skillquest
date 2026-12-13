/* THE GUIDE SCREEN: all the lessons. The state and the rules are in guide/lessons.ts (useGuide); this file only draws
   them. One wide card with two panes, as on Hands-on (the list of lessons, the lesson that is open) and the dock's
   three slots.

   ZERO SCROLL. A lesson is paged: one section per page, and the route across the top of the pane shows where you are
   (a packet-flow diagram: each hop is drawn when you reach it, and the section you are reading is the one in the
   light). A section that is too long for the room it has is not shrunk and not scrolled: Paged lays it out in columns
   as wide as the page, and Next moves one column along. Only the list scrolls, inside its own pane.

   Lesson HTML goes through <Rich> (it is this repo's own content, branded Html). Everything else here, including the
   recall note a person types and the scene captions, is a React text child (spec rule 6). */
import { PATHS, type PathId } from '../drill/drills';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Lesson } from '../data/model';
import { engine } from '../engine/engine';
import { useEnter, useMilestones } from '../motion/hooks';
import { CHAPTERS, chaptersOf } from './chapters';
import { Crumbs, Icon, pad, SCREENS } from '../shell/AppShell';
import { ListTab } from '../shell/ListTab';
import { Rich } from '../study/StudyStage';
import { useTheme } from '../theme/ThemeProvider';
import { PAGE_TITLE, SCENE_REPLY, type Guide, type PageKind } from './lessons';
import { SceneCaption, ScenePicture } from './Scene';

const ICON = SCREENS.find(s => s.id === 'guide')?.d ?? '';
const levelsOf = (l: Lesson) => (l.levels.length ? l.levels.map(n => 'L' + n).join('/') : 'L1');

/* ---------- the list ---------- */
function LessonList({ guide }: { guide: Guide }) {
  const box = useRef<HTMLDivElement>(null);
  const chosen = guide.lesson?.id;
  // The open lesson stays in view when Finish moves on to the next one. Only the list's own box is moved (scrollIntoView
  // would also be free to move the page, and the page never scrolls).
  useEffect(() => {
    const list = box.current, row = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !row) return;
    const r = row.getBoundingClientRect(), b = list.getBoundingClientRect();
    if (r.top < b.top) list.scrollTop -= b.top - r.top + 8; else if (r.bottom > b.bottom) list.scrollTop += r.bottom - b.bottom + 8;
  }, [chosen, guide.area]);
  const groups = guide.areas.filter(a => guide.area === 'all' || a.name === guide.area);
  const areaRead = (name: string) => guide.lessons.filter(l => l.area === name && guide.readOn(l.id)).length;
  /* an area's "n/m read" counter ticks up once when a lesson in it is finished (counted over every lesson, not the filter) */
  const areaUp = useMilestones('guide-areas', Object.fromEntries(guide.areas.map(a => [a.name, areaRead(a.name)])));
  /* Finish records the read and moves on to the next lesson, so the lesson just read is stamped where it still shows: its ✓ in this list */
  const rowUp = useMilestones('guide-rows', Object.fromEntries(guide.lessons.map(l => [l.id, guide.readOn(l.id) ? 1 : 0])));
  let n = 0;
  return (
    <div ref={box} id="sq-lesson-list" className="sq-wb-list">
      <div className="sq-ls-filters">
        <label className="sq-ls-filter">
          <span className="sq-label">Find</span>
          <input type="search" value={guide.query} onChange={e => guide.setQuery(e.target.value)} placeholder="permissions, dns, iam…" aria-label="Search lessons by topic" spellCheck={false} />
        </label>
        <label className="sq-ls-filter">
          <span className="sq-label">Area</span>
          <select value={guide.area} onChange={e => guide.setArea(e.target.value)}>
            <option value="all">All areas ({guide.lessons.length})</option>
            {guide.areas.map(a => <option key={a.name} value={a.name}>{a.name} ({a.count})</option>)}
          </select>
        </label>
      </div>
      {guide.shown.length === 0 && (
        <p className="sq-dsmall m-0" role="status">No lessons match “{guide.query}”{guide.area !== 'all' ? ` in ${guide.area}` : ''}.{' '}
          <button className="sq-linkbtn" onClick={() => { guide.setQuery(''); guide.setArea('all'); }}>Show all lessons</button></p>
      )}
      {groups.filter(a => guide.shown.some(l => l.area === a.name)).map(a => (
        <section key={a.name} className="sq-ls-group" aria-label={a.name}>
          <span className="sq-label sq-m-count" data-celebrate={areaUp.has(a.name) || undefined}>{a.name} · {areaRead(a.name)}/{a.count} read</span>
          {/* rows arrive one after another; only the first dozen wait their turn, so a list of 102 is not three seconds of entrance */}
          <div className="sq-rows sq-m-stagger" role="list">
            {guide.shown.filter(l => l.area === a.name).map(l => {
              const read = guide.readOn(l.id), open = engine.trackOpen(l.track.id), on = l.id === chosen;
              const says = !open ? 'Locked: preview only.' : read ? `Read on ${read}.` : 'Not read yet.';
              return (
                <div key={l.id} role="listitem" style={{ '--i': Math.min(n++, 11) }}>
                  <button className="sq-opt sq-row" data-lesson={l.id} data-state={on ? 'picked' : 'idle'} data-progress={read ? 'done' : 'new'}
                    aria-current={on ? 'true' : undefined} onClick={() => guide.select(l.id)}>
                    <span className="sq-mark sq-rowmark sq-m-stamp" aria-hidden="true" data-celebrate={rowUp.has(l.id) || undefined}>{read ? '✓' : ''}</span>
                    <span className="sq-rowtext"><b>{l.name}</b><span>{!open ? '⊘ locked · preview only' : read ? `read ${read}` : 'not read yet'}</span></span>
                    <span className="sq-pill">{levelsOf(l)}</span>
                    <span className="sr-only">{says}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ---------- the chapters: the lesson as a numbered walk ---------- */
/* v5 combined layout. The lesson's sections are grouped into four short chapters (guide/chapters.ts): 01 Concept,
   02 See it, 03 Do it, 04 Check. The one you are in lights up and fills section by section; the ones behind you show a
   check. The rail's station for this lesson reads the same chapter (App.tsx), so both step forward together. */
/* Crossing a chapter boundary (Next or Back) sends a short light along the strip from the old chapter to the new one,
   and the new chapter's number and name catch it. Paging inside a chapter, and opening a lesson, leave the strip still. */
function Chapters({ lessonId, pages, page }: { lessonId: string; pages: PageKind[]; page: number }) {
  const spans = chaptersOf(pages);
  const at = Math.max(0, spans.findIndex(c => page >= c.first && page <= c.last));
  const cross = useRef({ id: '', at: 0, from: 0, n: 0 });
  if (cross.current.id !== lessonId) cross.current = { id: lessonId, at, from: at, n: 0 };
  else if (cross.current.at !== at) cross.current = { id: lessonId, at, from: cross.current.at, n: cross.current.n + 1 };
  const { from, n } = cross.current;
  return (
    <ol className="sq-ls-chapters" aria-label={`Section ${page + 1} of ${pages.length}: ${PAGE_TITLE[pages[page] ?? 'why']}`}
      style={{ '--from': from / spans.length, '--to': at / spans.length }}>
      {n > 0 && <li key={n} className="sq-ls-chsweep" data-dir={at < from ? 'back' : undefined} aria-hidden="true" />}
      {spans.map((c, i) => {
        const state = page > c.last ? 'done' : page >= c.first ? 'now' : 'next';
        const fill = state === 'done' ? 1 : state === 'now' ? (page - c.first + 1) / (c.last - c.first + 1) : 0;
        return (
          <li key={c.ch} className="sq-ls-chapter" data-state={state} data-caught={n > 0 && i === at ? (n % 2 ? 'a' : 'b') : undefined}
            aria-current={state === 'now' ? 'step' : undefined} style={{ '--fill': fill }}>
            <span className="sq-ls-chnum" aria-hidden="true">{state === 'done' ? '✓' : pad(c.ch + 1)}</span>
            <span className="sq-ls-chname">{CHAPTERS[c.ch]}</span>
            <i className="sq-ls-chbar" aria-hidden="true" />
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- a page that is never scrolled ---------- */
/* The content is laid out in columns exactly as wide as the page (CSS: .sq-ls-flow). What does not fit in the first
   column flows into a second one beside it, out of sight; `sub` slides the row of columns along. So the text keeps its
   size on every screen, and a small screen simply has more pages. The only thing read back from the layout is how
   many columns there are. `k` must change whenever the content does (section, something revealed, text size). */
/* Dec 12 (hub, for Alei): a SHORT section ("Why it matters" is often two lines) left most of a big pane empty. With
   `grow`, its text is set larger, up to GROW_MAX times the lesson size (and never past 1.7rem, in CSS), until it fills
   about GROW_FILL of the page's height. Only a section that fits on one page grows, so the page count never changes.
   It is measured in the layout effect, before the page is painted, so the size never jumps while stepping, and it is
   never animated (Calm and reduced motion included). Sections with something to reveal do not grow: the text would
   shrink when the answer opened. */
const GROW_MAX = 1.5, GROW_FILL = 0.85;
function Paged({ sub, onParts, k, grow = false, children }: { sub: number; onParts: (n: number) => void; k: string; grow?: boolean; children: ReactNode }) {
  const flow = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = flow.current, view = el?.parentElement, room = view?.parentElement;
    if (!el || !view || !room) return;
    const count = () => {
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0, w = el.clientWidth;
      onParts(w > 0 ? Math.max(1, Math.round((el.scrollWidth + gap) / (w + gap))) : 1);
    };
    /* one column, and the content's height within the fill line. Layout offsets, not rects: the page's entrance and
       the lines rising in are transforms, and they must not count. (.sq-ls-flow is position: relative, the offset parent.) */
    const fits = () => {
      if (el.scrollWidth > el.clientWidth + 1 || el.clientHeight <= 0) return false;
      let bottom = 0;
      for (const c of el.children) if (c instanceof HTMLElement) bottom = Math.max(bottom, c.offsetTop + c.offsetHeight);
      return bottom <= el.clientHeight * GROW_FILL;
    };
    /* Dec 12 (Alei): a page that fits with room to spare sits lower, so its text is not stuck to the top of a big
       empty pane: --lift moves it down by half the room left (at most a fifth of the page). A translate, so it never
       changes the layout that is measured. When something opens on the page (an answer, a connection) the lift may
       only shrink, so nothing jumps down under the pointer. */
    let lift = 0;
    const spare = () => {
      if (el.scrollWidth > el.clientWidth + 1) return 0;
      let bottom = 0;
      for (const c of el.children) if (c instanceof HTMLElement) bottom = Math.max(bottom, c.offsetTop + c.offsetHeight);
      return Math.max(0, el.clientHeight - bottom);
    };
    const place = (fresh: boolean) => {
      const want = Math.min(spare() / 2, el.clientHeight * 0.2);
      lift = fresh ? want : Math.min(lift, want);
      el.style.setProperty('--lift', `${Math.floor(lift)}px`);
    };
    let roomSize = '';
    const fit = (fresh = true) => {
      roomSize = `${room.clientWidth}x${room.clientHeight}`;
      view.style.setProperty('--grow', '1');
      if (grow && fits()) {
        let lo = 1, hi = GROW_MAX;   // six halvings: within 1% of the largest size that fits
        for (let i = 0; i < 6; i++) {
          const mid = (lo + hi) / 2;
          view.style.setProperty('--grow', mid.toFixed(3));
          if (fits()) lo = mid; else hi = mid;
        }
        view.style.setProperty('--grow', lo.toFixed(3));
      }
      place(fresh);
    };
    fit(); count();
    /* the room is sized by the layout, never by the content: when it changes, the size is measured again. The flow's
       own box follows the text size (its 70ch line), so it only recounts the pages. */
    const ro = new ResizeObserver(() => { if (roomSize !== `${room.clientWidth}x${room.clientHeight}`) fit(); count(); });
    ro.observe(el); ro.observe(room);
    // and anything revealed inside it (an answer, a connection) is counted again, whether or not `k` knew about it
    const mo = new MutationObserver(() => { fit(false); count(); });
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    let live = true;
    void document.fonts.ready.then(() => { if (live) { fit(); count(); } });
    return () => { live = false; ro.disconnect(); mo.disconnect(); };
  }, [k, onParts, grow]);
  return <div className="sq-ls-view"><div ref={flow} className="sq-ls-flow" style={{ '--p': sub }}>{children}</div></div>;
}
/** the sections that may grow: plain reading, nothing in them opens or changes size later */
const GROWS: ReadonlySet<PageKind> = new Set(['why', 'idea', 'seen', 'example', 'prevent', 'detect', 'mistakes']);

/* ---------- the sections ---------- */
function Watch({ guide }: { guide: Guide }) {
  const { scene, step, picked } = guide;
  const now = scene?.steps[step];
  if (!scene || !now) return null;
  const ask = now.ask;
  return (
    <div className="sq-ls-watch">
      {/* Dec 12 (Alei): the picture sits in its own frame, centred, and scales to fill it; on a wide pane the
          caption strip moves beside it (shell.css), so a tall diagram gets the pane's whole height */}
      <div className="sq-ls-pic"><ScenePicture scene={scene} step={step} /></div>
      {/* a fixed-height strip under the picture (spec section 6): the picture never changes size from step to step */}
      <div className="sq-ls-strip">
        <SceneCaption say={now.say} />
        {ask && (
          <div className="sq-ls-asks" role="group" aria-label="Your prediction. It is not saved or scored.">
            {/* once picked, the pick says right or wrong (it springs or shakes), and a wrong pick also shows which one was right */}
            {ask.options.map(([label, right], i) => (
              <button key={i} className="sq-btn" aria-pressed={picked === i} onClick={() => guide.pick(i)}
                data-verdict={picked === undefined ? undefined : picked === i ? (right ? 'right' : 'wrong') : right ? 'answer' : undefined}>
                {picked === undefined ? '' : picked === i ? (right ? '✓ ' : '✕ ') : right ? '✓ ' : ''}{label}</button>
            ))}
          </div>
        )}
        {ask && picked !== undefined && <p className="sq-ls-reply sq-m-rise" aria-live="polite" data-tone={ask.options[picked]?.[1] ? 'ok' : 'bad'}>{ask.options[picked]?.[1] ? '✓ ' + SCENE_REPLY.right : '✕ ' + SCENE_REPLY.wrong}</p>}
      </div>
    </div>
  );
}

function Recall({ guide, lesson }: { guide: Guide; lesson: Lesson }) {
  return (
    <div className="sq-ls-recall">
      <p>You read this lesson on {guide.readOn(lesson.id)}. Before you reread it, write down what you remember about <b>{lesson.name}</b>: what it is, why it matters, and an example.</p>
      <textarea value={guide.recall} onChange={e => guide.setRecall(e.target.value)} spellCheck placeholder="What I remember…" aria-label={`What you remember about ${lesson.name}`} />
      <p className="sq-ls-small">Pulling it back up, even partly, makes the reread stick. A blank page is fine. This is not saved anywhere: it is only for you to compare.</p>
    </div>
  );
}

/* What the pages after the last section say: what was recorded, the lab that practices this lesson, and what is not built yet. */
function WhatNext({ guide, lesson, onLab, onPractice, onPath }: { guide: Guide; lesson: Lesson; onLab: (id: string) => void; onPractice: (id: string) => void; onPath?: (id: PathId) => void }) {
  const { lab, locked, readToday } = guide;
  /* a path is offered only on an OPEN lesson: a preview (a gated track, such as Cloud Security before its prerequisites) has none */
  const pathId = (Object.keys(PATHS) as PathId[]).find(k => PATHS[k].lesson === lesson.id);
  const path = !locked && onPath && pathId ? PATHS[pathId] : null;
  return (
    <>
      {locked ? (
        <p className="sq-verdict" data-tone="warn"><span className="sq-mark" aria-hidden="true">⊘</span>Preview: reading this records nothing. {lesson.track.name} opens when {engine.unlockText(lesson.track.id)}.</p>
      ) : readToday ? (
        <p className="sq-verdict" data-tone="ok"><span className="sq-mark" aria-hidden="true">✓</span>Read today. It counts toward today’s Learn step.</p>
      ) : (
        <p className="sq-ls-small">Finish records this lesson as read today. It counts toward the Learn step of today’s loop.</p>
      )}
      {/* V4 3.1: the lesson is step 1 of the Linux Permissions path; its one next action is the short Terminal set */}
      {path && (
        <div className="sq-note sq-pathnote" data-path={pathId}>
          <span className="sq-label">{path.title} path · step 1 of 3</span>
          <span>You read about <b>{lesson.name}</b>. Next: {path.lab
            ? <>{path.n} short tasks on <b>{path.skill}</b> in the browser terminal, then the WSL lab <b>{path.labTitle}</b>.</>
            : <>{path.n} questions on <b>{path.skill}</b> (reading what a policy allows), then the PBQ <b>{path.pbq}</b>.</>}</span>
          <button className="sq-btn sq-ls-go" data-path-go={pathId} onClick={() => pathId && onPath?.(pathId)}>{path.lab ? 'Next: Terminal practice →' : 'Next: Policy practice →'}</button>
        </div>
      )}
      {lab && !locked && (
        <div className="sq-note">
          <span className="sq-label">Lab · Requires Ubuntu (WSL) · optional</span>
          <code className="sq-ls-cmd">sq-lab start {lab.id}</code>
          <span>{lab.summary}</span>
          <button className="sq-btn sq-ls-go" onClick={() => onLab(lab.id)}>Open in Hands-on →</button>
        </div>
      )}
      {!locked && (
        <div className="sq-note">
          <span className="sq-label">In-browser practice · six fresh problems</span>
          <span>Problems on {lesson.name}, made new each time. Today’s Practice step mixes them with your other skills.</span>
          <button className="sq-btn sq-ls-go" data-practice-lesson={lesson.id} onClick={() => onPractice(lesson.id)} title={`Six fresh problems on ${lesson.name}`}>Practice now →</button>
        </div>
      )}
    </>
  );
}

/* One connection on the "How it connects" page: the question, and the answer only once it is asked for. Not a
   <details>: inside the page's columns a closed <details> still takes room for what it hides (blank pages to step
   through), and opening one is not a change the page count hears about. The answer is not in the page until opened. */
function Connection({ name, why, onOpen }: { name: string; why: string; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="sq-ls-link" data-state={open ? 'open' : 'closed'}>
      <button className="sq-ls-ask" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span> ↔ {name}: how does it connect?
      </button>
      {open && <p>{why}</p>}
      {open && <button className="sq-btn sq-ls-go" onClick={onOpen}>Open that lesson →</button>}
    </div>
  );
}

function Section({ guide, lesson, onLab, onPractice, onPath }: { guide: Guide; lesson: Lesson; onLab: (id: string) => void; onPractice: (id: string) => void; onPath?: (id: PathId) => void }) {
  switch (guide.kind) {
    case 'why': return <Rich html={lesson.why} />;
    case 'idea': return <Rich html={lesson.idea} />;
    case 'seen': return lesson.seen ? <Rich html={lesson.seen} className="sq-note" /> : null;
    case 'example': return <Rich html={lesson.example} className="sq-note" />;
    case 'prevent': return lesson.prevent ? <Rich html={lesson.prevent} /> : null;
    case 'detect': return lesson.detect ? <Rich html={lesson.detect} /> : null;
    case 'mistakes': return (
      <ul className="sq-ls-mistakes">
        {lesson.mistakes.map((m, i) => <li key={i}><span className="sq-mark" aria-hidden="true">✕</span><Rich html={m} /></li>)}
      </ul>
    );
    case 'spot': return lesson.spot ? (
      <>
        <Rich html={lesson.spot.q} />
        {guide.spotShown
          ? <div className="sq-answer sq-m-rise" data-state="shown"><span className="sq-label">Answer</span><Rich html={lesson.spot.a} /></div>
          : <button className="sq-answer" data-state="hidden" onClick={guide.main}>Decide what is wrong first, then show the answer</button>}
      </>
    ) : null;
    case 'connects': return (
      <>
        <p className="sq-ls-small">A new fact sticks when it hooks onto one you already have. For each one, try to say how it connects before you open the answer.</p>
        {guide.links.map(({ lesson: o, why }) => <Connection key={o.id} name={o.name} why={why} onOpen={() => guide.select(o.id)} />)}
      </>
    );
    case 'say': return (
      <>
        {!guide.locked && <p>Out loud, in plain words, as if to a friend who has never heard of it: what <b>{lesson.name}</b> is, why it matters, and one example.</p>}
        {!guide.locked && <p className="sq-ls-small">If you use a technical term, say what it means. The spot where a sentence falls apart is exactly what to reread.</p>}
        {guide.sayShown ? (
          <div className="sq-answer sq-m-rise" data-state="shown">
            {/* Nov 27 (Alei): the model answer matches the task, for someone who has never heard of it, every term
                explained (lesson.plain); the short interview line follows it, for later */}
            <span className="sq-label">{guide.locked ? 'Say it in an interview' : 'A model answer, for a newcomer'}</span>
            <Rich html={!guide.locked && lesson.plain ? lesson.plain : lesson.say} className="sq-ls-quote" />
            {!guide.locked && lesson.plain && <div className="sq-ls-small sq-ls-interview"><b>In an interview, shorter</b><Rich html={lesson.say} /></div>}
            {!guide.locked && <span className="sq-ls-small">Compare: what did you leave out, and where did you get stuck? Go Back to exactly that section, then say it again.</span>}
          </div>
        ) : <button className="sq-answer" data-state="hidden" onClick={guide.main}>Say it first, then compare with a model answer</button>}
      </>
    );
    case 'next': return <WhatNext guide={guide} lesson={lesson} onLab={onLab} onPractice={onPractice} onPath={onPath} />;
    case 'recall': case 'watch': return null;   // these two have their own layout (below)
  }
}

/* ---------- the lesson pane ---------- */
function LessonPane({ guide, lesson, onLab, onPractice, onPath, big, onBig }: { guide: Guide; lesson: Lesson; onLab: (id: string) => void; onPractice: (id: string) => void; onPath?: (id: PathId) => void; big: boolean; onBig: () => void }) {
  const { prefs } = useTheme();
  const { kind, page, pages, sub, parts } = guide;
  const read = guide.readOn(lesson.id);
  const [status] = engine.skillStatus(lesson.id);
  /* finishing the last page stamps the READ badge once (per lesson: opening one read last week plays nothing) */
  const stamped = useMilestones(`lesson:${lesson.id}`, { read: guide.readToday ? 1 : 0 }).has('read');
  // The page slides in from the side it was asked from, and rises for a new lesson. The container stays mounted
  // (it holds the aria-live line), so the entrance is restarted on it (motion/hooks.ts).
  const pageBox = useRef<HTMLDivElement>(null);
  useEnter(pageBox, guide.key, guide.dir);
  /* reveal once: a section's text rises in line by line the first time it is opened in this visit, never again */
  /* (decided once per section and held, so a re-render while the text is rising, e.g. Paged counting its columns, keeps it) */
  const seen = useRef(new Set<string>()), reveal = useRef({ at: '', fresh: false });
  const at = `${lesson.id}:${page}`;
  if (reveal.current.at !== at) { reveal.current = { at, fresh: !seen.current.has(at) }; seen.current.add(at); }
  const fresh = reveal.current.fresh;
  /* the title's rule draws outward once, the first time a lesson opens in this visit; paging, Back and re-reading leave it still */
  const titled = useRef({ id: '', fresh: false });
  if (titled.current.id !== lesson.id) { titled.current = { id: lesson.id, fresh: !seen.current.has(`title:${lesson.id}`) }; seen.current.add(`title:${lesson.id}`); }
  return (
    <div className="sq-wb-lab sq-ls" data-kind={kind}>
      <div className="sq-wb-head">
        <div className="sq-zone">
          <span className="sq-label">{lesson.area} · {levelsOf(lesson)} · practice score {engine.skillScore(lesson.id)}% ({status})</span>
          <h2 className="sq-wb-title sq-ls-title" data-draw={titled.current.fresh || undefined}>{lesson.name}</h2>
        </div>
        <span className="sq-pill sq-m-stamp" data-tone={guide.locked ? 'warn' : read ? 'ok' : undefined} data-celebrate={stamped || undefined}>
          {guide.locked ? <>⊘ <b>preview</b></> : read ? <>✓ <span className="sq-pillword">read</span> <b>{read}</b></> : <>○ <b>not read</b></>}
        </span>
        {/* Nov 27 (Alei): a read lesson can be marked unread, to redo it later; the same visit can undo it */}
        {!guide.locked && (read
          ? <button type="button" className="sq-btn sq-ls-unread" data-kind="quiet" onClick={guide.markUnread} aria-label="Mark unread" title="Mark this lesson unread: it comes back on your day plan">↺ <span className="sq-pillword">Mark </span>unread</button>
          : guide.canUndoUnread && <button type="button" className="sq-btn sq-ls-unread" data-kind="quiet" onClick={guide.undoUnread} title="Undo: mark it read again, with its old date">Undo</button>)}
      </div>
      <Chapters lessonId={lesson.id} pages={pages} page={page} />
      <div className="sq-ls-cap">
        <span className="sq-label sq-kicker" aria-live="polite">{kind === 'say' && guide.locked ? 'Say it in an interview' : PAGE_TITLE[kind]}</span>
        <span className="sq-label">
          ▮ <b>{page + 1}</b>/{pages.length}
          {parts > 1 && <> · page <b>{sub + 1}</b>/{parts}</>}
          {kind === 'watch' && <> · step <b>{guide.step + 1}</b>/{guide.lastStep + 1}</>}
        </span>
        {/* Dec 12 (Alei): make the page bigger: the list and the lesson's heading rows step aside and the page (a
            demo, a table, an answer) takes the whole card. Esc or the same button brings them back. */}
        <button type="button" className="sq-btn sq-ls-big" data-kind="quiet" aria-pressed={big} onClick={onBig}
          title={big ? 'Back to the normal size (Esc)' : 'Make the page bigger'}>
          <span aria-hidden="true">{big ? '⤡' : '⤢'}</span><span className="sq-pillword">{big ? ' Smaller' : ' Bigger'}</span>
        </button>
      </div>
      <div className="sq-ls-stage">
        <div ref={pageBox} className="sq-ls-page" data-reveal={fresh || undefined}>
          {kind === 'watch' ? <Watch guide={guide} />
            : kind === 'recall' ? <Recall guide={guide} lesson={lesson} />
              : (
                <Paged key={`${lesson.id}:${kind}`} sub={sub} onParts={guide.setParts} grow={GROWS.has(kind)} k={`${lesson.id}:${kind}:${guide.spotShown}:${guide.sayShown}:${prefs.textSize}`}>
                  <Section guide={guide} lesson={lesson} onLab={onLab} onPractice={onPractice} onPath={onPath} />
                </Paged>
              )}
        </div>
      </div>
    </div>
  );
}

/** The stage: one wide card. The list and the lesson sit side by side when the card is wide, one at a time when it is not. */
export function GuideStage({ guide, onLab, onPractice, onPath }: { guide: Guide; onLab: (id: string) => void; onPractice: (id: string) => void; onPath?: (id: PathId) => void }) {
  const { lesson, view, setView } = guide;
  const [big, setBig] = useState(false);
  useEffect(() => {
    if (!big) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement | null)?.closest?.('input, textarea, select')) { e.stopPropagation(); setBig(false); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [big]);
  /* Dec 12: `view` only means something on a narrow card (one pane at a time). If the card turns wide while the list
     was the pane showing, the lesson is showing too, so the view goes back to "lesson" and the dock's main button says
     Next again instead of "Open lesson". The CSS decides wide or narrow; this only asks whether the lesson is drawn. */
  const card = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = card.current;
    if (!el || view !== 'list') return;
    const check = () => { if (el.querySelector('.sq-wb-lab')?.getClientRects().length) setView('lesson'); };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view, setView]);
  return (
    // data-enter is set once, here: the card rises when the screen is opened (spec section 14.5)
    <section ref={card} className="sq-frame sq-panel" data-size="wide" data-view={guide.view} data-enter="rise" aria-label="Guide: lessons">
      <header className="sq-framehead">
        <span className="sq-mode" data-mode="lesson" role="img" aria-label="Lesson: read it a section at a time, then say it in your own words" title="Lesson: read it a section at a time, then say it in your own words">
          <Icon d={ICON} /><span>Lesson</span>
        </span>
        <button className="sq-btn sq-wb-back" data-kind="quiet" onClick={() => guide.setView('list')}>‹ All lessons</button>
        <Crumbs items={['Guide', 'Lessons']} />
        <span className="sq-pill" data-tone={guide.readCount ? 'ok' : undefined}>
          {guide.readCount ? '✓' : '○'}<span className="sq-pillword">read</span><b>{guide.readCount}/{guide.lessons.length}</b>
        </span>
      </header>
      {/* data-menu: on a wide card the list can be hidden (the tab on its edge, or the [ key), and the lesson takes the
          whole card. A narrow card shows one pane at a time, keeps "‹ All lessons" and has no tab (shell.css). */}
      <div className="sq-wb" data-menu={guide.menuOpen ? 'open' : 'closed'} data-big={big || undefined}>
        <LessonList guide={guide} />
        {lesson && <LessonPane guide={guide} lesson={lesson} onLab={onLab} onPractice={onPractice} onPath={onPath} big={big} onBig={() => setBig(b => !b)} />}
        <ListTab open={guide.menuOpen} onToggle={guide.setMenuOpen} controls="sq-lesson-list" noun="lesson list" word="Lessons" />
      </div>
    </section>
  );
}

/* THE DOCK, same three slots as everywhere: [Lessons] | [Back] [the one main button]. The main button is always the
   next step through the lesson: show what is hidden, the next page, the next section, then Finish. */
const MAIN: Record<Guide['mainStep'], string> = {
  open: 'Open lesson →', 'no-match': 'No matching lesson', 'reveal-spot': 'Show answer', 'reveal-say': 'Compare answer', demo: 'Next demo step', next: 'Next →',
  finish: 'Finish ✓', 'next-lesson': 'Next lesson →', done: 'All read ✓',
};
export function GuideDock({ guide }: { guide: Guide }) {
  const { pages, page } = guide;
  /* finishing the lesson (read today goes 0 → 1) lights the section boxes in a wave, left to right */
  const wave = useMilestones(`lessondock:${guide.lesson?.id ?? ''}`, { read: guide.readToday ? 1 : 0 }).has('read');
  /* On a narrow card the list is the other pane, so this opens it. On a wide card it is beside the lesson, so this
     moves the focus to it, first showing it if it was hidden with the tab. The CSS knows which (the same question
     AppShell asks about the scrim). */
  const toList = () => {
    document.querySelector<HTMLButtonElement>('.sq-wb[data-big] .sq-ls-big')?.click();   // leave Bigger first: the list is behind it
    const list = document.querySelector<HTMLElement>('.sq-wb-list');
    if (list && !list.getClientRects().length) { guide.setView('list'); return; }
    const focus = () => list?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
    if (!guide.menuOpen) { guide.setMenuOpen(true); requestAnimationFrame(focus); } else focus();
  };
  return (
    <footer className="sq-dock sq-panel">
      <div className="sq-dockrow">
        {/* one segment per section, in the dock's own shapes: opened = a full solid box, the one showing = a hollow box, to come = a low line */}
        <div className="sq-progress" role="img" aria-label={`Section ${page + 1} of ${pages.length}`}>
          <span className="sq-count"><b>{pad(page + 1)}</b>/{pad(pages.length)}</span>
          <div className="sq-segs" data-wave={wave || undefined}>
            {pages.map((k, n) => <i key={k} style={{ '--i': n }} data-state={n === page ? 'now' : n <= guide.furthest ? 'seen' : 'todo'} />)}
          </div>
        </div>
        <div className="sq-actions">
          <button className="sq-btn" data-kind="quiet" onClick={toList} title="The list of lessons">☰ Lessons</button>
          <button className="sq-btn" data-key="arrowleft" disabled={guide.view === 'list' || !guide.canBack} onClick={guide.back}>‹ Back <kbd>←</kbd></button>
          <button className="sq-btn" data-kind="primary" data-key="enter arrowright" disabled={guide.mainStep === 'done' || guide.mainStep === 'no-match'} onClick={guide.main}>
            {MAIN[guide.mainStep]} <kbd>Enter</kbd>
          </button>
        </div>
      </div>
    </footer>
  );
}
