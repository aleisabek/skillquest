# Autonomous decisions (overnight pass, 2026-11-17)

Every judgment call made without asking, with how to undo it. Newest at the bottom.

## 1. Reviews before practice? (`reviewsFirst` in `web/src/today/loop.ts`)
- **What came up:** Next up could send you to overdue reviews before today's practice, or keep the vanilla order.
- **Chose:** the vanilla order (lesson → practice → apply → reviews), so both apps behave the same. `reviewsFirst()`
  returns `false` and is marked `TODO(Alei)`: it is your policy to set.
- **Files:** `web/src/today/loop.ts`.
- **Tweak:** make `reviewsFirst(due, cap)` return e.g. `due >= cap`. Nothing else needs to change.

## 2. Today's tiles: what gives way first (`useDashFit` in `web/src/today/Today.tsx`)
- **What came up:** at the larger text size Today's tiles did not fit and the grid scrolled.
- **Chose:** a measured drop-out ladder instead of fixed breakpoints. Order: the optional lab → the exam countdown →
  streak, reviews and weakest tracks → small print → the steps' second lines. The loop never goes.
- **Files:** `web/src/today/Today.tsx` (`data-priority`), `web/src/styles/shell.css` (`.sq-dash[data-drop]`).
- **Tweak:** change a tile's `data-priority` (4 goes first, 2 last). `check:layout` fails if the tiles ever scroll.

## 3. Where drills live
- **Chose:** Today's Practice and Apply run on Today's card; Terminal and SQL on Hands-on (a Labs / Terminal / SQL
  switch in the card header); exams, PBQs, interview reps and tickets under a Goals / Practice switch on Job prep.
  A run replaces its screen's card until you end it, and survives visiting another screen.
- **Files:** `web/src/drill/*`, `web/src/App.tsx`, `web/src/handson/HandsOn.tsx`, `web/src/jobprep/JobPrep.tsx`.
- **Tweak:** the menus are in `web/src/drill/Menus.tsx`.

## 4. Phone-width docks
- **What came up:** at 360px with the larger text, "Next up" clipped out of its button (this was already the case
  before tonight).
- **Chose:** on a dock narrower than 30rem the keycaps are hidden (a phone has no keyboard) and a long label wraps
  to two lines instead of clipping.
- **Files:** `web/src/styles/shell.css` (`@container sq-dock (max-width: 30rem)`).

## 5. Phone-width Hands-on header
- **What came up:** the new Labs / Terminal / SQL switch clipped the card header at 360 and 390px.
- **Chose:** on a card narrower than 27rem the back button shows only "‹" (it keeps its label for screen readers),
  the switch tightens, and the breadcrumb gives up its room.
- **Files:** `web/src/handson/HandsOn.tsx`, `web/src/styles/shell.css`.

## 7. Code review findings (the `code-review` skill, medium, on `ae83c65..HEAD`)
- **Recording inside React updaters (fixed).** Every drill recorded XP, mistakes and practice scores inside a
  `setState` updater, which React may run twice (it does under StrictMode in dev). Now each op reads the live run from
  a ref, records once, then sets state. File: `web/src/drill/drills.ts` (`patch`, `commit`, `live`).
- **Enter on a focused exam option (fixed).** After a mouse pick the option kept focus, and Enter picked the same slot
  on the next question. Enter on an option now presses the dock's main button. File: `web/src/App.tsx`.
- **Starting a drill during an exam (decided).** Options were: drop the exam silently (the bug), submit it as it
  stood, or refuse. Chose to refuse with a toast ("submit it first"): submitting for you would record unanswered
  questions as mistakes you never made. Tweak: `begin` in `drills.ts`.
- **Exam clock off-screen (fixed).** The timeout now lives in the always-mounted hook, so time runs out on any screen.
- **Apply after midnight (fixed).** Ticket and interview runs keep the day they started; the Apply step is ticked only
  for that day, as mixed sets already did.
- **Interview notes (fixed).** They were saved to storage on every keystroke; now kept in the run and saved when you
  reveal the answer, move on or end.
- **`start.apply` duplicated the run builders (fixed):** `ticketRun` / `ivRun` are shared.
- **`reviewsFirst` always false (kept on purpose):** it is your `TODO(Alei)` policy (decision 1).
- **Eight copies of `pad` (not changed):** an existing pattern in every screen file; a shared helper is a later tidy-up.

## 8. Security review (the `security-review` skill)
- No findings at confidence 8 or higher. Traced: the only HTML sink is `<Rich>`, fed only by build-time content;
  journal answers, typed commands, queries, query results, notes and PBQ answers render as text; the React app has no
  backup import, so nothing bypasses `sanitizeBackup`; `new Function` only runs the repo's own files.
- Note kept from it: a `web/dist` built on a machine that has the git-ignored `src/private.js` includes it (as the
  vanilla build does). Do not publish that file.

## 9. Interleaving review (the `learning-framework:interleaving` skill)
- The mixed set follows the research (lesson first, then mixed; the summary warns that mixed sets feel harder).
- One recommendation, NOT applied: interleaving helps most when mixed items must be told apart. Choosing the "older
  skills" from the same domain as today's lessons (ports next to protocols) would help more than any older skill.
  That choice is `mixOlder` in `src/mix.js` (corrected: not `engine.js`, and it already picks one same-track skill; see decision 12), which needs your say-so. Logged in the roadmap.

## 10. The Guide's lesson practice (wired, not removed)
- **What came up:** the Guide still said "Practice · not connected in this preview".
- **Chose:** a real button, "Practice <lesson> →", that starts six fresh problems on that lesson's skill on the Guide's
  card, exactly like the vanilla lesson button (`startSkill(s, 6, null)`: no plan mission). Not shown for a locked
  lesson. Files: `web/src/guide/Guide.tsx`, `web/src/drill/drills.ts` (`start.skill`), `web/src/App.tsx`.

## 11. Milestone 2 friction fixes (from the layout runs and screenshots)
- **Guide practice button cut at 360 (fixed).** "Practice <long lesson name> →" did not fit; it is "Practice now →"
  with the lesson name in its tooltip (the name is already in the text above it). File: `web/src/guide/Guide.tsx`.
- **A Terminal/SQL set could not be left mid-task (fixed).** The dock's quiet slot was "Show answer", so ✕ End only
  appeared after a task was settled (the flaky 1366 failure: "Today does not show Apply as done"). ✕ End is now
  always the quiet slot; Show answer moved into the card beside Skip. `check-layout` asserts End is there.
  Files: `web/src/drill/Drill.tsx`, `web/scripts/check-layout.mjs`.
- **Command box squeezed to nothing at 360 with larger text (fixed).** The input row wraps; the box keeps ~12
  characters and has a "type a command" placeholder. File: `web/src/styles/shell.css`.
- **"Reveal model answer" cramped at 768 (fixed):** now "Reveal answer".
- **Classic nav strip cuts the last tab on narrow widths (kept).** It is a sideways-scrolling strip by design; an edge
  fade to show there is more is in the roadmap.

## 6. Layout checks, one size per run
- **What came up:** one run over all five sizes outlived the 10-minute command limit and left 14 headless browsers.
- **Chose:** one size per run (`node scripts/check-layout.mjs 360`, then 390, 768, 1280, 1366), and only processes
  whose command line says `--headless` were stopped. Your own browser windows were never touched.

## 12. The V2 council (V2_FULL_COUNCIL_PROMPT.md)
- **Round 1** ran as six parallel subagents on one shared brief, so the answers were blind. **Round 2** (blind peer
  review) was written in one pass by the session, with the answers shuffled A-F, to keep the cost down; the skill
  allows this. Revert: rerun round 2 as subagents if you want it fully independent.
- **The brief had three errors**, caught by the advisors who read the code and checked by the session before the
  verdict: the Look switcher already has swatch tiles; `mixOlder` is in `src/mix.js` and already same-track; the
  exam dock already shows per-question states. The report says so, and the roadmap and spec are corrected.
- **Assumed** you are still studying in the vanilla app (your progress key is `skillquest-v1`). That is why the
  report puts "which app until the exam" first, as a decision for you, instead of building React ports straight away.
- **Assumed 60 s per question**, the content's own "up to 90 questions in 90 minutes" (`src/exam.js:61`), over the
  prompt's 90 s. Checked only inside the repo; CompTIA's page was not re-read tonight.
- Nothing was built; only the report and these doc corrections were committed.


# V2 upgrade (MASTER_V2_UPGRADE_AND_AUTO_RESUME.md, 2026-11-17)

## V2-1. reviewsFirst() threshold
- **What came up:** when should Today's Next up send you to reviews before Practice and Apply?
- **Chose:** reviews first when `due >= REVIEW_CAP` (a full day's worth waiting), or when the exam date is 14 days away
  or less and `due >= ceil(REVIEW_CAP / 2)`. Lessons always stay first. Close to the exam, keeping what you know beats
  adding new material; far from it, practice while the lesson is fresh matters more.
- **Files:** `web/src/today/loop.ts` (`reviewsFirst`, `REVIEWS_EXAM_WINDOW`).
- **Tweak/revert:** change `REVIEWS_EXAM_WINDOW` or the two comparisons; `return false` restores the vanilla order.

## V2-2. Exam pace and navigation
- **Chose:** pace at 60 s a question (the content's "up to 90 questions in 90 minutes"), shown as "1:40 ahead" /
  "behind" / "on pace" inside the clock pill; the words hide on narrow cards (`.sq-pillword`) but stay in the timer's
  aria-label. Dock segments jump on click (any width; on phones they are thin, so "Next flagged" + the N key is the
  phone and keyboard path). The dock shows up to 90 segments in an exam (60 elsewhere).
- **Files:** `web/src/drill/Drill.tsx`, `web/src/App.tsx` (N key), `web/src/styles/shell.css`, `web/scripts/check-layout.mjs` (asserts).
- **Revert:** `EXAM_PACE` in `Drill.tsx`; drop `jump` from the exam's slots.

## V2-3. Exam-focus port without the acronyms round
- **What came up:** the vanilla session has four stops; web/ has no acronyms drill.
- **Chose:** port the other three (PBQ round, weakest Security+ skill, 20-question exam when none in the last 3 days),
  done-ness read from saved data only. The weak-skill stop counts as done when that skill was practiced today
  (`mastery[id].last`), instead of the vanilla `sWeak` flag, so web/ saves nothing new.
- **Files:** `web/src/today/loop.ts` (`focusStops`), `web/src/today/Today.tsx` (`Focus`), `web/src/App.tsx` (`onFocus`).
- **Revert:** remove `<Focus>` from `TodayStage`.

## V2-4. CI for web/
- **Chose:** a separate `web` job: `npm ci && npm run build` (tsc, the per-look contrast check, vite). check:layout
  stays manual: it needs a desktop browser and minutes per size.
- **Files:** `.github/workflows/test.yml`.

## V2-5. Wrong-option reasons for every generator
- **Chose:** each reason is either a definition of the option picked ("Smishing is phishing by text message") or a
  fact worked out from the question's own numbers ("That swaps the fields: cron lists the minute first (19), then the
  hour (5)"). A definition never claims more than the option means, so it stays true for every random scenario.
  Computed reasons use the same values the generator used to compute the answer. Floor in
  `tests/feature-why-wrong.js` raised from 41 to 132 (every generator), so a new generator without reasons fails the suite.
- **Found and fixed:** the cloud "Leaked key response: what comes right after" generator never produced a question
  (4 steps minus the current one left only 2 wrong options, and `mcq` needs 3). It now offers the step you just did as
  the third wrong option.
- **Files:** `src/generators.js`, `tests/feature-why-wrong.js`. Revert: lower FLOOR; the reasons are the last argument of each `mcq(...)`.
