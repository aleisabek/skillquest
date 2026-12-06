import { useRef, useState, useSyncExternalStore } from 'react';
import { linkFile, onSync, syncNow, syncState, syncSupported, unlinkFile } from '../state/syncFile';
import { PopClose } from '../shell/PopClose';
import { backupText, importBackup, showToast, useProgress } from '../state/store';
import { LAYOUTS, TEXT_SIZES, THEMES } from './themes';
import { useTheme } from './ThemeProvider';
import { REPLAY_OPENING } from '../motion/Opening';
import { STUDY_ONLY, switchEdition } from '../edition';

const SIZE_NAMES = ['Normal', 'Large', 'Larger'];

/* The look picker. It is a native popover: Esc and a click outside close it, and focus returns to the button, with no
   extra code. Each tile carries its own data-theme, so it is painted with that look's real tokens. */
export function ThemeSwitcher() {
  const { prefs, layout, osCalm, set } = useTheme();
  return (
    <>
      <button className="sq-btn sq-lookbtn" data-kind="quiet" popoverTarget="sq-looks" aria-label="Look and appearance" title="Look, layout, motion and text size (T = next look)">
        ◐ <span>Look</span>
      </button>
      <div id="sq-looks" popover="auto" className="sq-popover sq-panel sq-haspopclose" aria-label="Look and layout">
        <PopClose target="sq-looks" label="Look and layout" />
        <div className="grid gap-4">
          <section className="grid gap-2">
            <h2 className="sq-label">Look</h2>
            <div className="sq-tiles">
              {THEMES.map(t => (
                <button key={t.id} data-theme={t.id} className="sq-tile" aria-pressed={prefs.theme === t.id} onClick={() => set({ theme: t.id })}>
                  <span className="font-display text-sm font-semibold">{t.name}</span>
                  <span className="flex gap-1.5" aria-hidden="true">
                    <i className="bg-accent" /><i className="bg-accent-2" /><i className="bg-ok" /><i className="bg-bad" />
                  </span>
                  <span className="text-xs text-muted">{t.blurb}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <div className="grid gap-2">
              <h2 className="sq-label">Layout</h2>
              <div className="sq-seg">
                {LAYOUTS.map(l => (
                  <button key={l.id} aria-pressed={prefs.layout === l.id} onClick={() => set({ layout: l.id })}>
                    {l.name}{l.id === 'auto' ? ` (${layout})` : ''}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-2">
              <h2 className="sq-label">Text size</h2>
              <div className="sq-seg">
                {TEXT_SIZES.map((s, i) => <button key={s} aria-pressed={prefs.textSize === s} onClick={() => set({ textSize: s })}>{SIZE_NAMES[i]}</button>)}
              </div>
            </div>
            <div className="grid gap-2">
              <h2 className="sq-label">Motion</h2>
              <div className="sq-seg">
                <button aria-pressed={!osCalm && prefs.motion === 'full'} disabled={osCalm} onClick={() => set({ motion: 'full' })}>Full</button>
                <button aria-pressed={osCalm || prefs.motion === 'calm'} onClick={() => set({ motion: 'calm' })}>Calm</button>
              </div>
            </div>
            <div className="grid gap-2">
              <h2 className="sq-label">Opening</h2>
              <button className="sq-btn" data-kind="quiet" onClick={() => { document.getElementById('sq-looks')?.hidePopover?.(); window.dispatchEvent(new Event(REPLAY_OPENING)); }}>▶ Replay</button>
            </div>
          </section>

          {/* THE VERSION: Stable is this app; Beta is the 3D glass build over the same progress (edition.ts). It reloads.
              The Study app has no switch (STUDY_ONLY); only the Workshop's Preview shows it. */}
          {!STUDY_ONLY && <section className="grid gap-2">
            <h2 className="sq-label">Version</h2>
            <div className="sq-seg">
              <button aria-pressed="true">Stable</button>
              <button aria-pressed="false" onClick={() => switchEdition('beta')} title="The 3D glass version. Same progress; you can come back any time.">Beta <span className="text-xs text-muted">(beta)</span></button>
            </div>
            <p className="text-xs text-muted">Both versions use the same saved progress. Switching reloads the page.</p>
          </section>}

          <section className="grid gap-2">
            <h2 className="sq-label">Terminal in this look</h2>
            <pre className="sq-term">
              <span className="p">analyst@sq:~$ </span><span className="c">grep</span> <span className="f">-ci</span> <span className="s">"failed password"</span> /var/log/auth.log <span className="m"># how many tries?</span>{'\n'}
              <span className="n">214</span>{'\n'}
              <span className="p">analyst@sq:~$ </span><span className="c">cat</span> /etc/shadow{'\n'}
              <span className="e">cat: /etc/shadow: Permission denied</span>
            </pre>
          </section>

          <Backup />

          <p className="text-xs text-muted m-0">Look settings are saved on this device only. They never touch your study progress.</p>
        </div>
      </div>
    </>
  );
}

/* Progress on this device: a backup file out, a backup file in. Same format as the vanilla app's backup, so a file
   from either app opens in the other. Import merges by default (keeps the best of both) and sets the current save
   aside first (state/store.ts importBackup). */
function Backup() {
  const { S, status } = useProgress();
  const file = useRef<HTMLInputElement>(null);
  const [replace, setReplace] = useState(false);
  const last = typeof S.lastBackup === 'string' ? S.lastBackup : null;
  const save = () => {
    const { name, text } = backupText();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    showToast(`Backup saved as ${name}. Keep a copy off this device (OneDrive, a USB drive).`);
  };
  const load = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 20_000_000) { showToast('That file is too big to be a SkillQuest backup. Nothing changed.'); return; }
    const mode = replace ? 'replace' : 'merge';
    if (mode === 'replace' && !window.confirm(`Replace the progress on this device with ${f.name}? The current progress is kept as a copy in this browser.`)) return;
    const r = importBackup(await f.text(), mode);
    showToast(r === 'bad' ? `${f.name} is not a SkillQuest backup. Nothing changed.`
      : r === 'unsaved' ? 'Backup loaded, but this browser refused to save it. It lasts until this page closes.'
        : r === 'merged' ? `Merged ${f.name}: the best of both is kept. The previous progress was set aside.` : `Restored ${f.name}. The previous progress was set aside.`);
  };
  return (
    <section className="grid gap-2">
      <h2 className="sq-label">Progress on this device</h2>
      {status.blocked && <p className="text-xs m-0" style={{ color: 'var(--sq-warn)' }}>The saved progress here could not be read, so nothing is being saved. Import a backup to start saving again (the unreadable copy is kept).</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button className="sq-btn" onClick={save}>⤓ Export Progress (.json)</button>
        <button className="sq-btn" onClick={() => file.current?.click()}>⤒ Import Backup</button>
        <label className="text-xs text-muted flex items-center gap-1.5"><input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} />Replace instead of merge</label>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <SyncFile />
      <p className="text-xs text-muted m-0">{last ? `Last backup: ${last}.` : 'No backup yet.'} Files from the classic SkillQuest app work here too.</p>
    </section>
  );
}

/* One shared file in OneDrive, linked on each computer: progress merges in on open and focus, and is written back after each save. */
function SyncFile() {
  const st = useSyncExternalStore(onSync, syncState);
  if (!syncSupported) return <p className="text-xs text-muted m-0">Sync file needs Chrome or Edge on a computer.</p>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {st.name ? <>
        <button className="sq-btn" onClick={() => void syncNow()}>⟳ Sync now</button>
        <span className="text-xs text-muted">{st.ready ? `Synced with ${st.name}${st.at ? ' at ' + new Date(st.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}.` : `${st.name} is linked. Click Sync now to allow it for this visit.`}</span>
        <button className="sq-btn" data-kind="quiet" onClick={() => void unlinkFile()}>Unlink</button>
      </> : <>
        <button className="sq-btn" onClick={() => void linkFile(false)}>☁ Make sync file</button>
        <button className="sq-btn" onClick={() => void linkFile(true)}>☁ Use existing sync file</button>
        <span className="text-xs text-muted">Save it in OneDrive, then pick the same file on the Mac.</span>
      </>}
    </div>
  );
}
