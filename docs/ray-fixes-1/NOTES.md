# Ray fixes 1: doubled text, map pop-up, Escape in search

Branch `ray-fixes-1` from `feat/continents-phase2` (416b991). Measured with Playwright 1.66.1: Chromium 161, **real Firefox 162**, WebKit 2413, `FOJ_MOCK_CLAUDE=1`, at 1440x900 unless a size is given. "Before" is 416b991. Screenshots: `docs/screenshots/ray-fixes-1/before` and `after`.

## 1. Doubled text in the job panel

`GlassSurface` picked its "mirror" renderer in any browser that is neither Chromium nor WebKit, and that renderer copies the panel's own text into the glass. The automatic choice now never picks it; Firefox gets the frosted blur with the same dark fill as WebKit. Only `renderer="mirror"` still mirrors.

- Firefox: 1 mirrored copy before, 0 after. Fill `rgb(10 14 23 / 0.62)`, the same as Chromium and WebKit.
- Chromium and WebKit: 0 of 1,296,000 pixels differ before and after.
- Firefox at 390x844: the phone drawer does not use this glass, so it was not doubled before either; before and after match.
- Playwright's Firefox and WebKit screenshots leave out `backdrop-filter`, so the map looks sharp behind the panel in those files. `after/panel-1440x900-firefox-as-on-screen.jpg` is a frame of a video recording, which has the blur people see.

## 2. State map card

The circles took the pointer. Now they take none: the state under the pointer answers, and each circle has a hit area under the states, so it answers only over water. Card shown with the pointer on the circle's centre:

| Circle | Chromium before | Chromium after | Firefox before | Firefox after | WebKit before | WebKit after | Its part over water, before / after (all three) |
|---|---|---|---|---|---|---|---|
| California | no | yes | no | yes | no | yes | no water |
| Texas | no | yes | no | yes | no | yes | no water |
| Florida | no | yes | no | yes | no | yes | no / yes |
| New York | no | yes | no | yes | no | yes | no / yes |
| Illinois | no | yes | no | yes | no | yes | no water |
| Pennsylvania | no | yes | no | yes | no | yes | no water |
| Ohio | no | yes | no | yes | no | yes | no / yes |
| North Carolina | no | yes | no | yes | no | yes | no water |
| Georgia | no | yes | no | yes | no | yes | no water |
| Michigan | no | yes | no | yes | no | yes | no / yes |
| New Jersey | no | yes | no | yes | no | yes | no / yes |
| Virginia | no | yes | no | yes | no | yes | no water |
| Massachusetts | no | yes | no | yes | no | yes | no / yes |
| Washington | no | yes | no | yes | no | yes | no / yes |
| Tennessee | no | yes | no | yes | no | yes | no water |

- Taps at 390x844 (touch), after: 15 of 15 circles in all three browsers; a tap on open water clears the card. Before, in Chromium: 0 of 15.
- Window loses focus, then the pointer moves inside the same state: card back no / yes, in all three. After Escape a move inside the state keeps it hidden and entering a state shows it, in all three.
- The card now reads its numbers as it draws. It used to keep the ones from when the pointer entered, so a card opened while the data loaded could stay on "Loading".

First open, production build served locally, cold cache, 3 runs each:

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| Click to map drawn | 1.01-1.02 s | 0.61-0.68 s | 1.28-1.29 s |
| of which the map file (jsdelivr, 36 kB) | 0.20-0.27 s | 0.14-0.27 s | 0.17-0.22 s |
| Card for a pointer already resting on a state, from the click | 1.35-1.39 s | 0.95-0.96 s | 1.42-1.46 s |
| Second open | 0.19 s | 0.25 s | 0.43-0.44 s |

A resting pointer gets its card without leaving the state in all three (it did before too).

## 3. Escape in search

Escape was heard only with focus inside the dialog, and a click on anything but the box dropped focus to the page. Same result in Chromium, Firefox and WebKit:

| Then Escape, after | Before | After |
|---|---|---|
| nothing | closes | closes |
| typing a word | closes | closes |
| click on the preview's title | stays open | closes |
| click on the preview's picture | stays open | closes |
| click on the list heading | stays open | closes |
| click on the blank strip by the box | stays open | closes |
| press on the "Esc" hint, let go elsewhere | stays open | closes |
| click on the "Esc" hint itself (no key) | nothing happens | closes |
| preview clicked, a job panel underneath | search stays, **the panel closes** | search closes, the panel stays |
| while an input method is composing | closes | stays open, the key is the input method's |

Focus goes back to the dock's Search button in every "closes" row where search was opened from it. The hint is a button, "Close search": 34x24 px with a mouse, 44x44 on touch, and the "Esc" box is drawn in the same place at the same size. Tab goes between it and the search box.

Also fixed in the same code: with paths shown on the map, Escape in search left the paths instead of closing search (`WorldBar` now asks `windowOpen()` first, so every window is covered); Cmd/Ctrl+K pressed again gives focus back like Escape; Enter that confirms an input method's text no longer opens a job.

## Sweep in real Firefox (1440x900 and 390x844)

Intro, 3D world, family, field, job panel, Roadmap, Scenario, Defend, Build, Map, Tasks, search, Career Paths (search and a job), paths on map, My Skills, Startup Ideas, Saved, Help, tour, Student Guide, Methodology, Status. No mirrored text, no missing glass, no unreadable text, no sideways scroll. Blank click then Escape closes every window. The Help menu has no blank spot to click; Escape closes it.

Seen, not fixed:

- Firefox, 2 of the sweep's loads: a console error `program is undefined` (`isReady`) from three.js, called by `world/LandingDirector.tsx`'s shader warm-up, which this branch does not touch. Nothing on screen was affected. It did not come back in 4 later loads of this branch, or in 52 loads of 416b991, so that it is older than this branch is likely but not shown.
- Phone: the "AI analysis complete" message covers the field's name for a few seconds after a job opens.
- Phone: on the empty Career Paths page the O*NET credit text runs over the line landscape, which makes it harder to read.
- Not covered: Saved with accounts on. Accounts are off locally, so only its "not set up" page was seen.
