---
name: sq-motion
description: SkillQuest Beta's motion grammar - the sq-motion.ts helpers (reveals, feedback, hero beats, scroll-linked edge fades) and the rules every animation in web/src/beta must keep. Use before adding or changing any motion in the Beta edition.
---

# SkillQuest Beta motion (sq-motion)

The helpers live in `web/src/beta/sq-motion.ts`. They are plain DOM (no React), use the Web Animations API, and leave
nothing behind on the element when they end. Reuse one before writing a new animation.

## The rules (binding)
1. **Calm stills everything.** Every helper starts with `motionOn()`, which is false under Beta's Calm setting
   (`html[data-motion="calm"]`) or the system's reduced-motion setting. The finished state must already be on the
   page, so a skipped animation loses nothing. CSS motion reads the `--sq-dur-*` tokens, which Calm sets to 0 ms.
   Scroll-linked CSS animations are switched off under Calm too (`animation: none`), so Calm runs zero animations.
2. **Transform and opacity only** (plus the `scale` / `translate` properties). Never animate layout, colour washes
   over text, or blur on large areas.
3. **Effects answer learner events, never a timeline.** No idle loops; `filmstrip` is the one loop and it pauses on
   hover and focus and never moves under reduced motion.
4. **One effect per moment.** A hero beat (`halftoneDissolve`, `heroWord`) marks when it ends; check `beatFreeIn()`
   and start the next effect after it.
5. **Colours come from the `--fx-*` tokens**, read through `fx(name, fallback)` at the moment of the effect.
6. **Budgets live in `M`** (stagger 50, pop 200, flash 200, ripple 600 + 120 gap, and the rest); beta.css carries
   the same values as `--m-*` tokens. Change a value there, not in a call site.
7. **Overlays are aria-hidden;** the news is always said in words elsewhere.
8. Dark and restrained: no bright flashes over the page, no page backgrounds.

## The helpers
| Kind | Helper | Use for |
| --- | --- | --- |
| Kinetic type | `splitText`, `staggerReveal(el, {stagger, dur, budget, onWord})` | a line arriving word by word (words are `[data-w]` children) |
| | `lineReveal(lines, {stagger, dur, delay})` | headers and multi-line feedback, never terminal output |
| | `flap(chars, …)` | a figure turning over like a departures board |
| Feedback | `ripple(el)` / `flash(el)` | right / wrong answer |
| | `shiver(el)`, `shakeOnce(el)`, `knock(el, {dx, dy})` | a refused input; the answer card only; a nudge the way the action went |
| | `press(el)` | squash and spring on a press |
| Arrivals | `popIn(els, …)`, `holdIn(el, {hold})` | a group arriving in order; a held pause, then show |
| Marks | `glint`, `burst`, `sparkMark` | a hint landing, a step done, the sparkle the sound pairs with |
| Hero beats | `halftoneDissolve(el, {onPeak})`, `heroWord(word, kicker)` | the rare big moment (one at a time) |
| Lines | `drawLine(from, to)` | a link drawing itself between two elements |
| Loop | `filmstrip(win, strip, …)` | the one permitted loop |

Every helper returns quickly and is safe to call when motion is off (it returns 0 or does nothing).

## Scroll-linked edge fades (CSS)
Inner scrollers fade at the edge that has more content, driven by the scroll itself
(`animation-timeline: scroll(self)` with registered `@property` lengths `--b-ft` / `--b-fb` and a `mask-image`
gradient). See the "MASKED SCROLL EDGES" block near the end of `beta.css`. To add a scroller: add its selector to the
`:is(...)` list there **and** to the Calm `animation: none` rule beside it. Keep it inside
`@supports (animation-timeline: scroll())`, so browsers without it simply show a plain edge.

## Checking a change
- In the browser pane, set Calm and confirm `document.getAnimations().length === 0` after an action.
- Run `npm run check:release --prefix web` (it finishes finite animations and reads end states).
