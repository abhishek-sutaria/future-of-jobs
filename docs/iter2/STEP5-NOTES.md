# Iteration 2, Step 5: final audit fixes

The 6 rows of the "Fix batch" in the reviewer's final audit (`iter2-final-audit-2026-12-21.md`), on `9d8d020`. Nothing under "Noted, not fixing" was changed. No new words; data, numbers and guarded paths unchanged; no kit source edited. Screenshots: `docs/screenshots/iter2-5/` (`before-*` = 9d8d020, `after-*` = this branch; Chromium at 7 sizes, WebKit at 390x844). All runs used the mock (`FOJ_MOCK_CLAUDE=1`).

## 1. Dock words from 1024px (`Header.tsx`)

- `TOOL_LABEL` is `hidden lg:inline` (was `min-[1280px]`). From 1024 to 1279px (`lg:max-xl`) the buttons with words, the three views included, take 8px side padding (was 12px), a 6px icon-word gap (was 8px), and the group hairlines 2px margins (was 4px). 1280px and up is unchanged (dock 804px). Below 1024px is unchanged (icons alone).
- Measured (Chromium, Saved button shown as on the preview):

| Width | Words | Dock width | Gap to title |
|---|---|---|---|
| 1023 | icons (unchanged) | 558 | 232 |
| 1024 | all 3 | 736 (752 with 44px touch buttons) | 55 (39 touch) |
| 1180 | all 3 | 736 (752 touch) | 211 (195 touch) |
| 1279 | all 3 | 736 (752 touch) | 310 (294 touch) |
| 1280 | all 3 | 804 (unchanged) | 243 |

- One row at every width, no sideways overflow at any of the 7 sizes.

## 2. One Search tab stop (`JobPaletteLauncher.tsx`, `JobCommandPalette.tsx`)

- The palette's own trigger is `display: none` (`[&>button]:hidden`): no tab stop, nothing pops up. The dock's Search and Cmd/Ctrl+K open the palette; on close, focus goes back to the dock's Search button, after Cmd/Ctrl+K as well (it used to go to the hidden trigger).
- Tab order at 1440 after: 5 family names, 3D (view switcher), My Skills, Startup Ideas, Career Paths, Search jobs, Help, Saved, Fields, Timeline Slider, Sources, System status. (Before: "... Help, Saved, Search jobs, Fields ...".)

## 3. Map name tap areas (`world/labelHit.ts`, `WorldMarkers.tsx`)

- The 3D map's labels are `pointer-events: none`: the canvas hit-tests every tap against the label boxes (so a pinch on a label still zooms). A CSS pseudo-element would not change what a finger can hit, so the reach is in that hit test, with no visual change.
- Family names already reached 44px (the old `FAMILY_HIT_HALF_HEIGHT_PX`); kept. Field names now reach 44px tall on touch and 24px with a mouse. A drawn label box always wins; between two unseen reaches the nearer box wins, so neighbours never share a point (`labelHit.test.ts`).
- Live check at 390x844 inside the Management family, tapping 12px outside a 16px field name: below "Legal", mouse opens Healthcare (the ground), touch opens Legal; above "Science", mouse opens nothing, touch opens Science; above "Legal", touch opens Community and Social Service, whose box is nearer.

## 4. Year labels 12px (`index.css`)

- `.year-scrub .tms-hour { font-size: 12px; }` (the kit's CSS says 11px; not edited). Smallest gap between year labels: 13.7px at 390, 22.1px at 1024; 320 shows 2025 / 2030 / 2035 (46px apart). No label leaves the card.

## 5. Tour icon (`MobileMoreSheet.tsx`, `HelpMenu.tsx`)

- "Take the tour" uses `IconArrowRight` (already in `ui/Icons.tsx`) in the phone More sheet and the desktop Help menu; Sources keeps the "i".

## 6. Task chip case (`JobDetailPanel.tsx`)

- "35% human" is now "35% Human".

## Dock check with the impeccable skill (1024 and 1180)

Single context: the skill's detector scripts are not installed on this Mac, and this session does not spawn sub-agents unless asked.

- Recognition rather than recall improves: My Skills, Startup Ideas and Career Paths are words on a tablet on its side, where no tooltip shows.
- Targets stay 40px (44px touch); focus ring and hover read clearly at the tighter padding (`after-chromium-dock-1024x768-focus-hover@2x.png`).
- P3: group hairlines sit 9px from their neighbours (13px at 1280+); groups still read as three.
- P3: the selected "3D" pill is tighter at 8px padding than at 12px; still clear of the capsule's curve.
- Seen, not in the batch (not fixed): with saved roles, the Saved count draws under the person icon instead of beside it (`DOCK_ICON` has no `inline-flex` on Button Group's inner span). It shows only on a build with accounts and at least one saved role.

## Checks

tsc 0; lint 12 (unchanged, none in changed files); vitest 101 files, 1517 passed / 10 skipped; main JS 705.22 kB gz (Step 4e reported 705.12 for the same tree as 9d8d020); audit pass; career paths `--check` and `verify_career_paths.py` pass. Mock Claude calls: 1 (one `analyze`, opening a job panel for the chip screenshot); 0 live.
