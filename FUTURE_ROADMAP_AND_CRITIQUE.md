# Future roadmap and critique

Written 2026-11-17, after the overnight run on `redesign-fable-5-2`. These are the items that were not done that
night, and why. Nothing here was blocked by the 3-attempt circuit breaker: every check passed within its attempts.
Decisions made that night are in `AUTONOMOUS_DECISIONS.md`.

## Needs your say-so (engine or policy)

1. **Same-objective interleaving** (`mixOlder` in `src/mix.js`). *Corrected 2026-11-17 by the V2 council:* it already
   takes one older skill from the same **track** as today's lessons (`mix.js:33`). The open step is narrower: the `sec`
   track spans all five SY0-801 domains, so pick by the generators' SY0-801 objective tags instead. Engine behaviour,
   so it waits for you. See `V2_FULL_COUNCIL_REPORT.md`.
2. **`reviewsFirst()`** in `web/src/today/loop.ts` (your TODO). When should Next up send you to reviews before Practice?
   For example, when the due count is over the day's cap, or over half of it. Today it keeps the vanilla order.
3. Spec section 13, questions 2, 4 and 5 (`nextDensity`, the classic evidence sheet, `evidenceMode`) are still open.

## Worth doing next (no decision needed)

4. **Put `web/` in CI.** `.github/workflows/test.yml` runs the root `npm test` and the WSL labs only. A job that runs
   `npm ci && npm run build` in `web/` would catch type and colour-contrast breaks on push. `check:layout` needs
   Chrome or Edge and about 3 minutes per size, so it may be better kept as a manual or nightly job.
5. **Edge fade on the Classic nav strip.** On narrow widths (768 with larger text, phones) the last tab is cut where the
   strip scrolls sideways. A fade at the right edge, shown only while there is more to scroll, would make that read
   as "more this way" instead of "clipped".
6. **One `pad()` helper.** Eight screen files each have the same two-digit `pad`. Move it next to `Icon` in
   `shell/AppShell.tsx` and import it.
7. **Last-resort scroll at 360x640** is 1.4 to 2.0% of study steps (it varies with the generated items). The goal in
   the spec is to keep it under 2%; the long SQL and subnetting items are what still need it.

## Critique (honest)

- The drill code is large (`Drill.tsx` holds every drill's card and dock). It works and is checked end to end, but a
  split per drill kind (`drill/set.tsx`, `drill/exam.tsx`, ...) would make it easier to change one without reading all.
- The layout check is strong on "nothing scrolls or clips" and on recording, but it does not judge looks. The
  screenshots that night found two problems it could not see: a command box squeezed to nothing, and a cramped dock
  label. Both are fixed; a minimum-width rule for inputs in the check would catch the first kind next time.
- No numbers in the app are invented: dials show shares retained or steps done, never "readiness".

## V4 ideas for later (SKILLQUEST_V4_CLAUDE_HANDOFF.md section 5, recorded Nov 18, 2026)

None of these is built. Each one keeps the decision and the later form the handoff gave it.

| Idea | Decision | Later form, or why not |
| --- | --- | --- |
| Pre-Flight Diagnostic | Deferred | Pilot three optional questions before an untimed drill, then offer a harder set or the related lesson. Starting a drill directly, and the timed-exam rules, stay as they are. |
| Predict What Breaks | Deferred | Extend one existing Permissions or IAM scene: ask for a prediction, show a simulated access result, then the least-privilege fix. No exploit reproduction. |
| Distractor Patterns | Deferred | Authored tags on wrong options; record tagged attempts from then on. The due queue and the two-day mistake clearance stay. The mistake journal keeps only the last pick and a miss count, so past distractor counts cannot be rebuilt. |
| Orbital skill topography | Omit 3D | A labelled 2D prerequisite diagram is easier to scan; the build spec excludes a 3D renderer. |
| Packet-trace navigation | Omit from navigation | Screen changes need a direct response. A short trace the learner starts could explain one Guide scene. |
| Acoustic or velocity-reactive glass | Omit | Cursor or typing speed says little about the task, and reactive blur makes reading less stable. |
| Scrubbable replay | Defer an authored replay | Guide scenes can step through defined states. Saved progress cannot rebuild every past state of the app. |
| Magnetic command palette | Omit radial controls | Pointer-centred targets are less predictable. A standard searchable launcher, only if a navigation gap remains. |
| Weather or time-driven atmosphere | Omit automatic themes | Automatic effects compete with the chosen look, and weather data needs the network (the app is offline). |
| Zero-chrome inspection lens | Defer explicit inspection | Use Inspect, focusable annotations or Evidence; a hover-only lens leaves out touch and keyboard users. |

Conditions still open from V4 itself: the Teach It Back pilot covers five cards (c7, c9, c26, c27, c377). Widen it only after it has been used for a while. The Cloud Security path depends on the engine's gate (Security and Networking first) and is offered only once that track is open.
