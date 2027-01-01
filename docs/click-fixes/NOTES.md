# Click fixes: hovered job names, Tab in the job panel, the state card

Branch `click-fixes` from `feat/continents-phase2` (20faa96). Measured with Playwright in real Chromium 161, Firefox 162 and WebKit, `FOJ_MOCK_CLAUDE=1`, at 1440x900 unless a size is given. "Before" is 20faa96. Screenshots: `docs/screenshots/click-fixes/before` and `after`.

## 1. Clicking a hovered job name in a field

The press starts OrbitControls, which ends the hover, so the card shrank to its chip before the release was hit-tested. The label under the pointer is now remembered on `pointerdown` (in the capture phase, before OrbitControls hears it) and used on `pointerup` when the press did not move 10 px or last 500 ms, the same limits as before. `pointercancel` and a change of level drop the press. Logic: `components/world/labelPress.ts`.

Business & Finance, 110 ms presses at the top, middle and bottom of 4 cards, twice each:

| 24 clicks a browser | Chromium before | Chromium after | Firefox before | Firefox after | WebKit before | WebKit after |
|---|---|---|---|---|---|---|
| Opened nothing | 12 | 0 | 12 | 0 | 12 | 0 |
| Opened another job | 0 | 0 | 0 | 0 | 0 | 0 |

- This run had no "another job" before the fix; the 2026-12-24 sweep did (Loan Officer opened Personal Financial Advisor). Same cause.
- 8 drags a browser that start on a name: 0 opened a job and all 8 turned the map, before and after.
- Phone size (390x844, touch), after, all three: a family name and a field name each open their level, 6 of 6 job names open their own job, a swipe from a name opens nothing. Touch still hit-tests on release, as before; it has no hover.

## 2. Tab in the job panel

`PanelShell`'s desktop panel is now always a labelled modal dialog, and `panel/usePanelFocus.ts` keeps the keyboard in it. Presses that landed outside the panel, of 40:

| | Chromium before | after | Firefox before | after | WebKit before | after |
|---|---|---|---|---|---|---|
| Scored job (Financial Analyst), Tab | 19 | 0 | 12 | 0 | 32 | 0 |
| Scored job, Shift+Tab | 20 | 0 | 27 | 0 | 32 | 0 |
| Unscored job (Dentists, All Other Specialists), Tab | 30 | 0 | 25 | 0 | 40 | 0 |
| Unscored job, Shift+Tab | 30 | 0 | 35 | 0 | 40 | 0 |

- On open, focus is on the panel itself, not its first button: that is Roadmap, which asks Claude, and the Enter that picked the job may still be down.
- On close, in all three: opened from search, focus is on the dock's Search; from a row in Tasks, on that row; by a click on the 3D map, which has no button to go back to, on Back.
- Roadmap, Scenario, Defend, Build, Methodology, search and Career Paths over the panel, in all three: focus goes into the window, 12 Tabs reach nothing in the panel, Escape closes only the window, and focus comes back into the panel.
- Safari skips buttons on Tab; the panel steps every Tab itself, so its buttons are reached there too.
- Cmd/Ctrl+S (the hidden school filter) now does nothing while a scored job's panel is open, as with every other dialog.
- The phone drawer's code is unchanged.

## 3. State card

The card takes no pointer, so its 192 px scroll list could not scroll. It now lists the 4 largest jobs, one line with the count of the rest, then the source line. Numbers and order are the same.

| Same in Chromium, Firefox and WebKit, at 1440 and 390 | Rows drawn before | after | Cut in half before | after | Source line seen before | after | Rest |
|---|---|---|---|---|---|---|---|
| Texas | 784 | 4 | 1 | 0 | no | yes | +780 more jobs |
| Vermont | 520 | 4 | 1 | 0 | no | yes | +516 more jobs |
| Arkansas, with only 19-2021 picked (no data) | 0 | 0 | 0 | 0 | none | none | none |

## Tests

`clickFixesLabels.test.tsx` (the real `WorldMarkers` on a field's stage) and `clickFixes.test.tsx`: 13 tests, 8 of which fail on 20faa96.

## Seen, not fixed

- Phone size, WebKit: tapping "Business Operations Specialists, All Other" opens its drawer and also the Methodology window on top of it. Same on 20faa96. The tap seems to carry through to the info button that appears under the finger. Not seen in Chromium or Firefox; not tried on a real iPhone.
- The "AI analysis complete" message covers the bottom right corner of the panel for a few seconds.
