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
