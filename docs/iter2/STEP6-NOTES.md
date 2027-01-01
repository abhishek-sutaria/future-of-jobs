# Iteration 2, Step 6: centre the dock + Saved count

Branch `iter2-6-dock-centre` from `feat/continents-phase2` (2c01757). Screenshots in `docs/screenshots/iter2-6/before` and `after` (same file names).

## What changed

- **Header is a 3-column grid** (`Header.tsx` `HEADER_GRID`: `1fr auto 1fr`). Title in column 1, dock in column 2, column 3 empty. The two outer columns share the room equally, so the dock sits on the window's centre line, the year slider's axis. The title's column never gets narrower than the title plus its 24px right padding (`pr-6`, and no `min-w-0`), so when there is not that much room the dock moves right only as far as it must, and never past the right margin. Below 640px the title is screen-reader only (out of the grid), so the dock is simply centred.
- **Saved count beside its icon** (`DOCK_COUNT`). `ButtonGroupItem` wraps its children in a span, where the svg is a block (Tailwind preflight), so the number dropped under the icon. The span is now an inline flex row; height stays the one dock button height (`.glass-item`: 40px, 44px on touch).
- **View words (3D / Map / Tasks) from 1024px**, like the tools' words. Below 1024 the dock is icons only, as the brief describes for 640-1023. Why: with accounts on (Ray's preview) and a Saved count, a 768px iPad has no room for the words beside the title. Old layout: the dock covered the title there (measured -5px at 768x1024 with accounts off).
- **320-359px phones:** the dock's side padding 4px to 2px and its hairline's margins 4px to 2px, so the dock (295px) fits the 288px row instead of spilling past the margin.
- **Re-score chip** ("Scoring 12/50", only while your own re-score runs) shows from 1280px, where it fits beside the title. Below that it would push the dock off screen in the grid. Before, it overlapped the dock.
- **WorldBar `underTitle`** (Paths mode on a phone on its side) now also measures the dock's glass pill, not only its buttons. With the dock centred, its first buttons stand over the paths bar's spot: at 932x430 the bar touched the dock's lower edge (1px) until this fix.

Tab order, field picker, Reset view, safe-area padding (installed app) and short-screen padding: unchanged.

## Measurements (px, Playwright)

Phones and iPads: touch on (`hasTouch`, so 44px buttons), Chromium (system Chrome) and WebKit 2413; both engines gave the same numbers at every size. Laptops: mouse, Chromium. Accounts off (the local default). + = right of centre. The year slider is centred on the window at every size, so "dock vs slider" equals "dock vs window".

| Size | Engines | Before: dock vs window | Before: dock vs slider | Before: gap to title | After: dock vs window | After: dock vs slider | After: gap to title |
|---|---|---|---|---|---|---|---|
| 320x700 | Chromium + WebKit | -4 | -4 | title hidden | 0 | 0 | title hidden |
| 390x844 | Chromium + WebKit | +32 | +32 | title hidden | 0 | 0 | title hidden |
| 430x932 | Chromium + WebKit | +52 | +52 | title hidden | 0 | 0 | title hidden |
| 844x390 | Chromium + WebKit | +258 | +258 | 350 | 0 | 0 | 92 |
| 768x1024 | Chromium + WebKit | +90 | +90 | -5 (overlap) | +71 | +71 | 24 |
| 820x1180 | Chromium + WebKit | +116 | +116 | 47 | +45 | +45 | 24 |
| 834x1194 | Chromium + WebKit | +123 | +123 | 61 | +38 | +38 | 24 |
| 1180x820 | Chromium + WebKit | +213 | +213 | 241 | 0 | 0 | 28 |
| 1366x1024 | Chromium + WebKit | +272 | +272 | 359 | 0 | 0 | 87 |
| 1024x768 | Chromium | +141 | +141 | 97 | +68 | +68 | 24 |
| 1280x800 | Chromium | +235 | +235 | 285 | 0 | 0 | 50 |
| 1440x900 | Chromium | +315 | +315 | 445 | 0 | 0 | 130 |
| 1920x1080 | Chromium | +555 | +555 | 925 | 0 | 0 | 370 |

Where the dock is right of centre after (768-1024), the gap to the title is exactly 24px: it moved right only as far as needed.

**Accounts on** (Ray's preview has accounts; Saved button seeded in the store, no Supabase), after:

| Size | Engines | Accounts on, 0 saved: dock vs window / gap | Accounts on, 12 saved: dock vs window / gap | 12 saved: right margin |
|---|---|---|---|---|
| 320x700 | Chromium + WebKit | 0 / title hidden | 0 / title hidden | 16 |
| 390x844 | Chromium + WebKit | 0 / title hidden | 0 / title hidden | 48 |
| 430x932 | Chromium + WebKit | 0 / title hidden | 0 / title hidden | 68 |
| 844x390 | Chromium + WebKit | 0 / 92 | 0 / 92 | 274 |
| 768x1024 | Chromium + WebKit | +94 / 24 | +104 / 24 | 25 |
| 820x1180 | Chromium + WebKit | +68 / 24 | +78 / 24 | 77 |
| 834x1194 | Chromium + WebKit | +61 / 24 | +71 / 24 | 91 |
| 1180x820 | Chromium + WebKit | +19 / 24 | +25 / 24 | 183 |
| 1366x1024 | Chromium + WebKit | 0 / 64 | 0 / 54 | 263 |
| 1024x768 | Chromium | +89 / 24 | +97 / 24 | 39 |
| 1280x800 | Chromium | 0 / 29 | +7 / 24 | 219 |
| 1440x900 | Chromium | 0 / 109 | 0 / 97 | 306 |
| 1920x1080 | Chromium | 0 / 349 | 0 / 337 | 546 |

**Every width, 320 to 1920:** every 8px at 900 tall, every 16px at 420 tall (phone chrome), mouse and touch, accounts off and accounts on with 12 saved. Checks: no sideways scroll, dock inside both margins, gap to title at least 24, dock never over the title or the field picker, dock centred whenever the gap allows.
- Before (old header, 900 tall): 802 of 804 states fail. 780 off centre; 22 with a gap under 24px and 12 of those over the title (768-816px, touch or accounts on); 2 past the left margin (320, touch).
- After: 0 of 804 fail (Chromium, 900 tall), 0 of 404 (Chromium, 420 tall), 0 of 404 (WebKit, 900 tall, every 16px).

## Saved count

| | Icon top | Count top | Button size (1440, mouse) |
|---|---|---|---|
| Before, 1 or 12 saved | 25 | 41 (under the icon) | 42 x 40 |
| After, 1 saved | 33 | 33 (beside) | 56 x 40 |
| After, 12 saved | 33 | 33 (beside) | 64 x 40 |

Every dock button is 40px tall (44px on touch, WebKit 1180x820 and 820x1180) before and after. Shots: `saved-1-*` and `saved-12-*` (`-dock.png` = the dock alone).

## Paths mode on a phone on its side (paths bar box vs dock, px)

| Size | Before: bar top / dock bottom | After: bar top / dock bottom |
|---|---|---|
| 844x390 | 59 / 60 (side by side, no overlap) | 64 / 60 |
| 932x430 | 59 / 60 (side by side, no overlap) | 64 / 60 |
| 667x375 | 59 / 60, overlapped the dock by 1px | 64 / 60 |

## Tab order

Identical before and after at 1440x900 (accounts on), 820x1180, 390x844 and 844x390: family labels, then 3D, My Skills, Startup Ideas, Career Paths, Search jobs, (Reset view when active), Help, Saved, Fields, Timeline Slider, Sources, System status (phones: 3D, Search jobs, Career Paths, More, Fields, Timeline Slider).

## impeccable audit: header only (report only, nothing fixed)

The skill's launcher and detector are not installed on this Mac (see the install note), so this is a manual code audit plus the Playwright measurements above. Report storage did not run for the same reason.

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility | 3 | Saved's aria-label "Saved" hides the count from screen readers |
| 2 | Performance | 4 | Layout is CSS only; no new JS or listeners |
| 3 | Theming | 4 | Tokens only (ink, glass, accent, ground) |
| 4 | Responsive | 3 | 768-1023: dock 38-104px right of centre (by the rule); views icon-only below 1024 |
| 5 | Implementation integrity | 4 | One glass control family; grid replaces the right-hugging row |
| | **Total** | **18/20** | **Excellent** |

**Integrity verdict: pass.** The dock stays one `.glass-group` of `.glass-item` buttons at one height; the grid is three Tailwind classes with the rule written down in one comment (`HEADER_GRID`).

Findings:
- **[P2] Saved count not announced.** `Header.tsx` Saved button: `aria-label` overrides its content, so a screen reader hears "Saved", never "12". Already true before this step. Fix: `aria-label={savedCount ? `Saved, ${savedCount}` : 'Saved'}` (owner wording). `/impeccable harden`
- **[P2] Icon-only views on iPad upright (768-1023).** Touch has no tooltip, so 3D / Map / Tasks are icons with aria-labels only (the three tools were already icon-only there). Trade-off for no overlap with Saved on. `/impeccable clarify` if the owner wants words back (would need a shorter title or a second row).
- **[P3] Dock group unnamed.** The dock's `role="group"` has no aria-label (its "Tools" sub-group has one). `/impeccable harden`
- **[P3] Help button name comes from its `title`** ("Help: the student guide and a guided tour"), not an aria-label. Works, but long. `/impeccable clarify`

Positive: contrast ink-secondary #d1d5db and cyan #22d3ee on the navy glass both well above 7:1; focus ring 2px accent with offset; touch buttons 44px; reduced motion honoured by `.glass-item`; no sideways scroll anywhere 320-1920.

## Checks

`rm -rf dist`; `npx tsc -b` 0 errors; `npm run lint` 12 problems (9 errors, 3 warnings), none in changed files; `npx vitest run` 102 files, 1522 passed / 10 skipped (one earlier run had 14 time-outs in heavy tests while a Playwright browser was rendering the 3D scene; two clean runs after closing it); `npm run build` main JS 2,529.99 kB / 705.45 kB gz; `node scripts/audit.mjs` all passed; `npx tsx scripts/build_career_paths.ts --check` up to date; `python3 scripts/verify_career_paths.py` all passed. New test: `src/__tests__/headerDock.test.tsx` (5 tests). 0 Claude calls (mock server count 0).
