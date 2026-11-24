/* ONE SYNC FILE (OneDrive). The same JSON file is linked on each computer (Chrome's File System Access API). This
   page merges the file in when it opens or comes back into view, and writes its progress back a moment after each
   save. OneDrive carries the file between machines. Chrome remembers the linked file (IndexedDB) but asks for one
   click per visit before it may read or write it again. */

import { getProgress, mergeIn, onSaved, showToast } from './store';

type Handle = FileSystemFileHandle & {
  queryPermission(o: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(o: { mode: 'readwrite' }): Promise<PermissionState>;
};
type Pickers = {
  showSaveFilePicker?: (o: object) => Promise<Handle>;
  showOpenFilePicker?: (o: object) => Promise<Handle[]>;
};
const W = window as unknown as Pickers;
export const syncSupported = typeof W.showSaveFilePicker === 'function' && 'indexedDB' in window;

export interface SyncState { name: string | null; ready: boolean; at: number | null }
let state: SyncState = { name: null, ready: false, at: null };
let handle: Handle | null = null;
let lastText = '';
const subs = new Set<() => void>();
const set = (p: Partial<SyncState>) => { state = { ...state, ...p }; subs.forEach(f => f()); };
export const syncState = () => state;
export const onSync = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/* the handle lives in IndexedDB (a file handle cannot go in localStorage) */
function db(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open('skillquest-sync', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('h');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
async function idb(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<unknown> {
  const d = await db();
  return new Promise((ok, no) => { const q = f(d.transaction('h', mode).objectStore('h')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
}

const TYPES = { types: [{ description: 'SkillQuest sync file', accept: { 'application/json': ['.json'] } }] };

/** link a file: a new one (first computer) or an existing one (the other computer) */
export async function linkFile(existing: boolean): Promise<void> {
  try {
    const h = existing ? (await W.showOpenFilePicker!({ ...TYPES }))[0]! : await W.showSaveFilePicker!({ ...TYPES, suggestedName: 'skillquest-sync.json' });
    handle = h; lastText = '';
    await idb('readwrite', s => s.put(h, 'file'));
    set({ name: h.name, ready: true });
    await syncNow();
  } catch (e) { if ((e as Error).name !== 'AbortError') showToast('Could not link that file.'); }
}

export async function unlinkFile(): Promise<void> {
  handle = null; await idb('readwrite', s => s.delete('file')).catch(() => {});
  set({ name: null, ready: false, at: null });
}

/** read the file, merge it in, write the union back. Asks for permission only when called from a click. */
export async function syncNow(fromClick = true): Promise<void> {
  if (!handle) return;
  let p = await handle.queryPermission({ mode: 'readwrite' });
  if (p !== 'granted' && fromClick) p = await handle.requestPermission({ mode: 'readwrite' });
  if (p !== 'granted') { set({ ready: false }); return; }
  set({ ready: true });
  try {
    const text = await (await handle.getFile()).text();
    if (text.trim() && text !== lastText) mergeIn(text);
    await write();
    if (fromClick) showToast('Synced with ' + handle.name + '.');
  } catch { showToast('Sync file could not be read. Nothing changed.'); }
}

async function write(): Promise<void> {
  if (!handle || !state.ready) return;
  const text = JSON.stringify(getProgress());
  if (text === lastText) return;
  const w = await handle.createWritable(); await w.write(text); await w.close();
  lastText = text; set({ at: Date.now() });
}

let timer: ReturnType<typeof setTimeout> | undefined;
onSaved(() => { clearTimeout(timer); timer = setTimeout(() => { write().catch(() => set({ ready: false })); }, 1500); });
const back = () => { if (document.visibilityState === 'visible') void syncNow(false); };
document.addEventListener('visibilitychange', back);
window.addEventListener('focus', back);

if (syncSupported) {
  idb('readonly', s => s.get('file')).then(h => {
    if (!h) return;
    handle = h as Handle; set({ name: handle.name });
    void syncNow(false);
  }).catch(() => {});
}

