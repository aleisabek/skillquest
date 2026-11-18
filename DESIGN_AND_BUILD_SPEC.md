# SkillQuest React rebuild: design and build spec

Written 2026-11-16 on branch `redesign-fable-5-2`. Audience: the model (or person) that builds the remaining screens.
Revised the same day: composition, depth and card framing (section 5, all of it), and the engine cut (section 9).
Revised again the same day: the motion system (section 14, new), when the evidence drawer shows (section 5), and the
recall card's mode badge and anchor strip (section 5.3). **Phase 2 copies motion from section 14; it does not invent any.**
Revised again the same day: the engine adapter and the store are in (Phase 2 done: Study records progress under
`skillquest-web-v1`), the Hands-on labs screen is built, and the evidence is a column from 900px in Classic too.
Revised 2026-11-17: every screen is real. Guide (all lessons, paged, with the six scenes), then Today, Review and Job
prep; the motion samples are gone (section 14.5). The app opens on Today, as the vanilla app does.
Revised again 2026-11-17: nothing says "not connected in this preview" any more. The drills are in (`drill/`): Today's
Practice (one mixed set) and Apply (a ticket or an interview rep), the Terminal and SQL consoles on Hands-on, and
practice exams, PBQ rounds, interview reps and tickets on Job prep. Today's tiles give way by priority instead of
scrolling (`useDashFit`), and `check:layout` now fails if they scroll and walks every kind of drill.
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
      legacy/loadLegacy.ts    the ONLY file that touches ../src scripts: content, generators and the engine, loaded verbatim
      data/model.ts           typed model + adapters (Html brand, Track, Flashcard, Question)
      engine/engine.ts        the typed facade over the engine, and the saved facts about one item (cardFacts, quizFacts)
      state/                  store.ts (the saved progress: load, save, toast, useProgress; key `skillquest-web-v1`),
                              record.ts (how a Study answer is recorded, and the session queue: buildQueue)
      theme/                  themes.ts (registry), ThemeProvider.tsx (engine), ThemeSwitcher.tsx (picker)
      shell/                  AppShell.tsx (five regions, nav as rail or drawer + scrim, telemetry, sky, icons), Toast.tsx
      study/                  StudyStage.tsx, Dock.tsx, Evidence.tsx, evidenceMode.ts, useSession.ts, fit.ts
      handson/                labs.ts (the labs as data, and useLabs: hints, the completion code, verification),
                              HandsOn.tsx (the workbench: list, bench, dock)
      guide/                  lessons.ts (useGuide: the paged lesson, recall, what is recorded), Guide.tsx, Scene.tsx
      today/                  loop.ts (useToday: the daily loop, streak strip, reviews, countdown, weakest tracks), Today.tsx
      review/                 journal.ts (useReview: journal, fading questions, the four counts, a retry), Review.tsx
      jobprep/                goals.ts (useJobPrep: path goals, the SY0-801 domains), JobPrep.tsx
      drill/                  drills.ts (useDrills: every run you DO: a mixed set, a Terminal or SQL set, a ticket,
                              interview reps, a practice exam, a PBQ round, each recorded as the vanilla handler does),
                              Drill.tsx (the run's card and dock), Menus.tsx (the console menus, Job prep's Practice list)
      motion/                 motion.ts (press, flip, ambient), hooks.ts (useEnter, useFlip, useGlide, useAmbient),
                              primitives.tsx (TermLines, VerifyBadge, Dial, FlowLink)
      styles/                 index.css (Tailwind + token mapping), tokens.css, themes.css, shell.css, motion.css
```

Screens are folders beside `study/`: a state file (a hook, no markup) and a view file. **On Windows the two names must
differ by more than case** (`Today.tsx` and `today.ts` are the same file to the resolver), which is why the state files
are `loop.ts`, `journal.ts`, `goals.ts`, `labs.ts`, `lessons.ts`. Shared pieces go in `ui/`, the engine adapter in `engine/`.

| Command (run in `web/`) | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | `tsc --noEmit`, then `check-tokens`, then Vite. Output: `web/dist/index.html` (one file, about 1.6 MB, everything inlined: open it by double-clicking it, no server needed) |
| `npm run check:layout` | Opens the built file in headless Chrome or Edge and walks whole sessions: 7 looks x 2 layouts x 2 text sizes x 5 screen sizes (about 5,200 study steps, about 4 minutes). It also opens the nav in every combination; walks Today (the loop, the 14-day strip, an exam date saved and removed, Next up leaving the screen or starting a drill; the tiles must never scroll inside the card), Review (four filters, a row's detail, one retry answered and found in the journal, counted as a review) and Job prep (every goal opened, with its dial; the exam's five domains; no goal labelled readiness); and the Hands-on screen for real: in every look and layout one lab is opened, hinted, refused a wrong completion code and passed with the right one (UNVERIFIED, VERIFYING, VERIFIED, and the pass found in the saved progress), so each of the 14 labs is verified once per screen size. In every look and layout it also presses through every kind of drill: Today's Apply rep (which must tick the step), a Terminal set (a wrong command answered, the shown answer typed in), an SQL set (a wrong query whose result holds markup, which must stay text), a practice exam (nothing marked right or wrong before submitting, a blank question asks first, the result saved), a PBQ round (the day's PBQ flag saved), an interview rep rated and a ticket closed (both saved). Every size starts from the same small save in the check's own browser profile: one lesson read long ago, one mistake from an earlier day (its retry is due) and one fading question. Every step is measured at rest; section 14.7 lists the motion rules it holds. It reports study steps apart from the other screens' steps, so the last-resort percentage stays comparable (1.7% at 360x640, unchanged by the anchor strip). |
| `node scripts/check-layout.mjs 360` | The same for one size only (any part of the size's name). **Run sizes one at a time** (360, 390, 768, 1280, 1366): all five in one run outlasts a 10-minute tool timeout, and a killed run can leave headless browsers behind. Every drill's quiet dock slot must stay ✕ End: the check fails if a terminal task cannot be left |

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

Global: `--sq-font-body` (Inter), `--sq-font-mono` (JetBrains Mono), `--sq-ts` (1, 1.15, 1.3), and the motion
tokens (durations, staggers, curves, distances), which are listed in section 14.2. Ambient: `--sq-scan-display`
(`none`; `block` in Watchfloor), `--sq-scan`, `--sq-scan-edge`.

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
screens, the decoding title effect, the red tint during an offline PBQ station, sound. Idle pausing is done, and
done differently: the sky is paused unless something just happened (section 14.6).

## 5. Layouts, composition and the shell

`AppShell` always renders five regions in this order: **nav, telemetry, stage, evidence, dock** (plus a scrim that is
only displayed behind the phone drawer). A screen supplies `stage`, and optionally `evidencePanel`, `dock` and
telemetry stats. `shell.css` places the regions.

```
CLASSIC (under 900px)                    WATCHFLOOR, 900px and wider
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
 CLASSIC, 900px and wider: the evidence is a column too, inside the centered column, beside the stage
 ("stage evidence" on one grid row; nav, telemetry and dock keep the full width). It never covers the card.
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
  reviews), reviews due, streak, exam countdown ("SY0-801 T-23d", from the exam date). Today it shows the session's
  counts, then what is saved (reviews due and XP, from the engine); the loop, the streak and the countdown arrive with
  the Today screen. A save that did not reach storage leads the strip ("Save ⚠ not saved") until it is fixed.
- **Stage:** a recessed, textured well (5.2) holding one focal card (5.3).
- **Evidence drawer:** the verdict, the right answer in words, why the pick was wrong, the explanation, then the
  item's history and decay. It is the one region that may scroll inside itself. As a sheet it is as wide as the
  focal card and the card moves to the top of the well, so the sheet reads as attached to the card.

  **It is closed until there is something to show.** An untouched item has the whole stage and its card sits in
  the middle of it. `data-evidence` on the shell is `closed`, `auto` or `open`, and one pure function decides which,
  `evidenceMode()` in `study/evidenceMode.ts`:

  | The learner has... | Mode | 900px and wider, both layouts (column) | Under 900px (sheet) |
  |---|---|---|---|
  | done nothing yet; or the session summary is showing | `closed` | hidden | hidden |
  | pressed Hint, or flipped a recall card | `auto` | **shown** | hidden (a sheet would cover the card) |
  | answered a question | `open` | shown | shown |
  | pressed Why (`E`) or the drawer's ✕ | their choice | as chosen | as chosen |

  Why and ✕ are a "pin". A pin lasts for the item and state it was made in: the next item starts closed again, and
  a new verdict always opens the drawer even if it was closed a moment before. When the column appears or goes, the
  card glides to its new place (`useFlip`, section 14) and the dock does not move. A new screen with a detail panel
  (Labs, the journal) calls the same function with its own facts; it does not write a second rule.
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
   1px border. Shadows are black at low alpha; highlights are the look's own text color at 5 to 7% (`--sq-hi-mix`, a
   look sets only the mix; the main button's edge is `--sq-hi-main`). **Depth never
   adds brightness or glow** (decision 6). The one tinted shadow is under the main button (`--sq-elev-main`, the
   accent at 30%).
3. Radius grows with level size. Where one surface sits inside another at a shared corner, the inner radius is the
   outer radius minus the inset, never below 0 (the frame header, a glide pill in a segmented control); a ring drawn
   outside a control adds its offset instead (the answer ring). By size: `--sq-radius-s` keycaps, tags, buttons; `--sq-radius-m` controls on a card;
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
   - the **mode badge** (`.sq-mode`, an inset well), on any card you answer: how you answer it, as an icon and a
     word. `data-mode="recall"` = stacked cards, dashed outline, second accent (it echoes the dashed hidden-answer
     panel). `data-mode="choice"` = an option list, solid outline, first accent. On a narrow card (27rem and under)
     the word goes and the icon stays; `role="img"` and an `aria-label` say it in full. Add a mode (typed answer,
     self-rating) as one more entry in `MODES` in `StudyStage.tsx`: a new icon and word, never a new color alone;
   - the **domain badge** (`.sq-tag`, filled at 13% of its own color);
   - the **breadcrumb** (`.sq-crumbs.sq-label`): `Track › L2 › Topic`. Only the last crumb is brighter, and only
     the last crumb shortens with an ellipsis;
   - **pills** (`.sq-pill`, inset wells) on the right. A pill is `label <b>value</b>`; `data-tone="ok|warn"` colors
     it and a glyph says the same thing; `data-priority="2"` pills drop out on a narrow card. In Study: the session
     run (`▲ run 3`, unaided right answers in a row; green from 2) and the position (`card 3/12`, or
     `↺ 2nd try 13/14` in the warning color). On a narrow card the position pill keeps the number and the `↺` and
     drops the word (`.sq-pillword`), because the mode badge already says it.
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
   floating in the middle of a tall card with dead bands above and below.

   **A recall card has a third part, the anchor strip** (`.sq-anchor`, an inset well pinned to the top edge of the
   body, on both faces), so a two-word prompt sits between two fixed things instead of alone in an empty card:

   | Face | `.sq-ask` | Anchor strip | Middle | Bottom |
   |---|---|---|---|---|
   | front | `data-face="front"`, rows `auto 1fr auto` | Where the card belongs, as labelled cells: `Domain` (the tag in words: Certification, Cloud security, Red team, Operations; `data-priority="2"`, dropped on a narrow card), `Track` (`Security · L1`), `Topic` (when the card has one). One line per cell, ellipsis, never wraps. | The prompt, centered in the free space | The hidden-answer panel |
   | back | `data-face="back"`, rows `auto 1fr` | `data-kind="prompt"`: the label `PROMPT` and the prompt itself, small and muted, **two lines at most** (the full text is in its `title`) | The answer panel, centered in the rest | |

   **The prompt is never repeated large above the answer.** The strip holds it in the same place the anchor was, so
   nothing above the answer moves when the card turns. The strip is `.sq-secondary`: the dense steps of the fit
   ladder hide it (and put the rows back to prompt + answer) before they shrink anything that matters. Its labels
   say only what the data is: a card's `topic` is labelled Topic, not Objective, until `exam.js` `OBJECTIVES` is
   loaded and a card can really be tied to one (rule 7).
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
| pressed | | | | pressed in (`--sq-press-key`) | | drops 1px, inset shadow. A wide row is never scaled; its keycap is. |
| picked | accent | `accent-soft` | 3px accent | filled accent | `●` on accent | `elev-2` |
| right | ok | `ok-soft` | 3px ok | ok outline | `✓` on an ok disc | one spring settle, and one confirmation pulse (an outline 4px outside the card that fades; 900 ms) |
| wrong | bad | `bad-soft` | 3px bad | bad outline | `✕` on a bad disc | one pulse of the bad-toned overlay (a border cue); the option does not move (V4) |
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

`<kbd>` is drawn as a small keycap inside the button. **Pressed**, a button gives by 3% (`--sq-press`) and its
keycap goes down further (`--sq-press-key`), whether it was clicked or its shortcut was used. A button that has a
shortcut names it in `data-key` (`"h"`, `"1"`, `"enter"`, `"space enter"`); the key handler calls `pressKey(key)`
before it acts (section 14.4). Options do the same with their number.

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

  Every segment is a full-height box scaled from its bottom edge (`transform: scaleY()`), so a change of state is
  a small spring the compositor runs. Do not go back to animating `height`: that lays the dock out on every frame.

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
| Flashcard, question | The fit ladder (`study/fit.ts`): comfortable, compact (87%), dense (76%, tighter padding, `.sq-secondary` parts (the recall card's anchor strip, the hidden-answer panel) and zone kickers hidden, no minimum option height, options in two columns on wide cards), then internal scroll of the body as the last resort. A focal card first grows to the height of the well; the ladder only starts when it still doesn't fit. Measured: internal scroll is needed on 0% of steps at 390x844, 768x800, 1366x768 and 1280x600, and 1.7% at 360x640 (all with the largest text). |
| Lesson | Paged, never scrolled: one section per page (why, idea, seen, watch it, example, mistakes, spot, say, prevent, detect). Next / Back are the dock's primary / secondary. The frame header shows the section stepper. A section too long for the page is laid out in CSS columns as wide as the page (`.sq-ls-flow`), one showing at a time. **Inside those columns everything is block layout: no grid, no flex, no `<details>`.** Blink can lay out a grid item that does not fit a short column again and again without end (the tab froze and grew past 11 GB at 360x640, larger text, on a Mistakes page), and a closed `<details>` still takes room for what it hides, which shows up as blank pages. Reveal with React state instead; `Paged` recounts its pages on any change to its content. |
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
| `evidenceMode` | `study/evidenceMode.ts` | When the evidence drawer shows (section 5). One pure function. |
| `useEnter`, `useFlip`, `useGlide`, `useAmbient` | `motion/hooks.ts` | Whole-card entrances, the card's glide, the nav's shared pill, waking the ambient layers (section 14.4). |
| `press`, `pressKey`, `flip`, `wakeAmbient`, `motionOn` | `motion/motion.ts` | The DOM side of the same. No React. |
| `TermLines`, `VerifyBadge`, `Dial`, `FlowLink` | `motion/primitives.tsx` | Motion primitives (section 14.5). `TermLines` takes `from` (a log that grows reveals only its newest lines); `VerifyBadge` takes `state`: `unverified`, `verifying` (the working state), `verified`. |
| `engine`, `cardFacts`, `quizFacts` | `engine/engine.ts` | The engine's own functions, typed, and what is saved about one item in words (state, history, decay). |
| `useProgress`, `save`, `showToast` | `state/store.ts` | The one store over the engine's `S` (`useSyncExternalStore`). Key `skillquest-web-v1`; never reads or writes `skillquest-v1`. |
| `recordCard`, `recordQuiz`, `creditFor`, `buildQueue` | `state/record.ts` | A Study answer as the engine's own sequence of calls; the hinted-answer policy (`creditFor`, Alei's to tune); the queue (due and fading first). |
| `ToastHost` | `shell/Toast.tsx` | The engine's `toast()` and failed-save warnings, as a status line that never takes a click. |
| `useLabs`, `HandsOnStage`, `HandsOnDock` | `handson/` | The lab workbench (section 5.6, Labs). |
| `useGuide`, `GuideStage`, `GuideDock`, `Scene` | `guide/` | The lessons: list and paged lesson, recall page, the six scenes, Finish records the read (`recordLesson`, `countsAsRead` in `state/record.ts`). |
| `useToday`, `TodayStage`, `TodayDock` | `today/` | The daily loop as tiles: `Dial` (share of the loop done), four steps (each a button that starts its own work), the 14-day strip in the dock's segment shapes, reviews due, the SY0-801 countdown with the date input (`setExamDate`), the weakest open tracks (retained share of L1, each a Study launch), a suggested lab. The dock's main button is Next up, in the loop's order: a lesson, the mixed set, the Apply rep, Reviews, then Study (`reviewsFirst` in `loop.ts`, Alei's to tune, can put Reviews ahead of Practice). When the tiles do not fit, `useDashFit` hides them by priority (lab, countdown, the three small tiles, the small print, the steps' second lines) before the grid could scroll. |
| `useDrills`, `DrillStage`, `DrillDock`, `drillStats` | `drill/` | Every run you do, one item at a time, on a card that stays mounted: focal for a question, a ticket decision, an interview question or an exam question (with the fit ladder); wide for a console, a PBQ or an exam report. A run belongs to the screen it was started from and replaces that screen's card and dock until it ends; it survives a trip to another screen. The recording is the vanilla handlers' own sequence of engine calls (`termStep`, `sqlStep`, `quizStep`, `ticketEnd`, `startIV`, `mix.js`, `exam.js`, `pbq.js`). Typed commands, queries, notes and query results are rendered as text (rule 6); a result table is built in React, never with `tableHTML`. |
| `HandsTabs`, `ConsoleStage`, `ConsoleDock`, `PracticeList` | `drill/Menus.tsx` | The Hands-on sub-screen switch (Labs, Terminal, SQL) and the console menus (sets by level, a generated set, one skill at a time, solved counts); Job prep's Practice list (exams at 20 and 45 questions with the best score, a PBQ round, the five interview categories, every ticket with its best). |
| `useReview`, `ReviewStage`, `ReviewDock` | `review/` | `MasteryBar` (the four counts over open tracks, L1 and L2), the filter (Due, Fading, Open, Cleared) with a gliding pill, rows with `DecayBadge` pills (`.sq-m-cool` on fading rows), the item's detail, and a retry with Study's option cards, recorded through `recordRetry` (`journalResult`, then `noteReview` on the first retry of the day) or `recordQuiz` for a fading question. The quiet slot drills the item's track in Study. |
| `useJobPrep`, `JobPrepStage`, `JobPrepDock` | `jobprep/` | Four goals: Security+ SY0-801 and the three path goals of `app.js` `JOBS` (restated in `goals.ts`; keep them in step). A goal's number is the average `mastery()` of its track levels, captioned "retained now", never readiness. Locked levels say `unlockText`. The exam goal lists the five domains with their weights and how many fixed questions are retained (`CERTS`, `examCoverage`). |

Classes to reuse as they are (in `styles/shell.css`): `.sq-stage`, `.sq-frame` (+ `data-size="wide"`),
`.sq-framehead`, `.sq-mode`, `.sq-tag`, `.sq-crumbs`, `.sq-pill`, `.sq-pillword`, `.sq-fit`, `.sq-zone`, `.sq-kicker`,
`.sq-ask` (+ `data-face`), `.sq-anchor` (+ `data-kind="prompt"`), `.sq-anchor-text`, `.sq-front`, `.sq-question`,
`.sq-answer`, `.sq-opts`, `.sq-opt`, `.sq-key`, `.sq-mark`, `.sq-tally`, `.sq-progress`, `.sq-segs`, `.sq-verdict`,
`.sq-note`, `.sq-facts`, `.sq-btn`, `.sq-seg`, `.sq-term`, `.sq-label`, `.sq-navpill`. The motion classes are in
`styles/motion.css` and listed in section 14.3.

To build (generalize the slice's pieces into `ui/` first: `Frame`, `FrameHead`, `Pill`, `Zone`, `AnswerPanel`,
`OptionCard` / `Row`, `Tile`, `DockSlots`, `Progress`, `Seg`, `Stat`):

| Component | Purpose |
|---|---|
| `Frame` | `.sq-frame` with a size (`focal`, `wide`), header slots (badge, breadcrumb or sub-tabs, pills) and a body mode: `fit`, `list`, `console`, `paged` |
| `Row`, `Tile` | A selectable list row (the option-card recipe, section 5.4) and a dashboard tile (section 5.6) |
| `LoopChecklist` | Today's four steps with state glyphs and "Next up" (built inside `today/Today.tsx`; extract when a second screen needs it) |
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

Micro-interactions and every other movement are specified in **section 14** (all off in Calm). In short: hover on
an option, row or tile = 1px up and the next elevation; press = a button gives by 3%, a row drops 1px, the keycap
goes in; a new item slides in; a recall card turns over; options arrive 35 ms apart; right = settle and pulse,
wrong = one bad-toned border pulse (no shake since V4, so the text being read stays put); a progress segment springs to its new shape; the nav's active pill glides; the nav rail
widening = the grid column animates; the drawer slides in over a fading scrim; a look change = a 200 ms color
cross-fade. Nothing loops except the two ambient layers, and those sleep unless something just happened.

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
- Its motion comes from section 14: no new `@keyframes` outside `styles/motion.css`, no millisecond value or
  `cubic-bezier` outside `styles/tokens.css`, no `animation-fill-mode` of `forwards` or `both`, and it was tried
  once with Motion set to Calm (everything must still be there, just not moving).

## 11. Build checklist for the execution model

Work top to bottom. One phase per pull request. Do not start a phase whose prerequisite needs Alei's approval.

**Done before Phase 1: the motion system (section 14).** Tokens, `styles/motion.css`, `motion/`, live in Study and
in the nav. Every screen now uses it for real (section 14.5 says which piece goes where); the samples are deleted.

**Phase 1: shared pieces (no approval needed)**
- [ ] Extract `Frame` (sizes `focal` and `wide`), `FrameHead`, `Pill`, `Zone`, `AnswerPanel`, `OptionCard` / `Row`,
      `Tile`, `DockSlots`, `Progress`, `Seg`, `Stat` from the slice into `web/src/ui/`; the Study screen must look
      and behave exactly the same after (run `check:layout`, compare screenshots). `Frame` takes over the two
      motion hooks from `StudyStage` (`useFlip`, then `useEnter`, in that order) so every screen's card gets them.
- [ ] Add a tiny router: screen id + sub-screen id in React state and in `location.hash`; a top tab returns to the
      sub-tab last used (vanilla behavior).
- [ ] Add `Toast` and `Confirm`.
- [ ] Extend tier 1 loading to `acronyms.js`, `labs.js`, `exam.js`, `messer.js`, `links.js`, `scenes.js`, with types.

**Phase 2: engine adapter (approved; the cut is done)**
- [x] Steps 1 and 2 of "The engine step": `src/engine.js`, guarded by `npm test` and `tests/feature-engine.js`.
- [x] Steps 3 and 4: the loader (`legacy/loadLegacy.ts`), the typed facade (`engine/engine.ts`) and the store
      (`state/store.ts`). Not done yet from step 4: the undo copy (it belongs with Backup, Phase 6).
- [x] `useSession` records every rating and answer through the engine (`state/record.ts`); the drawer's Saved,
      History and Decay rows are filled; the saved-state pill (`DecayBadge`) is in the card's header bar; the
      telemetry strip drops "preview · not recorded".

**Phase 3: Study and Review**
- [ ] Tracks and Skills lists (master and detail), `MasteryBar`, lock states.
- [ ] `LessonPager` and `Scene` (six scenes; keep "never autoplays" and the prediction pauses).
- [ ] Generated questions and typed answers in the Study stage.
- [x] Review: due retries, fading questions, journal, the four counts (`review/`). Not yet: the reason a mistake was made
      (`WHY` in `journal.js`), weak interview answers and acronyms (they need Job prep's interview bank and `acronyms.js`).
- [x] Guide: every lesson, paged, with the six scenes, recall and Finish (`guide/`).

**Phase 4: Today**
- [x] The loop, the 14-day strip, exam date and countdown, suggested lab, weakest tracks; the telemetry strip on Today
      shows the real loop, due count, streak and countdown (`today/`).
- [x] Practice (one mixed set: generated questions, terminal tasks and SQL challenges, interleaved, `mix.js`) and
      Apply (today's ticket or interview rep, `applyRep`), both ticking the day's flags (`drill/`).
- [x] The tiles fit their card at both text sizes on every screen size (`useDashFit`, checked by `check:layout`).
- [ ] Still to do on Today: the Security+ session card, backup and sync notices, the outside-practice resource.

**Phase 5: Hands-on and Job prep**
- [x] Consoles for Terminal (single tasks and multi-step chains, hint, show answer, skip) and SQL (result grading,
      reason and own result on a miss, the tables on request), as sets by level, generated, or one skill (`drill/`).
- [x] Labs: list, install and run lines, hints, completion codes (`handson/`). Built ahead of the rest of this phase.
      The detail is a second pane in the same wide card (one pane at a time on a narrow card), not the evidence
      drawer: the bench needs the room, and the dock keeps one main button for it.
- [x] The sub-screen switch (`.sq-seg`: Labs / Terminal / SQL) in the Hands-on card's header.
- [ ] Labs, still to do: pilot evidence import (`pilot.js`) and the unresolved-conflict choice.
- [x] Job practice as path goals and the SY0-801 domains (`jobprep/`).
- [x] Practice exams (SY0-801, SY0-701, N10-009; 20 or 45 questions, timed, flag, report by domain, every answer,
      drill the weakest), PBQ rounds, interview reps (timer, notes, model answer, checklist, self-rating) and tickets,
      under Job prep's Practice list (`drill/`).
- [ ] Acronyms; the job list from `private.js`; recorded interview answers (`recorder.js`).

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
12. **A new class took a name that was in use.** The first dial was `.sq-ring`, which is the planet's ring in the
    sky: the dial came out at 30% opacity, tilted 14 degrees. Types, tokens and `check:layout` all passed; a
    screenshot found it. Search `styles/` for a class name before you add it.
13. **`animation-fill-mode: both` with a written-out end frame switches hover off.** The held last frame
    (`transform: none`) outranks `:hover { transform }` for as long as the element lives. The slice had three of
    these. Keyframes now name only where an element comes from, with `backwards` or no fill (section 14.1), and
    `check:layout` fails if a card, option or dock button still has a transform at rest.
14. **The layout check was measuring half-way through animations.** It looks two frames after each click. A card
    sliding in is outside the well for a moment, which is not a layout problem. The check now jumps every finite
    animation to its end first. (It does not wait for them: about 5,900 steps times 300 ms is half an hour.)
15. **A ring that grows can push a card body into overflow.** Transforms count toward an element's scrollable
    area. A confirmation ring that scaled outward from the last option made the body "too tall", and the fit ladder
    shrank the text of a card that fitted. The pulse is a fixed 4px outside its host and only fades.
16. **A card that is replaced is not read out.** Giving the study card a new `key` per item would replay a CSS
    entrance for free, but the card holds the `aria-live` region, and a region that is swapped instead of updated
    is silent. The card stays mounted and `useEnter` restarts the entrance on it.
17. **Two things written on `transform` fight.** A glide and an entrance on the same card, or a press and a hover
    lift on the same button: the later one replaces the earlier. Everything JavaScript animates is on the separate
    `translate` and `scale` properties; CSS entrances and hover keep `transform`.

## 13. Open questions for Alei

1. ~~Approve the engine step in section 9~~ Approved and done, 2026-11-16 (decision 11).
2. `nextDensity()` in `web/src/study/fit.ts`: keep the default or tune it.
3. ~~Which look should open first on a fresh device?~~ Watchfloor (decision 12).
4. The evidence sheet in the classic layout still covers the lower options of an answered question (the right answer
   is restated in the sheet for that reason). Keep, or give classic a side column on wide screens?
5. `evidenceMode()` in `web/src/study/evidenceMode.ts`: every item starts with the drawer closed, which costs one
   card shift per item on a wide Watchfloor screen once you hint, flip or answer. Keep, or let the column stay
   once it has been opened? The comment in the file says what to change.
6. ~~What feeds the dial on Today?~~ The share of today's loop that is done (0 to 4 steps), captioned that way. Job
   prep's dial is the average share retained now. Change `today/Today.tsx` (`Loop`) if you want the practice score.
7. ~~`reviewsFirst()`~~ Decided in the V2 run: reviews first when due >= the day's cap, or when the exam is 14 days
   away or less and due >= half the cap (`AUTONOMOUS_DECISIONS.md` V2-1). Change `REVIEWS_EXAM_WINDOW` or the rule to tune.
8. ~~Same-objective `mixOlder`~~ Done in the V2 run: same SY0-801 domain first when both skills are tagged, else same
   track (V2-9). 12 of 37 sec skills have no domain tags yet; tagging them would also change the exam's domain drills.

## 13b. V2 upgrade (2026-11-17)

What the V2 run added, with the reasons and how to revert each in `AUTONOMOUS_DECISIONS.md` (V2-1 to V2-15) and the
checklist in `V2_UPGRADE_STATE.md`.

- **Artifact split.** A question whose prompt holds a `<pre>` or `<table>` is `data-artifact` (`hasArtifact`,
  `study/StudyStage.tsx`). At 1024px and wider its card widens to 68rem and, from a 46rem card, splits 50/50: the
  artifact and question left, options and feedback right. PBQs already split at the same card width.
- **Focus lighting.** Static, Calm-safe dimming: Today's non-next loop steps (.78, done .6), locked Job prep goals
  (.62), and the hidden-answer panel of an unflipped card (.62) under a prompt in a soft accent pool.
- **Semantic highlighting** (`study/highlight.ts`). JSON/IAM, HTTP, SQL and command lines inside content `<pre>` and
  `<code>` get meaning colors from `--sq-syn-*` (tokens.css), which derive from each look's accent, ok, bad and warn.
  Text nodes and spans only; prose and logs stay plain.
- **Scene step glow** (`glow()` in `motion/motion.ts`, called by `guide/Scene.tsx`): elements a step changed glow once,
  on `filter`, never in Calm.
- **Phone scene balance.** A lesson pane under 27rem wide and at least 24rem tall gives the scene the height its shape
  needs (at most 58% of the pane) and the caption the rest.
- **Exam UX** (wave 1): pace in the clock pill, Next flagged (N), dock segments jump, flagged count on phones;
  exam-focus tile on Today; `reviewsFirst()`.
- **Shared helpers.** `pad()` lives in `shell/AppShell.tsx`. The Classic nav strip fades the edge that has more to scroll.

## 13c. V3 polish (2026-11-17)

Reasons and reverts: `AUTONOMOUS_DECISIONS.md` V3-1 to V3-12. Checklist: `V3_POLISH_STATE.md`.

- **Exam dock: 4 slots.** `[✕ End] [⚑ Flag] | [‹ Prev] [Next ›]` (`data-slots="4"`); ✕ End answers Esc and asks once
  when anything is answered. The count (`01/20 ▴`) opens the question grid (also G); B jumps to the next blank. The
  `.sq-count` element holds only the count text: the layout check reads it.
- **Pace** is pure (`drill/pace.ts`): the question you are on keeps its allowance (exam seconds ÷ questions). The exam
  also expires on tab wake, not only on its timer.
- **Motifs** (`styles/motifs.css`): one per look, the look's tokens painted through SVG masks, two layers
  (`--sq-mo-a*`, `--sq-mo-b*`), between the page and the panels. Planet only on Warp and Aurora. Still every look dark.
- **Celebrations** (`useMilestones` in `motion/hooks.ts`, pure parts in `motion/milestones.ts`): `data-celebrate`
  for ~1.4 s when a real value RISES (never on first sight). Overlays rest at opacity 0 inside their host (section 14's
  rules hold). Places: Today steps/dock/streak/dial, lab VERIFIED scanline, Guide READ stamp and area counter, combo
  shimmer (3+ right, not in exams), finish-dial ring.
- **Field kit** (`ref/`): ports, defender commands, cloud audit commands, ATT&CK tactics (defender's view), OWASP
  risks, keys. `?` or ⌗ Kit. Closed book during a practice exam. Its text must pass the Offensive Security safety scan
  (`tests/feature-v3-web.js` runs that scanner's own patterns over it).
- **Job prep:** prerequisite pills on locked levels start a Study session on that track; the exam pane names the
  biggest-gain domain (`jobprep/lever.ts`). A Study session started from another screen offers "‹ <screen>" when done.
- **Backups:** Look → Progress on this device. Same format as the vanilla backup; import sanitizes, merges by default,
  keeps the previous save as `skillquest-web-v1.before-import-<time>` (newest 3), and clears a blocked save.
- **Tests:** `tests/feature-v3-web.js` imports the pure `.ts` modules directly (Node strips the types). Keep logic you
  want tested in files with no React, DOM or extensionless imports.

## 13d. Preview review follow-up (2026-11-17)

From `SKILLQUEST_PREVIEW_REVIEW.md`; decisions R-1 to R-8 in `AUTONOMOUS_DECISIONS.md`.

- **Exam domains** use one rule for rows and summary: practice exists when a domain has fixed questions or any generator
  (its own or objective-tagged). The callout ranks by retention only after 10 answered fixed questions.
- **Views own their dock.** Job prep's Goals / Practice switch is in the header; under Practice the dock offers practice
  only. Terminal and SQL have ☰ Browse skills in the middle slot, so one-skill drills are reachable on a one-pane card.
- **Evidence rail.** From 1024px (where the card keeps room) Study reserves the evidence column for every item, so a
  reveal never moves the card or the dock. Elsewhere a verdict is said on the card with "Why this answer?".
- **Honest empty states.** "No reviews due" (counts as the step), "Not practiced yet" before any history, one
  instruction plus Go to Study on an empty Review filter.

## 13e. Release polish (2026-11-17)

- **Backup:** the Appearance popover's progress buttons read **Export Progress (.json)** and **Import Backup**. Import
  still merges by default, validates through the engine's `sanitizeBackup`, and sets the old save aside. Replace is
  opt-in and asks first.
- **Tab identity:** an inline SVG favicon (a reticle on a dark square, no text, so it reads at 16px). `document.title`
  is `SkillQuest · <screen>`, and Today adds `(N due)` when reviews are due.
- **Keys:** one press, one action (`e.repeat` is ignored). A shortcut presses the keycap it shows: it goes down 1px with
  an accent border (`data-down`, motion.ts `press`), the same as a pointer `:active`. In Calm the keycap simply shows
  that pressed state for a moment, with no motion.
- **Focus rings:** the global ring is 2px in `--sq-focus`. Inside containers that clip (card body, segmented controls,
  nav rail, lists, the kit body) it is drawn inset. On controls filled with the accent it uses `--sq-on-accent`.
- **Field Kit print:** Print / Save PDF prints the active section. A print-only copy of it is rendered in normal page
  flow, with a heading, the active filter stated, and every matching row, on a white page with dark text. Table
  headers repeat on each page and rows are never split across pages. The kit stays open on the same section and
  search after printing.
- **Look change:** the old backdrop is laid over the new one and fades out over 180ms. Text, controls and focus colors
  switch at once. In Calm or with OS reduced motion the change is instant. There is no parallax.
- **Release check:** `npm run check:release` opens the built file from `file://` with networking off, in fresh
  profiles, and checks all of the above. It writes the PDFs and favicon PNGs to `web/.tmp/release-<stamp>/`.

## 13f. V4 (2026-11-18)

- **Private content:** the React build never reads `src/private.js` (the glob excludes it). `npm run check:private`
  builds a copy with a sentinel `private.js` and fails if it reaches the HTML.
- **Lab setup:** the command is `wsl bash labs/install.sh`, run from the checkout (the folder with `labs\install.sh`);
  no machine path is shown. Each step says where it runs: Windows, Ubuntu (WSL), or this app.
- **Keys:** a held Enter or Space on a focused button acts once; text fields keep their own key repeat.
- **Dials:** the arc stays mounted and glides between values; at 0 it fades out.
- **Learning paths:** each path has three steps, and each step names the skill and hands over to the next.
  - **Linux Permissions:**
    1. The Permissions lesson.
    2. Five browser terminal tasks.
    3. The WSL lab "Permission denied". Its note gives the earliest recorded card review date for the skill, or says
       that none is recorded.

    A Security+ bridge (SY0-801 4.5) follows the lab evidence.
  - **Cloud Security:**
    1. The IAM lesson. It is offered only while the track is open.
    2. Six policy questions.
    3. The PBQ "Leaked key first moves", then Review.
- **Completion reporting:**
  - Every set reports unaided, guided, missed and skipped.
  - XP is the real saved change.
  - Cold Solve is given only for a console set done entirely unaided. Otherwise the summary says why it was not given.
  - Tickets show Case Closed. A lab passed by code shows Code accepted and is never Cold Solve.
- **Console Reference:** the Terminal and SQL consoles have a collapsed Reference. It is not a hint.
- **Recommended next:** in Hands-on, Level 1 then Level 2 carries a ★ pill with a reason line.
- **Teach It Back:** five pilot recall cards list "Your answer should include" after the flip. The rating stays the
  learner's.
- **Surfaces:** the top-highlight and concentric-radius rules are in 5.1. Counts in the strip are tabular, stable slots.
  XP has a 5-digit floor.
- **Practice rank:** the XP slot shows the engine's rank (`rankOf`, names and thresholds unchanged), labelled Practice
  rank. A click shows the next threshold and says that rank measures activity. A narrow strip keeps a ★ button for the
  same detail. A promotion is still the engine's one toast.
- **Field Kit Keys:** the active screen's shortcuts come first, marked "On this screen", then Anywhere. During a
  practice exam the kit stays closed (button disabled, `?` does nothing).
- **Checks:** `npm run check:paths` walks both paths, the reporting rules, Reference, Teach It Back and Recommended
  next. `check:release` adds held Enter, the dial, Practice rank, the Keys tab, the wrong-pick cue and the closed book.
  `check:layout` seeds each size before the page's own code runs.

## 13g. V4 release review fixes (2026-11-18)

- **Progress across tabs:** a save first merges any newer save from another tab (engine `mergeProgress`). A storage
  event from another tab is merged in the same way. A REPLACE import is adopted by other tabs as it is
  (`skillquest-web-v1.replaced-at`).
- **Startup:** a stored save is shape-checked before any view sees it. A damaged one is kept as
  `skillquest-web-v1.damaged-<time>` and rebuilt through `sanitizeBackup`. A render error shows a recovery page:
  export as stored, import a backup, reload.
- **Due flashcards:** Review shows the due cards from every track, with **Review due cards** (a Study session of
  those cards).
- **Phone menu:** the drawer is modal (the rest is `inert`). Focus goes to the current item, back to Menu on Esc,
  and to the new stage after a choice.
- **Local day:** re-checked on show, focus and local midnight; a new day re-draws every view.
- **Labels:** breadcrumbs drop a crumb whole, never mid-word. Narrow strips show ✓/✕ for Study's counts. Review's
  filters wrap two by two. Hands-on hides the Hint count on a narrow dock.
- **Keys:** a held G toggles the exam grid once, and focus moves into it and back. The Field Kit tabs use the ARIA
  tabs keyboard pattern. OS reduced motion is followed live.
- **Checks:** `npm run check:review` walks each fix.

## 14. Motion system

The whole of it is three places: **tokens** in `styles/tokens.css`, **keyframes and classes** in
`styles/motion.css`, and a **thin JavaScript layer** in `web/src/motion/` for the three things CSS cannot do by
itself. It is wired to the Motion setting (`data-motion` on `<html>`: `full` or `calm`; Calm is forced when the OS
asks for reduced motion). Study and the nav use it live. The screens still to build copy from 14.5.

### 14.1 Rules

1. **Entrance-only.** A `@keyframes` names where an element comes *from* (or passes through). Where it ends is the
   element's own resting style. So Calm, which switches animation off, simply shows the finished state.
2. **Fill mode is `backwards` or nothing. Never `forwards`, never `both`.** A held last frame keeps overriding
   `transform`, and the hover lift and the press on that element stop working (section 12, item 13).
   `sq-flip-in` is the one keyframe set with a written-out end frame (so the perspective is constant); it draws
   exactly like `transform: none` and is not held.
3. **Only `transform` and `opacity` move.** Those are the two properties the compositor animates without layout or
   paint. Never animate `height`, `width`, `top`, `left`, `margin`, `box-shadow` or `filter`. The exceptions are
   the three SVG strokes (draw, march, sweep): they repaint one small picture, run a fixed number of times, stop.
4. **A whole-card entrance goes on the outer card (`.sq-frame`)**, which the stage well clips (`overflow: hidden`).
   Never on `.sq-fit`. Things inside the card may rise or stagger (`.sq-m-rise`, `.sq-m-stagger`), but once the
   card itself has entered, its content does not move a second time inside it.
5. **JavaScript animates `translate` and `scale`, never `transform`** (section 12, item 17), and always through
   `motion/motion.ts`, which checks `motionOn()`. The Web Animations API is not stopped by `animation: none`.
6. **Every number is a token.** No millisecond value and no `cubic-bezier` outside `styles/tokens.css`.
7. **Nothing loops**, except the two ambient layers, which are paused unless `<html data-ambient="awake">` (14.6).
   A pulse that repeats says how many times (`.sq-m-cool`: three).
8. **Nothing that moves may make the card body taller or wider.** An overlay stays within 4px of its host and is
   never scaled outward (section 12, item 15). After adding motion to a card, run `node scripts/check-layout.mjs 360`
   and compare the last-resort percentage.
9. **To replay an entrance, re-mount a leaf (change its `key`) or use `useEnter` on a container.** Never re-mount a
   container that holds an `aria-live` region (section 12, item 16).
10. **Motion answers an action.** Nothing plays by itself. Scenes keep their own rule: never autoplay, prediction
    pauses.
11. Decision 6 still holds: no glow, no bright flash. The confirmation pulse is a 2px outline and a 12% fill.

### 14.2 Tokens (`styles/tokens.css`, on `:root`)

| Token | Value | Used for |
|---|---|---|
| `--sq-dur-1` | 120 ms | Hover, press |
| `--sq-dur-2` | 200 ms | Content rise, fades, color |
| `--sq-dur-3` | 280 ms | Slide, glide, settle, drawers, progress segments |
| `--sq-dur-4` | 420 ms | Card flip, status lock-in |
| `--sq-dur-5` | 900 ms | Confirmation pulse, path draw, dash march, dial sweep |
| `--sq-dur-cool` | 1800 ms | One breath of the decay cooling pulse |
| `--sq-dur-scan`, `--sq-dur-drift` | 9 s, 70 s | Ambient only: the scan line, the sky |
| `--sq-stagger` | 35 ms | Between options, rows, tiles |
| `--sq-stagger-line` | 20 ms | Between terminal lines |
| `--sq-ease-out` | `cubic-bezier(.2, .8, .2, 1)` | The default: anything arriving |
| `--sq-ease-spring` | `cubic-bezier(.34, 1.4, .64, 1)` | Settle, press release, lock-in, progress segments |
| `--sq-ease-in-out` | `cubic-bezier(.65, 0, .35, 1)` | Path draw, breathing, the scan line's fade |
| `--sq-press`, `--sq-press-key` | .97, .88 | Scale of a pressed button; of a pressed keycap |
| `--sq-slide` | 1.75rem | How far a card travels in |
| `--sq-tilt` | 75rem | Perspective of the flip |

**Calm** (`[data-motion="calm"]`, and `@media (prefers-reduced-motion: reduce)` for the moment before the theme
engine runs): `--sq-dur-1` to `-5`, `--sq-dur-cool` and both staggers become `0ms`, **and** `animation` and
`transition` are set to `none` on everything. Two layers on purpose: what reads a token is instant, and what forgot
to cannot move either.

### 14.3 Class reference (`styles/motion.css`)

| Class or attribute | What it does | Notes |
|---|---|---|
| `[data-enter="rise"]` | 6px up and fade in, 200 ms | Set by `useEnter`, not by hand. Something new in the same place: a new session, the summary. |
| `[data-enter="fade"]` | Fade in, 200 ms | The quietest entrance. |
| `[data-enter="next"]` / `"prev"` | Slides in from the right / left by `--sq-slide` and fades in, 280 ms | The queue or a pager moved on / back. |
| `[data-enter="flip"]` | Arrives edge-on and swings flat (`rotateY`, perspective `--sq-tilt`), 420 ms | A recall card turned over. The content is swapped at the same moment, so only the arriving half is animated. |
| `.sq-m-rise` | The same rise, on a leaf that has just been mounted | The hint line. |
| `.sq-m-stagger` | Its children rise one after another, `--sq-stagger` apart | Twelve children are numbered in CSS; a longer list sets `style={{ '--i': n }}` on each. On `.sq-opts` and `.sq-tally` now. |
| `.sq-m-lines` | Its children become block lines that arrive `--sq-stagger-line` apart | Each line sets `--i` inline. Use `TermLines`. |
| `.sq-m-glide` | Marks a shared element moved by `useGlide` (absolute, origin top left) | The nav pill is `.sq-navpill.sq-m-glide`. |
| `.sq-opt[data-state="right"]` | Spring settle, and the confirmation pulse on `::after` | Built into the option card; rows made from the same recipe get it. |
| `.sq-opt[data-state="wrong"]::after` | One pulse of the overlay in the bad tone (a border cue) | Same. |
| `.sq-verify` + `data-state="unverified"` / `"verified"` | A status badge: dashed and hollow, then solid with a tick. Changing to `verified` plays one spring (`sq-lock`) and one pulse | Use `VerifyBadge`. |
| `.sq-m-cool` | A 1px outline 3px outside the element breathes three times, then is still | On a pill. Color: `--tone`, default the warning color. For a fading item. |
| `.sq-flow`, `.sq-flow-node` (+ `data-on`), `.sq-flow-link` | The diagram's own look: svg, a node (`<g>` with a `<rect>` and a `<text>`), a link | `data-on` = accent outline at 2px and an accent fill, so the lit node differs in shape as well as color. |
| `.sq-m-draw` | An SVG path draws itself once, 900 ms | **The path needs `pathLength="1"`.** |
| `.sq-m-march` | Dashes travel along a path three times, then rest as a dashed line | `--sq-m-delay` holds it back; directly after a `.sq-m-draw` path it waits for the line by itself. Use `FlowLink` for the pair. |
| `.sq-m-spot` + `data-spot`, children with `data-on` | The child being explained stays; the others drop to 40% | Layers of a stack, hops of a route. |
| `.sq-dial`, `.sq-dial-track`, `.sq-dial-arc` | A ring with one arc, `--pct` from 0 to 100 | **The arc needs `pathLength="100"`.** Tone: `data-tone="ok"` or `"warn"`. Use `Dial`. Not `.sq-ring` (that is the sky). |
| `.sq-m-sweep` | The dial's arc sweeps from empty to its value, 900 ms | On `.sq-dial-arc`. |

Keyframes (all in `motion.css`; do not add one anywhere else): `sq-rise`, `sq-fade`, `sq-settle`, `sq-slide-next`,
`sq-slide-prev`, `sq-flip-in`, `sq-pulse`, `sq-lock`, `sq-breathe`, `sq-line`, `sq-draw`, `sq-march`,
`sq-sweep`, and the two ambient loops `sq-scan` and `sq-drift`.

In `shell.css`, using the same tokens: hover and press on `.sq-btn`, `.sq-opt`, `.sq-key`, `.sq-tile`; the
progress segments; the evidence sheet (rise) and column (slides in from its own edge); the phone drawer and scrim;
the nav rail widening.

### 14.4 JavaScript (`web/src/motion/`)

| Name | File | What it is for |
|---|---|---|
| `motionOn()` | `motion.ts` | False in Calm. Anything that animates from JavaScript asks first. |
| `press(el)` | `motion.ts` | Plays the pressed look once: a button scales to `--sq-press`, an option row drops 1px, the `kbd` or `.sq-key` inside scales to `--sq-press-key`. |
| `pressKey(key)` | `motion.ts` | `press()` on the enabled control whose `data-key` lists `key`. **Call it in a key handler before the dispatch.** |
| `flip(el, first, size?)` | `motion.ts` | FLIP: the element is already in its new place; plays it there from the box it had. With `size` it also scales (the element then needs `transform-origin: 0 0`). |
| `wakeAmbient()` | `motion.ts` | Marks `<html data-ambient="awake">` for 4 seconds from the latest call. |
| `useEnter(ref, key, kind)` | `hooks.ts` | Sets `data-enter` on a container that stays mounted, each time `key` changes (not on the first render). `kind` null = no entrance for this change. |
| `useFlip(ref, key, scope?)` | `hooks.ts` | Glides the element to wherever the layout moved it when `key` changed. A change of `scope` is not glided. **Call it before `useEnter` on the same element**: it has to measure the card before an entrance starts turning it. |
| `useGlide(container, selector, key)` | `hooks.ts` | A shared element. Returns a ref for one `.sq-m-glide` marker inside `container` (which must be `position: relative`); the marker sits under the child matching `selector` and glides there when `key` changes. A resize re-places it without a glide. |
| `useAmbient(...deps)` | `hooks.ts` | `wakeAmbient()` whenever one of the values changes. |

What is wired now:

| When | What moves | How |
|---|---|---|
| A recall card is flipped (`Space`, `Enter`, the Flip button, a tap on the card) | The whole card turns over | `useEnter(frame, key, 'flip')` in `StudyStage` |
| The next item, or a second try | The card slides in from the right | `'next'` |
| A new session, a new track, the summary | The card rises | `'rise'` |
| A question appears | Its options arrive 35 ms apart | `.sq-opts.sq-m-stagger` |
| A question is answered | Right: settle and pulse. Wrong: one bad-toned border pulse. The card itself does not move. | `.sq-opt[data-state]` |
| The evidence drawer opens or closes around the same item | The card glides aside (column) or up (sheet); the column slides in from its edge, the sheet rises | `useFlip(frame, evidence, s.i)`; `.sq-evidence` |
| `1`-`9`, `H`, `Space`, `Enter` | The control that owns the key is pressed, with its keycap | `pressKey()` in `App.tsx`, `data-key` in `Dock.tsx` and on `.sq-opt` |
| A dock button is clicked | The same press | `.sq-btn:active` |
| An item is rated or answered | Its progress segment springs to its new shape and color; the next one stands up | `.sq-segs i`, transform only |
| A screen is chosen | The nav's active pill glides to it, in the row, the rail and the drawer | `useGlide` in `AppShell` |
| Any of: screen, item, reveal, nav, look, layout | The ambient layers wake for 4 seconds | `useAmbient` in `App.tsx` |

### 14.5 Primitives for the screens to come

Each is live on a real screen now (Guide: flow; Hands-on: terminal and badge; Today and Job prep: dial; Review: decay
and the gliding filter). Copy the markup from there; the classes are in 14.3.

**Diagram and packet flow** (lessons, `Scene`):

```tsx
<svg className="sq-flow" viewBox="0 0 300 52" role="img" aria-label="A packet at hop 2 of 3: Firewall">
  {hop > 0 && <FlowLink d="M80 26h34" />}             {/* mount a link when its hop is reached: it draws, then dashes travel */}
  <g className="sq-m-spot" data-spot>
    <g className="sq-flow-node" data-on={hop === 0 || undefined}><rect x={4} y={8} width={76} height={36} rx={3} /><text x={42} y={29.5}>CLIENT</text></g>
    ...
  </g>
</svg>
```

`d` runs in the direction of travel. `FlowLink` is two paths: `.sq-flow-link.sq-m-draw` (with `pathLength={1}`) and
`.sq-flow-link.sq-m-march`. The step is always driven by the dock's Back / Next, never by a timer, and the caption
under the picture is a fixed-height strip (section 6).

**Terminal and lab verification** (`Console`, `LabCard`):

```tsx
<TermLines key={runId} lines={output} label="Terminal output" />    {/* a new key replays the reveal */}
<VerifyBadge verified={lab.done} />
```

A line is a React node: spans with the syntax classes (`p c f s n m e`) for output the app wrote, a plain string
for anything typed or pasted (rule 6). In the real console the output well scrolls inside itself and is pinned to
the bottom; reveal only the lines of the latest command, not the whole log again. `VerifyBadge` locks in the moment
`verified` turns true: turn it true when `pilot.js` has accepted the completion code, never before.

**Mastery and telemetry** (`Today`, `Review`, `Job prep`):

```tsx
<Dial value={score / 100} tone={score >= 85 ? 'ok' : undefined} label={`Practice score ${score} of 100`}>{score}</Dial>
<span className="sq-pill sq-m-cool" data-tone="warn">◐ fading <b>in 3d</b></span>
```

`Dial` sweeps when it is mounted; give it a `key` that changes when its value should be seen to change. **Honest
labels (rule 7):** it shows a practice score or a count the engine gave you, captioned as that; never "mastery" or
"readiness", and never a number from anywhere else (the sample says "demo" for that reason). `MasteryBar` stays the
segmented bar from section 5.6; give its segments the progress bar's `scaleY` treatment. `.sq-m-cool` goes on the
`DecayBadge` pill only while the item is fading, and it breathes when the row appears, not forever. The nav pill
needs nothing: it already follows `aria-current`. A `.sq-seg` filter (Due, Fading, Open, Cleared) gets the same
glide with one `useGlide(segRef, '[aria-pressed="true"]', value)` and a `.sq-m-glide` marker inside it.

Which screen uses what:

| Screen | Card entrance (`useEnter`) | Inside the card |
|---|---|---|
| Today | `rise` when opened | Tiles in a `.sq-m-stagger` grid; `Dial`; the loop's segments as in the dock |
| Lessons (`LessonPager`) | `next` / `prev` per page | `.sq-flow`, `.sq-m-spot`; the "Spot it" answer is the hidden answer panel, and showing it is a `.sq-m-rise` |
| Terminal, SQL | `rise` | `TermLines` for each command's output |
| Labs | `rise`; rows in `.sq-m-stagger` (set `--i` past twelve) | `VerifyBadge`; detail in the evidence drawer through `evidenceMode()` |
| Review, journal | `rise`; rows in `.sq-m-stagger` | `.sq-m-cool` on fading rows; a retry is a Study card and behaves like one |
| Job prep | `next` per question; the model answer revealed = `flip` | Self-rating options `0`-`3` with `data-key`; `Dial` for the job-practice percentages |
| Exams, PBQs, acronyms | `next` per question | Option cards as in Study |
| Guide, backup | `next` / `prev` per page | `Confirm` fades its backdrop (`sq-fade`) |

### 14.6 Ambient

Two layers may loop: the sky's drift behind the glass looks (`.sq-orbs`) and Watchfloor's scan line, a faint
vertical hairline with a short trail that crosses the stage well (`.sq-stage::before`, shown where
`--sq-scan-display` is `block`). Both are declared `paused`. They run only under
`[data-motion="full"][data-ambient="awake"]`, which lasts 4 seconds from the latest `wakeAmbient()`. Then they stop
where they are, the scan line fades out over 900 ms, and the next wake fades it back in and carries on from the same
place, so nothing ever jumps. Measured in the built file: 4.6 seconds after the last action, the only animation left
is in the `paused` state. An untouched screen asks nothing of the GPU.

A new looping layer must be declared `paused` and switched on by that same selector. Call `useAmbient` with a
screen's own "something happened" values if `App.tsx` does not already cover them.

### 14.7 How it is checked

`npm run check:layout` (section 2), at every step of every walk:
- jumps every finite animation and transition to its end, then measures: the layout rules apply to the screen at
  rest;
- fails if the card, an option, a dock button or the evidence drawer still has a `transform` (rules 1 and 2);
- in Calm, fails if any animation or transition was started at all;
- holds the evidence drawer to the table in section 5, and fails if the evidence column covers the card;
- walks Today, Review and Job prep and holds them to the same rules (panes never run out of the card or sideways, the
  header and dock are never clipped, one main button, nothing holds a transform at rest);
- on the Hands-on screen, fails if the badge shows no working state while a code is checked (Calm has none: there
  the answer is immediate), or if the badge or a row still has a `transform` once it has locked in.

It cannot see how motion *looks*. Before calling a screen done, watch each entrance once in Watchfloor and one glass
look, then set Motion to Calm and do it again.
