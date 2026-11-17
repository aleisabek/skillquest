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
- [x] Wrong-option explanations: generators 132/132 (FLOOR 132), fixed questions 139/139 (every track in COMPLETE)
- [x] "First moves" ordering PBQs: Cloud (`cloudOrder`), SOC triage (`socOrder`), Red Team (`engageOrder`)
- [x] Lucky-guess promotion fix (`src/learning.js`: only sure answers add a right day) + test 8 in feature-twoday
- [x] Remaining quick wins: same-domain interleaving (`mix.js`), shared `pad()`, Classic nav edge fade
- [x] Checkpoint commit 2 (`8204c65`)

## Wave 3: structural layout and motion
- [x] 50/50 split for artifact-heavy items at >= 1024px (`data-artifact`, card 46rem+)
- [x] Progressive-disclosure focus lighting (Today, Job prep, unflipped Study cards)
- [x] Guide SVG step transitions (changed elements glow once; none in Calm)
- [x] Semantic highlighting for JSON/IAM, HTTP, CLI flags, SQL (`study/highlight.ts`)
- [x] Phone diagram/prompt balance at 360-390 (captions scrolled at 390: 183 -> 117)
- [x] Checkpoint commit 3 (`e2f713d`)

## Wave 4: verification, docs, release build
- [x] root npm test (All checks passed)
- [x] check:layout all 5 sizes, one at a time: 360 ok (last-resort scroll 1.7%), 390 ok (0.0%), 768 ok, 1280 ok, 1366 ok; 0 headless browsers left
- [x] final web build (`web/dist/index.html`, 1.75 MB)
- [x] docs (DESIGN_AND_BUILD_SPEC.md 13 and 13b, AUTONOMOUS_DECISIONS.md V2-1 to V2-15) + completion marker, commit 4

## Next action
None. ALL_V2_WAVES_COMPLETE

ALL_V2_WAVES_COMPLETE (2026-11-17)
