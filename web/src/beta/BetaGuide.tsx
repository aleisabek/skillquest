/* BETA GUIDE: the lesson list (flat, on the left), the lesson in a glass card leaning in from the left, and on the
   permissions lesson's "See it" pages a file card leaning in from the right (the same PermInspector Stable shows on
   Hands-on: owner / group / others, the changed bit marked, a Start state / After the fix toggle).
   Same state (guide/lessons.ts useGuide) and the same words as Stable's Guide (guide/Guide.tsx). Beta does not page a
   long section into columns: it never calls setParts, so a section is one page and scrolls inside its glass. */
import { Floor } from './BetaToday';
import { Kinetic, PermSwitch, wordTick } from './BetaFx';
import { BlackBox, useBlackBoxHere, useBlackBoxHold } from './BetaBlackBox';
import { lineReveal } from './sq-motion';
import { useEffect, useRef, useState } from 'react';
import { PATHS, type PathId } from '../drill/drills';
import type { Lesson } from '../data/model';
import { engine } from '../engine/engine';
import { CHAPTERS, CHAPTER_OF, chaptersOf } from '../guide/chapters';
import { PAGE_TITLE, SCENE_REPLY, type Guide } from '../guide/lessons';
import { SceneCaption, ScenePicture } from '../guide/Scene';
import { PERM } from '../paths/perm';
import { pad } from '../shell/AppShell';
import { Rich } from '../study/StudyStage';

/* where a lesson hands on to: a lab (Hands-on), its six practice problems, or a learning path's next step. The two
   drills run in Beta (BetaDrill.tsx, Dec 6), on Stable's own drill logic. */
interface Go { onLab: (id: string) => void; onPractice: (lessonId: string) => void; onPath: (id: PathId) => void }

const levelsOf = (l: Lesson) => (l.levels.length ? l.levels.map(n => 'L' + n).join('/') : 'L1');

function LessonList({ guide }: { guide: Guide }) {
  const box = useRef<HTMLDivElement>(null);
  const chosen = guide.lesson?.id;
  useEffect(() => {
    const list = box.current, row = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !row) return;
    const r = row.getBoundingClientRect(), b = list.getBoundingClientRect();
    if (r.top < b.top) list.scrollTop -= b.top - r.top + 8; else if (r.bottom > b.bottom) list.scrollTop += r.bottom - b.bottom + 8;
  }, [chosen, guide.area]);
  const groups = guide.areas.filter(a => guide.area === 'all' || a.name === guide.area);
  const areaRead = (name: string) => guide.lessons.filter(l => l.area === name && guide.readOn(l.id)).length;
  /* B18 roving tabindex: the list is ONE Tab stop (the open lesson, else the first shown), so the 102 rows no longer
     sit between the filters and the reader. ↑ ↓ Home End move between rows; Enter or Space opens one, as before. */
  const shownIds = groups.flatMap(a => guide.shown.filter(l => l.area === a.name).map(l => l.id));
  const stop = chosen && shownIds.includes(chosen) ? chosen : shownIds[0];
  const rove = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (!t.classList.contains('b-lesson') || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const rows = [...(box.current?.querySelectorAll<HTMLButtonElement>('.b-lesson') ?? [])];
    const i = rows.indexOf(t as HTMLButtonElement);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    e.preventDefault();
    rows.forEach((r, k) => { r.tabIndex = k === next ? 0 : -1; });
    rows[next]?.focus();
  };
  return (
    <div ref={box} className="b-flat b-lessons" aria-label="Lessons" onKeyDown={rove}>
      <label className="b-field"><span className="b-kicker">Find</span>
        <input className="b-search" type="search" value={guide.query} onChange={e => guide.setQuery(e.target.value)} placeholder="permissions, dns, iam…" aria-label="Search lessons by topic" spellCheck={false} />
      </label>
      <label className="b-field"><span className="b-kicker">Area</span>
        <select className="b-select" value={guide.area} onChange={e => guide.setArea(e.target.value)}>
          <option value="all">All areas ({guide.lessons.length})</option>
          {guide.areas.map(a => <option key={a.name} value={a.name}>{a.name} ({a.count})</option>)}
        </select>
      </label>
      {guide.shown.length === 0 && (
        <p className="b-small" role="status">No lessons match “{guide.query}”{guide.area !== 'all' ? ` in ${guide.area}` : ''}.{' '}
          <button className="b-link" onClick={() => { guide.setQuery(''); guide.setArea('all'); }}>Show all lessons</button></p>
      )}
      {groups.filter(a => guide.shown.some(l => l.area === a.name)).map(a => (
        <section key={a.name} className="b-group" aria-label={a.name}>
          <span className="b-kicker">{a.name} · {areaRead(a.name)}/{a.count} read</span>
          <div role="list">
            {guide.shown.filter(l => l.area === a.name).map(l => {
              const read = guide.readOn(l.id), open = engine.trackOpen(l.track.id), on = l.id === chosen;
              const says = !open ? 'Locked: preview only.' : read ? `Read on ${read}.` : 'Not read yet.';
              return (
                <div key={l.id} role="listitem">
                  <button className="b-lesson" data-lesson={l.id} data-read={read ? '' : undefined} aria-current={on ? 'true' : undefined} tabIndex={l.id === stop ? 0 : -1} onClick={() => guide.select(l.id)}>
                    <span><b>{l.name}</b> <i className="b-pill">{levelsOf(l)}</i></span>
                    <small>{!open ? '⊘ locked · preview only' : read ? `read ${read}` : 'not read yet'}</small>
                    <span className="b-sr">{says}</span>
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

function Chapters({ guide }: { guide: Guide }) {
  const { pages, page } = guide;
  const spans = chaptersOf(pages);
  return (
    <ol className="b-chapters" aria-label={`Section ${page + 1} of ${pages.length}: ${PAGE_TITLE[pages[page] ?? 'why']}`}>
      {spans.map(c => {
        const state = page > c.last ? 'done' : page >= c.first ? 'now' : 'next';
        return (
          <li key={c.ch} className="b-chap" data-s={state} aria-current={state === 'now' ? 'step' : undefined}>
            <i aria-hidden="true">{state === 'done' ? '✓' : pad(c.ch + 1)}</i>{CHAPTERS[c.ch]}
          </li>
        );
      })}
    </ol>
  );
}

function Watch({ guide }: { guide: Guide }) {
  const blackBox = useBlackBoxHere(guide);   // the default on lessons with a written prediction (Nov 30); the trial adds the rest
  const { scene, step, picked } = guide;
  if (blackBox) return <BlackBox guide={guide} />;
  const now = scene?.steps[step];
  if (!scene || !now) return null;
  const ask = now.ask;
  return (
    <div className="b-watch">
      <ScenePicture scene={scene} step={step} />
      <SceneCaption say={now.say} />
      {ask && (
        <div className="b-asks" role="group" aria-label="Your prediction. It is not saved or scored.">
          {ask.options.map(([label, right], i) => (
            <button key={i} className="b-btn" aria-pressed={picked === i} onClick={() => guide.pick(i)}
              data-tone={picked === undefined ? undefined : picked === i ? (right ? 'ok' : 'bad') : right ? 'ok' : undefined}>
              {picked === undefined ? '' : picked === i ? (right ? '✓ ' : '✕ ') : right ? '✓ ' : ''}{label}</button>
          ))}
        </div>
      )}
      {ask && picked !== undefined && <p className="b-verdict" aria-live="polite" data-tone={ask.options[picked]?.[1] ? 'ok' : 'bad'}>{ask.options[picked]?.[1] ? '✓ ' + SCENE_REPLY.right : '✕ ' + SCENE_REPLY.wrong}</p>}
    </div>
  );
}

function Recall({ guide, lesson }: { guide: Guide; lesson: Lesson }) {
  return (
    <>
      <p>You read this lesson on {guide.readOn(lesson.id)}. Before you reread it, write down what you remember about <b>{lesson.name}</b>: what it is, why it matters, and an example.</p>
      <textarea className="b-textarea" value={guide.recall} onChange={e => guide.setRecall(e.target.value)} spellCheck placeholder="What I remember…" aria-label={`What you remember about ${lesson.name}`} />
      <p className="b-small">Pulling it back up, even partly, makes the reread stick. A blank page is fine. This is not saved anywhere: it is only for you to compare.</p>
    </>
  );
}

function WhatNext({ guide, lesson, onLab, onPractice, onPath }: { guide: Guide; lesson: Lesson } & Go) {
  const { lab, locked, readToday } = guide;
  const pathId = (Object.keys(PATHS) as PathId[]).find(k => PATHS[k].lesson === lesson.id);
  const path = !locked && pathId ? PATHS[pathId] : null;
  return (
    <>
      {locked ? (
        <p className="b-verdict" data-tone="due"><span aria-hidden="true">⊘</span>Preview: reading this records nothing. {lesson.track.name} opens when {engine.unlockText(lesson.track.id)}.</p>
      ) : readToday ? (
        <p className="b-verdict" data-tone="ok"><span aria-hidden="true">✓</span>Read today. It counts toward today’s Learn step.</p>
      ) : (
        <p className="b-small">Finish records this lesson as read today. It counts toward the Learn step of today’s loop.</p>
      )}
      {path && (
        <div className="b-note" data-path={pathId}>
          <span className="b-kicker">{path.title} path · step 1 of 3</span>
          <span>You read about <b>{lesson.name}</b>. Next: {path.lab
            ? <>{path.n} short tasks on <b>{path.skill}</b> in the browser terminal, then the WSL lab <b>{path.labTitle}</b>.</>
            : <>{path.n} questions on <b>{path.skill}</b> (reading what a policy allows), then the PBQ <b>{path.pbq}</b>.</>}</span>
          <button className="b-btn" data-size="s" onClick={() => pathId && onPath(pathId)}>{path.lab ? 'Next: Terminal practice →' : 'Next: Policy practice →'}</button>
        </div>
      )}
      {lab && !locked && (
        <div className="b-note">
          <span className="b-kicker">Lab · Requires Ubuntu (WSL) · optional</span>
          <code>sq-lab start {lab.id}</code>
          <span>{lab.summary}</span>
          <button className="b-btn" data-size="s" onClick={() => onLab(lab.id)}>Open in Hands-on →</button>
        </div>
      )}
      {!locked && (
        <div className="b-note">
          <span className="b-kicker">In-browser practice · six fresh problems</span>
          <span>Problems on {lesson.name}, made new each time. Today’s Practice step mixes them with your other skills.</span>
          <button className="b-btn" data-size="s" onClick={() => onPractice(lesson.id)} title={`Six fresh problems on ${lesson.name}`}>Practice now →</button>
        </div>
      )}
    </>
  );
}

function Connection({ name, why, onOpen }: { name: string; why: string; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="b-note" data-tone="link">
      <button className="b-link" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span> ↔ {name}: how does it connect?
      </button>
      {open && <p className="b-p">{why}</p>}
      {open && <button className="b-btn" data-size="s" onClick={onOpen}>Open that lesson →</button>}
    </div>
  );
}

function Section({ guide, lesson, ...go }: { guide: Guide; lesson: Lesson } & Go) {
  switch (guide.kind) {
    case 'why': return <Rich html={lesson.why} />;
    case 'idea': return <Rich html={lesson.idea} />;
    case 'seen': return lesson.seen ? <Rich html={lesson.seen} className="b-note" /> : null;
    case 'example': return <Rich html={lesson.example} className="b-note" />;
    case 'prevent': return lesson.prevent ? <Rich html={lesson.prevent} /> : null;
    case 'detect': return lesson.detect ? <Rich html={lesson.detect} /> : null;
    case 'mistakes': return (
      <ul className="b-x">{lesson.mistakes.map((m, i) => <li key={i}><i aria-hidden="true">✕</i><Rich html={m} /></li>)}</ul>
    );
    case 'spot': return lesson.spot ? (
      <>
        <Rich html={lesson.spot.q} />
        {guide.spotShown
          ? <div className="b-reveal"><span className="b-kicker">Answer</span><Rich html={lesson.spot.a} /></div>
          : <button className="b-face b-hidden" data-hidden onClick={guide.main}>Decide what is wrong first, then show the answer</button>}
      </>
    ) : null;
    case 'connects': return (
      <>
        <p className="b-small">A new fact sticks when it hooks onto one you already have. For each one, try to say how it connects before you open the answer.</p>
        {guide.links.map(({ lesson: o, why }) => <Connection key={o.id} name={o.name} why={why} onOpen={() => guide.select(o.id)} />)}
      </>
    );
    case 'say': return (
      <>
        {!guide.locked && <p>Out loud, in plain words, as if to a friend who has never heard of it: what <b>{lesson.name}</b> is, why it matters, and one example.</p>}
        {!guide.locked && <p className="b-small">If you use a technical term, say what it means. The spot where a sentence falls apart is exactly what to reread.</p>}
        {guide.sayShown ? (
          <div className="b-reveal">
            {/* Nov 27 (Alei, ported from Stable): the newcomer answer first (every term explained), the short
                interview line after it */}
            <span className="b-kicker">{guide.locked ? 'Say it in an interview' : 'A model answer, for a newcomer'}</span>
            <Rich html={!guide.locked && lesson.plain ? lesson.plain : lesson.say} />
            {!guide.locked && lesson.plain && <div className="b-interview"><span className="b-kicker">In an interview, shorter</span><Rich html={lesson.say} /></div>}
            {!guide.locked && <span className="b-small">Compare: what did you leave out, and where did you get stuck? Go Back to exactly that section, then say it again.</span>}
          </div>
        ) : <button className="b-face b-hidden" data-hidden onClick={guide.main}>Say it first, then compare with a model answer</button>}
      </>
    );
    case 'next': return <WhatNext guide={guide} lesson={lesson} {...go} />;
    case 'watch': return <Watch guide={guide} />;
    case 'recall': return <Recall guide={guide} lesson={lesson} />;
  }
}

function LessonCard({ guide, lesson, ...go }: { guide: Guide; lesson: Lesson } & Go) {
  const { kind, page, pages } = guide;
  const read = guide.readOn(lesson.id);
  const [status] = engine.skillStatus(lesson.id);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [lesson.id, page]);
  /* B5 · B15 reveal, don't display, in the lesson's own order: prediction, then what happens, then the outcome. On a
     Watch step the caption comes first and your choices after it; once you pick, the verdict arrives on its own. When
     Spot or Say shows its answer, the answer's parts arrive one after another. Only the existing parts move (nothing
     is added or reworded); no sound, because the press is the sound; never on first open; Calm shows it all at once. */
  const was = useRef<{ key: string; step: number; picked: number | undefined; spot: boolean; say: boolean } | null>(null);
  useEffect(() => {
    const el = body.current, key = `${lesson.id}:${page}`;
    const now = { key, step: guide.step, picked: guide.picked, spot: guide.spotShown, say: guide.sayShown };
    const prev = was.current; was.current = now;
    if (!el || !prev) return;
    if (kind === 'watch' && (prev.key !== key || prev.step !== now.step)) {
      lineReveal(el.querySelectorAll('.b-watch > :not(.b-asks):not(.b-bb-deck):not(:first-child), .b-asks > .b-btn'), { delay: 60 });
    } else if (kind === 'watch' && prev.picked === undefined && now.picked !== undefined) {
      lineReveal(el.querySelectorAll('.b-watch > .b-verdict'));
    } else if (prev.key === key && ((kind === 'spot' && !prev.spot && now.spot) || (kind === 'say' && !prev.say && now.say))) {
      lineReveal(el.querySelectorAll('.b-reveal > *'));
    }
  }, [lesson.id, page, kind, guide.step, guide.picked, guide.spotShown, guide.sayShown]);
  return (
    <article className="b-glass b-deep b-col b-reader" data-z="near" data-lean="left" data-kind={kind} aria-label={lesson.name}>
      <div className="b-head">
        <div className="b-col" data-gap="s">
          <span className="b-kicker">{lesson.area} · {levelsOf(lesson)} · practice score {engine.skillScore(lesson.id)}% ({status})</span>
          <Kinetic as="h2" className="b-h1" text={lesson.name} onWord={wordTick} />
        </div>
        <span className="b-grow" />
        <span className="b-chip" data-tone={guide.locked ? 'due' : read ? 'ok' : undefined}>
          {guide.locked ? <>⊘ <b>preview</b></> : read ? <>✓ read <b>{read}</b></> : <>○ <b>not read</b></>}
        </span>
        {/* Nov 27 (Alei, ported from Stable): a read lesson can be marked unread; the same visit can undo it */}
        {!guide.locked && (read
          ? <button type="button" className="b-btn b-unread" data-kind="quiet" data-size="s" onClick={guide.markUnread} aria-label="Mark unread" title="Mark this lesson unread: it comes back on your day plan">↺ Mark unread</button>
          : guide.canUndoUnread && <button type="button" className="b-btn b-unread" data-kind="quiet" data-size="s" onClick={guide.undoUnread} title="Undo: mark it read again, with its old date">Undo</button>)}
      </div>
      <hr className="b-rule" />
      <Chapters guide={guide} />
      <div className="b-cap">
        <span className="b-kicker" data-tone="signal" aria-live="polite">{kind === 'say' && guide.locked ? 'Say it in an interview' : PAGE_TITLE[kind]}</span>
        <span className="b-small">▮ <b>{page + 1}</b>/{pages.length}{kind === 'watch' && <> · step <b>{guide.step + 1}</b>/{guide.lastStep + 1}</>}</span>
      </div>
      <div ref={body} className="b-read" tabIndex={0} aria-label="Section text">
        <Section guide={guide} lesson={lesson} {...go} />
      </div>
    </article>
  );
}

/** the file card: only on the permissions lesson, only on its "See it" pages */
function FileCard({ guide }: { guide: Guide }) {
  return (
    <aside className="b-glass b-deep b-col b-filecard" data-z="mid" data-lean="right" aria-label="File card">
      <PermSwitch key={guide.lesson?.id} passed={false} />
    </aside>
  );
}

export function BetaGuideStage({ guide, ...go }: { guide: Guide } & Go) {
  const { lesson } = guide;
  const card = !!lesson && lesson.id === PERM.lesson && CHAPTER_OF[guide.kind] === 1;
  const tab = guide.view === 'list' ? 'list' : 'read';
  return (
    <div className="b-guide" data-tab={tab} data-card={card || undefined}>
      <Floor />
      <div className="b-guide-tabs b-seg" role="group" aria-label="Show">
        <button className="b-btn" data-size="s" aria-pressed={tab === 'list'} onClick={() => guide.setView('list')}>☰ Lessons</button>
        <button className="b-btn" data-size="s" aria-pressed={tab === 'read'} disabled={!lesson} onClick={() => guide.setView('lesson')}>Lesson</button>
        <span className="b-chip" data-tone={guide.readCount ? 'ok' : undefined}>{guide.readCount ? '✓' : '○'} read <b>{guide.readCount}/{guide.lessons.length}</b></span>
      </div>
      <LessonList guide={guide} />
      {lesson && <LessonCard guide={guide} lesson={lesson} {...go} />}
      {card && <FileCard guide={guide} />}
    </div>
  );
}

const MAIN: Record<Guide['mainStep'], string> = {
  open: 'Open lesson →', 'no-match': 'No matching lesson', 'reveal-spot': 'Show answer', 'reveal-say': 'Compare answer', demo: 'Next demo step', next: 'Next →',
  finish: 'Finish ✓', 'next-lesson': 'Next lesson →', done: 'All read ✓',
};
export function BetaGuideDock({ guide }: { guide: Guide }) {
  const { pages, page } = guide;
  const hold = useBlackBoxHold(guide);   // B11 · a sealed step holds the lesson until you predict
  const toList = () => {
    const list = document.querySelector<HTMLElement>('.b-lessons');
    if (list && !list.getClientRects().length) guide.setView('list');
    else list?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
  };
  return (
    <>
      <span className="b-count" role="img" aria-label={`Section ${page + 1} of ${pages.length}`}><b>{pad(page + 1)}</b>/{pad(pages.length)}</span>
      <div className="b-progress b-grow" aria-hidden="true">
        {pages.map((k, n) => <i key={k} data-r={n !== page && n <= guide.furthest ? 'right' : undefined} data-now={n === page || undefined} />)}
      </div>
      <button className="b-btn" data-kind="quiet" onClick={toList} title="The list of lessons">☰ Lessons</button>
      <button className="b-btn" disabled={guide.view === 'list' || !guide.canBack} onClick={guide.back}>‹ Back <kbd>←</kbd></button>
      <button className="b-btn" data-kind="main" disabled={hold || guide.mainStep === 'done' || guide.mainStep === 'no-match'} onClick={guide.main}
        title={hold ? 'Sealed: make your prediction first' : undefined}>
        {hold ? 'Predict first' : MAIN[guide.mainStep]} <kbd>Enter</kbd>
      </button>
    </>
  );
}
