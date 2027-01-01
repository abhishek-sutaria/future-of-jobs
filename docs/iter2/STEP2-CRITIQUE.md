# Iteration 2, Step 2: impeccable critique of the result

⚠️ DEGRADED: single-context (sub-agents are only spawned when the owner asks for them, and impeccable is installed text-only, so its `detect` scanner and overlay are not available). Assessment B is the Playwright evidence instead: screenshots in `docs/screenshots/iter2-2/after/` (Chromium at 1440x900, 1280x800 and 390x844, WebKit at 390x844) and the measurements in the PR.

Mode: Operate (the visitor reads and moves around a map of jobs).

## Design specificity

Authored for this product. The map is the subject: the plate now has a lit edge and a soft shadow, it fills the band under a one-row dock, and the chrome recedes into one quiet glass system (one height, one capsule radius, one fill, one hairline, cyan only for what is on). The dock pattern itself is common, which is right for an Operate surface. Nothing decorative is left in the chrome: no gradient text, no glow borders, no split-flap or magnet effects.

## Scores (Nielsen, 0 to 4)

| # | Heuristic | Score | Next point |
|---|-----------|-------|------------|
| 1 | Visibility of system status | 3 | F1 |
| 2 | Match with the real world | 3 | F4 |
| 3 | User control and freedom | 3 | Reset view is always in one slot; Esc returns focus to Search |
| 4 | Consistency and standards | 3 | F4, F5 |
| 5 | Error prevention | 3 | n/a in this step |
| 6 | Recognition rather than recall | 3 | F3 |
| 7 | Flexibility and efficiency | 3 | Search button and Cmd/Ctrl+K open the same palette |
| 8 | Aesthetic and minimalist design | 3 | F1, F2 |
| 9 | Error recovery | 3 | not touched in this step |
| 10 | Help and documentation | 3 | F4 |
| | **Total** | **30/40** | Good |

## What works

- One control: every button measured in the chrome is 40 px (44 on touch) with one capsule radius at 1440, 1280 and 390.
- The map got the room the header gave up: header 134 to 66 px; the plate fills 91% of the width at 1440 and 1280.
- The loading title stays centred over the grey contour lines until the colour sweep ends, on first and returning visits.

## Findings

| ID | P | H | Where | What | Fix |
|----|---|---|-------|------|-----|
| F1 | P2 | 8 | 3D view, 1280 and 1440 | The legend card covers the plate's near-right corner. | Step 3 legend: one horizontal bar (A7). |
| F2 | P2 | 8 | 3D view, 390 | The phone plate is width-bound at the lower camera (58 degrees): 98% of the width, 34% of the height, with empty bands above and below. | Owner call: keep 58, or steepen the phone camera so the plate uses more height. |
| F3 | P3 | 6 | Dock, 768 to 1279 px | My Skills, Startup Ideas and Career Paths are icons with tooltips below 1280 px (as Section C asks). | Watch in use; labels from 1280 px. |
| F4 | P3 | 2, 4, 10 | Methodology window, Status window | Copy still mentions the removed header chips ("AI Scores" badge in the header, unemployment rate "in the header"). | Step 3 copy pass. |
| F5 | P3 | 4 | Map view legend, Task view headers | All-caps labels and one-off 11 px sizes remain there. | Step 3 typeset. |
| F6 | fixed | 4 | Dock Help | Help reused the "i" glyph that Sources uses. | Now "?" (Lucide circle-help), as Section C draws it. |

Questions skipped: report-only run (the owner reviews the PR).
