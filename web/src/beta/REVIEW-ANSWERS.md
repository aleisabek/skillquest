# Beta edition: answers to OTHER-AI-REVIEW-2026-11-25

How the Beta edition (`web/src/beta/`) answers each item in Codex's review, re-checked against the current build on 2026-11-26 (after Today was rebuilt from the approved ElevenLabs previews). Stable is unchanged.

## The major item: 3D and the terminal at the core

Alei approved this in 139-prototype-review, and it is built.

**The 3D**
- A far, still haze sits behind everything, with a soft scan light that breathes behind the page (still in calm).
- The frame is an open window marked by four corner brackets in Steel Mist.
- Cards are glass at depth tiers. On Today the two main cards are deep glass slabs, mirrored: one leans 10° one way, the other 10° the other way. They stand on a glass floor that carries their reflection.
- Each slab's side is one continuous piece of the same glass: a lit seam at the face, a tinted middle and a bright outer lip. Its width follows the tilt, and it is gone when a card lies flat.
- Cards also follow the mouse a little (up to 5° side to side and 4° up and down, capped at 10° in all).
- These stay flat: the sidebar, the top bar, the dock, the tabs and the lists.

**Phone and calm**
- On a phone the depth is ×0.6 and nothing follows the mouse.
- Calm keeps the depth, but nothing moves.

**The terminal** (checked 2026-11-26)
- It is a front glass panel (the nearest depth tier) beside the lab.
- It settles flat while you type in it: with the mouse at a corner it is turned; with focus in the code box its turn is zero.
- On a wide window it stays in view as the lab scrolls. On a mid-size window it moves under the task. On a phone a Terminal tab opens it.

## The six minor items (each re-checked in the current build)

1. **Today keeps its one-line summary.** Under the next step, the Today card reads "Also today …", then "Review …" and "Streak …". It is on screen at every size, phones included.
2. **Study's state colours match the roles.**
   - Top bar: Right is green, Missed is red, and Due is amber.
   - The same three colours mark the options, the verdict, the score and the progress strip.
   - They never change with the look.
3. **Guide's changed bit is soft green, meaning correct / after.** On the "See it" pages of the Permissions lesson, a file card sits beside the lesson.
   - It is the same inspector the lab uses: owner / group / others for each file.
   - The bit that changes is soft green on a faint green wash, underlined. It is not a harsh highlight. A bit being taken away is soft red.
   - Its Before / After toggle is the existing "Start state / After the fix".
4. **Hands-on keeps every core element.** All four are on the permissions lab:
   - the rwx readout, with Start state / After the fix;
   - the console transcript (the run sheet);
   - the Unverified badge;
   - the 6-character completion code (the box takes at most 6).
5. **Review's mastery bar is always visible.** It sits at the top of the journal in every filter and state. When it is empty or every count is zero, the bar's track stays drawn and the legend shows the zeros.
6. **The main button takes each look's loud colour, not copper.** Copper is gone from Beta. The main button is the one loud colour on each screen, and it is chosen with the look (⚙ or Look in the sidebar):
   - **Forest** (the default): a green room with a **brass** button.
   - **Midnight:** a navy room with an **amethyst** button.
   - **Wine:** a wine-black room with a **teal** button.
   - **Graphite:** a graphite room with a **cobalt** button.

   The loud colour is kept for the one next action: the main button, the current step on the Today dial and in the dock, and the current lesson in the sidebar. So "Main action" is its own role, and its colour is the look's loud colour, not the colour of the step it leads to.

## How the colours work now (the 60-30-10 rule)

- **60%, the room:** a dark hue from its uicolors.app scale, sunk into near-black.
- **30%, Steel Mist (#9fb4c7) in every look:**
  - secondary text;
  - headings, progress, dots and borders;
  - the frame brackets;
  - a mist tint on the flat panels.
- **10%, the loud colour,** used only where the eye should go (item 6).
- **Colours that carry meaning never change with the look:**
  - right (green), missed (red) and due (amber);
  - the four role colours (Learn, Practice, Apply, Review).
- **WCAG, checked by script in all four looks:**
  - button labels on their fill: 4.5:1 or better;
  - the loud colour as text: 7.7:1 or better;
  - Steel Mist on every room: 8.7:1 or better.

## Today, as rebuilt from the approved previews

- **The two slabs:** the next step, with a lit headline and the one lit button, and the loop dial.
- **More for today:** the slabs swing open like doors and a glass sheet of seven numbered tiles comes forward. Escape closes it.
- **The sidebar:** drawn as one shape with a stepped, notched, lit edge, with today's lessons under the pages and Kit and Look at the foot.
- **Type:** JetBrains Mono throughout.

## Fit (Alei's rule, 2026-11-26)

- No tab scrolls sideways, at any window size or on a phone.
- Every tab fits the window. Only long content scrolls, and only up and down: a lesson, a lab, the lesson and lab lists, and the Kit.
- Today and More for today zoom down a little on a short window rather than scroll.
- Checked at 1100×650, 1280×720, 1366×768, 1440×810, 1536×864, 1920×1080 and 375×812.

## Not changed

- No content or wording changed. Beta's pages reuse Stable's words.
- Practice, apply, exam focus, drills and paths live only in Stable. Their buttons in Beta switch to Stable, using the same saved progress.
