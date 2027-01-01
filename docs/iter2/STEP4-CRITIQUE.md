⚠️ DEGRADED: single-context (sub-agents were not requested for this task; the impeccable launcher `scripts/impeccable` is missing, so `impeccable context` and `impeccable detect` could not run. PRODUCT.md and DESIGN.md were read directly.)

# Iteration 2, Step 4: impeccable critique + polish (whole app, final deslop sweep)

Target: every screen of the app on the mock dev server (`FOJ_MOCK_CLAUDE=1`): landing, loading, 3D, Map, Tasks, My Skills, Startup Ideas, Career Paths (empty and with a job), Saved, Search, Help, tour (8 steps), Student Guide, Sources, Status, five job panels, phone drawer and More sheet. Seen at 1440x900, 1280x800, 1470x801, 820x1180 and 390x844 (Chromium), plus WebKit at 390x844. Screens: `docs/screenshots/iter2-4/before/` and `after/` (same names). Mode: Operate (refinement: identity, behaviour and approved copy kept).

## Design Health Score

| # | Heuristic | Baseline | Final | Key issue |
|---|-----------|----------|-------|-----------|
| 1 | Visibility of System Status | 3 | 3 | Saved answers say when they were written; on a phone the "AI analysis complete" toast now sits under the dock instead of over Roadmap / Scenario. |
| 2 | Match System / Real World | 3 | 3 | "OES · Pay · EP · O*NET" abbreviations still lead the sources row (F7 from Step 3, needs wording). |
| 3 | User Control and Freedom | 3 | 3 | Close, Esc and Back everywhere; unchanged. |
| 4 | Consistency and Standards | 3 | 3 | One slider name ("Timeline Slider") and one skills name ("My Skills") now. Left: Saved calls Scenario and Roadmap "Day in the Life" and "Career Roadmap" (listed for the owner). |
| 5 | Error Prevention | 3 | 3 | Nothing destructive changed. |
| 6 | Recognition Rather Than Recall | 3 | 4 | Defend / Build show their tooltip words on a first tap on touch screens (Step 3 F3 closed). |
| 7 | Flexibility and Efficiency | 3 | 3 | Job panel at 1440 is 1.45 to 1.49 window heights (was 1.68 to 1.81). |
| 8 | Aesthetic and Minimalist Design | 2 | 3 | Baseline: about 110 uppercase tracked micro-labels across all screens, and task text squeezed to one word per line at 820. Final: sentence case at 12px everywhere outside the 3D map labels; tablet cards read in full lines. |
| 9 | Error Recovery | 3 | 3 | Status rows use real icons instead of ✓ ✕ ! glyphs; failure lines unchanged. |
| 10 | Help and Documentation | 3 | 3 | Guide and tour unchanged apart from the slider name. |
| **Total** | | **29/40** | **31/40** | **Good** (Step 1 audit 22/40; Step 3 30/40 on three surfaces) |

The baseline is one lower than Step 3's 30 because this pass scores every screen: the all-caps layer and the 820 squeeze pull heuristic 8 down to 2 across the whole app.

## Design Specificity Verdict

- **LLM assessment:** authored for this product. The exposure colours mean one thing (Saved's kind chips no longer reuse green and amber), labels read as plain sentence-case text, and the panel's layout is shaped by this data (task text full width, chips in one row under it, the two Claude lists beside the occupation box from 1024px).
- **Deterministic scan:** unavailable (launcher missing). Evidence came from Playwright captures, computed styles and measurements listed below.
- **Visual overlays:** none (no detector).

## What changed (layout, style and cuts only)

- **All caps:** 110 uppercase or letter-spaced style rules removed across 30 files; labels, chips, tile captions, headings and buttons are 12px sentence case. Kept as they are: the 3D map's field and family names (drawn on the map, like map labels) and the dev-only kit page, which the app does not link to.
- **Title Case to sentence case (same words):** 14 more labels, for example "Reload application", "Your dashboard", "Select all", "Complete training", "Live unemployment", "App data".
- **Under 12px:** 44 more small notes, chips and map hover lines raised to 12px.
- **Job panel density (1440):** Microbiologists 1,287 to 1,075 px, Credit Counselors 1,323 to 1,057, Registered Nurses 1,232 to 1,071, Marketing Manager 1,249 to 1,092 (scroll window 731 px; 1.45 to 1.49). No task or data hidden.
- **Tablet (820):** Registered Nurses 2,369 to 1,333 px and Marketing Manager 2,310 to 1,379; task text no longer breaks one word per line.
- **Phone (390, same in WebKit):** Microbiologists 2,232 to 2,086 px, Credit Counselors 2,354 to 2,142, Registered Nurses 2,246 to 2,064, Marketing Manager 2,486 to 2,307.
- **Phone drawer:** frosted (24px blur over the 95% panel glass) instead of a solid fill.
- **Phone toasts:** top of the screen, under the dock; they no longer cover Roadmap / Scenario.
- **Titles:** header title tracking from tight to the DESIGN.md title value (+0.025em); landing title loosened below 1024px (-0.005em), unchanged above.
- **Cuts:** the "Task view" eyebrow above "Inside each job"; filler words "actually", "just", "explicitly" in the account notes; "personalized" in the roadmap loading line.
- **Em dashes:** 13 outside Methodology replaced by a full stop, colon or comma (no word changes).
- **Saved:** kind chips are one neutral style; the icon tells them apart.

## Phone checks (390x844)

- Tap targets under 44px: 0 on home, More sheet, Search, Map, Tasks, Status and the job drawer, in Chromium and WebKit (before and after).
- Defend / Build hit area: 67x44 px. First tap shows "Own the judgment around this task" (or "Deepen this") with the window closed; the second tap opens it. Same in WebKit.
- Glass: dock 16px blur, legend and slider 24px, sheets 8 to 12px, job drawer 24px. The Status window is 95% solid with no blur (a modal, not glass).
- Home bar (34px bottom inset, 47px top, emulated in Chromium): nothing under it before or after; only the full-screen modal backdrop touches the edges.
- WebKit limit: Playwright's WebKit build draws no backdrop blur at all (checked on a bare test page, `after/webkit-backdrop-test.jpg`), so in WebKit captures the frosted drawer shows the page faintly through its 95% fill. Computed styles report the 24px blur in both engines. A real iPhone check is still open.

## Persona Red Flags

- **Jordan (first-time student):** reads labels in normal case now. Red flag: "Human Criticality" and "Human Resilience" tiles still need the hover to tell apart.
- **Casey (phone, in class):** drawer is frosted and toasts no longer cover the actions. Red flag: the phone drawer still scrolls about 2,100 to 2,300 px for a scored job (it is a drawer; layout cut 7 to 9% here).
- **Sam (screen reader):** the Timeline Slider's accessible name now matches the tour and guide. Status row icons are aria-hidden next to their text labels.
- **IU career advisor:** exported reports say "My Skills" and "Courses & certifications".

## Not done (listed for the owner)

- **Needs wording:**
  - Saved kind labels "Day in the Life" and "Career Roadmap" vs "Scenario" and "Roadmap" elsewhere.
  - "GenAI can handle much of these tasks." ("much of" with a plural).
  - The sources row abbreviations (Step 3 F7).
  - Dashboard filter labels "Safe / Human-Centric" and "Hybrid / Augmented".
- **Rule-bound:**
  - 3 em dashes in Methodology (lines 221, 268, 270): Methodology wording stays as it is.
  - 1 in the guarded `src/utils/claude.ts` ("Try again — usually succeeds on retry.").
- **Kit verbatim:**
  - The Search preview tile, a large gradient block with a 1.9x icon, is part of the kit Command Palette's design.
  - The palette's 11px key caps and the citation counters are part of kit components too.
- **Still 11px:**
  - The 3D map's labels (kept as map labels).
  - Map path cards and Career Paths cards, whose heights the layout code measures.
  - The labels inside the task composition bar.
- **1280x800 and 1470x801:** panels are 1.65 to 1.71 of their shorter scroll window (639 to 640 px). Ways to reach 1.5 there were not built. Options:
  - Put task cards two-up from 1280.
  - Move Strategic Insight beside the score tiles.
  - Fold each task's "why" line behind its card.
