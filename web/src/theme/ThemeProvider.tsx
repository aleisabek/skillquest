/* THEME ENGINE. Look, layout, motion and text size are four independent settings. Applying them is nothing more than
   setting attributes on <html>: data-theme, data-layout, data-motion and --sq-ts. No component re-mounts and no
   component reads the look, so a switch is instant and never disturbs what is on screen. */
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_THEME, TEXT_SIZES, THEMES, themeById, type LayoutId, type LayoutPref, type TextSize, type ThemeDef, type ThemeId } from './themes';

export interface Prefs { theme: ThemeId; layout: LayoutPref; motion: 'full' | 'calm'; textSize: TextSize }
interface ThemeApi {
  prefs: Prefs;
  theme: ThemeDef;
  /** the layout in use: the chosen one, or the look's own while Layout is Auto */
  layout: LayoutId;
  /** true when the OS asks for reduced motion: Calm is then on and can't be turned off here */
  osCalm: boolean;
  set: (patch: Partial<Prefs>) => void;
  nextTheme: () => void;
}

/* Display settings only, per device. Kept apart from study progress (which the engine adapter will own). */
const KEY = 'skillquest-web:prefs';
const FALLBACK: Prefs = { theme: DEFAULT_THEME, layout: 'auto', motion: 'full', textSize: 1 };

function readPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
    return {
      theme: THEMES.some(t => t.id === p.theme) ? (p.theme as ThemeId) : FALLBACK.theme,
      layout: p.layout === 'classic' || p.layout === 'watchfloor' ? p.layout : 'auto',
      motion: p.motion === 'calm' ? 'calm' : 'full',
      textSize: TEXT_SIZES.find(s => s === p.textSize) ?? 1,
    };
  } catch { return FALLBACK; }
}

const Ctx = createContext<ThemeApi | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(readPrefs);
  const osCalm = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const theme = themeById(prefs.theme);
  const layout = prefs.layout === 'auto' ? theme.defaultLayout : prefs.layout;
  const motion = osCalm ? 'calm' : prefs.motion;
  const first = useRef(true);

  useLayoutEffect(() => {
    const h = document.documentElement;
    const looksChanged = h.dataset.theme !== prefs.theme;
    h.dataset.theme = prefs.theme;
    h.dataset.layout = layout;
    h.dataset.motion = motion;
    h.style.setProperty('--sq-ts', String(prefs.textSize));
    try { localStorage.setItem(KEY, JSON.stringify({ ...prefs, resolvedLayout: layout })); } catch { /* storage blocked: the look still applies for this session */ }
    if (first.current) { first.current = false; return; }
    if (!looksChanged || motion === 'calm') return;
    h.classList.add('sq-theming');
    const t = setTimeout(() => h.classList.remove('sq-theming'), 260);
    return () => { clearTimeout(t); h.classList.remove('sq-theming'); };
  }, [prefs, layout, motion]);

  const set = useCallback((patch: Partial<Prefs>) => setPrefs(p => ({ ...p, ...patch })), []);
  const nextTheme = useCallback(() => setPrefs(p => {
    const i = THEMES.findIndex(t => t.id === p.theme);
    return { ...p, theme: (THEMES[(i + 1) % THEMES.length] as ThemeDef).id };
  }), []);

  const api = useMemo<ThemeApi>(() => ({ prefs, theme, layout, osCalm, set, nextTheme }), [prefs, theme, layout, osCalm, set, nextTheme]);
  return <Ctx value={api}>{children}</Ctx>;
}

export function useTheme(): ThemeApi {
  const api = useContext(Ctx);
  if (!api) throw new Error('useTheme must be used inside <ThemeProvider>');
  return api;
}
