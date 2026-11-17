# V3 polish state

Branch `redesign-fable-5-2`. Protocol: `V3_POLISH_AND_UNIQUENESS_PROMPT` (pasted in chat 2026-11-17). Updated after
every section. Decisions: `AUTONOMOUS_DECISIONS.md` (section "V3 polish").

## Wave 1: exam ergonomics, look backgrounds, reactive motion, prerequisite pills
- [x] ✕ End on a running exam (its own dock slot, Esc; asks once when anything is answered, then ends with nothing recorded)
- [x] Pace math fixed (`web/src/drill/pace.ts`): the question you are on keeps its allowance; Q1 at 19:49 reads ON PACE
- [x] Question-jump grid: the dock's count (`01/20 ▴`) or G opens it; answered / flagged / blank / here; Esc or a tap outside closes it
- [x] A motif per look (`web/src/styles/motifs.css`): Watchfloor radar + corner crosshairs, Warp hyperspace streaks,
      Future horizon floor grid, Aurora nebula dust + orbital arc, Solar contours + horizon glow, Glacier lattice + frost line,
      Jade column traces + circuit nodes
- [x] Celebrations on real progress (`useMilestones`): Today step burst, dock pulse, streak fill, dial ring at 4/4; lab
      VERIFIED scanline; Guide READ stamp + area counter tick; Study/Drill combo shimmer at 3+ right; finish-dial ring burst
- [x] Prerequisite pills on locked Job prep levels (each starts a Study session on that track)
- [x] Unit tests: `tests/feature-v3-web.js` (pace, clock, milestones, combos, run from the TypeScript)
- [x] check:layout 360 / 390 / 768 / 1280 / 1366, one at a time (768 flaked once in the checker; fixed, V3-13)
- [x] Checkpoint commit 1 (shared with Wave 2, V3-12)

## Wave 2: uniqueness, robustness, usability audit
- [x] Uniqueness: Field kit (⌗ Kit or ?: ports, commands, ATT&CK tactics, OWASP risks, keys), biggest-gain domain on Job prep
- [x] Robustness: backup save / import (merge or replace, current save set aside), exam expiry on wake, Esc inside inputs,
      unit tests for biggest gain and Field kit content + safety scan
- [x] Usability: B = next blank question, "‹ Job prep" way back from a Study session, Kit closed during an exam
- [x] Checkpoint commit 2 (shared with Wave 1, V3-12)

## Wave 3: verification, docs, offline bundle
- [x] Root `npm test`: All checks passed
- [x] check:layout, all 5 sizes one at a time: 360, 390, 768, 1280 clean; 1366 clean on its rerun (V3-14)
- [x] Final `web` build (`web/dist/index.html`, 1.83 MB, 650 kB gzip)
- [x] Spec (section 13c) + decisions (V3-1 to V3-14) updated, commit 3

ALL_V3_WAVES_COMPLETE
