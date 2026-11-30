/* THE STORE: the one place this app's study progress is kept, loaded and saved.

   The progress is the engine's own `S` object (engine/engine.ts). The engine changes it and then calls save() and
   header(), which this file supplies: save() writes it to this app's OWN key and tells React, header() tells React.

   STORAGE KEY: `skillquest-web-v1`. Never `skillquest-v1`, which is the vanilla app's save (the daily driver).
   This file never reads, writes or removes that key, so nothing done here can touch it. Legacy progress is not
   migrated automatically (spec decision 9).

   Progress safety follows the README's rules, as app.js does:
   - a save that cannot be read is copied aside once and never saved over (`blocked`);
   - a save the browser refuses (storage full or blocked) is reported (`failed`), never silently lost. */
import { useSyncExternalStore } from 'react';
import { engine, type Progress } from '../engine/engine';
import { host } from '../legacy/loadLegacy';

export const STORAGE_KEY = 'skillquest-web-v1';

export interface SaveStatus { blocked: boolean; failed: boolean; repaired?: boolean }
export interface Toast { id: number; msg: string }

let version = 0;
let status: SaveStatus = { blocked: false, failed: false };
let toast: Toast | null = null;
let warned = false;
const listeners = new Set<() => void>();
const notify = () => { version++; for (const l of listeners) l(); };
const setStatus = (patch: Partial<SaveStatus>) => {
  if ((Object.keys(patch) as (keyof SaveStatus)[]).some(k => patch[k] !== status[k])) status = { ...status, ...patch };
};

export function showToast(msg: string): void { toast = { id: (toast?.id ?? 0) + 1, msg }; notify(); }
/* warned once per page, like app.js: a broken storage would otherwise toast on every answer */
function warnSave(msg: string) { if (!warned) { warned = true; showToast(msg); } }

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const fresh = (): Progress => structuredClone(engine.DEFAULT);

/* R-15. The SHAPE a stored save must have before any view sees it. A save that parses but has a damaged field
   (`cards: null`, a string where a map belongs) used to reach the views and stop the app before its shell appeared.
   Only the fields' kinds are checked here; the values inside are the engine's business (sanitizeBackup). */
const MAPS = ['days', 'cards', 'quiz', 'miss', 'term', 'iv', 'notes', 'tickets', 'sql', 'gen', 'mastery', 'lessons', 'recent', 'labs', 'practice', 'qfirst', 'missAt', 'evres'];
const LISTS = ['journal', 'exams', 'evidence'];
const NUMS = ['xp', 'streak', 'best'];
const OBJ_VALUES = ['cards', 'gen', 'mastery', 'days'];   // maps whose every value is itself an object
export function shapeProblems(p: Record<string, unknown>): string[] {
  const bad: string[] = [];
  for (const k of NUMS) if (k in p && !(typeof p[k] === 'number' && Number.isFinite(p[k]))) bad.push(k);
  for (const k of MAPS) if (k in p && !isRecord(p[k])) bad.push(k);
  for (const k of LISTS) if (k in p && !Array.isArray(p[k])) bad.push(k);
  for (const k of OBJ_VALUES) if (isRecord(p[k]) && Object.values(p[k] as object).some(v => !isRecord(v))) bad.push(k + ' entries');
  if (Array.isArray(p.journal) && p.journal.some(e => !isRecord(e))) bad.push('journal entries');
  return bad;
}
/** a copy of a stored save, kept once under `<key>.<tag>-<time>` (identical copies are not repeated); false if storage refused it */
function keepCopy(tag: string, raw: string): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(`${STORAGE_KEY}.${tag}-`) && localStorage.getItem(k) === raw) return true;
    }
    localStorage.setItem(`${STORAGE_KEY}.${tag}-${Date.now()}`, raw);
    return true;
  } catch { return false; }
}

/* R-01. TWO OPEN TABS. Each tab keeps the progress in memory and saved its whole copy, so a second tab could save
   over the first one's changes. `base` is the stored text this tab last read or wrote. Before a save, a stored text
   that is not `base` means another tab saved in between: the two are merged with the engine's own device-merge rules
   (each side's work kept, nothing credited twice) and the learner is told. A save from another tab arrives as a
   storage event and is merged in the same way, so an open tab never shows or writes an old copy. A REPLACE import
   is the one exception: it is meant to drop progress, so it is announced under REPLACED and adopted as it is. */
let base: string | null = null;
let baseAt = Date.now();
const REPLACED = `${STORAGE_KEY}.replaced-at`;
const replacedSince = (t: number) => { try { return Number(localStorage.getItem(REPLACED) || 0) > t; } catch { return false; } };
let toldMerge = false;
let lastWriteBack = 0;
/** a stored text as progress, or null when it is not a readable, well-shaped save */
function readStored(raw: string | null): Progress | null {
  if (!raw) return null;
  try { const p: unknown = JSON.parse(raw); return isRecord(p) && !shapeProblems(p).length ? engine.migrateTerm(Object.assign(fresh(), p)) : null; } catch { return null; }
}

function load(): Progress {
  let raw: string | null = null;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch { setStatus({ failed: true }); }
  base = raw;
  if (!raw) return fresh();
  let st: Progress;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) throw new Error('not a progress object');
    const bad = shapeProblems(parsed);
    if (bad.length) {
      /* R-15: a save with damaged fields. The original is kept as it is (a copy beside it); the progress is rebuilt
         from what can be read, through the same sanitizer a backup import uses, and only then becomes current. If the
         copy cannot be kept, nothing is saved over the original (blocked), and the rebuilt progress lasts this session. */
      const repaired = engine.sanitizeBackup({ xp: 0, ...parsed });
      if (!repaired) throw new Error('nothing readable');
      st = engine.migrateTerm(Object.assign(fresh(), repaired));
      if (shapeProblems(st as unknown as Record<string, unknown>).length) throw new Error('repair failed');
      if (keepCopy('damaged', raw)) setStatus({ repaired: true });
      else { setStatus({ blocked: true }); engine.setSaveBlocked(true); }
    } else st = engine.migrateTerm(Object.assign(fresh(), parsed));
  } catch {
    /* keep ONE copy of the unreadable save (reloading must not fill storage with identical copies), then refuse to save
       over it. If storage refuses the copy, the original is still under the key, and blocked keeps it there. */
    keepCopy('corrupt', raw);
    setStatus({ blocked: true });
    engine.setSaveBlocked(true);
    return fresh();
  }
  // upgrades old quiz answers and repairs a streak; never blocks loading
  try { engine.migrateQuiz(st); engine.recountStreak(st); if (Array.isArray(st.journal)) st.journal = engine.oneJournalPerId(st.journal); } catch { /* keep what loaded */ }
  return st;
}

/** true when the progress reached storage */
export function save(): boolean {
  if (status.blocked) {
    warnSave('Not saved: this app’s earlier progress could not be read. A copy was kept and nothing is saved over it.');
    notify();
    return false;
  }
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored !== base) {
      const theirs = readStored(stored);
      if (theirs && replacedSince(baseAt)) {
        /* another tab replaced the progress from a backup: that wins, and this tab's last change is not written over it */
        engine.setState(theirs); base = stored; baseAt = Date.now();
        showToast('Not saved: progress was replaced from a backup in another tab. This tab now shows that progress.');
        notify();
        return false;
      }
      if (theirs) {
        engine.setState(engine.mergeProgress(theirs, engine.getState()));
        if (!toldMerge) { toldMerge = true; showToast('Progress was also saved in another tab. Both tabs’ work was kept.'); }
      }
    }
    const text = JSON.stringify(engine.getState());
    localStorage.setItem(STORAGE_KEY, text); base = text; baseAt = Date.now();
    setStatus({ failed: false });
  }
  catch {
    setStatus({ failed: true });
    warnSave('Progress NOT saved: browser storage is full or blocked. It lasts until this page closes.');
    notify();
    return false;
  }
  notify();
  return true;
}

/* Wire the engine to this page, then give it the saved progress. This runs once, when the module is first imported,
   which is before any view can call the engine (they all reach it through state/). */
host.save = save;
/* a save from another tab of this browser profile (R-01): merge it in, so this tab neither shows nor later writes an old copy */
window.addEventListener('storage', e => {
  if (e.key !== STORAGE_KEY || e.newValue === null || e.newValue === base || status.blocked) return;
  const theirs = readStored(e.newValue);
  if (!theirs) return;   // a damaged save from elsewhere is not merged in; the next save here keeps this tab's copy
  if (replacedSince(baseAt)) {
    engine.setState(theirs);
    showToast('Progress was replaced from a backup in another tab. This tab now shows that progress.');
  } else {
    const merged = engine.mergeProgress(theirs, engine.getState());
    /* compared with their copy put through the same merge (same key order), so only real extra work counts; and a
       write-back at most twice a second, so two tabs can never answer each other in a loop */
    const extra = JSON.stringify(merged) !== JSON.stringify(engine.mergeProgress(theirs, theirs));
    engine.setState(merged);
    const now = Date.now();
    if (extra && now - lastWriteBack > 500) { lastWriteBack = now; base = e.newValue; save(); return; }   // this tab had work the other did not: write the union
  }
  base = e.newValue; baseAt = Date.now();
  notify();
});
host.header = notify;
host.toast = showToast;
engine.setState(load());
if (status.repaired) showToast('Some saved progress was damaged. SkillQuest rebuilt it from what it could read and kept the original as a copy. Export a backup from Look, or import a good one.');

/* R-10. THE LOCAL DAY. Views read the day from the engine (engine.dayStr) as they draw, so a tab left open overnight
   kept yesterday's plan, due count and date until something else re-drew it. The day is checked when the page is
   shown or focused again and at each 4 a.m. day change; a new day re-draws everything (Today then makes its plan). A
   run already in progress keeps the day it started on (drills.ts). */
let day = engine.dayStr();
let midnight: ReturnType<typeof setTimeout> | undefined;
function checkDay() {
  const now = engine.dayStr();
  if (now !== day) { day = now; notify(); }
  clearTimeout(midnight);
  /* the study day starts at 4 a.m. (engine.js dayStr): wake at the next 4:00 local, today's if it is not 4 yet. DST-safe. */
  const d = new Date(), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (d.getHours() < 4 ? 0 : 1), 4, 0, 1);
  midnight = setTimeout(checkDay, Math.min(next.getTime() - d.getTime(), 2 ** 31 - 1));
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkDay(); });
window.addEventListener('focus', checkDay);
window.addEventListener('pageshow', checkDay);
checkDay();

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The saved progress, live. The object is the engine's own (it is changed in place): read it, never write to it. */
export function useProgress(): { S: Progress; version: number; status: SaveStatus; toast: Toast | null } {
  const v = useSyncExternalStore(subscribe, () => version);
  return { S: engine.getState(), version: v, status, toast };
}
export const getProgress = (): Progress => engine.getState();
export const saveStatus = (): SaveStatus => status;

/* ---------- V3: backups, so progress is never trapped in one browser ----------
   A backup is the progress object as JSON: the SAME format the vanilla app downloads (app.js downloadBackup), so a
   file from either app opens in the other. Import always goes through the engine's own sanitizeBackup (types,
   ranges, dates, no __proto__ keys), never straight into the save.

   Import keeps the progress it is about to change: the current save is copied aside first under
   `skillquest-web-v1.before-import-<time>` (the newest three are kept). MERGE (the default) keeps the best of both
   (engine.mergeProgress); REPLACE is the backup as it is. An import is also the way out of a blocked save (a save
   that could not be read): the unreadable copy is already set aside, so a good backup may be saved over it. */
const BEFORE = `${STORAGE_KEY}.before-import-`;

/** the progress as a backup file's text, and its file name; marks today as the last backup */
export function backupText(): { name: string; text: string } {
  const S = engine.getState();
  const day = engine.dayStr();
  S.lastBackup = day;
  save();
  return { name: `skillquest-backup-${day}.json`, text: JSON.stringify(S, null, 1) };
}

export type ImportResult = 'merged' | 'replaced' | 'bad' | 'unsaved';
/** brings a backup in. 'bad': not a SkillQuest backup (nothing changed); 'unsaved': applied but storage refused it */
export function importBackup(raw: string, mode: 'merge' | 'replace'): ImportResult {
  let b: Progress | null = null;
  try { b = engine.sanitizeBackup(JSON.parse(raw)); } catch { b = null; }
  if (!b) return 'bad';
  try {
    const cur = localStorage.getItem(STORAGE_KEY);
    if (cur) {
      localStorage.setItem(BEFORE + Date.now(), cur);
      const old: string[] = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(BEFORE)) old.push(k); }
      old.sort().slice(0, -3).forEach(k => localStorage.removeItem(k));
    }
  } catch { /* no room for the copy: the import still goes ahead; the engine state below is what gets saved */ }
  const next = mode === 'merge'
    ? engine.mergeProgress(engine.getState(), b)
    : engine.recountStreak(engine.migrateQuiz(engine.migrateTerm(Object.assign(fresh(), b))));
  if (status.blocked) { setStatus({ blocked: false }); engine.setSaveBlocked(false); warned = false; }
  if (mode === 'replace') { try { localStorage.setItem(REPLACED, String(Date.now())); } catch { /* the other tabs then merge */ } }
  engine.setState(next);
  base = (() => { try { return localStorage.getItem(STORAGE_KEY); } catch { return base; } })();   // this replace is not a conflict with itself
  return save() ? (mode === 'merge' ? 'merged' : 'replaced') : 'unsaved';
}

/* ---------- the OneDrive sync file (state/syncFile.ts) ----------
   A quiet merge: no before-import copy (it runs on every focus), never a replace. */
const savedSubs = new Set<() => void>();
export const onSaved = (f: () => void) => { savedSubs.add(f); };
listeners.add(() => { if (base) savedSubs.forEach(f => f()); });
/** merges a sync file's text in; true when it was a readable SkillQuest save */
export function mergeIn(raw: string): boolean {
  let b: Progress | null = null;
  try { b = engine.sanitizeBackup(JSON.parse(raw)); } catch { b = null; }
  if (!b || status.blocked) return false;
  const before = JSON.stringify(engine.getState());
  const next = engine.mergeProgress(engine.getState(), b);
  /* afterStep: practice ticks merged from the other device may finish today's course day here (Nov 30 sync fix) */
  if (JSON.stringify(next) !== before) { engine.setState(next); engine.afterStep(); save(); }
  return true;
}
