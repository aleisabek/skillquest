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

export interface SaveStatus { blocked: boolean; failed: boolean }
export interface Toast { id: number; msg: string }

let version = 0;
let status: SaveStatus = { blocked: false, failed: false };
let toast: Toast | null = null;
let warned = false;
const listeners = new Set<() => void>();
const notify = () => { version++; for (const l of listeners) l(); };
const setStatus = (patch: Partial<SaveStatus>) => {
  if ((patch.blocked ?? status.blocked) !== status.blocked || (patch.failed ?? status.failed) !== status.failed) status = { ...status, ...patch };
};

export function showToast(msg: string): void { toast = { id: (toast?.id ?? 0) + 1, msg }; notify(); }
/* warned once per page, like app.js: a broken storage would otherwise toast on every answer */
function warnSave(msg: string) { if (!warned) { warned = true; showToast(msg); } }

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const fresh = (): Progress => structuredClone(engine.DEFAULT);

function load(): Progress {
  let raw: string | null = null;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch { setStatus({ failed: true }); }
  if (!raw) return fresh();
  let st: Progress;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) throw new Error('not a progress object');
    st = engine.migrateTerm(Object.assign(fresh(), parsed));
  } catch {
    /* keep ONE copy of the unreadable save (reloading must not fill storage with identical copies), then refuse to save over it */
    try {
      let have = false;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith(STORAGE_KEY + '.corrupt-') && localStorage.getItem(k) === raw) { have = true; break; }
      }
      if (!have) localStorage.setItem(`${STORAGE_KEY}.corrupt-${Date.now()}`, raw);
    } catch { /* storage refused the copy: the original is still under the key, and blocked keeps it there */ }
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
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(engine.getState())); setStatus({ failed: false }); }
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
host.header = notify;
host.toast = showToast;
engine.setState(load());

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The saved progress, live. The object is the engine's own (it is changed in place): read it, never write to it. */
export function useProgress(): { S: Progress; version: number; status: SaveStatus; toast: Toast | null } {
  const v = useSyncExternalStore(subscribe, () => version);
  return { S: engine.getState(), version: v, status, toast };
}
export const getProgress = (): Progress => engine.getState();
export const saveStatus = (): SaveStatus => status;
