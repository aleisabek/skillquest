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

## V2-6. Wrong-option reasons for every fixed question
- **Chose:** all 117 remaining fixed QUIZ questions (linux, net, support, qa, code, sql, cloud, offsec) got a reason
  per wrong option, written in the same lowercase style as the Security+ ones ("that would be 744: ..."). Question
  text is unchanged, so saved progress (keyed by track + question text) is untouched. `COMPLETE` in
  `tests/feature-why-wrong.js` now lists every track, so a new fixed question without reasons fails the suite.
- **Files:** `src/content.js` (7th element of each QUIZ entry), `tests/feature-why-wrong.js`. Revert: drop the 7th
  element; shorten `COMPLETE`.

## V2-7. "First moves" ordering PBQs: Cloud, SOC triage, Red Team
- **Chose:** three new `pbqOrder` tasks next to `irOrder`: `cloudOrder` (leaked access key: contain, investigate, undo,
  clean the source, prevent; SY0-801 4.7, 4.5; counts toward cloud "Leaked key response"), `socOrder` (Tier 1 alert
  triage; 4.4, 4.8; sec "Monitoring & alerting"), `engageOrder` (authorized engagement phases, process only, no
  techniques; 5.5; offsec "Scoping & authorization"). Objective numbers come from the SY0-801 list already in
  `src/exam.js`. Each has random scenario details. The offsec safety test now also scans PBQs that count toward an
  offsec skill.
- **Files:** `src/pbq.js`, `tests/feature-offsec-safety.js`. Revert: remove the three builders and their PBQ_STATION rows.

## V2-8. A guess is not a proven day
- **Chose:** `recordSkill` adds a "right day" (`rd`, which Strong needs two of) only for a right answer marked sure.
  Guessed, hinted or flagged right answers still raise the score a little, as before. Callers that have no
  sure/guess step (PBQ, acronyms, labs) already pass `true`. Test 8 in `tests/feature-twoday.js`.
- **Files:** `src/learning.js:39`, `tests/feature-twoday.js`. Revert: drop `&& sure` from the `rd` condition.

## V2-9. Same-objective interleaving
- **Chose:** `mixOlder` prefers an older skill in the same SY0-801 domain as a plan skill when both carry domain tags,
  and otherwise keeps the same-track rule. 12 of 37 sec skills have no SY0-801 tags on their generators; I did not
  invent tags for them, because the tags also drive the exam's domain drills (`src/exam.js:91`). Those skills keep
  the old behavior. New `tests/feature-mix-domain.js`.
- **Files:** `src/mix.js`, `tests/feature-mix-domain.js`. Revert: restore `same = sameT[0]`.

## V2-10. Roadmap quick wins in web/
- **Chose:** one exported `pad()` in `shell/AppShell.tsx`, imported by the eight screens that each had a copy; and an
  edge fade on the Classic nav strip, shown only on the side where there is more to scroll (`data-more` set by
  AppShell, a CSS mask so it fits every look).
- **Files:** `web/src/shell/AppShell.tsx`, `web/src/styles/shell.css`, the eight screen files. Revert: per file.

## V2-11. 50/50 split for artifact-heavy questions
- **Chose:** a question whose prompt holds a `<pre>` or `<table>` (logs, IAM JSON, firewall and SQL tables) is marked
  `data-artifact` (`hasArtifact` in `study/StudyStage.tsx`, used by Study and by drill sets). At 1024px and wider its
  card widens to 68rem and, once the card is 46rem or more (the PBQ split's threshold), splits 50/50: artifact and
  question left, options and feedback right. Under 1024px nothing changes. PBQs already split this way. Checked at
  1280 (two ~501px columns), 768 (one column) on a synthetic card, since artifact items come up at random.
- **Files:** `web/src/study/StudyStage.tsx`, `web/src/drill/Drill.tsx`, `web/src/styles/shell.css`. Revert: drop the
  `data-artifact` attribute.

## V2-12. Focus lighting
- **Chose:** static dimming, no new motion. Today: while a loop step is next, the other steps step back (opacity .78,
  done ones .6) and the next one gets a soft accent pool; hover or keyboard focus restores any step. Job prep: locked
  goals at .62. An unflipped Study card: the prompt sits in a soft accent pool and the hidden-answer panel steps back
  until you flip. Only the transitions move, and Calm removes them.
- **Files:** `web/src/styles/shell.css`. Revert: delete the three "Focus lighting" blocks.

## V2-13. Guide scene step transitions
- **Chose:** the scene's CSS already cross-fades every element between steps. On top, the elements whose look or
  words changed on this step glow once (an accent `drop-shadow` on `filter`, which the scene's transitions never
  touch). Not on a scene's first picture, never in Calm (`glow()` checks `motionOn()`; checked: 9 glows in Full, 0 in Calm).
- **Files:** `web/src/guide/Scene.tsx`, `web/src/motion/motion.ts`. Revert: remove the `useLayoutEffect` in ScenePicture.

## V2-14. Semantic highlighting
- **Chose:** `web/src/study/highlight.ts` colors JSON (IAM: "Deny" as bad, "Allow" as ok, wildcards as warn), HTTP
  (method, header names, status by class), SQL (keywords, strings, comments) and command lines (command, flags,
  strings) inside `<pre>`/`<code>` in content. It reads textContent and writes only text nodes and spans, so it can
  never create markup. Prose and logs are left plain (`detect` returns null). Colors are `--sq-syn-*` tokens derived
  from each look's accent/ok/bad/warn, so all 7 looks get them; weight backs up color. Tokenizer checked lossless on
  JSON, HTTP request and response, SQL and CLI samples.
- **Files:** `web/src/study/highlight.ts`, `web/src/study/StudyStage.tsx` (Rich), `web/src/styles/tokens.css`,
  `web/src/styles/shell.css`. Revert: remove the `useLayoutEffect` in Rich.

## V2-15. Phone diagram/prompt balance
- **Chose:** on a narrow, tall lesson pane (`sq-lesson` container under 27rem wide and 24rem or more tall: phones at
  360-390), the scene takes the height its shape needs, up to 58% of the pane, and the caption strip gets the rest
  instead of a fixed 8.2em box. Measured with `check:layout 390`: scene captions that needed scrolling went from 183
  (without the block, same build otherwise) to 117.
- **Files:** `web/src/styles/shell.css`. Revert: delete the `@container sq-lesson (max-width: 27rem)` block.

# V3 polish (2026-11-17)

## V3-1. Exam pace: what "on pace" means (`web/src/drill/pace.ts`)
- **What came up:** Q1 at 19:49 read "0:11 BEHIND": the old math compared used time with answered × 60 s, so the
  question you were still on had no time at all.
- **Chose:** the question you are on keeps its allowance. BEHIND only once used time passes (answered + 1) allowances;
  AHEAD by what the answered questions were worth beyond the time used; otherwise ON PACE. The allowance is the exam's
  own (seconds / questions), so a 90-minute, 45-question exam gets 120 s, not a fixed 60 s. Clock and pace both read
  the wall clock (`examLeft`), so a slept tab cannot drift them. Tested in `tests/feature-v3-web.js`.
- **Tweak:** the 10-second dead band is the two `>= 10` checks in `examPace`.

## V3-2. ✕ End on a running exam
- **Chose:** its own dock slot left of ⚑ Flag (the dock is now 4 slots for an exam: `data-slots="4"`), with `Esc`. A blank
  exam ends at once; once anything is answered the first press turns it into "✕ End, discard?" and the second ends it.
  Ending records nothing (no partial score), the same as leaving any run. On a narrow dock the word goes and the ✕ stays
  (with its aria-label), so all four buttons stay on one row at 360px.
- **Also:** `Esc` reaches ✕ End from inside a Terminal/SQL answer box (Esc types nothing there).
- **Files:** `drill/Drill.tsx` (slotsFor, DrillDock), `drill/drills.ts` (`quit`, `quitAsk`), `App.tsx`, `styles/shell.css`.

## V3-3. The question grid lives on the count, not a fifth button
- **What came up:** a "▦ Grid" button wrapped the dock onto two rows even at 1280px.
- **Chose:** the dock's count (`01/20 ▴`) is the button, plus `G`. Esc or a tap outside closes it. `B` jumps to the next
  blank question (exam triage next to `N`, next flagged). The `.sq-count` text stays exactly "01/20": the layout check
  reads it, and an arrow inside it broke every exam walk at 360px (fixed before the commit).

## V3-4. One motif per look, and no "Daylight" look
- **What came up:** the brief named "Watchfloor (Dark & Daylight)", "Cosmos", "Matrix", "Arctic". The app has 7 looks
  and every one is dark (spec, check-tokens rule 3, and your standing "no bright themes" preference).
- **Chose:** no light look was added. Each existing look got a motif: Watchfloor radar rings + corner crosshairs (both
  layouts), Warp hyperspace streaks, Future horizon floor grid, Aurora nebula dust + orbital arc, Solar contours +
  horizon glow, Glacier crystal lattice + frost line, Jade column traces + circuit nodes. The planet stays only on Warp
  and Aurora. Each motif is the look's own token color painted through an SVG mask, so no color lives in an SVG and
  contrast checks (on panel colors) are unaffected; opacities .07-.30 behind the panels.
- **Files:** `web/src/styles/motifs.css` (generated once; the generator was a throwaway script), `shell/AppShell.tsx`.
- **Tweak:** each look's `--sq-mo-a-o` / `--sq-mo-b-o` is its strength; `--sq-planet-display: block` brings a planet back.

## V3-5. Celebrations fire on a RISE, not on a mount (`useMilestones`)
- **Chose:** one hook, `motion/hooks.ts useMilestones(scope, values)`, remembers each value for the page's life and
  marks a key for ~1.4 s when it goes up. The first sighting never celebrates (opening the app on a finished day plays
  nothing), and a screen that re-mounts still sees the rise (finish Learn in Guide, come back: Today celebrates).
  Every effect is an overlay resting at opacity 0 inside its host; Calm plays none of them.
- **Where:** Today (step card burst, dock pulse, streak cell fill, dial ring at 4/4), Hands-on (VERIFIED scanline,
  per lab), Guide (READ stamp + area counter tick), Study and drills (combo shimmer at 3+ right in a row, never in an
  exam), finished drill / PBQ / exam (dial ring burst).
- **Deviation:** Finish moves straight on to the next lesson, so the finished lesson's header badge is already gone.
  The stamp also plays on that lesson's ✓ in the list, where it is still on screen.

## V3-6. Prerequisite pills
- **Chose:** a locked level shows each prerequisite as a pill ("Networking L1 0/70 ›") that starts a Study session on
  that track. Data from the engine's own `PATH.after` and `trackL1Avg` (floored like `unlockText`).
- **Files:** `jobprep/goals.ts` (`needs`), `jobprep/JobPrep.tsx`, `styles/shell.css`.

## V3-7. Field kit (Wave 2, uniqueness)
- **Chose:** a quick reference opened by "⌗ Kit" in the nav or `?`: SY0-801 ports (with what each encrypted protocol
  replaces), defender/admin Linux and network commands, read-only AWS and Azure audit commands, the 14 ATT&CK tactics
  with what a defender watches for, the OWASP Top 10 risks with first-line prevention (named, not ranked), and the
  keyboard. One search box over everything. **Closed book while a practice exam runs**, as on the real exam.
- **Safety:** the red-team section is the defender's view only. `tests/feature-v3-web.js` runs the Offensive Security
  safety scanner's own patterns over every line of the kit.
- **Files:** `web/src/ref/reference.ts` (data), `web/src/ref/FieldKit.tsx`, `shell/AppShell.tsx`, `App.tsx`.

## V3-8. Biggest-gain domain (Wave 2, uniqueness)
- **Chose:** Job prep's exam pane names the domain where practice moves the score most: weight × share of its fixed
  questions not retained (ties to the heavier domain). Honest: built from the same retained counts already shown.
- **Files:** `jobprep/lever.ts`, `jobprep/JobPrep.tsx`.

## V3-9. Backups in the React app (Wave 2, robustness)
- **What came up:** progress in the React app could only live in one browser; there was no export or import.
- **Chose:** Look → "Progress on this device": ⤓ Save a backup / ⤒ Import. Same file format as the vanilla app's
  backup, so a file from either opens in the other. Import goes through the engine's `sanitizeBackup`, **merges by
  default** (`mergeProgress`, nothing lost), and first copies the current save to
  `skillquest-web-v1.before-import-<time>` (newest 3 kept). "Replace instead of merge" asks first. Importing is also the
  way out of a blocked save (one that could not be read): the unreadable copy stays aside. Checked in the browser:
  a non-backup file is refused, a good one merges, a corrupted save recovers.
- **Files:** `state/store.ts` (`backupText`, `importBackup`), `theme/ThemeSwitcher.tsx`.

## V3-10. Exam time-out after sleep (Wave 2, robustness)
- **Chose:** besides its timer, the exam checks the wall clock whenever the tab becomes visible or focused, so a laptop
  that slept through the end submits it on wake instead of showing 0:00 and waiting.
- **Files:** `drill/drills.ts`.

## V3-11. Way back from a Study session (Wave 2, usability)
- **Chose:** a session started from another screen (a prerequisite pill, Review's Drill, Job prep's Drill weakest)
  remembers where it came from; when it is finished the dock's middle slot becomes "‹ Job prep" (or that screen).
  Choosing a screen in the nav forgets it. Review's empty states already explain themselves; left as they are.
- **Files:** `App.tsx` (`studyFrom`), `study/Dock.tsx` (`back`).

## V3-12. Waves 1 and 2 in one commit
- **What came up:** Wave 2 work started while Wave 1's layout check ran, and both touch `App.tsx`, `Drill.tsx` and
  `shell.css`, so they cannot be split into honest separate commits.
- **Chose:** one checkpoint commit for both waves, after the full test suite and all five layout sizes passed on it.

## V3-13. Layout checker landed on a passed lab (768 flake)
- **What came up:** one 768 run failed with "Illegal invocation": the checker's lab counter moves on with every walk,
  including retried ones, so it can wrap round to a lab it already passed, which shows "Passed on…" instead of a code box.
  A rerun passed.
- **Chose:** the checker picks the next lab not yet marked done (and skips the code steps when every lab is done),
  instead of weakening any assertion. The app was right; the test was wrong.
- **Files:** `web/scripts/check-layout.mjs`. **Revert:** restore the one-line `LABS[bench++ % LABS.length]` pick.

## V3-14. One 1366 run came up short (Wave 3)
- **What came up:** the first Wave 3 run at 1366 reported "the recall page was never shown" and "no mistake retry was
  answered". The same run verified only 2 of 14 labs, so the walk itself ran short (a slow browser), not the layout.
  No app code changed between it and the clean 1366 run before it.
- **Chose:** reran 1366 alone; it passed with 14/14 labs and the retry recorded. One failure, so the 3-attempt guard
  was not reached; nothing was weakened in the checker.
- **Files:** none.

# Preview review follow-up (2026-11-17, SKILLQUEST_PREVIEW_REVIEW.md)

## R-1. One coverage rule for SY0-801 domains
- **What came up:** Job prep called Security Program Management "Unmeasured" while its own summary said every domain had
  practice: rows counted `gens` only, the exam's coverage also counts generators tagged with a domain's objectives.
- **Chose:** a domain row counts distinct generator sources from both (`gens` + `tagged`), the summary is built from the
  same rows ("Practice available in N of 5 domains"), and a generator-only domain says fixed-question retention is
  unavailable. The callout is "High-weight domain with low practice retention" only after 10 fixed questions have been
  answered (`RANK_AFTER`); before that it is "High-weight practice area", picked by weight alone.
- **Files:** `jobprep/goals.ts`, `jobprep/lever.ts` (`focusDomain`), `jobprep/JobPrep.tsx`, `legacy/loadLegacy.ts`.

## R-2. Goals / Practice switch in the header; the dock follows the view
- **Chose:** the switch moved into the card's fixed header. Under Practice the dock's three slots become
  ‹ Goals | PBQ round | SY0-801 exam · 20, and Enter presses whatever the main slot says. Choosing Practice shows the
  list pane on a one-pane card. Start / Drill buttons carry their row's name for screen readers.
- **Files:** `jobprep/JobPrep.tsx`, `App.tsx`, `drill/Menus.tsx`.

## R-3. Console skills reachable on phones
- **Chose:** the Terminal and SQL dock's middle slot is "☰ Browse skills" (it was "Generated set", which is still a row
  in the list). On a one-pane card it shows the skills, with ‹ Sets back; on a wide card it moves focus to them. The
  choice is held in App, so a finished drill returns to the same list. The top strip shows the console's own unit and
  "Runs in: this browser" instead of the labs' Ubuntu line.
- **Files:** `drill/Menus.tsx`, `App.tsx`.

## R-4. Field kit at phone widths
- **Chose:** a container query stacks each port's description under its port and protocol under 34rem; the table stays
  on wide panels. The kit returns focus to where "?" was pressed. The kit button is named "Field Kit", the look button
  "Look and appearance" (the visible word stays in the name).
- **Files:** `ref/FieldKit.tsx`, `theme/ThemeSwitcher.tsx`, `styles/shell.css`.

## R-5. Today copy with a basis
- **Chose:** an empty queue reads "No reviews due" and says it counts as the review step (the engine's own rule); the
  weakest-tracks tile is "Tracks to start · Not practiced yet" until a track has an answered or rated item; Next up says
  "Start lesson: …" and may use two lines. "Continue lesson" is not used: the web app does not keep a lesson's place
  across days, so it would not be true. The exam date can be set, changed and removed on Job prep (same saved date).
- **Not done:** the `~4 min · topic` line. Lessons have no measured reading time, so any number would be invented.
- **Files:** `today/loop.ts`, `today/Today.tsx`, `jobprep/JobPrep.tsx`, `jobprep/goals.ts`.

## R-6. Reserved evidence rail from 1024px; verdict on the card elsewhere
- **Chose:** from 1024px, where the card keeps room (Classic, Watchfloor with the rail closed, or Watchfloor from 1200px
  with it open), Study keeps the evidence column beside the card for every item; it says what will appear until the item
  is engaged, then fills, so the card and dock never move. Everywhere else nothing opens by itself: an answered question
  shows its verdict, the right answer and the picked option's reason (clamped) on the card, with "Why this answer?" for
  the full explanation. The dock slot reads Evidence / Why this answer? / Card history. The count is `01/12` monospace;
  the repeated "question"/"card" word is gone (the mode badge says it).
- **Revert:** `evidenceMode()` returning 'open' for an answered question restores the old sheet.
- **Files:** `App.tsx` (`useReservedRail`), `study/evidenceMode.ts`, `study/Evidence.tsx`, `study/StudyStage.tsx`,
  `study/Dock.tsx`, `shell/AppShell.tsx`, `styles/shell.css`.

## R-7. Guide search, activity labels, lab steps, Review empty state
- **Chose:** a topic search beside Area (name, area and track; every word must match), kept on return from a lesson,
  with a "Show all lessons" empty state. Labels: "In-browser practice" and "Requires Ubuntu (WSL)" before anything
  starts. A lab shows three steps in order (set up once, run in Ubuntu, enter the code) with separate copy actions.
  Review's empty filter has one instruction and Go to Study. A scene's own steps are "Next demo step".
- **Not done:** a text summary of the Permissions demo inside the lesson's pages (the scene strip has a fixed height;
  a summary page needs its own section, left for a later pass).
- **Files:** `guide/lessons.ts`, `guide/Guide.tsx`, `drill/Menus.tsx`, `handson/HandsOn.tsx`, `review/Review.tsx`.

## R-8. Layout harness extended
- **Chose:** new assertions for the domain summary, the header switch and practice dock, the exam date round trip from
  Job prep, Browse skills, the Field kit (inside the viewport, focused search, no sideways scroll), the reserved rail
  (always there from 1024px, empty until engaged, card does not move) and the verdict on the card elsewhere.
- **Files:** `web/scripts/check-layout.mjs`.

## R-9. Second review pass: three interaction bugs
- **Guide search:** from the list, Open lesson now opens the lesson that was showing only when the filter still lists
  it, otherwise the first match. A search with no match disables the button ("No matching lesson"), and Enter does
  nothing. Files: `web/src/guide/lessons.ts` (`listTarget`, `mainStep` 'no-match'), `web/src/guide/Guide.tsx`.
- **Evidence focus:** App records what opened the evidence (`evOpener`). An open by the learner moves the focus to
  Close. On closing, if the focus would fall to the page body, it goes back to the opener, or to the dock's main button
  when the opener is gone. An evidence panel that opens on its own (a verdict on the reserved rail) does not take focus.
  Files: `web/src/App.tsx`, `web/src/study/Evidence.tsx`.
- **Valid HTML:** the right answer and the reason in the verdict on the card are `div`s, since `Rich` renders a block.
  File: `web/src/study/StudyStage.tsx`.
- **Harness:** checks for no `div` inside a `p` on Study, a focus round trip (once a run), and a Guide search with no
  match plus a filtered Open (once a run, narrow cards only).

## R-10. Release polish (standalone build)
- **Backup:** relabelled only (Export Progress (.json), Import Backup). Validation, merge-by-default and the confirm
  before Replace were already there and are unchanged.
- **Favicon:** a reticle, not the letters "SQ": two letters do not read at 16px, and a reticle matches the Watchfloor
  look. It is an inline SVG data URI in index.html, so it works from file:// with no network.
- **Title:** `SkillQuest · <screen>`; Today adds `(N due)` only when reviews are due (N is the same count as the strip).
- **Keys:** `e.repeat` is ignored for every shortcut (one press, one action). The keycap press is a `data-down` state
  for 140ms, shared by Full and Calm. In Calm it changes without motion because the duration tokens are 0. The old
  scale press on the keycap is replaced by the 1px drop.
- **Focus rings:** I audited them with a script, not by eye. Rings are drawn inset only inside containers that clip,
  and the on-accent color is used only on solid primary buttons. A first attempt also used it on selected segments,
  which have the soft accent behind them, and measured about 1.1:1 there, so it was narrowed.
- **Print:** a separate print-only copy in normal page flow. A popover sits in the top layer and cannot run across
  pages. The copy is removed on `afterprint`, so the kit stays on its section and search.
- **Look change:** the old and new backdrops are crossfaded by snapshotting the old one's computed background, not
  by keeping two theme trees. Only the base backdrop is in the snapshot: the old sky and motif layers vanish at once
  under it. No parallax.
- **Release check:** `web/scripts/check-release.mjs` (`npm run check:release`). It uses fresh profiles under
  `web/.tmp/release-<stamp>/`, which are left on disk (the folder is gitignored) and never deleted by the script.

## R-11. V4 Wave 1: release safety and core fixes (SKILLQUEST_V4_CLAUDE_HANDOFF.md section 2)
- **Private content (2.1):** `src/private.js` is excluded from the React build's inputs (a negated pattern in the
  raw-source glob) and is no longer in the assembled script. The React app never used it: the job list it holds is
  read only by the vanilla `app.js`, which this app does not load. The vanilla `build.js` still includes it on this
  machine, so the private local workflow is unchanged. Note: every React build before this one (including the copy in
  `Documents\SkillQuest New`) carried the job list; it is republished from the new build.
  Proof: `npm run check:private` (`web/scripts/check-private.mjs`) copies `src`, `labs/labs` and `web` into
  `web/.tmp/private-check` (node_modules is a junction, never copied or deleted), writes a harmless sentinel
  `private.js` there, builds, and searches the HTML for the sentinel. It also searches `web/dist/index.html` for every
  long line of the real `private.js`.
- **Portable WSL setup (2.2):** the React lab screen no longer shows the vanilla `LAB_INSTALL` value (one machine's
  `/mnt/c/Users/...` path). It says how to find the checkout (the folder with `labs\install.sh`; open PowerShell there
  from File Explorer's address bar) and gives `wsl bash labs/install.sh`. That works from any checkout because wsl.exe
  maps the Windows working folder, and `install.sh` finds its files from its own location. Each step is labelled with
  where it runs (Windows, Ubuntu (WSL), this app); the setup and lab copy buttons stay separate. "No WSL? Practice in
  the browser" opens the Terminal console. The vanilla value is unchanged (shared behaviour).
  Verified: a copy of `labs/` in a folder with a space in its path, `wsl env HOME=/tmp/sq-portable-test bash
  labs/install.sh`, installed and listed every lab under the test home; the real `~/.skillquest-labs` was not touched.
- **Held Enter (2.3):** a focused native button activates on Enter by itself, so returning early on `e.repeat` was not
  enough. Repeated Enter or Space keydowns now call `preventDefault()` unless the target is a text field, select or
  contenteditable, which keep their own key repeat.
- **Dials (2.4):** the arc is always mounted (hidden with `data-zero` at 0, since the round cap would show a dot), and
  a value change is a CSS transition on `stroke-dashoffset` with `--sq-dur-4` (0ms in Calm and with OS reduced
  motion). Today's dial is no longer keyed by its value; Job Prep's is keyed by the goal only (a goal change draws the
  new goal's value). Today's grid now stays mounted while the plan is remade for one render (after a Replace import),
  which had unmounted the dial.
- **Harness:** the release check adds a held Enter on the focused Guide Next and on a focused ticket action, a held
  key in a text field (must repeat), and Today's dial up (merge import) and down to zero (Replace), same element
  throughout. `check-layout.mjs` and `check-release.mjs` both take `SQ_HTML` so a snapshot can be checked while the
  next wave is being built. The cross-fade check waits up to 1s for its layer to be removed (it failed once at 260ms
  under load; the app's own timing did not change).

## R-12. V4 Wave 2: learning paths and evidence (SKILLQUEST_V4_CLAUDE_HANDOFF.md section 3)

- **Linux Permissions path (3.1):** three steps:
  1. The Guide lesson "Permissions" ends with a step 1 note and "Next: Terminal practice →".
  2. A set of exactly 5 terminal tasks on the engine skill "Users, processes & privilege". It has no chain task, so the count is the one the note gives.
  3. The WSL lab "Permission denied".

  The path appears only on an open lesson. The set's debrief names the skill and gives one action, "Next: the lab", which opens Hands-on on the Labs tab with that lab selected.
- **Review date (3.1, step 3):** the engine has no due date per skill (`skillScore` and `recordSkill` keep none). Step 3 therefore shows the earliest recorded card due date (`S.cards['c'+i].due`) among Linux cards whose topic is the skill, with the count scheduled. When no card is scheduled, it says so and offers the Linux cards. It never estimates a date.
- **Security+ bridge (3.6):** placed after the lab evidence on the Permissions path. It maps to SY0-801 objective 4.5 ("apply concepts related to identity and access management"). The term "Permissions assignments and implications" is taken verbatim from `OBJECTIVE_TERMS` in `src/exam.js`. The scenario (a payroll folder) is original and is labelled "not an exam question".
- **Completion reporting (3.3):**
  - Each set reports four tallies: unaided, guided (a hint was used), missed (including "Show answer"), and skipped. "Skipped" is a new outcome; a skip used to count as missed.
  - The XP line is the engine's real change. Each record call is wrapped by `awarded()`, which reads `S.xp` before and after.
  - "❄ Cold Solve" is shown only for a console set where every entry was done and right with no hint, show or skip. Otherwise the line states why it was not given.
  - Tickets show "✓ Case Closed".
  - A lab passed by its code shows "Code accepted" and states that hints used in Ubuntu are not known, so a lab is never Cold Solve.
- **Recommended next (3.2):** Level 1 carries "★ Recommended next" while fixed Level 1 tasks remain; Level 2 carries it once Level 1 is complete. The reason line comes from the real remaining count. A "then" connector joins the two and is hidden in narrow containers.
- **Console Reference (3.4):**
  - A collapsed button (`aria-expanded`). It is not a hint and is not counted.
  - Terminal: the `COMMANDS` groups as tables; the reference takes the log's place while open and closes on the next line.
  - SQL: both table schemas plus the clause order, inside the output area; it closes on new output. It replaces the old "Show the tables" button.
  - The prompt label changed from a personal name to `you@skillquest:~$`.
- **Teach It Back pilot (3.5):** five recall cards: c26 MFA, c27 Least privilege, c7 rwxr-xr--, c9 chmod +x, c377 namei.
  - After the flip, the answer shows "Your answer should include" with 2 or 3 points. Each point restates the card's own answer.
  - Each entry is guarded by the start of its prompt, so a changed card shows nothing rather than wrong points.
  - The rating, the scheduler and scoring are unchanged. There is no microphone and no grading.
- **Cloud Security path (3.7, conditional):** started after the Permissions path passed end to end.
  - The prerequisites are the engine's own: while the track is gated, the IAM lesson is a preview and no path is offered.
  - Step 2 is 6 IAM & least privilege questions ("Policy practice"). Its debrief explains the step from reading policies to incident response.
  - Step 3 is the one named PBQ, "Leaked key first moves", launched by its builder's title every time (`start.pbqNamed`). Job prep's round still shuffles 4 mixed tasks.
  - The PBQ result offers "Next: Review" (the mistake journal).
- **Fix found by the checks:** the path note read a card record by its bare index before the engine's key (`c7`). A test fixture written with the wrong key passed through that fallback. The fallback is removed; only `S.cards['c'+i]` is read.
- **Checks:** `npm run check:paths` (`web/scripts/check-paths.mjs`) uses a fresh offline profile and file://. It walks:
  1. lesson handoff;
  2. an unaided set with the Reference opened (Cold Solve; the debrief XP equals the saved change);
  3. a hint plus a skip (no Cold Solve, with reasons);
  4. the lab code;
  5. step 3 with no date, then a recorded date after a merge import;
  6. the bridge;
  7. Teach It Back (a pilot card made due by that import, so the queue is deterministic);
  8. Recommended next;
  9. the Cloud path: locked, opened, walked, the named PBQ 3 of 3 times, and the Job prep round still mixed.
- **Commit:** Waves 1 and 2 share one commit. Several files (App.tsx, HandsOn.tsx, shell.css, package.json, this log) carry changes from both waves, and Wave 1 was not committed before Wave 2 began. Splitting the hunks by hand risked a commit that does not build. Both waves were checked together on the same build.

## R-13. V4 Wave 3: surfaces, motion, keys and Practice rank (SKILLQUEST_V4_CLAUDE_HANDOFF.md section 4)

- **Concentric radii (4.1):** applied only where two surfaces share a corner.
  - The frame header was `radius-l - 1px`. The frame has no border (its ring is a shadow), so the inset is 0 and the header now uses `radius-l`.
  - A glide pill inside a segmented control (Hands-on tabs, Job prep, Review filter) sits 1px in (the control's border), so its radius is `max(0px, radius-s - 1px)`.
  - The answer ring sits 4px outside an option, so it adds 4px (`radius-m + 4px`). The pill-shaped lab status keeps `inherit`.
  - The floating card's outline is unchanged.
- **Top highlight (4.1):** `--sq-hi` is now built from `--sq-hi-mix` (7%; Watchfloor sets 5% instead of redefining the colour). The main button's edge, which was a hard-coded white, is `--sq-hi-main`. The values did not change, so the contrast of text and controls in all seven looks is exactly as before. `check-tokens` still holds the surface order. This was a tokenising pass, not a retune: no look needed a different value.
- **Stable slots (4.1):** strip values are mono and tabular, with a 2-digit floor; XP has a 5-digit floor. Today's tile numbers, the dial centre and the summary tallies use tabular digits.
- **Wrong-answer cue (4.2):** the 4px shake moved the option text sideways while the learner reads why it was wrong, so it was removed. The option's existing overlay (the right-answer pulse) now pulses once in the bad tone: a border cue, with the text in place. It uses `--sq-dur-4` (0ms in Calm and with OS reduced motion). The `sq-shake` keyframes and the `--sq-shake` and `--sq-ease-shake` tokens are gone. The recall flip, the right-answer settle, keycap presses and the shared glide are unchanged.
- **Glide (4.2):** verified with a new release check on Job prep (Goals/Practice), the Hands-on tabs and a Review filter: one pill, animated, at rest under the new choice.
  - The check found that the Hands-on tabs did not glide. The Labs stage and each console stage render their own copy, so a switch mounted a new pill in place.
  - `useGlide` now takes an optional shared name. A copy records its place as it unmounts, and a new copy mounted within a second glides from there.
  - Coming back to the screen later still places the pill without a glide.
- **Keys tab (4.2):** `KEYS` groups now carry the context App.tsx is in (`keysHere`): drill, exam, console, labs, or the screen. The kit lists that group first, marked "On this screen", then Anywhere, then the rest.
  - The groups were rewritten from the real handlers in `App.tsx`. New groups: Today, Hands-on Labs (H), Terminal and SQL, Job prep, and Review (1-9 in a retry, Enter). Esc in a drill's answer box is now listed.
  - `?` stays out of text fields. During a practice exam the kit stays closed (button disabled, `?` does nothing).
  - The exam's own keys show only in its dock keycaps; no extra help was added inside the exam.
- **Practice rank (4.3, conditional; the room is there):** shown in the existing XP slot as "Practice rank".
  - The rank comes from `engine.rankOf` over the existing `RANKS` (names and thresholds unchanged), from earned XP.
  - A wide strip (64rem and up) shows it inline. A narrow strip drops the XP slot (priority 2), so it keeps a small ★ button.
  - Both open the same detail: the next threshold, and a note that rank measures activity, with where retention and lab evidence are.
  - A promotion is the engine's own single toast ("Rank up"). No new titles and no overlay.
  - Today and Review have no XP slot, so they show no rank.
- **Harness fix (layout):** each size used to write its seed save into an already-loaded page and then reload. A save from that page could land between the two, and the size then began with the previous size's progress: "recall page never shown", every lab already done. This failed 768x800 in the Wave 1 run and 360x640 in the Wave 2 run.
  - The seed is now written by a script that runs before the page's own code, once per size.
  - The check fails if a size does not start from the seed.
- **Checks added to `check-release`:** Practice rank (wide inline and the threshold text; phone ★ and its detail inside the screen; the tabular slot), the Keys tab on four screens, a wrong pick (no shake, the overlay pulses, the option stays put), and the closed book during an exam.
- **Section 5 ideas:** recorded in `FUTURE_ROADMAP_AND_CRITIQUE.md` ("V4 ideas for later"), with the decision and later form for each. None is built.
- **Fixes from the final 360x640 run:** the first Wave 3 run passed every check except the smallest phone, which found three problems:
  - The closed rank detail was still drawn. `display: grid` on it beat the browser's own hiding of a closed popover. It now applies only while the detail is open, and `check-release` fails if the closed detail is drawn. This also accounted for the Guide pages that had only 89px of height.
  - On a small phone at Large or Larger text, the ★ took the track picker's room, which clipped the picker. The ★ now shows only on a strip from 19rem to 50rem wide. Below 19rem (360 wide at Large or Larger text) it is left out, and rank there is seen through the promotion toast only.
  - The four-tile set summary (Wave 2) ran 3px sideways at Larger text. Its labels now wrap inside their tiles.
- **Final checks (Wave 3 build):**
  - Passed: `npm test` at the root, `tsc`, `check:private`, `check-paths` at 1366 and 360, and `check-release`.
  - `check-layout` (one size at a time): 390x844, 768x800, 1280x600 and 1366x768 pass on the first build. 360x640 passes after the fixes above, with `check-release`, `check-paths` 360 and 390x844 run again on the fixed build.

## R-14. V4 release review fixes (SKILLQUEST_V4_RELEASE_REVIEW.md)

Review items are written "review R-nn" below, so they are not confused with this log's own numbers.

- **Two tabs (review R-01):** the store now remembers the stored text it last read or wrote.
  - **Before each save:** if another tab saved in between, the two copies are merged with the engine's own device-merge rules (`mergeProgress`: each side's work kept, nothing credited twice), and the learner is told once.
  - **When the other tab saves:** its save arrives as a storage event and is merged in the same way, so an open tab never shows or writes an old copy. A tab writes the union back only when it had work the other did not, at most twice a second, so two tabs cannot answer each other in a loop.
  - **Replace imports:** a REPLACE import is meant to drop progress. It is marked under `skillquest-web-v1.replaced-at`, and the other tabs adopt it as it is rather than merging it back. If a tab tries to save over a replacement, its change is not written, and it says so.
  - Chose merge over a conflict dialog: the merge rules already exist, are tested across devices, and keep both edits, which is what the review's acceptance asks.
- **Damaged saves (review R-15):** a stored save that parses is now shape-checked before any view sees it:
  - number fields are finite;
  - maps are objects;
  - lists are arrays;
  - card, mastery, day and journal entries are objects.

  A damaged save is kept as it is under `skillquest-web-v1.damaged-<time>` and rebuilt through `sanitizeBackup` (the same path an import takes). The rebuilt copy is checked again, and the learner is told once. If the copy cannot be stored, the save is blocked (nothing is saved over the original), as for an unreadable save. A render error now shows a recovery page instead of a blank one. It offers: export the save exactly as stored, import a backup (replace), or reload.
- **Due flashcards (review R-08):** Review lists mistake retries and fading questions, and due cards were reachable only through a track's Study session. Review now shows "N flashcards due, from every track" with **Review due cards**, which opens a Study session of the due cards only, oldest due first, with the same rating view and review credit. The empty Due filter says "No mistake retries due".
- **Phone menu (review R-09):** while the drawer is open over the scrim, everything behind it is `inert`, and focus starts on the current screen's item. Esc or the scrim returns focus to Menu. Choosing a screen puts focus on its stage (a programmatic focus target with no ring). The desktop rail is unchanged.
- **Day rollover (review R-10):** the store checks the local day when the page is shown, focused or restored, and at each local midnight (a timer, DST-safe). A new day re-draws every view, and Today makes the new plan. A run already started keeps its start day (drills.ts, unchanged).
- **Permissions copy (review R-03):** "You practiced … in the browser terminal" only with a right Terminal answer on record. Otherwise it reads "This lab practices least-privilege file permissions". After a code match it says "Code accepted", and that the app sees the code, not the Ubuntu session.
- **Release test (review R-02):** the rank check reads the XP saved at that moment and expects `800 - xp` to Junior Analyst. It also fails if the walk left the Tier 1 Tech band, so a wrong rank or threshold still fails.
- **Phone labels (review R-11):**
  - Breadcrumbs are one shared `Crumbs` component. A crumb after the first wraps to a hidden second line, so it is dropped whole instead of cut mid-word.
  - Today's "Next up" title takes the tile's full width on a narrow card.
  - The Hands-on Hint keeps "Hint" whole, and its count leaves a narrow dock (it is in the button's accessible name and the lab's Hints line).
  - Review's four filters become two rows of two on a narrow card.
  - Job prep role names may take two lines.
  - On a narrow strip, Study's Right and Missed show ✓ and ✕ glyphs (the words stay for screen readers), so the track picker keeps 137 to 162px.
- **Smaller items:**
  - **Review R-05:** the OS reduced-motion setting is followed live (`useSyncExternalStore` on the media query), and a running look cross-fade is cancelled by the effect cleanup.
  - **Review R-12:** a held G toggles the exam grid once. Opening focuses the current question, and Esc and a jump return focus to the count button.
  - **Review R-13:** the Field Kit section tabs follow the ARIA tabs pattern: one Tab stop, Left/Right/Home/End, and a labelled panel.
  - **Review R-14:** a Guide finish says "Lesson complete" and claims "every lesson" only when the unfiltered area has no unread lesson.
- **Pop-up close buttons (reported by Alei after the review):** the Field Kit had no visible way out. On a small window it covers nearly everything, so Esc and a click outside were the only exits. The Field Kit, Look and Practice rank panels now each have a ✕ (`shell/PopClose.tsx`, a native `popovertargetaction="hide"` button) inside the screen. `check:review` opens each at 360x640 and closes it with its ✕.
- **Today on a narrow card (review R-11, second form):** the first form put "Next up" on its own row, which made Today's tiles scroll at 360x640 in Classic. The dial now sits beside the title (label above the name), and the four steps take the full width, two to a row. The tile is no taller than before, and the name is whole at all three text sizes.
- **New check:** `npm run check:review` walks each fix above in the built file (two tabs of one profile, a `cards: null` save, a cross-track due card, a moved clock, live reduced motion, the phone menu, the exam grid, Field Kit arrows, a filtered finish).
- **Not done (later pass, as the review allows):**
  - review R-04, a topic-scoped Permissions review session;
  - review R-06, the dense Study replay comparison;
  - review R-07, a Large text size in the layout matrix and a real-phone walkthrough;
  - the design table's polish ideas;
  - the architecture items (a central key-priority module, stable path activity IDs, profiling).
- **Final checks (one build, SHA-256 starting 2ceeca6c19542a4e):** every result below is for that one file.
  - Passed: `npm test` at the root, `tsc`, `check:private`, `check:tokens`, `check:review` (13 checks), `check-paths` at 1366 and 360, and `check-release`.
  - `check-layout` passed at 360x640, 390x844, 768x800, 1280x600 and 1366x768, run one size at a time.
