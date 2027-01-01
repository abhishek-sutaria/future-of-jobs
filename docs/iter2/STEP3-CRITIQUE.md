⚠️ DEGRADED: single-context (sub-agents were not requested for this task; the impeccable launcher is missing, so `impeccable detect` could not run)

# Iteration 2, Step 3: impeccable critique (legend, job panel, Student Guide)

Target: `src/components/Legend.tsx`, `src/components/JobDetailPanel.tsx`, `src/components/Modals/StudentGuideModal.tsx`, on the mock dev server (`FOJ_MOCK_CLAUDE=1`), seen at 1440x900, 1280x800, 1470x801 and 390x844 (Chromium, plus WebKit at 390). Screens: `docs/screenshots/iter2-3/after/`. Mode: Operate (refinement; identity, behaviour and approved copy kept).

## Design Health Score

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Chip rows say "Appears once the analysis loads"; saved answers say when they were written. F6 -> 4 |
| 2 | Match System / Real World | 3 | "OES · Pay · EP · O*NET" abbreviations still lead the sources row. F7 -> 4 |
| 3 | User Control and Freedom | 3 | Close, Esc and Back everywhere; no change this step. |
| 4 | Consistency and Standards | 3 | One name per feature, but the slider is "Number of Jobs" in the tour and "Timeline Slider" in the guide. F1, F2 -> 4 |
| 5 | Error Prevention | 3 | Nothing destructive on these surfaces. |
| 6 | Recognition Rather Than Recall | 3 | Legend labels now sit under their colours; an empty column explains itself in one line. F3 -> 4 |
| 7 | Flexibility and Efficiency | 3 | Panel scroll is 12% to 31% shorter at 1440. |
| 8 | Aesthetic and Minimalist Design | 3 | Uppercase tracked micro-labels remain on tiles, chips and column heads. F2, F4 -> 4 |
| 9 | Error Recovery | 3 | Status failure lines are plain and say what to do. |
| 10 | Help and Documentation | 3 | Guide is 380 words (was 1,454), numbered, no emoji. F5 -> 4 |
| **Total** | | **30/40** | **Good** (Step 1 audit: 22/40) |

## Design Specificity Verdict

- **LLM assessment:** authored for this product. The legend's ramp uses the same three exposure tokens as the peaks; the panel's one-line empty-column note and full-width column are a direct answer to this data (284 jobs with no task over 50%); the guide's numbers are tabular cyan, no icon tiles, no emoji.
- **Deterministic scan:** unavailable (launcher `scripts/impeccable` missing). Browser evidence came from Playwright captures and a pixel scan of the canvas: the legend holds 0 map pixels at 1280x800, 1440x900 and 1470x801 (was 842, 584, 928).
- **Visual overlays:** none (no detector).

## Overall Impression

The cut works: the legend reads in one glance, the panel no longer spends half its width on an empty box, and the guide is a page, not a scroll. The biggest remaining opportunity is the panel's uppercase micro-label layer (tiles, chips, column heads), which is the loudest thing left and the last C2.10 tell.

## What's Working

- Legend: one bar, three coloured words under it, one left edge, coverage from `SCORE_COUNTS`. Nothing to decode.
- Job panel: the empty column is gone; the note sits above the remaining column, so Microbiologists reads as "nothing here is mostly automatable" before the list.
- Student Guide: number + title + two lines + optional tip; 13 cards fit in 1,450 px (was 3,217) and 3 printed pages.

## Priority Issues

- **[F2 · P2] Uppercase tracked micro-labels across the panel.** "85% AI EXPOSURE", "HUMAN CRITICALITY", "STRATEGIC INSIGHT", "HYBRID" (CSS `uppercase tracking-wider`, 11px). Why: shouty, harder to read at 11px, and the last of the audit's visual tells. Fix: sentence case, 12px, no tracking (CSS only, no new words). Suggested command: /impeccable typeset. Not done here: outside Step 3's list.
- **[F1 · P2] Two names for the slider.** Tour step 3 "Number of Jobs" (B20) vs guide card 02 "Timeline Slider" (B31). Why: A14 asks for one name each. Fix: owner picks one. Suggested command: /impeccable clarify.
- **[F3 · P2] "Defend" and "Build" are one-word links.** Their meaning lives in the hover title (B72), which touch users never see. Fix: owner-approved wording for a visible or accessible name. Suggested command: /impeccable clarify.
- **[F7 · P3] Sources row opens with abbreviations.** "OES · Pay · OOH · EP · O*NET · Claude tasks"; the OOH line is long and not in Section B. Suggested command: /impeccable clarify.

## Persona Red Flags

- **Jordan (first-time student):** legend now says what green means ("Human-Centric") and the guide tip says it is not "immune". Red flag: "Human Criticality" vs "Human Resilience" tiles side by side still need the hover to tell apart.
- **Casey (phone, in class):** legend sits under the slider; the panel drawer opens at 296 px and is 24% shorter for Microbiologists (2,937 to 2,232 px). Red flag: Defend / Build meaning is hover-only (F3).
- **Sam (screen reader):** legend keeps `role="complementary"` and its aria-label; band words are text, not colour only. Red flag: F3.
- **IU career advisor (project persona):** the PDF is printable on 3 pages; card 13 sits alone on page 3 (F5).

## Minor Observations

- F4 · P3: at 1280 the 276 px legend wraps to three rows (94 px); it still clears the map by 29 px.
- F5 · P3: the printed guide's last card falls alone on page 3.
- F6 · P3: Status still uses "✓" and "!" glyphs and "ALL GOOD" caps as row icons.
- F8 · P3 (fixed in this step): the guide's "Download PDF" label sat high in its button (`<a>` without `inline-flex`).

## All Findings

| ID | P | H | Where | What | Fix |
|----|---|---|-------|------|-----|
| F1 | P2 | 4 | Tour step 3, guide card 02 | Slider has two names | Owner picks one |
| F2 | P2 | 8 | JobDetailPanel tiles, chips, heads | Uppercase tracked 11px labels | Sentence case, 12px (CSS only) |
| F3 | P2 | 6 | JobDetailPanel task buttons | Defend / Build meaning hover-only | Owner-approved accessible name |
| F4 | P3 | 8 | Legend at 1280 | Three rows | Accept, or tighten widths |
| F5 | P3 | 10 | public/student-guide.pdf | Card 13 alone on page 3 | Tighter print spacing |
| F6 | P3 | 4 | Status rows | Glyph icons, caps badges | Real icons, sentence case |
| F7 | P3 | 2 | Panel sources row | Abbreviations first; long OOH line | Owner wording |
| F8 | P3 | 8 | Guide footer button | Label off-centre | Fixed (`inline-flex`) |

Questions skipped: delegated run inside the Step 3 build; open items go to the PR report for the owner.
