# Overnight state

Branch `redesign-fable-5-2`. Updated after every step. Protocol: `OVERNIGHT_SHIP_AND_AUTO_RESUME.md` (uploaded).

## Step 0: commit the drills work
- [x] check:layout one size at a time: 360, 390, 768, 1280, 1366 all `ok` (after fixing the Hands-on header on phones)
- [x] root `npm test`: all checks passed
- [x] committed `1294bb3`

## Milestone 1: skills, plugins and MCP audit
Found:
- User skills: `council`. No project skills (`.claude/skills/` is empty).
- Plugin skills: `learning-framework:*` (interleaving, spaced-repetition, active-recall, ...), `agora-learning:agora`,
  `finecomb:finecomb`, `claude-security:*` agents, `anthropic-skills:*` (documents, browser, deep-research ...).
- Built-in skills: `code-review`, `simplify`, `security-review`, `run`, `claude-in-chrome`, `dataviz`, `artifact-*`.
- MCP: Claude in Chrome, Canva, Notion, Gmail, Google Drive, ElevenLabs, Claude Docs. The GitHub plugin MCP failed
  to connect (bad Authorization header).
Relevant and used: `code-review`, `security-review`, `simplify` (on tonight's diff), `learning-framework:interleaving`
(checks the mixed set's design). Not used, on purpose: Chrome (it drives your real browser; the headless checks cover
it), Canva / Notion / Gmail / Drive / ElevenLabs (nothing to send anywhere; private-first), `finecomb` (an exhaustive
audit is bigger than one night), `council` (it needs your answers).
- [x] learning-framework:interleaving review of the mixed set (sound; one engine change recommended, not applied)
- [x] code-review (9 findings: 6 fixed, 1 decided, 2 kept on purpose) + security-review (no findings >= 8)
- [x] the Guide's dead "Practice" note wired to a real six-problem set
- [x] build + commit Milestone 1 (see `git log`)

## Milestone 2: visual, theme and zero-scroll review
- [x] no "not connected in this preview" text or dead buttons in `web/src/` (grep: none; the Guide's was the last)
- [x] screenshots: every drill, five looks, phone and laptop, both text sizes (fixes: decision 11)
- [x] check:layout 360 / 390 / 768 / 1280 / 1366, one at a time: all ok, 0 headless browsers left after each
- [x] commit Milestone 2

## Milestone 3: CI, offline build, morning briefing
- [x] root `npm test` (all checks passed); `.github/workflows/test.yml` runs `npm test` and the labs only (web/ is not in CI)
- [x] final `web/` build (7 looks pass, 1.6 MB, no outside requests)
- [x] README + spec: how to open `web/dist/index.html`
- [x] FUTURE_ROADMAP_AND_CRITIQUE.md (items remain: mixOlder, reviewsFirst, web CI, nav fade)
- [x] commit Milestone 3, write the completion marker

## Next action
None. Everything is done.

ALL_MILESTONES_COMPLETE
