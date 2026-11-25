/* THEME ENGINE. Look, layout, motion and text size are four independent settings. Applying them is nothing more than
   setting attributes on <html>: data-theme, data-layout, data-motion and --sq-ts. No component re-mounts and no
   component reads the look, so a switch is instant and never disturbs what is on screen. */
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { showToast } from '../state/store';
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

const calmQuery = () => matchMedia('(prefers-reduced-motion: reduce)');
const subscribeCalm = (cb: () => void) => { const q = calmQuery(); q.addEventListener('change', cb); return () => q.removeEventListener('change', cb); };

const Ctx = createContext<ThemeApi | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(readPrefs);
  /* R-05: the OS setting is followed live, not read once: turning reduced motion on (or off) applies at once */
  const osCalm = useSyncExternalStore(subscribeCalm, () => calmQuery().matches);
  const theme = themeById(prefs.theme);
  const layout = prefs.layout === 'auto' ? theme.defaultLayout : prefs.layout;
  const motion = osCalm ? 'calm' : prefs.motion;
  const first = useRef(true);

  useLayoutEffect(() => {
    const h = document.documentElement;
    const looksChanged = h.dataset.theme !== prefs.theme;
    /* the old backdrop, read before the new look applies (see below) */
    const was = looksChanged && !first.current && motion !== 'calm' ? getComputedStyle(document.body) : null;
    const old = was ? { image: was.backgroundImage, color: was.backgroundColor } : null;
    h.dataset.theme = prefs.theme;
    h.dataset.layout = layout;
    h.dataset.motion = motion;
    h.style.setProperty('--sq-ts', String(prefs.textSize));
    try { localStorage.setItem(KEY, JSON.stringify({ ...prefs, resolvedLayout: layout })); } catch { /* storage blocked: the look still applies for this session */ }
    if (first.current) { first.current = false; return; }
    if (!old) return;
    /* THE CROSS-FADE (about 180ms): the old backdrop is laid over the new look's decor, under the shell, and fades out.
       Only this layer moves: text, controls and focus rings are already in the new colors, and the screen, any draft
       and the focus are untouched (nothing re-mounts). Calm and OS reduced motion skip it: the change is instant. */
    const fade = document.createElement('div');
    fade.className = 'sq-lookfade'; fade.setAttribute('aria-hidden', 'true');
    fade.style.backgroundImage = old.image; fade.style.backgroundColor = old.color;
    document.body.appendChild(fade);
    const anim = fade.animate({ opacity: [1, 0] }, { duration: 180, easing: 'ease-out', fill: 'forwards' });
    anim.onfinish = () => fade.remove();
    return () => { anim.cancel(); fade.remove(); };
  }, [prefs, layout, motion]);

  /* A colour change never moves the furniture. On Auto, a look whose own layout differs would move the rail and the dock
     mid-study; instead the layout in use is pinned and a toast says how to get Auto back. Picking Auto still applies the
     look's own layout, so Auto means: use this look's layout now. */
  const cur = useRef(prefs); cur.current = prefs;
  const toTheme = useCallback((id: ThemeId, patch: Partial<Prefs> = {}) => {
    const p = cur.current;
    const now = p.layout === 'auto' ? themeById(p.theme).defaultLayout : p.layout;
    const pin = p.layout === 'auto' && patch.layout === undefined && themeById(id).defaultLayout !== now;
    setPrefs({ ...p, ...patch, theme: id, ...(pin ? { layout: now } : {}) });
    if (pin) showToast(`Kept the ${now === 'watchfloor' ? 'Watchfloor' : 'Classic'} layout. Choose Auto under Layout to use each look's own.`);
  }, []);
  const set = useCallback((patch: Partial<Prefs>) => {
    if (patch.theme && patch.theme !== cur.current.theme) toTheme(patch.theme, patch);
    else setPrefs(p => ({ ...p, ...patch }));
  }, [toTheme]);
  const nextTheme = useCallback(() => {
    const i = THEMES.findIndex(t => t.id === cur.current.theme);
    toTheme((THEMES[(i + 1) % THEMES.length] as ThemeDef).id);
  }, [toTheme]);

  const api = useMemo<ThemeApi>(() => ({ prefs, theme, layout, osCalm, set, nextTheme }), [prefs, theme, layout, osCalm, set, nextTheme]);
  return <Ctx value={api}>{children}</Ctx>;
}

export function useTheme(): ThemeApi {
  const api = useContext(Ctx);
  if (!api) throw new Error('useTheme must be used inside <ThemeProvider>');
  return api;
}
