/* RECOVERY (V4 review R-15). If anything throws while the app is drawn, the page must not go blank: the learner gets
   the two ways out that do not depend on the views working. Export downloads the save exactly as it is stored (so a
   damaged save is never lost), Import replaces it with a backup file through the store's own import (sanitized, with
   the current save copied aside first), then the page reloads. */
import { Component, useRef, useState, type ReactNode } from 'react';
import { STORAGE_KEY, importBackup } from '../state/store';

function RecoveryPanel({ error }: { error: Error }) {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const exportRaw = () => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
    if (!raw) { setMsg('There is no saved progress in this browser to export.'); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    a.download = `skillquest-saved-as-is-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg('Downloaded the saved progress exactly as it is stored.');
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = importBackup(await f.text(), 'replace');
    if (r === 'bad') setMsg('That file is not a SkillQuest backup. Nothing was changed.');
    else if (r === 'unsaved') setMsg('The backup was read, but the browser refused to save it. Nothing was saved over your progress.');
    else location.reload();
  };
  return (
    <main className="sq-recovery" role="alert">
      <h1>SkillQuest could not show your progress</h1>
      <p>Your saved progress has not been changed or deleted. Export it as it is, or replace it with a backup file.</p>
      <div className="sq-recovery-actions">
        <button type="button" className="sq-btn" data-kind="primary" onClick={exportRaw}>⤓ Export saved progress</button>
        <button type="button" className="sq-btn" onClick={() => file.current?.click()}>⤒ Import a backup</button>
        <button type="button" className="sq-btn" onClick={() => location.reload()}>Reload</button>
      </div>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={e => onFile(e.target.files?.[0])} />
      {msg && <p role="status">{msg}</p>}
      <details><summary>Technical detail</summary><pre>{String(error?.message ?? error)}</pre></details>
    </main>
  );
}

export class Recovery extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() { return this.state.error ? <RecoveryPanel error={this.state.error} /> : this.props.children; }
}
