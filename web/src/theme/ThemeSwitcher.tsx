import { LAYOUTS, TEXT_SIZES, THEMES } from './themes';
import { useTheme } from './ThemeProvider';

const SIZE_NAMES = ['Normal', 'Large', 'Larger'];

/* The look picker. It is a native popover: Esc and a click outside close it, and focus returns to the button, with no
   extra code. Each tile carries its own data-theme, so it is painted with that look's real tokens. */
export function ThemeSwitcher() {
  const { prefs, layout, osCalm, set } = useTheme();
  return (
    <>
      <button className="sq-btn sq-lookbtn" data-kind="quiet" popoverTarget="sq-looks" title="Look, layout, motion and text size (T = next look)">
        ◐ <span>Look</span>
      </button>
      <div id="sq-looks" popover="auto" className="sq-popover sq-panel" aria-label="Look and layout">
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
          </section>

          <section className="grid gap-2">
            <h2 className="sq-label">Terminal in this look</h2>
            <pre className="sq-term">
              <span className="p">analyst@sq:~$ </span><span className="c">grep</span> <span className="f">-ci</span> <span className="s">"failed password"</span> /var/log/auth.log <span className="m"># how many tries?</span>{'\n'}
              <span className="n">214</span>{'\n'}
              <span className="p">analyst@sq:~$ </span><span className="c">cat</span> /etc/shadow{'\n'}
              <span className="e">cat: /etc/shadow: Permission denied</span>
            </pre>
          </section>

          <p className="text-xs text-muted m-0">Saved on this device only. Your study progress isn't affected.</p>
        </div>
      </div>
    </>
  );
}
