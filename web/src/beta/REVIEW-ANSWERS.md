# Beta edition: answers to OTHER-AI-REVIEW-2026-11-25

This covers what the Beta edition (`web/src/beta/`) does about each item in the review. Stable is unchanged.

## The major item: 3D and the terminal

This item was already approved in 139-prototype-review, and it is now built.

**The 3D**
- A far, still haze sits behind everything.
- The frame is an open window, marked by four copper corner brackets.
- Cards are glass at four depth tiers.
- The main pair is mirrored: one leans 7° one way, the other 7° the other way.
- Cards lean away from the mouse.
- These stay flat: the rail, the top bar, the dock, the tabs and the lists.

**Phone and calm**
- On a phone the depth is ×0.6 and nothing tracks the mouse.
- Calm keeps the depth but nothing moves.

**The terminal**
- It is a front glass panel that floats over the page.
- It settles flat while you type in it.
- On a phone a Terminal tab opens it.

**Added after the review:** every glass card now has a visible glass edge.
- The edge shows on the side that tilts toward you.
- Its width follows the tilt: about 4px at rest, wider as the mouse leans the card, and gone when the card settles flat.

## The six minor items

1. **Today keeps its one-line summary.** Under the next step it reads "Also today …, Review …, Streak …".
2. **Study's state colours match the roles.** Right is green, missed is red, and due or with a hint is amber. This applies to the options, the verdict, the score and the progress strip.
3. **Guide's changed bit and the "See it" file card.**
   - On the "See it" pages of the Permissions lesson, a file card sits beside the lesson.
   - It is the same inspector the lab uses, so there is no new wording. It shows owner / group / others for each file, and the bit that changes is soft green and underlined.
   - Its Before / After toggle is the existing "Start state / After the fix" toggle.
4. **Hands-on keeps everything listed:**
   - the rwx readout, with Start state / After the fix;
   - the console transcript (the run sheet);
   - the Unverified badge;
   - the 6-character completion code.
5. **Review's mastery bar is always visible.** It shows even when it is empty or every count is zero: the bar's track stays drawn, and the legend shows the zeros.
6. **One main action colour.** Copper #f49352 is used only for the one main button on each screen, with the current item and the brackets as quiet accents.

## Not changed

- No content or wording changed. Beta's pages reuse Stable's words.
- Practice, apply, exam focus, drills and paths are only in Stable. Their buttons in Beta switch to Stable.

## Added after the reply

**The scan light: the radial glow (Alei's pick)**
- Alei compared both and kept the radial glow as less distracting. The band and the `?light` switch are removed.
- The glow is recoloured to fit: cool signal blue at the core, with a faint copper rim where it meets the haze.
- It breathes over 9 seconds, blends in with `screen`, and holds still in calm.

**A signal colour instead of orange on labels**
- Section headings ("Watch it", "Recall", "Question"…), the current chapter, the title rule, the Today loop ring and the newest hint are now signal blue (#8ecfe6), not copper.
- Why:
  - Copper is the one main action colour (item 6), so putting it on labels weakened the main button.
  - A cool blue against warm copper makes the one action stand out.
  - It reads like an operations console, which fits a security study app, and stays dark and restrained.
- At this point copper was only on the main button, the brand and the current page in the rail. It has since been removed (see "No orange left" below).

**Tilt toward the pointer**
- Alei found the cards swinging away from her when she hovered the Next button.
- Cards now turn toward the pointer: the corner nearest the mouse comes forward.
- The tilt is capped at 10° side to side and 5° up and down.
- The glass edge follows, since it uses the same numbers.
- This reverses the approved "lean away from the mouse", at Alei's request.

**A night-watch palette (Beta only; Stable's Watchfloor is unchanged)**
- Alei found the Watchfloor colours (graphite, bone, copper everywhere) dull and unrelated to learning.
- Beta's palette now tells one story, with one colour per meaning:
  - **Room:** deep ink-navy in place of grey graphite. A focused night study session, or a security operations floor after dark.
  - **Instruments:** signal blue (#8ecfe6) for headings, progress, the current page, the selected item, pressed toggles, focus rings and lesson diagrams.
  - **Lantern:** copper (#f49352) only for the one next action (the main button and links) and the brand.
  - **Quest gold (#f2c86b):** for what you have earned (XP, the streak) and as the diagrams' second ink.
- The role colours (Learn, Practice, Apply, Review) and right / missed / due are unchanged.

**No orange left: a button colour you choose (Beta only)**
- Alei found the orange accents unattractive, so copper is gone from Beta.
- The one main action colour (item 6) is now a setting: ⚙ → **Button colour**, saved on this device.
  - **Violet** (#a99cf2, the default): the SkillQuest brand colour.
  - **Quest gold** (#f2c86b).
  - **Signal blue** (#8ecfe6).
  - **Phosphor** (#b4f05e): terminal green, the "hacking" option.
- The choice drives the main button, the brand, links, the corner brackets, the terminal prompt and the glow's outer rim. Each option has its own dark text colour, so the button label stays readable.
- Item 6 still holds: one main action colour per screen. Only which colour it is can change.
- Stable is unchanged and never gets the setting.

**Dark, polished button colours (replacing the light set above)**
- Alei found the light set (violet, gold, signal blue, phosphor) gamified and too bright. She wants dark, shiny colours that feel serious and fit the hacking theme.
- The four choices are now dark metals. Emerald is the default.
  - **Emerald** (#0f6a47).
  - **Cobalt** (#1c4aa8).
  - **Crimson** (#8c1c30).
  - **Gunmetal** (#3a4558).
- **Shiny:** the main button is lit from above. It has a lighter top, the colour in the middle and a shaded foot, a hairline highlight on its top edge and a soft coloured shadow under it. On hover a glint sweeps across it (none in calm).
- Text uses of the colour (brand, links, brackets, the terminal prompt) use a lighter shade of the same hue (`--actInk`), so they stay readable on the navy.
- Signal blue and gold are deepened to match: signal is now #5aa8cc and gold #d4a64a.

**Stable's rail and header, in Beta**
- Alei likes Stable's curved sidebar and header format, which fit the futuristic 3D look.
- **The rail:** full height and solid, with its outer edge bowing out in long elliptical corners. That edge is lit in the button colour.
  - The SQ monogram is metallic type.
  - It uses Stable's line icons over small mono labels, in Stable's order.
  - One marker glides to the current page. It uses Stable's `useGlide`.
- **The header:** Stable's telemetry strip. The numbers come first as small mono labels with their values. The track picker, the Beta tag and ⚙ sit at the end.

**Each colour brings a matching room**
- Alei found the blue instruments clashed with some of the button colours. Choosing a colour now changes the whole room to fit it, not just the button.
- The room, panels, lines, glass rim, the scan glow and the instrument colour (headings, progress, the current page) all follow the choice:
  - **Emerald:** a deep green-black room with sea-glass teal instruments (#5fb8c0).
  - **Cobalt:** the navy night-watch room with cobalt-blue instruments (#6a9fe0).
  - **Crimson:** a wine-black room with dusty-rose silver instruments (#c7a3ad). These are kept clear of the red that marks a missed answer.
  - **Gunmetal:** a graphite room with steel instruments (#9fb3c8).
- These stay the same in every room: the role colours (Learn, Practice, Apply, Review), right / missed / due, and gold for XP and the streak. They carry meaning, so they never change with the theme.

**The palette, rebuilt with tools and the 60-30-10 rule**
Alei supplied a tools-and-rules guide (uicolors.app, coolors.co, khroma.co, and the 60-30-10 rule). The four rooms are now built from it rather than by eye.
- **uicolors.app:** each button colour was expanded into its 11-step scale (50–950). Every room colour comes from that scale.
- **60% main, the room:** the scale's 950 step sunk into Void (#05080c), so the hue is felt, not seen. Lines are the hue greyed with Steel Mist (#9fb4c7) first, so edges read as metal, not colour.
- **30% second, quiet:** text and the instruments (headings, progress, the current page) are Steel Mist leaning a little toward the hue. Before, the instruments were a saturated blue that competed with the button. That was the "tacky" clash.
- **10% loud:** only the one next action. Its fill is the scale step nearest the metal, with the steps two either side as its lit top and shaded foot.
- **WCAG contrast,** checked by script for every text pair in all four rooms:
  - body text on the room: 16:1 or better;
  - secondary text: 9.8:1 or better;
  - faint text: 7.1:1 or better;
  - instruments: 8.6:1 or better;
  - link ink: 6.9:1 or better;
  - the button label on its fill: 6.2:1 or better.
- **Crimson's link ink** leans pink (#e09aab) so it can't be confused with the red of a missed answer.
- **Not used:**
  - Khroma learns Alei's own taste from 50 picks, so that is for her to try.
  - Coolors suits browsing whole new palettes, which this round didn't need.

**No longer monochrome: a real second colour and a contrasting loud one**
The direction note (2026-11-26, "the Beta still reads as monochrome") found that each look was one hue plus dark: the button, the ring, the dots and the bars all shared it, and there was no visible 30% second colour. Changes, with the highlights, shadows and glass depth left exactly as they were:
- **Four looks, each a room, a shared second colour and a contrasting loud colour:**
  - **Forest:** a green room with a **brass** loud. This is the default.
  - **Midnight:** a navy room with an **amethyst** loud.
  - **Wine:** a wine-black room with a **teal** loud.
  - **Graphite:** a graphite room with a **cobalt** loud.
  - The loud colours come from their own uicolors.app scales. Each is a different hue from its room and from Steel Mist.
- **30% second, Steel Mist (#9fb4c7) in every look, used visibly:**
  - secondary text;
  - headings, progress, dots and borders;
  - the current page in the rail;
  - the frame brackets;
  - a mist tint on the flat panels and the four step cards.
- **10% loud, only where it draws the eye:**
  - the main button;
  - the Today ring;
  - the current step card.
  - The other step cards are quiet mist, whatever their role. XP and the streak are now plain ink, so there is only one loud colour per screen.
- **WCAG:**
  - button labels on their fill: 4.5:1 or better (Wine's teal is the lowest);
  - the loud ink on the room: 7.7:1 or better;
  - Steel Mist on every room: 8.7:1 or better.
- **Kept:** right, missed and due keep their colours, because they carry meaning.
- **Reset:** the setting is now called **Look**. An old saved choice falls back to Forest.
