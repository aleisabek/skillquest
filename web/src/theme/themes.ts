/* The look registry. Colors are NOT repeated here: they live in styles/themes.css, and the picker's tiles read them
   live by carrying their own data-theme. Adding a look = one block in themes.css + one entry here. */
export type ThemeId = 'watchfloor' | 'warp' | 'future' | 'aurora' | 'solar' | 'glacier' | 'jade';
export type LayoutId = 'classic' | 'watchfloor';
export type LayoutPref = LayoutId | 'auto';

export interface ThemeDef {
  id: ThemeId;
  name: string;
  blurb: string;
  /** glass = frosted panels over a sky; matte = solid panels, hairlines, no sky */
  family: 'glass' | 'matte';
  /** the layout this look opens in while Layout is set to Auto */
  defaultLayout: LayoutId;
}

export const THEMES: readonly ThemeDef[] = [
  { id: 'watchfloor', name: 'Watchfloor', blurb: 'Graphite, bone, two inks', family: 'matte', defaultLayout: 'watchfloor' },
  { id: 'warp', name: 'Warp', blurb: 'Cyan and violet', family: 'glass', defaultLayout: 'classic' },
  { id: 'future', name: 'Future', blurb: 'Periwinkle and teal', family: 'glass', defaultLayout: 'classic' },
  { id: 'aurora', name: 'Aurora', blurb: 'Lilac and pink', family: 'glass', defaultLayout: 'classic' },
  { id: 'solar', name: 'Solar', blurb: 'Ember and gold', family: 'glass', defaultLayout: 'classic' },
  { id: 'glacier', name: 'Glacier', blurb: 'Ice blue and mint', family: 'glass', defaultLayout: 'classic' },
  { id: 'jade', name: 'Jade', blurb: 'Green and gold', family: 'glass', defaultLayout: 'classic' },
];
export const DEFAULT_THEME: ThemeId = 'watchfloor';
export const themeById = (id: string): ThemeDef => THEMES.find(t => t.id === id) ?? (THEMES[0] as ThemeDef);

export const LAYOUTS: readonly { id: LayoutPref; name: string }[] = [
  { id: 'auto', name: 'Auto' }, { id: 'classic', name: 'Classic' }, { id: 'watchfloor', name: 'Watchfloor' },
];
export const TEXT_SIZES = [1, 1.15, 1.3] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
