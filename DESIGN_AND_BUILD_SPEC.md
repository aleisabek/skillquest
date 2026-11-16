# SkillQuest React rebuild: design and build spec

Written 2026-11-16 on branch `redesign-fable-5-2`. Audience: the model (or person) that builds the remaining screens.
Revised the same day: composition, depth and card framing (section 5, all of it), and the engine cut (section 9).
The working reference is the vertical slice in `web/`. **When this document and the slice disagree, the slice wins;
fix the document.**

## 0. Decisions already made (do not reopen)

| # | Decision | Made by |
|---|---|---|
| 1 | The React app is built **alongside** in `web/`. The vanilla app in `src/` stays the daily driver until parity. Nothing in `src/`, `tests/`, `labs/`, `build.js` changes without Alei's say-so. | Alei, 2026-11-16 |
| 2 | Content, lessons, generators and the learning engine are **not rewritten**. They are loaded verbatim behind a typed adapter. | Alei |
| 3 | The React app ships as **one offline HTML file** (fonts inlined, no network requests). | Alei |
| 4 | **Look and layout are independent.** Any look works in either layout. Layout "Auto" follows the look's own default. | Alei |
| 5 | The new signature look and layout is **Watchfloor**, as pitched. | Alei |
| 6 | **Every look is dark.** No light or "daylight" variant. Glow, saturation and large bright fills stay restrained. | Alei |
| 7 | Stack: React 19, Vite 8, TypeScript (strict), Tailwind 4 mapped onto CSS variables. No other runtime dependency without a reason written here. | this spec |
| 8 | No 3D, no WebGL, no image assets. Decoration is CSS; diagrams are SVG drawn from data. | brief |
| 9 | Legacy saved progress is not migrated automatically. The React app uses its own storage key and can import a backup file. | brief + Alei |
| 10 | **Content is never stretched across the stage.** The stage is a recessed, textured well; content sits in it as a centered, elevated focal card, 50rem wide at most. Every look has the same four depth levels (section 5.1 to 5.6). | Alei, 2026-11-16 |
| 11 | The engine cut is approved and done: the pure learning engine now lives in `src/engine.js` (section 9). This was a one-time say-so; decision 1 still covers everything else in `src/`. | Alei, 2026-11-16 |
| 12 | Watchfloor is the look a fresh device opens in. | Alei, 2026-11-16 |

## 1. Rules that are not negotiable

1. **The page never scrolls.** `body` is `100dvh` with `overflow: hidden`. Every screen fits one viewport on a phone
   (360x640 and up) and a desktop, at all three text sizes. Section 6 says what each kind of content does when it is
   too long. `npm run check:layout` enforces it.
2. **Action buttons never move.** They live in the dock, in fixed slots. A screen changes what a slot does, not where
   it is.
3. **Components use tokens only.** No hex colors, no `rgb()`, no Tailwind palette classes in components. Tailwind's
   default palette is deleted (`--color-*: initial`), so `bg-blue-500` does not exist. If a color is missing, add a
   token (section 3), don't hard-code.
4. **React never branches on the look or the layout.** No `if (layout === 'watchfloor')` in JSX, no per-theme
   components. Looks are CSS variables; layouts are grid rules in `web/src/styles/shell.css`. This is what makes
   switching instant and keeps the session where it was. (Two allowed exceptions exist, and neither chooses what to
   render: `isColumn()` in `App.tsx` decides what the Why button toggles, and `choose()` in `AppShell.tsx` asks the
   CSS whether the scrim is displayed, so a drawer closes after you pick a screen and a widened rail doesn't.)
5. **State is never carried by color alone.** Right, wrong, hinted, selected, locked and fading each have a shape or
   glyph as well (`✓ ✕ ◐ ▮`, a filled key badge, a dashed outline).
6. **Content HTML goes through `<Rich>` only**, and `<Rich>` only accepts the branded `Html` type from
   `data/model.ts`. Text a person typed (terminal input, notes, pasted lab reports) is rendered as text, never as
   HTML. Imported backups pass through the engine's `sanitizeBackup` first.
7. **Honest labels stay.** A score is a "practice score", never mastery or readiness. A hinted answer is shown apart
   from an unaided one. Anything not wired up says so on screen ("Not connected in this preview"); it never shows a
   made-up number.
8. **The offensive-security guardrails stay.** Concepts and defense only; no payloads, attack-tool commands or
   step-by-step attack phrasing. `tests/feature-offsec-safety.js` keeps scanning the content, which the React app
   shows unchanged.
9. **Never publish or build a phone artifact, and never start the public build**, unless Alei asks in that turn.

## 2. Repo layout and commands

```
skillquest/
  src/            vanilla app (daily driver). Read-only for this work.
    engine.js             the learning engine, cut out of app.js (section 9). No page access. Loaded by both apps.
  tests/ labs/    unchanged
  web/            the React app
    index.html            sets data-theme / data-layout before first paint (no flash)
    vite.config.ts        react + tailwind + single-file plugins
    scripts/
      check-tokens.mjs    contrast, color-separation, darkness and depth rules for every look (runs in `npm run build`)
      check-layout.mjs    real-browser check: zero scroll, the focal card, the nav (`npm run check:layout`, after a build)
    src/
      main.tsx  App.tsx
      legacy/loadLegacy.ts    the ONLY file that touches ../src scripts
      data/model.ts           typed model + adapters (Html brand, Track, Flashcard, Question, buildQueue)
      theme/                  themes.ts (registry), ThemeProvider.tsx (engine), ThemeSwitcher.tsx (picker)
      shell/AppShell.tsx      five regions, nav (rail or drawer + scrim), telemetry, sky, icons
      study/                  StudyStage.tsx, Dock.tsx, Evidence.tsx, useSession.ts, fit.ts
      styles/                 index.css (Tailwind + token mapping), tokens.css, themes.css, shell.css
```

Add new screens as folders beside `study/` (`today/`, `handson/`, `review/`, `jobprep/`, `guide/`), shared pieces in
`ui/`, the engine adapter in `engine/`.

| Command (run in `web/`) | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | `tsc --noEmit`, then `check-tokens`, then Vite. Output: `web/dist/index.html` (one file, about 805 KB) |
| `npm run check:layout` | Opens the built file in headless Chrome or Edge and walks whole sessions: 7 looks x 2 layouts x 2 text sizes x 5 screen sizes (about 5,200 steps, about 4 minutes). It also opens the nav in every combination. |
| `node scripts/check-layout.mjs 360` | The same for one size only (any part of the size's name), for quick runs while working |

The root `npm test` and `npm run build` are untouched and must keep passing.

## 3. Design tokens

Three tiers. Components read tier 2 through the Tailwind names.

| Tier | Where | What |
|---|---|---|
| 1 primitives | `styles/themes.css`, one block per look | Solid hex colors and a few shape values |
| 2 semantic | `styles/tokens.css` | Derived from tier 1 with `color-mix()`; declared on `:root, [data-theme]` |
| 3 component | `styles/shell.css`, the `.sq-*` classes | Use tier 2 only |

Tier 2 is declared on **every** `[data-theme]` element, not only `:root`. A `var()` is resolved on the element that
declares it, so this is what lets a subtree carry its own look. The look picker's tiles use it (each tile has its own
`data-theme` and is painted with that look's real colors). Keep it that way when adding tokens.

### 3.1 Primitives every look must set (checked by `check-tokens.mjs`)

| Token | Tailwind name | Use |
|---|---|---|
| `--sq-bg` | `bg-bg` | Page |
| `--sq-panel`, `--sq-raised` | `bg-surface-1`, `bg-surface-2` (after glass mixing) | Panels; buttons and options |
| `--sq-inset` | `bg-well` | Always solid: code, terminal, inputs |
| `--sq-border`, `--sq-border-strong` | `border-line`, `border-line-strong` | Dividers; outlines that carry meaning (3:1 minimum) |
| `--sq-text`, `--sq-text-muted`, `--sq-text-faint` | `text-text`, `text-muted`, `text-faint` | Body; secondary; labels and decoration only |
| `--sq-accent`, `--sq-accent-2`, `--sq-on-accent` | `accent`, `accent-2`, `on-accent` | Selection, focus, main button; second ink; text on the main button |
| `--sq-ok`, `--sq-bad`, `--sq-warn` | `ok`, `bad`, `warn` (+ `-soft` fills) | Right; wrong; caution, hinted, fading |
| `--sq-xp` | `xp` | XP only |

Derived for free in tier 2: `--sq-surface-1/2`, `--sq-edge`, `--sq-accent-soft`, `--sq-ok-soft`, `--sq-bad-soft`,
`--sq-warn-soft`, `--sq-focus`, terminal (`--sq-term-bg/text/prompt/err`), syntax
(`--sq-syn-cmd/flag/str/num/cmt`), domain tags (`--sq-tag-rt/cl/cert`).

Depth, also derived in tier 2 (section 5.1 says where each is used): `--sq-hi` and `--sq-lo` (lit and shaded edges),
`--sq-card` and `--sq-card-max`, `--sq-elev-1/2/3` and `--sq-elev-main`, `--sq-radius-pill`, and the stage well:
`--sq-stage`, `--sq-stage-shadow`, `--sq-stage-texture`, `--sq-stage-glow`, `--sq-stage-vignette`. A look gets all
of them from its primitives; it may override the values (Watchfloor does) but a component never writes its own
`box-shadow` color or `rgb()`.

Family values (glass defaults in `tokens.css`; Watchfloor overrides them): `--sq-glass` (panel solidity),
`--sq-blur`, `--sq-saturate`, `--sq-edge-mix`, `--sq-radius-s/m/l`, `--sq-shadow`, `--sq-bracket-on`,
`--sq-label-tracking`, `--sq-sky-display`, `--sq-backdrop`, `--sq-font-display`.

Global: `--sq-font-body` (Inter), `--sq-font-mono` (JetBrains Mono), `--sq-ts` (1, 1.15, 1.3),
`--sq-dur-1/2/3` (120, 200, 280 ms), `--sq-ease-out`, `--sq-ease-spring`.

### 3.2 What the token check enforces

- Contrast on the panel: text 10:1, muted 5.5:1, faint 3.6:1, accent and accent-2 5:1, ok 5:1, bad 4.5:1, warn 5:1,
  text on the main button 6:1, strong border 3:1.
- Hue gaps: accent to ok 35 degrees, accent to bad 30, accent-2 to ok 25, accent-2 to bad 25, ok to bad 90, XP to
  accent 15. (In the vanilla looks, jade's accent was nearly its "correct" color and solar's second accent was
  exactly its warning color.)
- ok and bad differ in brightness by at least 1.6:1, so they don't rely on hue alone.
- Darkness caps on bg, panel and raised. A look that gets too bright fails the build.
- The depth ladder: inset is darker than bg, bg than panel, panel than raised, and each step is far enough apart to
  see (panel over inset 1.06:1, panel over bg 1.04:1, raised over panel 1.06:1).
- On a raised surface: muted text 5.5:1, strong border 3:1. The glyph on a status disc (the inset color on ok, warn,
  bad): 7:1, 7:1, 5:1.

Known limit: `warn` stays warm in solar and jade (close to their gold). It is always shown with a glyph.

### 3.3 Type

| Role | Font | Where |
|---|---|---|
| Display | Space Grotesk (Watchfloor: JetBrains Mono) | Card fronts, questions, screen titles: `font-display` |
| Body | Inter | Everything else |
| Mono | JetBrains Mono | All code, commands, typed answers, terminal, `.sq-label` |

All three are the vanilla app's embedded files (`../src/fonts`). VT323 is not used. Commands are always mono (in
Inter, `ln` reads as `In`). Labels use `.sq-label` (mono, uppercase, tracked, faint).

## 4. The seven looks

All values are in `web/src/styles/themes.css`. Six are the vanilla looks, evolved; one is new.

| Look | Family | Default layout | Identity kept | What changed |
|---|---|---|---|---|
| **Watchfloor** (new) | matte | watchfloor | n/a | Graphite `#0d0f12`, bone text `#e6e1d3`, two inks: signal orange `#f07a28` and cold blue `#6ea8d6`. Solid panels, 2 to 4 px corners, hairline grid backdrop, corner brackets on the stage, mono display type. No glass, glow or sky. |
| **Warp** | glass | classic | Cyan and violet, ringed violet world | XP is violet, not the accent. Planet dimmed. |
| **Future** | glass | classic | Periwinkle and teal, blue world | "Correct" moved from teal-green to a yellow-green so it isn't the second accent. |
| **Aurora** | glass | classic | Lilac and pink, large ringed world | "Wrong" moved to an orange-red, away from the pink accent. |
| **Solar** | glass | classic | Orange and gold, sun | "Wrong" is a rose, away from the orange. Sun is a dim disc. Named "Ember and gold" in the picker. |
| **Glacier** | glass | classic | Ice blue and mint | "Correct" is lime, away from the mint. |
| **Jade** | glass | classic | Green and gold, ringed world | "Correct" is lime, away from the jade accent. Warning is orange-amber. |

Every look has the same composition and the same four depth levels (section 5.1): a recessed stage well, a focal
card, raised controls. The palettes above are unchanged by that; only derived tokens were added.

Shared upgrades over the vanilla CSS: status colors separated from brand colors and from each other in brightness;
solid terminal surface with a per-look syntax ramp; panels 78% solid so text contrast holds over the sky; the sky is
dimmer (planet at 34% opacity, orbs about a third weaker).

**To add a look:** one block in `themes.css` with every primitive, one entry in `theme/themes.ts`, run
`npm run build`. Nothing else.

**Not yet ported from the vanilla sky** (optional, phase 6): the moon orbit, comet, warp-jump streaks between
screens, the decoding title effect, the red tint during an offline PBQ station, idle pausing (`html.idle`), sound.

## 5. Layouts, composition and the shell

`AppShell` always renders five regions in this order: **nav, telemetry, stage, evidence, dock** (plus a scrim that is
only displayed behind the phone drawer). A screen supplies `stage`, and optionally `evidencePanel`, `dock` and
telemetry stats. `shell.css` places the regions.

```
CLASSIC (any width)                      WATCHFLOOR, 900px and wider
┌──────────────────────────────┐         ┌────┬───────────────────────┬──────────┐
│ nav: wordmark, tabs, Look    │         │ n  │ ☰ telemetry           │ evidence │
├──────────────────────────────┤         │ a  ├───────────────────────┤ (column) │
│ telemetry                    │         │ v  │ stage well            │          │
├──────────────────────────────┤         │    │    ┌─────────────┐    │          │
│ stage well                   │         │ r  │    │ focal card  │    │          │
│      ┌──────────────┐        │         │ a  │    └─────────────┘    │          │
│      │ focal card   │        │         │ i  ├───────────────────────┴──────────┤
│      └─ evidence (sheet) ─┘  │         │ l  │ dock: progress ···· [Why]|[2nd][Main]
├──────────────────────────────┤         └────┴──────────────────────────────────┘
│ dock: progress [Why]|[2nd][Main]       WATCHFLOOR, 640 to 899px: the same without the evidence
└──────────────────────────────┘         column (evidence is a sheet, as in classic).
 centered column, max 63rem              WATCHFLOOR, under 640px: telemetry / stage / dock; the nav
                                         is a drawer over a scrim.
```

- **Nav:** six groups, same as the vanilla app: Today, Study, Hands-on, Job prep, Review, Guide. Sub-screens (for
  example Terminal, SQL, Labs under Hands-on) are a segmented control (`.sq-seg`) in the card's header bar, not a
  second nav row.
- **Nav in Watchfloor** has one switch, `data-nav="open|closed"` on the shell, toggled by ☰ in the telemetry strip.
  What "open" means is decided in CSS only:

  | Width | Closed | Open |
  |---|---|---|
  | 640px and wider | A 4.5rem icon rail in its own grid column | The same column widens to 12.5rem (icon and label side by side). **The stage reflows beside it.** It stays open until ☰ is pressed again. |
  | Under 640px | Hidden | A drawer from the left edge, over a scrim that dims and blurs the rest of the app. It closes on a tap on the scrim, on `Esc`, or when a screen is chosen. |

  **The nav is never drawn on top of the card undimmed.** `check:layout` opens it in every look, layout and size and
  fails on an overlap.
- **Telemetry strip:** one line, never wraps. Each stat has a priority; priority 2 is hidden when the strip itself is
  under 50rem. Target content once the engine is connected: daily loop as four segments (learn, practice, apply,
  reviews), reviews due, streak, exam countdown ("SY0-801 T-23d", from the exam date). In the slice it shows session
  counts and the label "preview · not recorded".
- **Stage:** a recessed, textured well (5.2) holding one focal card (5.3).
- **Evidence drawer:** the verdict, the right answer in words, why the pick was wrong, the explanation, then the
  item's history and decay. `data-evidence` on the shell is `auto`, `open` or `closed`. `auto` means "shown as a
  column, hidden as a sheet". It opens itself when a question is answered and returns to `auto` on the next item. It
  is the one region that may scroll inside itself. As a sheet it is as wide as the focal card and the card moves to
  the top of the well, so the sheet reads as attached to the card.
- **Dock:** progress, then three slots (5.5). Slots keep their width; an unavailable action is shown disabled, not
  removed.
- **Domain tags** on the card header: `RT` (offsec), `CL` (cloud), `CERT` (sec, net), `OPS` (the rest).
  Mapping is in `data/model.ts`.

Keyboard (ignored while typing in a field or while the look picker is open): `Space` flip, `1`/`2` Again / Got it,
`1`-`9` pick an option, `Enter` answer / next, `H` hint, `E` evidence, `T` next look, `Esc` close the nav.

**Breakpoints.** Only two depend on the window: 640px (rail or drawer) and 900px (evidence column or sheet).
Everything else responds to **its own container**, because a region gets narrower when the rail widens or the
evidence column opens while the window stays the same. Never add a window media query for something that lives
inside a region.

| Container (on) | Query | Effect |
|---|---|---|
| `sq-stage` (`.sq-stage`, type `size`) | 38rem and wider | The card is centered and hugs its content (5.3); under that it fills the well |
| `sq-card` (`.sq-frame`, type `inline-size`) | 27rem and narrower | Priority-2 pills in the header bar are hidden |
| `sq-card` | 44rem and wider | Dense answer options go to two columns |
| `sq-telemetry` | 50rem and narrower | Priority-2 stats are hidden |
| `sq-dock` | 40rem and wider | Progress and actions share one row; under that, progress sits above the actions |

### 5.1 Depth: the same four levels in every look

Nothing on screen is flat, and nothing is deeper than this. A new screen picks levels from this table; it never
invents a shadow.

| Level | What sits there | Surface token | Elevation token | Class |
|---|---|---|---|---|
| 0 | The page | `--sq-bg` + sky or grid | none | `body` |
| 1 | Chrome: nav, telemetry, dock, evidence column | `--sq-surface-1` | `--sq-shadow` | `.sq-panel` |
| well | The stage | `--sq-stage` (darker than the page) | `--sq-stage-shadow` (inset) | `.sq-stage` |
| 2 | The focal card; also the evidence sheet, the look picker, the phone drawer | `--sq-card` | `--sq-elev-3` | `.sq-frame` |
| 3 | Controls on a card: options, rows, tiles, the answer panel, buttons | `--sq-surface-2` | `--sq-elev-1`; hovered or chosen `--sq-elev-2`; pressed: inset `--sq-lo` | `.sq-opt`, `.sq-answer`, `.sq-btn`, `.sq-tile` |
| inset | Small wells inside a control or header: keycaps, pills, code, terminal, segmented controls | `--sq-well` | inset `--sq-lo` | `.sq-key`, `.sq-pill`, `.sq-term`, `.sq-seg` |

Rules:
1. **Never skip a level.** A control (level 3) never sits directly on the stage well; it sits on a card. A card never
   sits on a card.
2. Every raised surface has a lit top edge (`inset 0 1px 0 var(--sq-hi)`, built into the elevation tokens) and a
   1px border. Shadows are black at low alpha; highlights are the look's own text color at 5 to 7%. **Depth never
   adds brightness or glow** (decision 6). The one tinted shadow is under the main button (`--sq-elev-main`, the
   accent at 30%).
3. Radius grows with level size: `--sq-radius-s` keycaps, tags, buttons; `--sq-radius-m` controls on a card;
   `--sq-radius-l` the card and the well; `--sq-radius-pill` pills (round in the glass looks, 2px in Watchfloor).
4. A look may change the *values* (Watchfloor: solid card, quieter highlight, grid instead of dots) but not the
   structure. `check-tokens.mjs` fails a look whose surfaces are out of order or too close to tell apart.

### 5.2 The stage well

`.sq-stage` is a visible surface, not empty space: `--sq-stage` (the inset color, part see-through in the glass
looks, solid in Watchfloor), under three layers, top to bottom:

| Layer | Token | Default | Watchfloor |
|---|---|---|---|
| Vignette | `--sq-stage-vignette` | Clear in the middle, 78% page color at the corners | same |
| Light behind the card | `--sq-stage-glow` | The accent at 7%, an ellipse a little above center | same |
| Texture | `--sq-stage-texture` | Dot matrix: 1px dots of the text color at 11%, 22px apart, centered | Tactical grid: 1px lines at 7%, 24px apart, centered |

Plus `--sq-stage-shadow` (an inset shadow and a hairline) so it reads as recessed. Padding is
`clamp(.25rem, 1.4vw, 1.25rem)`. It carries `data-fit-bounds` (section 6) and `container: sq-stage / size`.
**Nothing but a card (or cards) goes in the well: no text, no controls.**

### 5.3 The focal card (`.sq-frame`, the future `ui/Frame`)

**Content is never stretched across the stage.** The complaint this fixes: one card or question as a giant rectangle
with two lines of text in 70% dead space.

| Size | When | Width | Height |
|---|---|---|---|
| `focal` (default) | One thing to read or answer: card, question, lesson page, interview question, ticket step, PBQ step, summary | `min(100%, var(--sq-card-max))`, and `--sq-card-max` is **50rem** (800px at normal text; allowed range 47.5 to 52.5rem) | Hugs its content, between `min(100%, 23rem)` and 100% of the well; centered both ways |
| `wide` (`data-size="wide"`) | Many things at once: lists, consoles, the Today dashboard | `min(100%, 72rem)` | 100% of the well |
| (small stage) | The well is under 38rem wide (phones, or a narrow window with the rail open) | 100% | 100% |

Anatomy, top to bottom:

1. **Header bar** (`.sq-framehead`): one line, never wraps, 2.7rem tall, a faint top-lit gradient over a tinted
   surface, a hairline and a 1px dark line under it. Left to right:
   - the **domain badge** (`.sq-tag`, filled at 13% of its own color);
   - the **breadcrumb** (`.sq-crumbs.sq-label`): `Track › L2 › Topic`. Only the last crumb is brighter, and only
     the last crumb shortens with an ellipsis;
   - **pills** (`.sq-pill`, inset wells) on the right. A pill is `label <b>value</b>`; `data-tone="ok|warn"` colors
     it and a glyph says the same thing; `data-priority="2"` pills drop out on a narrow card. In Study: the session
     run (`▲ run 3`, unaided right answers in a row; green from 2) and the position (`card 3/12`, or
     `↺ 2nd try 13/14` in the warning color).
   - **Honest labels (rule 7):** no pill shows mastery, a streak or decay that isn't real. Until the engine is
     connected the run pill is the session's own count and its tooltip says "Not recorded". Phase 2 adds the saved
     state as one more pill in the same place (`DecayBadge`: `box 3 · due in 4d`, `fading`, `new`).
   - Sub-screens put a `.sq-seg` here instead of the breadcrumb.
2. **Body** (`.sq-fit`, or the list / console / paged body modes). Padding `clamp(.85rem, 3.4cqi, 1.75rem)`. It has
   two parts, in this order:
   - the **prompt zone** (`.sq-zone`): a kicker (`.sq-label.sq-kicker`: the word plus a hairline that fades out,
     for example `QUESTION ────`, `RECALL`, `PROMPT`, `DEBRIEF`), then the text in the display font
     (`.sq-front` 1.35em for a card front or a title, `.sq-question` 1.04em for a question);
   - the **answer area**: the answer panel (`.sq-answer`: level 3, a 3px rule in the second accent down its left
     edge, a `.sq-label` saying what it is, body text at line-height 1.5) or the option cards (5.4). An answer that
     isn't shown yet is the same panel with `data-state="hidden"`: dashed outline, no fill, no rule, one line saying
     what to do.
3. **Composition rule** (`.sq-ask`): when the body is taller than its content, **the prompt is centered in the free
   space above and the answer area sits at the bottom edge**, nearest the dock and the thumb. Content is never left
   floating in the middle of a tall card with dead bands above and below. (A flashcard's back, where the answer is
   the content, is centered as a block.)
4. Corner brackets (`::before`, `::after`) show in the matte family only (`--sq-bracket-on`).

Type in the body follows the card's width and the well's height:
`clamp(1rem, min(.72rem + 1.3cqi, 5cqb), 1.3rem)`, times the fit ladder's factor.

### 5.4 Controls on a card

**Option card** (`.sq-opt`; also the recipe for any selectable row: journal entries, labs, skills, interview
questions). Three columns: keycap, text, status mark. Minimum height 2.9em.

| State | Border | Fill | Left edge bar | Keycap (`.sq-key`) | Mark (`.sq-mark`) | Other |
|---|---|---|---|---|---|---|
| idle | `line-strong` | `surface-2` | none | the number, on a well, 3px bottom edge like a key | empty ring | `elev-1` |
| hover | accent | | | | | lifts 1px, `elev-2` |
| pressed | | | | | | drops 1px, inset shadow |
| picked | accent | `accent-soft` | 3px accent | filled accent | `●` on accent | `elev-2` |
| right | ok | `ok-soft` | 3px ok | ok outline | `✓` on an ok disc | one spring settle |
| wrong | bad | `bad-soft` | 3px bad | bad outline | `✕` on a bad disc | |
| ruled out by a hint | dashed | | | | `–` in a dashed ring | 50% opacity, text struck through |
| the rest, after answering | | | | | empty ring | 50% opacity, no shadow |

The keycap **always keeps its number** (it is the keyboard hint); the state goes in the mark at the other end. Every
state is a shape and a color (rule 5), and a `sr-only` phrase says it for a screen reader. The glyph on a status
disc is the inset color; `check-tokens` holds it to 7:1 on ok and warn, 5:1 on bad.

**Buttons** (`.sq-btn`) have three weights, and a screen shows **exactly one main button**:

| Weight | Look | Use |
|---|---|---|
| main (`data-kind="primary"`) | Filled accent, 700 weight, lit top edge, darker bottom edge, soft accent shadow (`--sq-elev-main`) | The one next step |
| plain | `surface-2`, strong outline, `elev-1` | The alternative (Hint, Again, Back) |
| quiet (`data-kind="quiet"`) | No fill or outline until hovered; `accent-soft` while pressed-in (`aria-pressed`) | Look things up, close, toggle |

`<kbd>` is drawn as a small keycap inside the button.

### 5.5 The dock

`[progress] ······ [Why] | [secondary] [main]`

- **Progress** (`.sq-progress`): a count in mono (`03/12`, current number bright), then **one segment per item**
  (`.sq-segs`), filling the width. A segment's shape carries its state as well as its color:

  | State | Shape | Color |
  |---|---|---|
  | to do | a low 3px line | faint |
  | now | full height, hollow, 2px outline | accent |
  | right | full height, solid | ok |
  | right with a hint | full height, bottom half filled | warn |
  | missed | under half height, solid | bad |

- **Actions** (`.sq-actions`): Why (quiet) sits apart from the two slots behind a hairline: it looks something up,
  the slots act on the card. Widths when the dock is 40rem or wider: `auto | 9.5rem | 12.5rem`; under that the main
  slot is 1.25 times the secondary. The main button's position never changes during a session (`check:layout`).

### 5.6 How the remaining screens use this

Build each of these from the pieces above. If a screen seems to need a new surface, shadow or state color, it
doesn't: pick from 5.1 and 5.4.

| Screen | Card | Inside the card |
|---|---|---|
| **Today (dashboard)** | One `wide` card. Header: `Today › Mon 16 Nov`, pills for streak and exam countdown. | A tile grid: `grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr))`, gap .6em. Each tile is level 3 (`surface-2`, `elev-1`, `radius-m`, padding .75em): a `.sq-label` kicker, then one number in mono 1.5em or one short list. The four-step loop is one tile spanning the full row, drawn with the dock's segment shapes. **Only the "Next up" tile has an accent left edge bar**, and the dock's main button is "Next up". No tile is wider than 28rem; tiles drop out by priority on small screens (section 6). |
| **Labs** | One `wide` card, list body. Header: `.sq-seg` for Terminal / SQL / Labs. | Rows use the option-card recipe: a state mark instead of the keycap (`○` not started, `◐` started, `✓` done), the lab name, a pill at the end (track tag or "needs WSL"). The selected row uses the picked state. Detail (install line, run line, completion code, report import) goes in the evidence column in wide Watchfloor and in the sheet elsewhere. Commands are always in a `.sq-term` well. |
| **Mistake journal (Review)** | One `wide` card, list body. Header: `.sq-seg` filters (Due, Fading, Open, Cleared) and a count pill. | Rows use the option-card recipe: mark `✕` open, `◐` retry due, `✓` cleared; the question's first line; a `DecayBadge` pill at the end. The dock's main button is "Retry" for the selected row. **A retry opens as a `focal` card, identical to Study.** `MasteryBar` is a full-width tile above the list, drawn with the dock's segment shapes and a legend. |
| **Job prep** | A question or ticket step is a `focal` card: prompt zone, then the answer panel (your notes, or the model answer, hidden-dashed until revealed). The bank and the ticket list are a `wide` card with rows. | The self-rating (0 to 3) uses option cards with keycaps `0`-`3`. The job-practice percentages are tiles, as on Today. |
| Lessons | `focal`, paged. Header pills: the section stepper (`3/8`). | Kicker = the section name (`WHY`, `IDEA`, `EXAMPLE` ...). "Spot it" answers use the hidden answer panel. |
| Terminal, SQL | `wide`, console body. | Task text in a prompt zone (max three lines), output in a `.sq-term` well that scrolls inside itself, the input line fixed under it. |
| Exams, PBQs, acronyms | `focal` per question; the report is a `wide` card of tiles. | Same option cards. A timer is a header pill (`warn` tone in the last minute, with a glyph). |
| Guide, backup | `focal`, paged. | Destructive actions are plain buttons that open `Confirm`; they are never the main button. |

## 6. Zero-scroll: what each kind of content does when it is too long

| Content | Rule |
|---|---|
| Flashcard, question | The fit ladder (`study/fit.ts`): comfortable, compact (87%), dense (76%, tighter padding, `.sq-secondary` parts and zone kickers hidden, no minimum option height, options in two columns on wide cards), then internal scroll of the body as the last resort. A focal card first grows to the height of the well; the ladder only starts when it still doesn't fit. Measured: internal scroll is needed on 0% of steps at 390x844, 768x800, 1366x768 and 1280x600, and 1.7% at 360x640 (all with the largest text). |
| Lesson | Paged, never scrolled: one section per page (why, idea, seen, watch it, example, mistakes, spot, say, prevent, detect). Next / Back are the dock's primary / secondary. The frame header shows the section stepper. |
| Animated scene | Sits in the stage body at the frame's size (SVG scales). Back / Play / Next map to the dock. The caption is a fixed-height strip under the picture. |
| Terminal, SQL console | The frame body is a two-row grid: output (scrolls inside itself, pinned to the bottom) and the input line (fixed). The task text is in the frame header area above, max three lines, the rest in the evidence drawer. |
| Lists (tracks, skills, journal, labs, exams, resources) | A `wide` card. The list region scrolls inside the card; filters stay fixed in the card's header bar; the dock holds the action for the selected row. On wide Watchfloor, the selected row's detail goes in the evidence column (master and detail). |
| Long explanations | Evidence drawer (it scrolls inside itself). |
| Today | A fixed dashboard in a `wide` card, no scrolling: the four-step loop with "Next up" as the dock's primary, 14-day strip, due counts, one suggested lab, as tiles (section 5.6). Lower-priority tiles drop out by priority on small screens instead of scrolling. |

The ladder's policy function, `nextDensity()` in `fit.ts`, is marked for Alei to tune (how soon text shrinks versus
how steady it is from card to card).

**What the ladder measures against.** The body's own box is no use as the reference once a card hugs its content
(shrinking the text shrinks the box). `useFit` watches the nearest ancestor marked `data-fit-bounds`, which
`AppShell` puts on the stage well: an element whose size comes from the shell grid and never from the content. A
resize of that element restarts the ladder; a resize of the content only re-measures. Any new fitted body must sit
inside an element with `data-fit-bounds`.

## 7. Components

Built in the slice (copy their patterns):

| Component | File | Notes |
|---|---|---|
| `ThemeProvider`, `useTheme` | `theme/ThemeProvider.tsx` | Four independent prefs (look, layout, motion, text size) applied as attributes on `<html>`. Stored under `skillquest-web:prefs`. |
| `ThemeSwitcher` | `theme/ThemeSwitcher.tsx` | Native `popover`. Live tiles, layout / text size / motion, terminal preview. |
| `AppShell` | `shell/AppShell.tsx` | Regions, nav (rail, widened rail, drawer + scrim), telemetry, sky, icon set (24px stroke icons as path data). |
| `StudyStage`, `Rich` | `study/StudyStage.tsx` | The focal card: `Head` (badge, breadcrumb, pills), fitted `Body` (prompt zone + answer panel or option cards), `Summary` (tiles). |
| `Dock` | `study/Dock.tsx` | `Progress` (count + segments) and three slots. |
| `Evidence` | `study/Evidence.tsx` | Verdict banner, then ruled notes: right answer, why-wrong, explanation; item facts. |
| `useSession` | `study/useSession.ts` | Reducer for one session. In memory only. |
| `useFit` | `study/fit.ts` | The fit ladder. |

Classes to reuse as they are (all in `styles/shell.css`): `.sq-stage`, `.sq-frame` (+ `data-size="wide"`),
`.sq-framehead`, `.sq-tag`, `.sq-crumbs`, `.sq-pill`, `.sq-fit`, `.sq-zone`, `.sq-kicker`, `.sq-ask`, `.sq-front`,
`.sq-question`, `.sq-answer`, `.sq-opts`, `.sq-opt`, `.sq-key`, `.sq-mark`, `.sq-tally`, `.sq-progress`, `.sq-segs`,
`.sq-verdict`, `.sq-note`, `.sq-facts`, `.sq-btn`, `.sq-seg`, `.sq-term`, `.sq-label`.

To build (generalize the slice's pieces into `ui/` first: `Frame`, `FrameHead`, `Pill`, `Zone`, `AnswerPanel`,
`OptionCard` / `Row`, `Tile`, `DockSlots`, `Progress`, `Seg`, `Stat`):

| Component | Purpose |
|---|---|
| `Frame` | `.sq-frame` with a size (`focal`, `wide`), header slots (badge, breadcrumb or sub-tabs, pills) and a body mode: `fit`, `list`, `console`, `paged` |
| `Row`, `Tile` | A selectable list row (the option-card recipe, section 5.4) and a dashboard tile (section 5.6) |
| `LoopChecklist` | Today's four steps with state glyphs and "Next up" |
| `DayStrip` | Last 14 days: full, partial, empty (shape + color) |
| `MasteryBar` | Four counts: Retained, Fading, Learning, New, as a segmented bar with a legend |
| `SkillRow`, `TrackCard` | Practice score, status (Strong / Strong once / Fading / New), lock state with the real distance to unlock |
| `LessonPager` | Paged lesson sections, with the scene and the "Try it for real" lab link |
| `Scene` | Renders a `scenes.js` scene: `sceneState(scene, n)` gives each step's full picture; never autoplays; prediction pauses |
| `Console` | Terminal and SQL: output log, input line, model answer, result table |
| `JournalList`, `JournalEntry` | Open and cleared mistakes; retry is due the day after; cleared after right answers on two different days |
| `DecayBadge` | Box and next-due for a card; "fading in N days" for a quiz question (30-day rule) |
| `LabCard`, `EvidenceImport` | Install command, run line, completion code entry; pasted `SQR2` report import with per-field refusal reasons |
| `ExamRunner`, `ExamReport` | Timed set, per-domain result, share of the real exam's weight covered, unmeasured domains listed (never 0%) |
| `PbqStation`, `AcronymRound` | From `pbq.js` and `acronyms.js` |
| `BackupPanel` | Download, restore, merge, undo last, sync file |
| `Toast`, `Confirm` | Status region and a `<dialog>` |

Micro-interactions (all off in Calm): hover on an option, row or tile = 1px up and the next elevation, 120 ms; press = 1px down
and an inset shadow, 120 ms; content change = 6px rise, 200 ms; a right answer or the current progress segment = one
small spring settle, 280 ms; the nav rail widening = the grid column animates, 280 ms; the drawer = slides in,
280 ms, scrim fades, 200 ms; look change = 200 ms color cross-fade.
Nothing loops except the sky's slow drift.

## 8. Workflows to build

Each one lists the vanilla source of truth. Behavior must match it; the README's sections "Honest mastery", "Daily
learning loop", "Streak" and "Progress safety" are the written rules.

1. **Daily spaced-repetition queue (Today).** Source: `dailyPlan`, `S.plan`, day flags `p0`-`p2`, `practice`,
   `learn`, `apply`, `rev` in `app.js`; `learning.js`. Learn 3 lessons, practice 4 typed exercises per skill, apply
   one ticket or interview rep, reviews. Max 10 new flashcards a day. While an exam date is set, the Security+ session
   leads. Reviews count as handled at nothing due, or 20 done.
2. **Active flashcard and question view (Study).** Built. To add: real scheduling through the engine (`rateCard`,
   `BOX_DAYS = [0,1,3,7,14,30]`), generated questions (`GEN`), typed answers, XP, "practice only" for cards not yet
   due, PowerShell line toggle, and the drawer's history and decay.
3. **Mistake journal and mastery decay (Review).** Source: `journal.js`, `quizStatus`, `skillStatus`. Lists: due
   retries, fading quiz questions, open and cleared mistakes; the four counts per track level; Strong needs 85+ and
   two different days.
4. **Hands-on (Terminal, SQL, Labs).** Terminal and SQL are in-app drills checked by patterns and by `sqleval.js`
   (grading by result). **Labs run in WSL through `sq-lab`, not in the browser**: the app shows the install and run
   commands, takes the completion code, and imports pilot reports (`pilot.js` validation is reused verbatim).
5. **Certification and path mastery.** Source: `PATH` in `app.js`, `exam.js` (`CERTS`: SY0-801, SY0-701, N10-009;
   `OBJECTIVES`), `pbq.js`, `acronyms.js`, `messer.js`. Skills map with locked stages (cloud opens at Security and
   Networking Level 1 averaging 70%; offsec at Security, Networking, Linux and Code), read-only sample lessons while
   locked, exams as "partial practice".
6. **Job prep and Guide.** Interview bank (`IV`), tickets (`SCEN`), job practice, free resources, how to use, backup.
   `src/private.js` (git-ignored job list) is included only when present, as in `build.js`.

## 9. Data adapters

| Tier | Legacy files | How it is loaded | Status |
|---|---|---|---|
| 1 pure data | `content.js`, `lessons/*.js` | Raw text, run once in a sloppy-mode function, named globals returned (`legacy/loadLegacy.ts`) | Built |
| 1 pure data | `acronyms.js`, `labs.js` (the `LABS` list), `exam.js` (`CERTS`, `OBJECTIVES`), `messer.js`, `links.js`, `scenes.js` (scene data and `sceneState`) | Same; add the file to the list and its names to `NAMES` and `LegacyGlobals` | To do |
| 2 generators | `generators.js`, `sqleval.js`, `pbq.js` builders | Same function body. They need `shuffle`, `esc` and `tableHTML`, which are now in `engine.js`: load it in the same body | To do |
| 3 engine | `engine.js` (cut out of `app.js`), with `learning.js`, `journal.js`, `pilot.js`: scheduling, mastery, daily plan, streak, merge, backup cleaning, report validation, answer checkers | See below | **Cut done (steps 1 and 2). Adapter to build (steps 3 and 4).** |

Facts the adapter must respect:
- Flashcard `[track, level, front, back, topic?]`; quiz `[track, level, question, options, answerIndex, explanation,
  whyPerOption?]`. Quiz options are in file order (the right one is often first): shuffle before showing.
- Ids are array positions: `'c' + i`, `'q' + i`. The arrays are append-only for that reason.
- Lesson keys look like `quiz:sec:CIA triad`; fields `why, idea, example, mistakes, say`, optional `seen`,
  `spot {q, a}`, `prevent`, `detect`.
- `new Function` is used on purpose: the files were written for sloppy mode, and an ES module would make them
  strict. The string is this repo's own files, fixed at build time. Never add run-time input to it.

### The engine step (tier 3)

**Steps 1 and 2 are done (2026-11-16, approved by Alei).** `src/engine.js` holds the pure engine, moved out of
`app.js` by cut and paste only. Proof: the built script has exactly the lines it had before, plus two comments;
all of the root `npm test` passes; and a new check, `tests/feature-engine.js`, loads the engine with no page at all.

What is in `engine.js` (544 lines; nothing in it names `document`, `localStorage`, `window` or `navigator`):

| Area | Names |
|---|---|
| Shape of progress | `DEFAULT`, `QUIZ_FADE`, `hasProgress`, `migrateTerm`, `migrateQuiz` |
| Dates and small helpers | `dayStr`, `addDays`, `dayNum`, `dateNum`, `examDays`, `shuffle`, `track`, `esc`, `rankOf`, `hashStr` |
| XP | `addXP` |
| Flashcards | `cardId`, `cardDue`, `cardStatus`, `NEW_PER_DAY`, `newToday`, `rateCard` |
| Questions and mastery | `quizId`, `QUIZ_DAYS`, `provenTwice`, `quizRight`, `quizStatus`, `fadingQuiz`, `levelStats`, `STATUS`, `mastery`, `levelFor` |
| Daily loop | `PATH`, `isGated`, `trackOpen`, `unlockText`, `pathSkills`, `trackL1Avg`, `dailyPlan`, `applyRep`, `lessonNeeded`, `todaySteps`, `syncPlanFlags`, `afterStep`, `finishMission`, `completeMission` |
| Streak and reviews | `REVIEW_CAP`, `STEP_KEYS`, `isFullDay`, `dueReviewCount`, `reviewsOk`, `checkReviews`, `noteReview`, `checkFullDay`, `recountStreak`, `backupDue` |
| Two devices | `stableStr`, `tieLow`, `mergeProgress` |
| Imported backups | `sanitizeBackup`, `cleanMap`, `cleanEntry`, `safeHTML`, `EV_REJECTED`, `evNote` and their small helpers |
| Answer checkers | `norm`, `termNorm`, `termSlip`, `sqlNorm`, `tableHTML` |

Still in `app.js` on purpose (they touch the page or the browser's storage): `KEY`, `S` and `load` / `save`, the
undo copy (`snapshot`, `replaceProgress`, `undoLast`), `toast`, `header`, `askConfirm`, every view. `skillScore`,
`skillStatus`, `allSkills`, `skillById`, `lessonFor` are in `learning.js`; `addMistake`, `journal`, `isDue` in
`journal.js`; `mergePilot`, `cleanEvidence`, `validateReport` in `pilot.js`. All three load before the engine.

Rules for `engine.js` from now on:
- Its first line is the `/* ===================== STATE` marker and `build.js` places it directly before `app.js`.
  About thirty checks split the built script on that marker. `tests/feature-engine.js` fails if either changes.
- It never touches the page. The same check fails if it starts to.
- It is still part of the daily driver: decision 1 applies. Changing its behavior needs Alei's say-so.

**Steps 3 and 4 are the adapter, to build in Phase 2:**

3. In `web/src/engine/`, load the files in `build.js` `ORDER` up to and including `engine.js` (never `app.js`;
   `private.js` only when it is present, as in `build.js`) in one function body, after a small fixed prelude that supplies the five names
   the engine expects from the page:
   `var S, saveBlocked = false; function save(){…} function toast(msg){…} function header(){}`.
   `tests/feature-engine.js` is the working example of exactly this, in 10 lines. Expose a typed facade:
   `rateCard`, `cardDue`, `cardStatus`, `quizRight`, `quizStatus`, `skillScore`, `skillStatus`, `dailyPlan`,
   `todaySteps`, `isFullDay`, `recountStreak`, `addMistake`, `mergeProgress`, `sanitizeBackup`, `addXP`, plus
   `getState()` / `setState()`. If a file in that list turns out to touch the page while loading, stop and report
   it; do not edit it.
4. React holds the state in one store (`useSyncExternalStore`) that wraps `S`. `save()` writes to
   `skillquest-web-v1` (never `skillquest-v1`) and tells the store to notify. `header()` also notifies. `toast()`
   feeds the `Toast` component. Corrupt-save handling, the undo copy and failed-save warnings follow the README's
   "Progress safety" section (that code stayed in `app.js` and is rewritten for React, with the same rules and the
   same messages).

## 10. Testing and definition of done

A screen is done when:
- `npm run build` passes (types, tokens, bundle) and the root `npm test` still passes.
- `npm run check:layout` passes with the screen added to its walk (extend `WALK` in `check-layout.mjs`: open the
  screen, press through it, assert the same rules).
- It was looked at, not just measured: screenshots in Watchfloor and one glass look, at 390x844, 768x800 (with the
  nav open) and 1366x768.
- It follows section 5: content is in a card in the well (focal, 50rem at most, or wide), nothing sits directly on
  the well, every surface is one of the four levels, there is exactly one main button, and no content floats in the
  middle of dead space.
- Every state has a glyph as well as a color, every control is reachable by keyboard, focus is visible.
- No hex colors or layout branches were added to components.

## 11. Build checklist for the execution model

Work top to bottom. One phase per pull request. Do not start a phase whose prerequisite needs Alei's approval.

**Phase 1: shared pieces (no approval needed)**
- [ ] Extract `Frame` (sizes `focal` and `wide`), `FrameHead`, `Pill`, `Zone`, `AnswerPanel`, `OptionCard` / `Row`,
      `Tile`, `DockSlots`, `Progress`, `Seg`, `Stat` from the slice into `web/src/ui/`; the Study screen must look
      and behave exactly the same after (run `check:layout`, compare screenshots).
- [ ] Add a tiny router: screen id + sub-screen id in React state and in `location.hash`; a top tab returns to the
      sub-tab last used (vanilla behavior).
- [ ] Add `Toast` and `Confirm`.
- [ ] Extend tier 1 loading to `acronyms.js`, `labs.js`, `exam.js`, `messer.js`, `links.js`, `scenes.js`, with types.

**Phase 2: engine adapter (approved; the cut is done)**
- [x] Steps 1 and 2 of "The engine step": `src/engine.js`, guarded by `npm test` and `tests/feature-engine.js`.
- [ ] Steps 3 and 4: the loader, the typed facade and the store in `web/src/engine/`.
- [ ] Replace `useSession`'s in-memory results with engine calls; fill the drawer's History and Decay rows; add the
      saved-state pill (`DecayBadge`) to the card's header bar; the telemetry strip drops "preview · not recorded".

**Phase 3: Study and Review**
- [ ] Tracks and Skills lists (master and detail), `MasteryBar`, lock states.
- [ ] `LessonPager` and `Scene` (six scenes; keep "never autoplays" and the prediction pauses).
- [ ] Generated questions and typed answers in the Study stage.
- [ ] Review: due retries, fading questions, journal, progress.

**Phase 4: Today**
- [ ] `LoopChecklist`, `DayStrip`, exam date and countdown, suggested lab, Security+ session; telemetry strip shows
      the real loop, due count, streak and countdown.

**Phase 5: Hands-on and Job prep**
- [ ] `Console` for Terminal (single tasks and multi-step chains) and SQL (result grading, reason and own result on
      a miss).
- [ ] Labs: list, install and run lines, completion codes, pilot evidence import and the unresolved-conflict choice.
- [ ] Exams, PBQs, acronyms; interview, tickets, job practice.

**Phase 6: Guide, backup, polish**
- [ ] Backup, restore, merge, undo, sync file (File System Access API, Chrome and Edge only).
- [ ] Optional sky extras from section 4; sound.
- [ ] Parity review against the vanilla app's 15 screens, then ask Alei whether to switch the installed app.

## 12. Things that went wrong while building the slice (don't repeat them)

1. **A Tailwind display utility on a region root beats the shell's hide rule.** `grid` on the evidence `<aside>` kept
   it visible forever (the utilities layer wins over the components layer). Put layout utilities on an inner wrapper;
   leave region roots to `shell.css`.
2. **A child's layout effect runs before its parent's.** The fit measurement ran before `ThemeProvider` applied the
   new text size, so "Larger" text was measured at the old size and clipped. `useFit` now also watches the content's
   own size.
3. **Width-only fluid type overflows short, wide windows.** Type now also respects the frame's height (`cqb`), which
   needs `container-type: size`. That is only safe on an element whose size comes from the grid, not its content.
4. **Two rules of equal specificity, wrong order.** `.sq-menubtn { display: none }` lost to `.sq-btn`. Shell rules
   that hide or show a control use two classes.
5. **A long command pushed a card sideways on a 360px phone**, and only in some sessions, because the walk picks
   cards at random. Grid children need `minmax(0, 1fr)` and rich text needs `overflow-wrap: anywhere`. Run
   `check:layout` more than once before calling a screen done.
6. **Metrics passed while the screen looked wrong.** The layout check was green while the evidence sheet never
   hid (1), the menu button showed on wide screens (4) and the track picker was cut off on phones. Screenshots found
   all three. The check was tightened each time, and screenshots are part of "done".

7. **A card that hugs its content broke the fit ladder's reference.** Shrinking the text made the card shorter, which
   looked like "the box changed size", which restarted the ladder: an endless loop. The ladder now measures against
   the stage well (`data-fit-bounds`), whose size never depends on content.
8. **Window media queries lied once the nav rail could widen.** At 768px with the rail open, the telemetry strip cut
   off the track picker and the dock squeezed the progress bar to nothing, because both asked how wide the *window*
   was. Regions now use container queries (section 5, Breakpoints). `check:layout` looks for clipped children.
9. **`minmax(0, 1fr)` on a row that holds text hides overflow from the fit ladder.** The row shrinks, the text spills
   out of the top (which is not scrollable overflow), and the measurement says "fits". The prompt row is `1fr`.
10. **A richer card costs height.** The first version of the new card needed the last-resort scroll on 12% of steps
    at 360x640 (the old slice: 2%). The dense steps now drop the framing (kickers, minimum option height, some
    padding), which brought it to 1.7%. When adding anything to a card, run `node scripts/check-layout.mjs 360`
    and compare the percentage.
11. **`background: currentColor` uses the element's own `color`.** A status disc that set its glyph color and asked
    for a `currentColor` fill became invisible. Tones are passed down as a custom property (`--tone`).

## 13. Open questions for Alei

1. ~~Approve the engine step in section 9~~ Approved and done, 2026-11-16 (decision 11).
2. `nextDensity()` in `web/src/study/fit.ts`: keep the default or tune it.
3. ~~Which look should open first on a fresh device?~~ Watchfloor (decision 12).
4. The evidence sheet in the classic layout still covers the lower options of an answered question (the right answer
   is restated in the sheet for that reason). Keep, or give classic a side column on wide screens?
