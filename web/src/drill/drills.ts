/* DRILLS: everything you DO rather than read or recall, run one item at a time on a card in the stage well.
     set      a set of exercises: Today's mixed practice (questions, terminal tasks and SQL challenges, interleaved),
              or a Terminal or SQL set from Hands-on
     ticket   one ticket scenario: a decision per step, points for each (Apply, or Job prep)
     iv       interview reps: the question, your notes, the model answer and its checklist, a self-rating (Apply, Job prep)
     exam     a timed practice exam, no feedback until it is submitted (Job prep)
     pbq      a round of performance-based tasks (Job prep)

   Every rule is the vanilla app's own (app.js: termStep, sqlStep, quizStep, playTicket, startIV, ../src/mix.js,
   ../src/exam.js, ../src/pbq.js). Each record*() below is that handler's sequence of engine calls, in the same order,
   so both apps keep the same XP, the same practice scores and the same mistake journal. Nothing here invents a number.

   A run belongs to a screen (`home`): it is shown in place of that screen's own card while it lasts, and it is kept
   when you visit another screen, so an exam's clock and a half-typed query are still there when you come back. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fromContent, generatedQuestion, plain, shuffle, type Html, type Question } from '../data/model';
import {
  bag, CERTS, engine, IV, PBQ_BUILDERS, SCEN, SQLT, TERM, type Cell, type ExamItem, type GenQuiz, type LegacyCert, type LegacySkill, type PbqTask,
  type SqlTask, type TermTask,
} from '../engine/engine';
import type { ScreenId } from '../shell/AppShell';
import { save, showToast } from '../state/store';

/** how one exercise ended: unaided, after a hint, wrong, the answer was shown, or skipped (V4: a skip is its own outcome) */
export type Outcome = 'right' | 'assisted' | 'wrong' | 'shown' | 'skipped';
export type Ex =
  | { kind: 'quiz'; q: Question; row: GenQuiz['d']; sid: string | null }
  | { kind: 'term'; t: TermTask; fixed: boolean; sid: string | null }
  | { kind: 'sql'; t: SqlTask; fixed: boolean; sid: string | null };
/** one exercise in a set; `slot` is today's plan slot (p0-p2) a right answer ticks, -1 for none */
export interface Entry { ex: Ex; key: string; slot: number; skill: string }
/** a terminal line: what was typed (text, never HTML), or what the app said */
export interface TermLine { text: string; tone?: 'ok' | 'bad' | 'hint' | 'cmd' | 'out' }
export interface SqlOut { tone: 'ok' | 'warn' | 'bad'; text: string; note?: string; table?: { cols: string[]; rows: Cell[][]; total: number } }
/** the state of the exercise on the card */
export interface Work {
  picked: number | null; answered: boolean; ok: boolean; hinted: boolean; shown: boolean; wrong: boolean; settled: boolean; skipped: boolean;
  lines: TermLine[]; out: SqlOut | null; last: string; draft: string;
}
const fresh = (): Work => ({ picked: null, answered: false, ok: false, hinted: false, shown: false, wrong: false, settled: false, skipped: false, lines: [], out: null, last: '', draft: '' });

export type SetKind = 'mix' | 'term' | 'sql';
interface Base { home: ScreenId; done: boolean }
/* xp: what this run awarded, summed from the engine's own award events (S.xp before and after each record call), so
   the debrief shows the XP the run really added, never a number worked out again here */
export interface SetRun extends Base { kind: 'set'; set: SetKind; title: string; entries: Entry[]; i: number; w: Work; results: Outcome[]; day: string; spec: SetSpec; xp: number }
/* `day`: the day a run started. A rep finished after midnight counts for that day's loop or for none, never the next (mix.js does the same) */
export interface TicketRun extends Base { kind: 'ticket'; day: string; sc: number; step: number; score: number; order: number[]; pick: number | null; marks: number[]; mission: string | null; pct: number }
export interface IvRun extends Base { kind: 'iv'; day: string; notes: string; list: number[]; at: number; revealed: boolean; checked: boolean[]; rated: number | null; mission: string | null; title: string; timer: number | null; ratings: number[] }
export interface ExamReport { right: number; n: number; pct: number; used: number; byDom: Record<number, { r: number; t: number }>; weakTrack: string | null }
export interface ExamRun extends Base { kind: 'exam'; cert: LegacyCert; items: ExamItem[]; i: number; secs: number; start: number; confirm: boolean; report: ExamReport | null; review: boolean; quitAsk?: boolean }
export interface PbqResult { parts: { ok: boolean; text: string }[]; model: string; revealed: boolean; frac: number }
export interface PbqRun extends Base { kind: 'pbq'; list: PbqTask[]; i: number; vals: Record<number, string>; res: number[]; after: PbqResult | null; confirm: boolean; path?: PathId }
export type Run = SetRun | TicketRun | IvRun | ExamRun | PbqRun;

/** what a set was made from, so "Another set" makes a fresh one the same way */
export type SetSpec = { set: 'mix' } | { set: 'skill'; id: string; path?: PathId } | { set: 'term' | 'sql'; lv: number; sk: string | null; n?: number; path?: PathId };
/* LEARNING PATHS (V4 3.1): a short set that is one step of a path. Its debrief names the skill practiced and hands over
   to the path's next step (the matching WSL lab). The set itself is an ordinary Terminal set: same tasks, same rules. */
export type PathId = 'perm' | 'cloud';
/** a path's step 2 hands over to a WSL lab (lab, labTitle) or to one named PBQ (pbq: its title in ../src/pbq.js) */
export interface PathDef { title: string; skill: string; practiced: string; lesson: string; n: number; lab?: string; labTitle?: string; pbq?: string; bridge?: string }
export const PATHS: Record<PathId, PathDef> = {
  perm: { title: 'Linux Permissions', skill: 'Users, processes & privilege', lesson: 'quiz:linux:Permissions', lab: 'permissions', labTitle: 'Permission denied', n: 5,
    practiced: 'file permissions and ownership (chmod, chown), typed in the browser terminal' },
  /* V4 3.7 (conditional, started once the Permissions path passed end to end): the Cloud Security prerequisites are the
     engine's own (the lesson is a preview until the track opens, and then no path is offered). Step 2 is the IAM
     lesson's own practice, read as policies; step 3 is the one named PBQ, launched by its title every time. */
  cloud: { title: 'Cloud Security', skill: 'IAM & least privilege', lesson: 'quiz:cloud:IAM & least privilege', n: 6, pbq: 'Leaked key first moves',
    practiced: 'reading IAM policies: what a role, key or statement allows, and least privilege',
    bridge: 'From reading policies to incident response: a policy decides what a key can do. When a key leaks, that is exactly what an attacker gets, so the first moves are to contain the key, then use the audit log to see what it did.' },
};

export const IV_CATS: [id: string, name: string][] = [['resume', 'About your resume'], ['behavioral', 'Behavioral (STAR)'], ['technical', 'Technical basics'], ['jobready', 'Job-ready scenarios (L2)'], ['ask', 'Questions to ask them']];
export const PBQ_ROUND = 4;
export const IV_SECS = 90;
const XP_IV = [0, 10, 15, 25];

const plainText = (h: string) => plain(fromContent(h));
const recent = () => bag<Record<string, string[]>>('recent', () => ({}));
const gen = (key: string) => { const g = bag<Record<string, { right: number; total: number }>>('gen', () => ({})); return (g[key] ??= { right: 0, total: 0 }); };
const today = () => engine.dayStr();
/** the XP an engine call awarded: S.xp after minus before (the engine's addXP is the only thing that changes it) */
const awarded = (f: () => void): number => { const x0 = engine.getState().xp; f(); return engine.getState().xp - x0; };

/* ---------- building the exercises ---------- */
function quizEx(g: GenQuiz): Ex {
  return { kind: 'quiz', q: generatedQuestion(g.d, 'g:' + engine.quizKey(g)), row: g.d, sid: g.sk ? engine.skillIdFor('quiz', g.tid, g.sk) : null };
}
const termEx = (t: TermTask, fixed: boolean): Ex => ({ kind: 'term', t, fixed, sid: !fixed && t.sk ? engine.skillIdFor('term', 'linux', t.sk) : null });
const sqlEx = (t: SqlTask, fixed: boolean): Ex => ({ kind: 'sql', t, fixed, sid: !fixed && t.sk ? engine.skillIdFor('sql', 'sql', t.sk) : null });
function exOf(s: LegacySkill, item: GenQuiz | TermTask | SqlTask): Ex {
  return s.kind === 'quiz' ? quizEx(item as GenQuiz) : s.kind === 'term' ? termEx(item as TermTask, false) : sqlEx(item as SqlTask, false);
}

/** Today's mixed practice (../src/mix.js, startMix): PRACTICE_N from each lesson whose practice is not done (never
    before its lesson), plus MIX_OLD older skills, ordered so the same skill never comes twice in a row. */
function buildMix(): Entry[] | string {
  const st = engine.todaySteps(), plan = st.plan, out: Entry[] = [];
  plan.ids.forEach((id, i) => {
    if (st.practice[i] || st.lessons[i]?.state === 'todo') return;
    const s = engine.skillById(id); if (!s) return;
    for (const item of engine.mixItemsFor(s, engine.PRACTICE_N)) out.push({ ex: exOf(s, item), key: id, slot: i, skill: s.sk });
  });
  if (!out.length) return st.lessons.some((l, i) => l.state === 'todo' && !st.practice[i]) ? 'Read its lesson first: the exercises follow it.' : 'Today’s practice is already done.';
  for (const s of engine.mixOlder(plan.ids, engine.MIX_OLD)) for (const item of engine.mixItemsFor(s, 1)) out.push({ ex: exOf(s, item), key: s.id, slot: -1, skill: s.sk });
  save();
  return engine.mixOrder(out);
}
/** A Terminal set (app.js, startTerm): fixed tasks with about half freshly generated, ending with one multi-step
    scenario. A skill (or '*') gives generated tasks only. */
function buildTerm(n: number, lv: number, sk: string | null, withChain = true): Entry[] {
  const R = recent();
  let items: { t: TermTask; fixed: boolean }[];
  if (sk) items = engine.termSet(n, 0, sk === '*' ? null : sk, R.term).map(t => ({ t, fixed: false }));
  else {
    const pool = TERM.filter(t => !lv || (t[4] || 1) === lv), made = engine.termSet(Math.floor(n / 2), lv || 0, null, R.term);
    items = shuffle([...shuffle(pool).slice(0, n - made.length).map(t => ({ t, fixed: true })), ...made.map(t => ({ t, fixed: false }))]);
  }
  /* a path's short set is exactly n single tasks: no multi-step scenario is added, so its length is the one it states */
  const chain = withChain ? engine.chainSet(1, sk ? 0 : lv || 0, sk && sk !== '*' ? sk : null, R.chain)[0] : undefined;
  if (chain) { items = [...items.slice(0, Math.max(n - 2, 1)), ...chain.map(t => ({ t, fixed: false }))]; engine.rememberRecent(R, 'chain', [engine.chainKey(chain)]); }
  engine.rememberRecent(R, 'term', items.filter(x => !x.fixed).map(x => engine.termKey(x.t)));
  save();
  return items.map(({ t, fixed }) => ({ ex: termEx(t, fixed), key: t.sk ?? 'term', slot: -1, skill: t.sk ?? 'Terminal' }));
}
/** An SQL set (app.js, startSQL): fixed challenges with about half freshly generated. */
function buildSql(n: number, lv: number, sk: string | null): Entry[] {
  const R = recent();
  let items: { t: SqlTask; fixed: boolean }[];
  if (sk) items = engine.sqlSet(n, 0, sk === '*' ? null : sk, R.sql).map(t => ({ t, fixed: false }));
  else {
    const pool = SQLT.filter(t => !lv || t[0] === lv), made = engine.sqlSet(Math.floor(n / 2), lv || 0, null, R.sql);
    items = shuffle([...shuffle(pool).slice(0, n - made.length).map(t => ({ t, fixed: true })), ...made.map(t => ({ t, fixed: false }))]);
  }
  engine.rememberRecent(R, 'sql', items.filter(x => !x.fixed).map(x => engine.sqlKey(x.t)));
  save();
  return items.map(({ t, fixed }) => ({ ex: sqlEx(t, fixed), key: t.sk ?? 'sql', slot: -1, skill: t.sk ?? 'SQL' }));
}
/** A lesson's own practice (learning.js, the lesson's "Practice" button: startSkill(s, 6, null)): six fresh
    exercises on that one skill, with no plan mission, as in the vanilla app. */
const SKILL_N = 6;
function buildSkill(id: string, n = SKILL_N): Entry[] | string {
  const s = engine.skillById(id);
  if (!s) return 'No practice for this lesson yet.';
  const out = engine.mixItemsFor(s, n).map(item => ({ ex: exOf(s, item), key: id, slot: -1, skill: s.sk }));
  save();
  return out;
}
function makeSet(spec: SetSpec, home: ScreenId): SetRun | string {
  const entries = spec.set === 'mix' ? buildMix() : spec.set === 'skill' ? buildSkill(spec.id, spec.path ? PATHS[spec.path].n : SKILL_N) : spec.set === 'term' ? buildTerm(spec.n ?? 8, spec.lv, spec.sk, !spec.path) : buildSql(spec.n ?? 8, spec.lv, spec.sk);
  if (typeof entries === 'string') return entries;
  if (!entries.length) return spec.set === 'term' ? 'No terminal tasks for this yet.' : spec.set === 'sql' ? 'No SQL challenges for this yet.' : 'No practice for this yet.';
  const title = spec.set === 'mix' ? 'Mixed practice' : spec.set === 'skill' ? (spec.path ? `${PATHS[spec.path].title} · Policy practice` : `Practice · ${entries[0]?.skill ?? ''}`) : spec.path ? `${PATHS[spec.path].title} · Terminal practice`
    : `${spec.set === 'term' ? 'Terminal' : 'SQL'} · ${spec.sk ? (spec.sk === '*' ? 'every skill' : spec.sk) : spec.lv ? 'Level ' + spec.lv : 'both levels'}`;
  /* a lesson's practice is drawn like a mixed set: questions, terminal tasks or SQL challenges, one card each */
  const set: SetKind = spec.set === 'skill' ? 'mix' : spec.set;
  return { kind: 'set', set, title, entries, i: 0, w: fresh(), results: [], day: today(), spec, home, done: false, xp: 0 };
}

/* ---------- recording: each the vanilla handler's own sequence ---------- */
/** a generated question answered (app.js quizStep, finish(): generated branch). The sure/guess part comes after. */
function recordGenQuiz(ex: Extract<Ex, { kind: 'quiz' }>, ok: boolean, your: string): void {
  if (!ok) engine.addMistake(ex.row, { kind: 'quiz', your, sid: ex.sid, qi: null });
  const g = gen(ex.row[0]); g.total++;
  if (ok) { g.right++; engine.addXP(10); } else save();
  if (ex.sid && !ok) engine.recordSkill(ex.sid, false);
}
/** a terminal task or SQL challenge solved (termStep / sqlStep, the success branch) */
function recordSolved(ex: Extract<Ex, { kind: 'term' | 'sql' }>, w: Work): number {
  const pts = w.shown ? 0 : w.hinted ? 8 : 15;
  if (!ex.fixed) { const g = gen(ex.kind === 'term' ? 'terminal' : 'sqlconsole'); g.total++; if (!w.shown) g.right++; }
  else if (!w.shown) bag<Record<string, boolean>>(ex.kind === 'term' ? 'term' : 'sql', () => ({}))[ex.kind === 'term' ? ex.t[2] : ex.t[3]] = true;
  if (ex.sid) engine.recordSkill(ex.sid, !w.shown, !w.hinted && !w.wrong);
  if (pts) engine.addXP(pts); else save();
  return pts;
}
const noteOf = (ex: Extract<Ex, { kind: 'term' | 'sql' }>, your: string) =>
  /* a generated Terminal task carries its level at t[4] (generators.js tg / buildChain); a fixed one has no skill, so
     its level is not saved */
  ex.kind === 'term' ? engine.addNote('term', ex.t[0], ex.t[2], your, ex.sid, ex.sid && typeof ex.t[4] === 'number' ? ex.t[4] : undefined)
    : engine.addNote('sql', ex.t[1], ex.t[3], your, ex.sid);

const outcomeOf = (ex: Ex, w: Work): Outcome =>
  w.skipped && !w.settled ? 'skipped' : ex.kind === 'quiz' ? (w.ok ? 'right' : 'wrong') : !w.settled ? 'wrong' : w.shown ? 'shown' : w.hinted ? 'assisted' : 'right';

/** an exam, submitted (exam.js, submitExam) */
function recordExam(r: ExamRun): ExamReport {
  const used = Math.min(r.secs, Math.round((Date.now() - r.start) / 1000));
  const byDom: Record<number, { r: number; t: number }> = {};
  let right = 0;
  for (const it of r.items) {
    const ok = it.pick === it.d[4]; if (ok) right++;
    const b = (byDom[it.dom] ??= { r: 0, t: 0 }); b.t++; if (ok) b.r++;
    if (it.sid) engine.recordSkill(it.sid, ok, !it.flag);
    if (!ok) engine.addMistake(it.d, { kind: 'quiz', your: it.pick === null ? '(no answer)' : plainText(it.d[3][it.pick] ?? ''), sid: it.sid ?? null, qi: it.qi ?? null });
  }
  const pct = Math.round(right / r.items.length * 100);
  const exams = bag<unknown[]>('exams', () => []);
  exams.unshift({ cert: r.cert.id, date: today(), n: r.items.length, pct, secs: used,
    doms: Object.fromEntries(Object.entries(byDom).map(([k, v]) => [k, Math.round(v.r / v.t * 100)])), qn: Object.fromEntries(Object.entries(byDom).map(([k, v]) => [k, v.t])) });
  exams.length = Math.min(exams.length, 50);
  engine.addXP(Math.round(right * 3), 'Exam submitted');
  save();
  /* the weakest domain's lowest-scoring skill, as a track to drill in Study */
  const weakest = Object.entries(byDom).map(([k, v]) => [Number(k), v.r / v.t] as const).sort((a, b) => a[1] - b[1])[0];
  const dom = weakest && r.cert.domains.find(d => d.n === weakest[0]);
  const skills = dom ? [...new Set(dom.gens.map(g => `quiz:${g[0]}:${g[1]}`))].map(id => engine.skillById(id)).filter((s): s is LegacySkill => !!s) : [];
  const weak = skills.sort((a, b) => engine.skillScore(a.id) - engine.skillScore(b.id))[0];
  return { right, n: r.items.length, pct, used, byDom, weakTrack: weak?.tid ?? (dom?.qs[0] !== undefined ? 'sec' : null) };
}

/** a PBQ checked (pbq.js, pbqShow done()) */
function gradePbq(t: PbqTask, vals: Record<string, string>, revealed: boolean): PbqResult {
  let parts: PbqResult['parts'], model = t.model ?? '';
  if (t.check) ({ parts, model } = t.check(vals));
  else parts = t.fields.map(f => {
    const got = vals[f.label] ?? '', n = f.num ? engine.pbqNum(got) : null, ans = f.answer ?? '';
    const ok = f.num ? n !== null && Math.abs(n - Number(ans)) <= (Number(ans) >= 100 ? 1 : 0.001) : got === ans;
    const shownAns = f.num ? (Number(ans) >= 100 ? engine.money(Number(ans)) : String(ans)) : String(ans);
    return { ok, text: `${f.label}: ${ok ? '✔ ' : '✘ ' + (got ? `you said ${got}. ` : 'no answer. ')}Answer: ${shownAns} (${f.why ?? ''})` };
  });
  const right = parts.filter(p => p.ok).length, frac = revealed ? 0 : right / parts.length;
  if (!revealed) { engine.recordSkill(t.skill, frac === 1, true); if (frac === 1) engine.addXP(15); else if (frac >= 0.5) engine.addXP(5); }
  return { parts, model, revealed, frac };
}
function dayFlag(k: string): void { const d = today(), S = engine.getState(); S.days[d] ??= {}; if (!S.days[d][k]) { S.days[d][k] = true; save(); } }

/* ---------- a fresh run of each kind that has more than one way in ---------- */
const ivNotesFor = (i: number) => bag<Record<string, string>>('notes', () => ({}))['i' + i] ?? '';
/** the notes typed for the question on the card, written to the saved notes (S.notes, the vanilla key) if they changed */
function keepNotes(r: IvRun): void {
  const i = r.list[r.at]; if (i === undefined || r.done) return;
  const notes = bag<Record<string, string>>('notes', () => ({}));
  if ((notes['i' + i] ?? '') !== r.notes) { notes['i' + i] = r.notes; save(); }
}
const ticketRun = (sc: number, home: ScreenId, mission: string | null): TicketRun =>
  ({ kind: 'ticket', home, done: false, day: today(), sc, step: 0, score: 0, order: shuffle(SCEN[sc]?.steps[0]?.c.map((_, k) => k) ?? []), pick: null, marks: [], mission, pct: 0 });
const ivRun = (list: number[], title: string, home: ScreenId, mission: string | null): IvRun | string =>
  (list.length ? { kind: 'iv', home, done: false, day: today(), list, at: 0, revealed: false, checked: [], rated: null, mission, title, timer: null, ratings: [], notes: ivNotesFor(list[0]!) } : 'No questions here yet.');

/* ---------- the hook ---------- */
export function useDrills() {
  const [run, setRun] = useState<Run | null>(null);
  const [note, setNote] = useState('');
  /* THE LIVE RUN. Every op reads it from this ref and records through the engine ONCE, in the event itself, then hands
     React the new state. Never inside a setState updater: React may call an updater twice (StrictMode in dev, or a
     re-render it throws away), and each call would add the XP, the mistake and the practice score again. The ref is
     written at the same moment, so two quick presses before a re-render still see each other. */
  const live = useRef<Run | null>(null);
  const commit = useCallback((r: Run | null) => { live.current = r; setRun(r); }, []);
  const set = useCallback((r: Run | null) => { commit(r); setNote(''); }, [commit]);
  /** start something; a string back means it could not start, and says why. An exam in progress is never dropped by
      starting something else: you finish it or end it yourself (exam.js asks before leaving one). */
  const begin = useCallback((r: Run | string): boolean => {
    const cur = live.current;
    if (typeof r !== 'string' && cur?.kind === 'exam' && !cur.report) r = `Your ${cur.cert.code} practice exam is still running on Job prep: submit it first.`;
    if (typeof r === 'string') { setNote(r); showToast(r); return false; }
    set(r); return true;
  }, [set]);
  const patch = <T extends Run>(f: (r: T) => T) => { const r = live.current; if (!r) return; const next = f(r as T); if (next !== r) commit(next); };
  /* the exam's clock runs here, where it is always mounted, so time runs out on any screen (exam.js submits it) */
  const examEnd = run?.kind === 'exam' && !run.report ? run.start + run.secs * 1000 : null;
  useEffect(() => {
    if (examEnd === null) return;
    const expire = () => {
      const r = live.current;
      if (r?.kind === 'exam' && !r.report && Date.now() >= r.start + r.secs * 1000) commit({ ...r, report: recordExam(r), confirm: false, quitAsk: false });
    };
    const t = setTimeout(expire, Math.max(0, examEnd - Date.now()));
    /* V3: a laptop that slept through the end, or a background tab whose timer was throttled, fires late. Coming back
       to the tab checks the wall clock at once, so the exam is never left open past its time. */
    const onWake = () => { if (document.visibilityState === 'visible') expire(); };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', onWake); window.removeEventListener('focus', onWake); };
  }, [examEnd, commit]);

  const start = useMemo(() => ({
    mix: (home: ScreenId) => begin(makeSet({ set: 'mix' }, home)),
    /** a lesson's own practice: six exercises on its skill */
    skill: (id: string, home: ScreenId) => begin(makeSet({ set: 'skill', id }, home)),
    term: (lv: number, sk: string | null) => begin(makeSet({ set: 'term', lv, sk }, 'handson')),
    /** one step of a learning path: its short Terminal set (V4 3.1) */
    path: (id: PathId) => {
      const p = PATHS[id];
      return begin(p.lab ? makeSet({ set: 'term', lv: 0, sk: p.skill, n: p.n, path: id }, 'handson') : makeSet({ set: 'skill', id: p.lesson, path: id }, 'guide'));
    },
    /** one named PBQ (V4 3.7): built from the builder whose task has this title, so the path launches it every time.
        Job prep's round (pbq, below) still shuffles PBQ_ROUND mixed tasks. */
    pbqNamed: (title: string, path?: PathId) => {
      for (const b of PBQ_BUILDERS) { const t = b(); if (t.title === title) return begin({ kind: 'pbq', home: 'jobprep', done: false, list: [t], i: 0, vals: {}, res: [], after: null, confirm: false, path }); }
      return begin('That exercise is not in the content.');
    },
    sql: (lv: number, sk: string | null) => begin(makeSet({ set: 'sql', lv, sk }, 'handson')),
    ticket: (sc: number, home: ScreenId, mission: string | null = null) => begin(ticketRun(sc, home, mission)),
    iv: (list: number[], title: string, home: ScreenId, mission: string | null = null) => begin(ivRun(list, title, home, mission)),
    /** today's Apply rep (engine.applyRep): a ticket in the main skill's area, or an interview question */
    apply: (home: ScreenId) => {
      const plan = engine.todaySteps().plan, rep = plan.apply ?? engine.applyRep(plan.ids[0] ?? '');
      return begin(rep.kind === 'ticket' ? ticketRun(rep.i, home, 'apply') : ivRun([rep.i], 'Apply: interview rep', home, 'apply'));
    },
    exam: (certId: string, n: number) => {
      const cert = CERTS.find(c => c.id === certId); if (!cert) return begin('That exam is not in the content.');
      const items = engine.buildExam(cert, n);
      return begin(items.length ? { kind: 'exam', home: 'jobprep', done: false, cert, items, i: 0, secs: n * 60, start: Date.now(), confirm: false, report: null, review: false } : 'No questions for this exam yet.');
    },
    pbq: () => begin({ kind: 'pbq', home: 'jobprep', done: false, list: shuffle(PBQ_BUILDERS).slice(0, PBQ_ROUND).map(b => b()), i: 0, vals: {}, res: [], after: null, confirm: false }),
  }), [begin]);

  /* ---- a set ---- */
  const setOps = {
    pick: (n: number) => patch<SetRun>(r => (r.w.answered || r.entries[r.i]?.ex.kind !== 'quiz' ? r : { ...r, w: { ...r.w, picked: n } })),
    answer: () => patch<SetRun>(r => {
      const ex = r.entries[r.i]?.ex;
      if (!ex || ex.kind !== 'quiz' || r.w.answered || r.w.picked === null) return r;
      const opt = ex.q.options[r.w.picked], ok = !!opt?.right;
      const xp = awarded(() => recordGenQuiz(ex, ok, opt ? plainText(opt.html) : ''));
      return { ...r, xp: r.xp + xp, w: { ...r.w, answered: true, ok, settled: true } };
    }),
    /** after a right answer on a skill question: was it sure, or a guess? Guesses barely raise the practice score. */
    sure: (isSure: boolean) => { const r = live.current; if (r?.kind !== 'set') return; const ex = r.entries[r.i]?.ex; if (ex?.kind === 'quiz' && ex.sid && r.w.ok) engine.recordSkill(ex.sid, true, isSure); setOps.next(); },
    draft: (v: string) => patch<SetRun>(r => ({ ...r, w: { ...r.w, draft: v } })),
    /** a typed command (termStep's Enter handler) */
    command: (v: string) => patch<SetRun>(r => {
      const ex = r.entries[r.i]?.ex;
      if (!ex || ex.kind !== 'term' || r.w.settled || !v.trim()) return r;
      const lines = [...r.w.lines, { text: '$ ' + v, tone: 'cmd' as const }], typed = engine.termNorm(v);
      if (typed !== null && ex.t[1].some(re => re.test(typed))) {
        let pts = 0; const xp = awarded(() => { pts = recordSolved(ex, r.w); });
        lines.push({ text: r.w.shown ? '✔ Locked in (no XP, the answer was shown).' : `✔ Correct (+${pts} XP). Model answer: ${ex.t[2]}`, tone: 'ok' });
        return { ...r, xp: r.xp + xp, w: { ...r.w, lines, settled: true, draft: '' } };
      }
      lines.push({ text: typed === null ? '✘ Check the quotes: they change which words the shell sees (\'ls -la\' is one word, not ls plus -la).' : engine.termSlip(typed, ex.t[1], ex.t[2]) || '✘ Not that one. Try again, or use Hint.', tone: 'bad' });
      return { ...r, w: { ...r.w, lines, wrong: true, last: v, draft: '' } };
    }),
    /** a query run (sqlStep's run()) */
    query: (v: string) => patch<SetRun>(r => {
      const ex = r.entries[r.i]?.ex;
      if (!ex || ex.kind !== 'sql' || r.w.settled || !v.trim()) return r;
      const t = ex.t, q = engine.sqlNorm(v), rx = t[2].some(re => re.test(q)), g = rx ? null : engine.sqlGrade(v, t[3]);
      const w = { ...r.w, last: v };
      if (rx || g?.ok) {
        let pts = 0; const xp = awarded(() => { pts = recordSolved(ex, w); }); const res = t[5]();
        const table = res.msg ? undefined : g?.mine ? { cols: g.mine.cols, rows: g.mine.rows, total: g.mine.rows.length } : { cols: res.cols, rows: res.rows, total: res.rows.length };
        const note = res.msg ?? (g ? `Your query is written differently from the model answer and returns the same result. That counts.` : 'The expected result (from the model answer, which your query matched).');
        return { ...r, xp: r.xp + xp, w: { ...w, settled: true, out: { tone: 'ok', text: `${w.shown ? 'Locked in (no XP, the answer was shown).' : `Correct (+${pts} XP).`} Model answer: ${t[3]}`, note, table } } };
      }
      let out: SqlOut;
      if (/^(update|delete)\b/.test(q) && !/ where /.test(q)) out = { tone: 'warn', text: 'Careful! An UPDATE or DELETE without WHERE changes every row in the table. Add a WHERE clause.' };
      else if (t[2].some(re => new RegExp(re.source, 'i').test(q))) out = { tone: 'bad', text: 'Almost: text in quotes must match the data exactly, capital letters included. = \'it\' finds nothing when the table says IT.' };
      else if (g?.error) out = { tone: 'bad', text: `The query can’t run: ${g.error}. Check the table and column names, the quotes around text, and the order of clauses (SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT).` };
      else {
        const m = g?.mine, rows = m && (m.kind ?? 'select') === 'select' ? m.rows.slice(0, 12) : null;
        out = { tone: 'bad', text: `Your query runs, but ${(g?.why ?? 'the result is different').replace(/\.$/, '')}.`, table: m && rows ? { cols: m.cols, rows, total: m.rows.length } : undefined, note: m && rows ? 'Your result' : undefined };
      }
      return { ...r, w: { ...w, wrong: true, out } };
    }),
    hint: () => patch<SetRun>(r => {
      const ex = r.entries[r.i]?.ex;
      if (!ex || ex.kind === 'quiz' || r.w.settled) return r;
      const h = ex.kind === 'term' ? ex.t[3] : ex.t[4];
      return ex.kind === 'term' ? { ...r, w: { ...r.w, hinted: true, lines: [...r.w.lines, { text: 'hint: ' + h, tone: 'hint' }] } }
        : { ...r, w: { ...r.w, hinted: true, out: { tone: 'warn', text: '◐ Hint: ' + h } } };
    }),
    /** the model answer, shown: it is noted in the journal, and typing it in afterwards is practice only (no XP) */
    show: () => patch<SetRun>(r => {
      const ex = r.entries[r.i]?.ex;
      if (!ex || ex.kind === 'quiz' || r.w.settled || r.w.shown) return r;
      noteOf(ex, ex.kind === 'term' ? r.w.last : r.w.draft.trim());
      return ex.kind === 'term'
        ? { ...r, w: { ...r.w, hinted: true, shown: true, lines: [...r.w.lines, { text: `answer: ${ex.t[2]}  (type it to lock it in, no XP)`, tone: 'hint' }] } }
        : { ...r, w: { ...r.w, hinted: true, shown: true, out: { tone: 'warn', text: `Answer: ${ex.t[3]} · Type it in yourself to lock it in (no XP).` } } };
    }),
    /** skip: counted as a miss for the skill, and noted in the journal (termStep / sqlStep, Skip) */
    skip: () => { const r = live.current; if (r?.kind !== 'set') return; const ex = r.entries[r.i]?.ex;
      if (ex && ex.kind !== 'quiz' && !r.w.settled) {
        if (ex.sid) engine.recordSkill(ex.sid, false); noteOf(ex, ex.kind === 'term' ? r.w.last : r.w.draft.trim());
        commit({ ...r, w: { ...r.w, skipped: true } });   // the debrief counts it as a skip, not a miss
      }
      setOps.next(); },
    next: () => patch<SetRun>(r => {
      const e = r.entries[r.i]; if (!e) return { ...r, done: true };
      const o = outcomeOf(e.ex, r.w);
      /* mix.js: a lesson's practice step counts as soon as one of its exercises is right without the answer shown */
      if (r.set === 'mix' && (o === 'right' || o === 'assisted') && e.slot >= 0 && today() === r.day) engine.completeMission('p' + e.slot);
      const results = [...r.results, o], i = r.i + 1;
      return { ...r, results, i, w: fresh(), done: i >= r.entries.length };
    }),
    again: () => { const r = live.current; if (r?.kind === 'set') begin(makeSet(r.spec, r.home)); },
  };

  /* ---- a ticket (app.js, ticketStep / ticketEnd) ---- */
  const ticketOps = {
    choose: (k: number) => patch<TicketRun>(r => {
      const step = SCEN[r.sc]?.steps[r.step]; const c = step?.c[k];
      if (!c || r.pick !== null) return r;
      return { ...r, pick: k, score: r.score + c[1], marks: [...r.marks, c[1]] };
    }),
    next: () => patch<TicketRun>(r => {
      const sc = SCEN[r.sc]; if (!sc || r.pick === null) return r;
      const step = r.step + 1;
      if (step < sc.steps.length) return { ...r, step, pick: null, order: shuffle(sc.steps[step]?.c.map((_, k) => k) ?? []) };
      const pct = Math.round(r.score / (sc.steps.length * 10) * 100), best = bag<Record<string, number>>('tickets', () => ({}));
      best[sc.id] = Math.max(best[sc.id] ?? 0, pct);
      engine.addXP(Math.round(pct / 4), 'Ticket closed');
      if (r.mission && r.day === today()) engine.completeMission(r.mission);
      return { ...r, done: true, pct, step };
    }),
    again: (sc: number) => { const r = live.current; if (r?.kind === 'ticket') start.ticket(sc, r.home); },
  };

  /* ---- interview reps (app.js, startIV) ---- */
  const ivOps = {
    /** typing: kept in the run only; written to the saved notes once, when the answer is revealed or you move on */
    notes: (v: string) => patch<IvRun>(r => ({ ...r, notes: v })),
    timer: () => patch<IvRun>(r => ({ ...r, timer: r.timer === null ? Date.now() + IV_SECS * 1000 : null })),
    reveal: () => patch<IvRun>(r => { keepNotes(r); return { ...r, revealed: true, timer: null }; }),
    check: (k: number) => patch<IvRun>(r => { const c = [...r.checked]; c[k] = !c[k]; return { ...r, checked: c }; }),
    rate: (n: number) => patch<IvRun>(r => {
      const i = r.list[r.at]; if (i === undefined || !r.revealed || r.rated !== null || n < 1 || n > 3) return r;
      const iv = bag<Record<string, number>>('iv', () => ({})); iv['i' + i] = Math.max(iv['i' + i] ?? 0, n);
      engine.addXP(XP_IV[n] ?? 0, 'Interview rep');
      if (r.mission && r.at === 0 && r.day === today()) engine.completeMission(r.mission);
      return { ...r, rated: n, ratings: [...r.ratings, n] };
    }),
    next: () => patch<IvRun>(r => {
      keepNotes(r);
      const at = r.at + 1, i = r.list[at];
      return i !== undefined ? { ...r, at, revealed: false, checked: [], rated: null, timer: null, notes: ivNotesFor(i) } : { ...r, done: true };
    }),
  };

  /* ---- a practice exam (exam.js) ---- */
  const examOps = {
    pick: (k: number) => patch<ExamRun>(r => {
      if (r.report) return r;
      const items = r.items.map((it, j) => (j === r.i ? { ...it, pick: k } : it));
      return { ...r, items, confirm: false, quitAsk: false, i: r.i < items.length - 1 ? r.i + 1 : r.i };
    }),
    go: (i: number) => patch<ExamRun>(r => (r.report || i < 0 || i >= r.items.length ? r : { ...r, i, confirm: false, quitAsk: false })),
    /** ✕ End: with any answer in, the first press asks and the second ends (nothing recorded); a blank exam just ends */
    quit: () => { const r = live.current; if (r?.kind !== 'exam') return; if (r.report || r.quitAsk || !r.items.some(x => x.pick !== null)) { set(null); return; } commit({ ...r, quitAsk: true }); },
    flag: () => patch<ExamRun>(r => (r.report ? r : { ...r, items: r.items.map((it, j) => (j === r.i ? { ...it, flag: !it.flag } : it)) })),
    /** with questions left blank the first press asks; the second submits. `force`: the clock ran out. */
    submit: (force = false) => patch<ExamRun>(r => {
      if (r.report) return r;
      const blank = r.items.filter(x => x.pick === null).length;
      if (blank && !force && !r.confirm) return { ...r, confirm: true };
      return { ...r, report: recordExam(r), confirm: false };
    }),
    review: () => patch<ExamRun>(r => ({ ...r, review: !r.review })),
    /** B: the next question with no answer yet, after this one (it wraps round); stays put when none is blank */
    nextBlank: () => patch<ExamRun>(r => {
      if (r.report) return r;
      const n = r.items.length;
      for (let k = 1; k <= n; k++) { const j = (r.i + k) % n; if (r.items[j]!.pick === null && j !== r.i) return { ...r, i: j, confirm: false, quitAsk: false }; }
      return r;
    }),
  };

  /* ---- a PBQ round (pbq.js) ---- */
  const pbqOps = {
    value: (k: number, v: string) => patch<PbqRun>(r => (r.after ? r : { ...r, vals: { ...r.vals, [k]: v }, confirm: false })),
    check: (revealed = false) => patch<PbqRun>(r => {
      const t = r.list[r.i]; if (!t || r.after) return r;
      const empty = t.fields.filter((_, k) => !r.vals[k]).length;
      if (!revealed && empty && !t.check && !r.confirm) return { ...r, confirm: true };
      const vals = Object.fromEntries(t.fields.map((f, k) => [f.label, r.vals[k] ?? '']));
      const after = gradePbq(t, vals, revealed);
      return { ...r, after, res: [...r.res, after.frac], confirm: false };
    }),
    next: () => patch<PbqRun>(r => {
      if (!r.after) return r;
      if (r.i + 1 < r.list.length) return { ...r, i: r.i + 1, vals: {}, after: null };
      dayFlag('sPbq');
      return { ...r, done: true };
    }),
  };

  return {
    run, note, setNote, start,
    /** leave the run: what was recorded stays recorded and typed interview notes are saved; an unsubmitted exam records nothing */
    end: () => { const r = live.current; if (r?.kind === 'iv') keepNotes(r); set(null); }, set: setOps, ticket: ticketOps, iv: ivOps, exam: examOps, pbq: pbqOps,
    /** the notes saved for interview question i (S.notes, the vanilla key) */
    /** the same interview reps again, as plain practice (no mission) */
    ivAgain: () => { const r = live.current; if (r?.kind === 'iv') start.iv(r.list, r.title, r.home); },
    /** what this practice exam covers, in the content's own words (exam.js coverageLine) */
    coverage: (cert: LegacyCert) => engine.coverageLine(cert),
  };
}
export type Drills = ReturnType<typeof useDrills>;

/* ---------- read-only helpers for the menus ---------- */
/** the interview bank by category, with how many are rated Okay or better (app.js ivPct) */
export function ivCategories() {
  const iv = bag<Record<string, number>>('iv', () => ({}));
  return IV_CATS.map(([id, name]) => {
    const list = IV.map((q, i) => (q.c === id ? i : -1)).filter(i => i >= 0);
    return { id, name, list, okay: list.filter(i => (iv['i' + i] ?? 0) >= 2).length };
  });
}
export const ticketBest = (id: string): number | undefined => bag<Record<string, number>>('tickets', () => ({}))[id];
export const examHistory = (certId: string) => bag<{ cert: string; pct: number; date: string }[]>('exams', () => []).filter(h => h.cert === certId);
/** a fixed console task's solved state (S.term keyed by the model command, S.sql by the model query) */
export const solvedCount = (kind: 'term' | 'sql', lv: number) => {
  const done = bag<Record<string, boolean>>(kind, () => ({}));
  const list = kind === 'term' ? TERM.filter(t => (t[4] || 1) === lv) : SQLT.filter(t => t[0] === lv);
  return { done: list.filter(t => done[kind === 'term' ? (t as TermTask)[2] : (t as SqlTask)[3]]).length, of: list.length };
};
export type { Html };
