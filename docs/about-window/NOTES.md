# About window

Branch `about-window` from `feat/continents-phase2` (6a4ce8a). A small window with the app's name, its two co-inventors and the copyright line. Screenshots: `docs/screenshots/about-window/before` and `after`.

- **Window:** `components/AboutModal.tsx`, the shared `ui/Modal` at size `sm`, wired in `UI.tsx` as `MethodologyModal` is.
- **Copyright line:** `COPYRIGHT_LINE` in `config/constants.ts`. If Indiana University sends new wording, change it there and in `aboutWindow.test.tsx`.
- **Ways in:** the last item of the Help menu (desktop and tablet) and the last row of the More sheet (phone), with the existing `IconAward`, which nothing else in either list uses.
- **Focus on close:** back to the Help or More button. The item that opened the window is gone by then, and without this step focus was left on the page body.

## Checked

Playwright, real Chromium, Firefox and WebKit, `FOJ_MOCK_CLAUDE=1`. Every line holds in all three.

| | 1440x900 | 820x1180 | 390x844 | 320x568 |
|---|---|---|---|---|
| Opens from | Help | Help | More | More |
| Text exact, no links or pictures | yes | yes | yes | yes |
| Escape, the close button and a click outside close it, focus back on Help or More | yes | yes | yes | yes |
| Nothing cut off in the window | yes | yes | yes | yes |
| Menu or sheet | 4 items, fits | 4 items, fits | 8 rows, fits | 8 rows, fits |

- With accounts on, the More sheet has a ninth row (Saved). At 320x568 it scrolls 33 px and at 844x390 190 px, and About is reached and opens.
- Keyboard only at 1440: Help, End, Enter, Escape. Arrow keys wrap from About to Student Guide and back; Home and End reach both ends.
- With a field open in 3D, Escape closes only the window and the field stays open.
- Every other Help item (1440) and More row (390) opens and closes the same window as on 6a4ce8a, run side by side. Saved was not part of that run: accounts are off locally.

## Tests

`aboutWindow.test.tsx`: the exact text, both ways in, focus back on close, the icon, one window for both. The Help menu tests in `mapPathsPolish.test.tsx` now count About.

## Seen, not fixed

- Phone: closing Sources, opened from the More sheet, leaves focus on the page body. Same on 6a4ce8a in all three browsers.
- Playwright's Firefox and WebKit screenshots leave out the blur behind the window (see AGENTS.md, Ray fixes 1).
