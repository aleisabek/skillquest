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
