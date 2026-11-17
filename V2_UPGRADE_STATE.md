# V2 upgrade state

Branch `redesign-fable-5-2`. Protocol: `MASTER_V2_UPGRADE_AND_AUTO_RESUME.md` (pasted in chat 2026-11-17). Updated
after every item. Decisions: `AUTONOMOUS_DECISIONS.md` (section "V2 upgrade").

## Wave 1: council orders 1-5 + reviewsFirst (web/ and CI)
- [x] Flagged count visible on phones during an exam (`Drill.tsx`: the pill no longer has priority 2)
- [x] Exam navigation + pace: dock segments jump (mouse), "Next flagged" button + N key, pace at 60 s/question in the clock pill, `tabular-nums`
- [x] Exam-focus session on Today when an SY0-801 date is set (`today/loop.ts` focusStops, `Today.tsx` Focus)
- [x] `reviewsFirst()` (`today/loop.ts`): due >= cap, or exam <= 14 days and due >= cap/2
- [x] Polish: themed scrollbars, sliding pills on Labs|Terminal|SQL and Goals|Practice, `bad` pill tone, completion pulse on Today's dock
- [x] CI: `web` job runs `npm ci && npm run build` (tsc + token contrast + vite) next to root `npm test`
- [x] check:layout 360 / 390 / 768 / 1280 / 1366, one at a time: all ok, 0 headless browsers left
- [x] Checkpoint commit 1 (`50a3c83`)

## Wave 2: src/ content and engine
- [ ] Wrong-option explanations: fixed questions and generators (generators: 132/132 done, FLOOR raised to 132; fixed questions: 22/139)
- [ ] "First moves" ordering PBQs: Cloud, SOC triage, Red Team
- [ ] Lucky-guess promotion fix (`src/learning.js`) + tests
- [ ] Remaining quick wins from the roadmap
- [ ] Checkpoint commit 2

## Wave 3: structural layout and motion
- [ ] 50/50 split for artifact-heavy items at >= 1024px
- [ ] Progressive-disclosure focus lighting (Today, Job prep, unflipped Study cards)
- [ ] Guide SVG step transitions
- [ ] Semantic highlighting for JSON/IAM, HTTP, CLI flags, SQL
- [ ] Phone diagram/prompt balance at 360-390
- [ ] Checkpoint commit 3

## Wave 4: verification, docs, release build
- [ ] root npm test
- [ ] check:layout all 5 sizes, one at a time
- [ ] final web build
- [ ] docs + completion marker, commit 4

## Next action
Wave 2: wrong-option reasons for the fixed QUIZ questions in src/content.js (q[6]), track by track.
