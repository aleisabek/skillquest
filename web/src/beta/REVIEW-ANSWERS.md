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

## Added after the reply: the scan light, on trial

Both candidates are now built over the still haze, so Alei can compare them before one is kept.

- **Radial glow (the default):** a wide copper light behind the centre of the page. It slowly breathes, a little brighter and larger and then back, over 9 seconds.
- **Blended band:** a tall, feathered band of light that drifts down the page every 16 seconds.

How to choose:
- Add `?light=glow`, `?light=band` or `?light=none` to the link.
- The choice is remembered on this device, like `?edition`.

Both blend into the haze (`screen`). In calm they hold still: the glow at its middle, and the band parked a third of the way down. Once one is chosen, the other and the link switch can be removed.
