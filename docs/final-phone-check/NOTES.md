# Final phone and tablet check

Branch `final-phone-check`, from `slider-snap-focus` (f5fd9d7, PR #129).

**These are simulated devices, not real phones.** Playwright device profiles: WebKit for the iPhones and iPad, Chromium for the Galaxy. "Before" is f5fd9d7, "after" is this branch. In the screenshots, a name starting with `BASE-` is "before".

## Fix 1: an empty role search says so

Search roles, type "nurse" in Business & Finance (no match):

| | Before | After |
|---|---|---|
| Side list (1440x900) | blank | "No jobs found", centred, 16 px under the top of the list |
| Phone sheet (390x844) | blank | the same |
| Focus | stays in the search box | the same |
| Search cleared, or a match typed | list comes back | list comes back, message gone |

One shared piece, `RoleFilterEmpty`, is used by the side list, the phone sheet and the sheet's fallback window. Its `role="status"` region is there before the text, so a screen reader reads the message out.

## Fix 2: a tap opens the job and nothing else

**Cause.** On a touch screen the job opens when the finger lifts. The browser then sends the same tap's mouse click to whatever is under the finger, which by then can be the new page's "View methodology" button.

**Fix.** `WorldMarkers.tsx` cancels that late click, only for a touch that has just opened a job. There is no timer. The button, the mouse, the keyboard, dragging and hover cards are unchanged.

| Taps that also opened a second window | Before | After |
|---|---|---|
| "Business Operations Specialists, All Other", 390x844 | 8 of 8 | 0 of 8 |
| Every job name in reach, iPhone 17 | 1 of 20 | 0 of 21 |
| Every job name in reach, iPhone SE | 1 of 21 | 0 of 21 |
| First 4 job names, iPhone 17 sideways as an installed app | 1 of 4 | 0 of 4 |
| Galaxy S24, iPhone 17 Pro Max, iPad Mini (upright and sideways) | 0 | 0 |

![Fixes 1 and 2](fixes-1-and-2.jpg)

Left to right: empty search before, empty search after, the extra Methodology window before.

## Three old bugs, also fixed here

All three are on f5fd9d7 too.

| Bug | Before | After |
|---|---|---|
| Turn a phone sideways and back: the 3D map is blank until touched | iPhone 17, Galaxy S24 | map is drawn again at once (`Landscape.tsx` redraws for 1 s after a resize) |
| Tasks page squeezed on an upright iPad, bars and percentages cut off | table 138 px wide at 768, 190 px at 820 | 368 px and 420 px; 1024 and 1440 unchanged (`TaskSplitView.tsx`) |
| Search on a sideways phone: the last 2 of 40 jobs cannot be reached | last row ends at 434 px on a 352 px screen | ends at 330 px; upright unchanged (`CommandPalette.tsx`) |

![Old bugs fixed](fixed-old-bugs.jpg)

## Devices and screens

Every screen was opened, used and closed by touch. "Pass" means it works, nothing is cut off or overlapping in a way that blocks use, every window closes and the console has no errors. A letter points to a small old problem in the next list.

| Device | Landing | 3D map | Year slider | Search | Job page | Career Paths | 2D map | Tasks | More menu | Turning |
|---|---|---|---|---|---|---|---|---|---|---|
| iPhone 17 | Pass (a) | Pass | Pass | Pass | Pass | Pass (f) | Pass | Pass (e) | Pass (b) | Pass (c, d) |
| iPhone 17 Pro Max | Pass (a) | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass (b) | Pass (c, d) |
| iPhone SE (3rd gen) | Pass (a) | Pass | Pass | Pass | Pass | Pass (f) | Pass | Pass | Pass (b) | Pass (c, d) |
| Galaxy S24 | Pass (a) | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass (b) | Pass (c, d) |
| iPad Mini | Pass (a) | Pass | Pass | Pass | Pass | Pass | Pass | Pass (h) | Pass (b) | Pass |
| iPhone 17 sideways | Pass (a) | Pass (c) | Pass (c) | Pass | Pass (i) | Pass | Pass | Pass (e) | Pass (b) | - |
| iPad Mini sideways | Pass (a) | Pass | Pass | Pass | Pass (b) | Pass | Pass | Pass | Pass (b) | - |
| iPhone 17 sideways, as an installed app with a pretend notch | Pass (a) | Pass (c) | - | Pass | Pass | **Fail (g)** | **Fail (g)** | **Fail (g)** | **Fail (g)** | - |

On one iPad run the first tap on Texas showed no card. The same tap then worked 10 times out of 10 on both versions, so it is not counted.

## Found and not fixed

All are old: the same on f5fd9d7. They are about looks or size, or need a design choice.

- **(a)** Landing search results are 32 px tall. The target for a finger is 44 px.
- **(b)** Other small buttons: "Start re-score" 40 px, its key field 42 px, "Check again" in Status 38 px, "Build" on a sideways iPad 37 px.
- **(c)** The year slider is 38 px tall on a sideways phone.
- **(d)** After turning a phone sideways the 3D map is small. Opened sideways, it is larger.
- **(e)** On Tasks, the floating "Roles" button covers a few words until you scroll.
- **(f)** On the map's paths card, "Open job" can be below the edge until you scroll the card.
- **(g)** Installed app, iPhone sideways: the Filter roles and More sheets run under the notch area, and the paths card squeezes its text into a very narrow column. In a Safari tab this does not happen.
- **(h)** On an upright iPad the Sources / Status pill covers the lower right of the Tasks list while it scrolls. The wider table from the fix above makes this easier to see.
- **(i)** A job on a sideways phone opens as a low sheet, with little of the page showing at first.
- The "AI analysis complete" note covers part of the screen for a moment.
- Leaving the page within a fraction of a second of loading it can log a "module failed to load" error (seen in WebKit on both versions, and once in Firefox). It never happened once the page had loaded.

![Not fixed](not-fixed.jpg)

## Desktop, 1440x900, Chromium, Firefox and WebKit

| Check | Result in all three |
|---|---|
| Every top bar button | opens the right thing |
| My Skills, Startup Ideas, Search, Sources, Status, Student Guide, Re-score, About | close with X, Escape and a click outside |
| Career Paths | closes with X and Escape (it fills the screen, so it has no outside) |
| 3D map | family, field and 6 of 6 job names open with one click and no second window; hover cards, dragging and Back work |
| 2D map, Tasks | open; a Tasks row opens its job |
| Year slider | rests on a whole year, 11 marks |
| Tour | 8 steps; ends with Done, X and Escape |
| Focus after closing a window | as in PR #129 |
| Requests to the real Claude API | 0 on every device and browser (the app ran on the mock) |

## Cannot be tested this way

- Real phones, their speed and their real touch.
- A real notch and home bar, and Safari's own bars.
- The on-screen keyboard.
- A real two-finger pinch on Apple devices. The test sent made-up touch events there; the Galaxy got real ones from Chromium.
