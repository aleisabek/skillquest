# SkillQuest V2: full council report

2026-11-17, branch `redesign-fable-5-2`. The question: which of 16 candidate upgrades (8 learning and security
features, 8 styling and interaction items), plus anything else found in `web/src/`, should SkillQuest get, and in
what order? Goals: pass Security+ SY0-801, build real Red Team and Cloud Security skill, and keep zero-scroll at 5
screen sizes in 7 looks x 2 layouts x 2 text sizes.

The council advises; **Alei decides**. Nothing here is built yet.

## Chairman's verdict

**Build a short, web-only batch that fixes what you feel at the exam (exam navigation on phones, the exam-focus
session, the reviews policy), plus four one-line polish items. Cut every visual item that already exists. Put the
biggest learning win, writing the missing wrong-answer explanations, first in line for your OK, because it lives in
`src/` and helps both apps.**

### Why
1. **About half the list is already built**, and the brief that started this council was wrong about three of them.
   All six advisors found it independently, and the Head Developer and Assumption Ripper cited the lines:
   - stage textures per family (`themes.css`)
   - top-edge light catchers on every elevation token (`tokens.css:41-44`)
   - swatch tiles in the Look switcher (`ThemeSwitcher.tsx:21`)
   - a gliding filter on Review (`Review.tsx:47`)
   - wrong-option reasons shown in drills and Study (`Drill.tsx:84`, `Evidence.tsx:55`)
   - sure/guess on skill questions (`learning.js:31`)
   - same-track older skills in mixed sets (`src/mix.js:33`)
   - an incident-response ordering PBQ (`src/pbq.js:121`)
   - an exam dock that already marks each question as current, flagged or answered (`Drill.tsx:520`)
2. **The real gap is explanations, not features.** The Assumption Ripper ran `tests/feature-why-wrong.js`. Only 22 of
   139 fixed questions and 41 of 132 generators explain their wrong options, so most misses teach nothing about why
   the trap was a trap. The display already exists; the words don't. (Reviews D and E backed this up.)
3. **Several of the requested numbers are wrong, and building them would teach the wrong habit.** Pacing at 90 seconds
   a question contradicts the content's own "up to 90 questions in 90 minutes" (`src/exam.js:61`) and the app's 60 s
   budget. Item 10's "daylight looks" don't exist, and your no-bright-themes rule rules them out anyway.
   (Contrarian, Assumption Ripper, Head Developer.)

### Dissent kept
**The Contrarian's trap.** `web/` is a preview, and your daily studying and progress (`skillquest-v1`) live in the
vanilla app, which *already* has the exam palette (`src/exam.js:165`) and the exam-focus session (`app.js` ~360-405).
React-only learning features help your exam only if you study in `web/`. If you stay in vanilla until the exam, skip
batch 1's learning items (they are ports) and do only batch 2's content work, which both apps share. That is the one
decision that would reorder this whole plan.

## The 16 items

| # | Item | Verdict | What, exactly | Zero-scroll impact | Files |
|---|---|---|---|---|---|
| 1 | Same-domain mix + `reviewsFirst()` | **SIMPLIFY** | `mixOlder` already takes one same-*track* older skill. Left to do: (a) your `reviewsFirst()` rule, suggested `due >= cap` or exam 14 days away or less; (b) later, same-*objective* picks using the generators' SY0-801 `obj` tags (the `sec` track spans all five domains). (b) is engine behaviour, so it waits for your OK | none | `web/src/today/loop.ts`; later `src/mix.js` |
| 2 | Distractor autopsy | **SIMPLIFY → content** | No new UI: "Why not that one" exists. Write the missing reasons, starting with SY0-801-tagged and net/linux/cloud generators, and raise `FLOOR` in `tests/feature-why-wrong.js` as coverage grows. Content in `src/`: needs your OK | none (fills an existing slot) | `src/generators.js`, `src/content.js`, `tests/feature-why-wrong.js` |
| 3 | Sure vs guess for SRS | **SIMPLIFY → defer** | Skill questions already weigh guesses lower. Study cards are a binary Leitner box whose merge sanitizer keeps only box/due/seen (`engine.js:162`), so a new field would be silently dropped across devices. One small engine fix is worth proposing: a guess should not count as a proven "right day" (`learning.js:39`), because today lucky guesses move a skill toward Strong. Needs your OK | none | `src/learning.js` (later) |
| 4 | Exam pacing + flag palette | **SIMPLIFY** | Make the dock's per-question segments clickable to jump on wide screens; on phones (5 px segments) add "Next flagged". Pace as text in the clock pill ("1:40 ahead") at **60 s/question**, not 90. Fix the flagged-count pill that hides on phones | none if pace goes inside the existing clock pill | `web/src/drill/Drill.tsx`, `web/src/drill/drills.ts`, `web/src/styles/shell.css` |
| 5 | Command and flag anatomy | **SIMPLIFY → later** | A static breakdown shown after the answer is revealed, for the ~20 commands the Terminal tasks actually use, in the evidence drawer or replacing the explanation slot. No interactive token UI. A wrong flag table teaches errors, so each entry gets checked | adds height after reveal unless it lives in the drawer | new `web/src/drill/anatomy.ts`, `Drill.tsx` |
| 6 | First-60-seconds triage | **SIMPLIFY** | Not a new drill type: append Cloud, SOC and Red Team "first moves" PBQ builders on the existing `irOrder` pattern. Content in `src/`: needs your OK; append-only | none (PBQ card exists) | `src/pbq.js` |
| 7 | MITRE ATT&CK tags | **REJECT for now** | A wrong technique ID teaches something wrong, and tagging 132 generators plus lessons and labs is large. SY0-801 covers ATT&CK as a framework (objective 5.5), which the offsec lesson already teaches. After the exam: tactic-level tags for offsec and cloud only | none | none |
| 8 | Exam-countdown rescue sets | **SIMPLIFY → port** | Vanilla already has the exam-focus session (acronyms, PBQ, weakest Sec+ skill, exam) that moves to the top of Today when an exam date is set; `web/` lacks it. Port it, then weight the weakest pick by domain weight (`cert.domains[].gens`). No new saved fields | swaps one Today tile; the drop ladder must hold | `web/src/today/loop.ts`, `Today.tsx`, `drill/drills.ts` |
| 9 | Per-look ambient signatures | **REJECT** | Already built per family; more layers risk the brightness gate (`check-tokens.mjs`) and phone GPU | — | — |
| 10 | Machined elevation | **REJECT** | Already built (`--sq-elev-*`, depth ladder enforced by the build); no daylight looks exist or are wanted | — | — |
| 11 | Themed scrollbars + focus | **APPROVE (tiny)** | One rule: `scrollbar-color` from tokens. Focus rings are already themed | none | `web/src/styles/index.css` |
| 12 | `tabular-nums` + command pills | **APPROVE (tiny)** | `tabular-nums` on pill values and timers (the exam clock shifts width every second); an inset shadow on the existing `.sq-rich code` pill | removes jitter | `web/src/styles/shell.css` |
| 13 | Status badge upgrades | **SIMPLIFY** | Add the missing `bad` pill tone only; no glow | none | `web/src/styles/shell.css` |
| 14 | Swatch cards in Look | **REJECT** | Already built: tiles painted in each look's real tokens, colour dots, a live preview | — | — |
| 15 | Progress glow + shimmer | **SIMPLIFY** | No glow, no shimmer. One existing `sq-pulse` on the dock when Today's loop completes (lab verify already has `sq-lock`). Calm turns it off with no extra code | none (transform/opacity) | `shell.css`, `motion.css`, `Today.tsx` |
| 16 | Gliding sub-switches | **APPROVE** | `useGlide` on the two `.sq-seg` groups (Labs/Terminal/SQL, Goals/Practice), the same three lines as Review | none | `drill/Menus.tsx`, `jobprep/JobPrep.tsx`, `shell.css` |

### Found beyond the list
- **E1 (bug, approve):** during an exam the flagged-count pill is priority 2, so it disappears on phones
  (`Drill.tsx:434`); Study's saved-state badge does the same. A "how many flagged" count is exam-critical.
- **E2 (approve):** put `web/` in CI (`npm ci && npm run build`). Every visual change can break contrast silently today.
- **E3 (decision for Alei):** which app you study in until the exam (see Dissent kept).
- **E4 (roadmap):** an offline cloud-misconfiguration ticket family (over-permissive IAM policy, public bucket, open
  security group) read as JSON/policy text. It is the biggest gap for Cloud Security mastery, but it is new content, and
  the cloud track only opens at 70% in Security and Networking L1. After the exam.
- **E5 (roadmap):** after verifying a WSL lab, offer 2-3 Security+ questions on the same concept.
- **E6 (docs fix, done with this report):** the roadmap and spec said `mixOlder` lives in `src/engine.js` and is not
  same-domain. It is in `src/mix.js` and already same-track. Corrected so future councils don't decide on a false premise.

## Implementation order

**Step 0, your two decisions (no code):**
- which app you study in until the exam (E3);
- whether `src/` content work may start (items 2 and 6).

**Batch 1: web-only, one `check:layout` pass at all 5 sizes.**
1. E1: the flagged pill and the saved-state badge stay visible on phones. Done = visible at 360x640 in an exam and in Study.
2. Item 4: clickable exam dock segments (wide screens), "Next flagged" (phones), pace text at 60 s/question in the
   clock pill. Done = jump works with mouse and keyboard; `check:layout` passes with an exam open at every size.
3. Item 8: port the exam-focus session to Today. Done = it appears when a date is set, disappears when it is removed,
   and the Today drop ladder never scrolls.
4. Items 12, 11, 16, 13, 15 together. Done = the build's per-look check passes and Calm stays instant.
5. E2: `web/` build in CI.

**Item 1, your contribution:** `reviewsFirst()` in `web/src/today/loop.ts`, about five lines (decision 1 in
`AUTONOMOUS_DECISIONS.md` lists the trade-offs).

**Batch 2: after your OK on `src/` content.**
6. Item 2: wrong-option reasons, SY0-801-tagged generators first, `FLOOR` raised each time. Done = `npm test` passes
   at the new floor.
7. Item 6: "first moves" PBQ builders for Cloud, SOC and Red Team. Done = a PBQ round can draw them; `npm test` passes.

**Batch 3: after your OK on engine changes.**
8. Item 3's guess-is-not-a-proven-day fix. 9. Item 1(b), same-objective mixing. 10. Item 5, command anatomy.

**After the exam:** item 7 (tactic tags, offsec and cloud only), E4, E5.

**Check:** practice-exam scores (`examHistory`) before and after batch 2 are the only honest measure of whether this
helped. Revisit when you set an exam date: if it is under about three weeks away, do item 8 and item 2 first and stop
all visual work.

## The council

| Advisor | Position | Confidence |
|---|---|---|
| Contrarian | Half is already built and the rest is polish; the win is policy and content. Beware building learning features in a preview app you don't study in | high on "already built", medium on priorities |
| Assumption Ripper | Three premises are false (same-track mix exists, palette exists, 90 s is wrong); the real gap is 117 of 139 fixed questions and 91 of 132 generators without reasons, and guesses count as proven days | high on code facts |
| Expansionist | Connect the learning signals (sure/guess, trap picks, retention, domain weights) through 1 and 8 with one tag schema; add a cloud-misconfig family | medium-high |
| Outsider | Approve what a learner feels (1, 4, 5, 6, 8); reject the polish nobody outside sees | high on rejections |
| Executor | Ship web-only items this week: reviewsFirst, a pace pill, glides, tabular-nums, scrollbars | high on what exists |
| Head Developer | A short web-only list; port the vanilla exam-focus session; engine and save-format changes wait (the merge sanitizer drops new fields silently) | high on facts, medium on effort for 5, 6, 8 |

<details>
<summary>Round 1 per-item verdicts</summary>

| # | Contrarian | Assumption Ripper | Expansionist | Outsider | Executor | Head Developer |
|---|---|---|---|---|---|---|
| 1 | SIMPLIFY | APPROVE (same objective) | APPROVE | APPROVE | SIMPLIFY (reviewsFirst only) | SIMPLIFY (reviewsFirst only) |
| 2 | REJECT (built) | SIMPLIFY (write reasons) | SIMPLIFY | SIMPLIFY | REJECT (built) | REJECT (built) |
| 3 | SIMPLIFY | SIMPLIFY (rd fix) | SIMPLIFY | SIMPLIFY | REJECT this week | defer |
| 4 | SIMPLIFY (no 90 s) | SIMPLIFY (clickable segments) | SIMPLIFY | SIMPLIFY | SIMPLIFY (pace pill) | SIMPLIFY |
| 5 | SIMPLIFY (static) | APPROVE (small) | APPROVE | APPROVE | REJECT this week | SIMPLIFY / defer |
| 6 | SIMPLIFY (tickets) | SIMPLIFY | APPROVE | APPROVE | REJECT this week | SIMPLIFY (PBQ builders) |
| 7 | REJECT for now | SIMPLIFY (offsec only) | APPROVE (staged) | SIMPLIFY | REJECT this week | REJECT for now |
| 8 | SIMPLIFY | APPROVE after 1/3 | APPROVE | APPROVE after a date | SIMPLIFY later | SIMPLIFY (port) |
| 9 | REJECT | REJECT | REJECT | REJECT | REJECT | REJECT |
| 10 | REJECT | REJECT | REJECT | REJECT | REJECT | REJECT |
| 11 | SIMPLIFY | APPROVE (tiny) | SIMPLIFY | SIMPLIFY | SIMPLIFY | SIMPLIFY |
| 12 | APPROVE (nums only) | APPROVE (tiny) | APPROVE | APPROVE | SIMPLIFY | SIMPLIFY |
| 13 | REJECT | SIMPLIFY | SIMPLIFY | REJECT | REJECT | SIMPLIFY (bad tone) |
| 14 | SIMPLIFY | APPROVE (small) | APPROVE | REJECT | REJECT | REJECT (exists) |
| 15 | REJECT | REJECT shimmer | SIMPLIFY | REJECT | REJECT | SIMPLIFY (one pulse) |
| 16 | SIMPLIFY | SIMPLIFY | SIMPLIFY | REJECT | SIMPLIFY | APPROVE |
</details>

<details>
<summary>Round 2: blind peer review (answers shuffled as A-F, names removed)</summary>

Round 2 was written in one pass by the session running the council, not by six more subagents. Each answer was
judged on its argument.

- **A** *(strongest)*: it read the code and found that four "unbuilt" items exist (swatches, Review glide, PBQ ordering,
  exam dock states) and that the merge sanitizer would silently drop a new card field. *Weakest:* effort for 5, 6 and 8
  is admittedly unconfirmed. *Missed:* that the vanilla app makes the ports optional.
- **B** *(strongest)*: it named the vocabulary confusions a newcomer hits ("Practice" means two things; Retained vs
  Verified; a countdown with no date). *Weakest:* it approved 1 in full without knowing same-track mixing exists.
  *Missed:* the 90 s conflict is not "maybe intentional": the content says 60 s.
- **C** *(strongest)*: the app-choice trap, and the vanilla palette at `src/exam.js:165`. *Weakest:* it rejected 2
  outright although 117 of 139 fixed questions lack reasons; that is a gap, not "built". *Missed:* phones hide the
  flagged count.
- **D** *(strongest)*: one tag schema so later features don't invent their own; the cloud-misconfig gap. *Weakest:*
  "ship a simple version of 8 now" with no exam date set, and approving 14, which already exists. *Missed:* the
  guess-counts-as-a-proven-day flaw.
- **E** *(strongest)*: measured coverage (22/139, 41/132) and found `learning.js:39`. Those are the evidence for the
  verdict. *Weakest:* tying `reviewsFirst` to an exam date that is not set. *Missed:* that 14 and 16 partly exist.
- **F** *(strongest)*: a concrete, testable "done" for each step, and batching CSS into one layout pass. *Weakest:* it
  rejected 2 and 6 as "content", but content is where the exam value is. *Missed:* the exam-focus port.

**Everyone missed at first:** the brief itself was wrong about three items; the advisors who read the code caught it.

Key, revealed after the reviews: A = Head Developer, B = Outsider, C = Contrarian, D = Expansionist,
E = Assumption Ripper, F = Executor.
</details>
