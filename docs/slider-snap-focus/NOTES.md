# Slider snap and Safari focus

Branch `slider-snap-focus` from `feat/continents-phase2` (fc2d57c).

## 1. Year slider: the pointer settles on a year

`YearSlider.tsx` passes `step={TENTHS}` (was 1). The ruler still runs in tenths of a year, so the peaks change smoothly under the hand. Four details came with it:

- **The number.** The store got the nearest tenth, so at 2030.47 it held 2030.5 and the big number said 2031 while the pointer went to 2030. `yearAt` no longer rounds up to a half before the pointer is there.
- **Press and hold.** A press sends the pointer to the hand and the release picks the year. Going to the year on the press would make the pointer jump back to the hand when a drag starts.
- **Trackpad.** During a swipe the ruler read its own rounded value back at every event, so the pointer did not move as far as the fingers. A 1.4 year swipe moved 1.6 to 1.9 years. It now moves 1.4.
- **Reduced motion.** A press goes to the year in one step.

Released at (1440x900, the same in Chromium, Firefox and WebKit):

| Let go at | Rested at, before | Rests at, after |
|---|---|---|
| 2025.3 | 2025.3 | 2025 |
| 2025.7 | 2025.7 | 2026 |
| 2029.4 | 2029.4 | 2029 |
| 2029.6 | 2029.6 | 2030 |
| 2030.47 | 2030.5 | 2030 |
| 2034.4 | 2034.4 | 2034 |
| 2034.6 | 2034.6 | 2035 |
| past either end | 2025, 2035 | 2025, 2035 |

The glide after letting go at 2029.6, WebKit (pointer / peaks / number):

| ms | 0 | 100 | 200 | 300 | 400 | 500 | 600 |
|---|---|---|---|---|---|---|---|
| Pointer | 2029.59 | 2029.68 | 2029.82 | 2029.91 | 2029.96 | 2029.99 | 2030.00 |
| Peaks | 2029.6 | 2029.7 | 2029.8 | 2029.9 | 2030 | 2030 | 2030 |
| Number | 2030 | 2030 | 2030 | 2030 | 2030 | 2030 | 2030 |

- It goes one way and never past the mark (0.00 px in every run), and the number does not change on the way.
- Arrow keys move one year (they moved 0.1). Home and End go to 2025 and 2035.
- Also checked: a press between marks, touch drag, tap, swipe, a grab in mid-glide, and four quick arrow presses (2027 to 2031).
- The card's place and size, the 11 marks and the labels are the same as before at all four sizes.

## 2. Safari: focus goes back to the button

Safari does not focus a button when it is clicked, so `document.activeElement` is the page body when the window opens. `utils/windowOpener.ts` answers "what opened this window": the focused control or, only when focus is on the body, the button pressed in the last second. A press on anything else forgets it.

Three places use it: `worldStore.openCareerPaths`, `ui/Modal` and the kit's `use-focus-trap`. The third is the one the windows really use: `Modal`'s own code only runs until the kit chunk has loaded.

Focus after closing, opened by mouse or tap:

| Window | WebKit before | WebKit after | Chromium, Firefox |
|---|---|---|---|
| Career Paths (Escape, X) | page body | its button | its button, as before |
| My Skills, Startup Ideas, Sources, Status (Escape, X, outside) | page body | its button | its button, as before |
| Search, Help > About, More > About | its button | its button | its button, as before |

- Career Paths fills the screen, so it has no outside to click.
- Opened by keyboard: the same as before in all three browsers.
- An opener that is hidden or removed while the window is open does not get focus.
- "Open job details" in Career Paths still does not send focus back.
- No focus ring after closing with the X or a click outside. After Escape, a key press, WebKit draws the ring on the button, as Chromium does and as WebKit already did for Search.
- `Modal`'s `openerCentre` is unchanged, so in Safari these windows still unfold from the middle of the screen when clicked, not from the button.

## Checked

- Playwright, real Chromium, Firefox and WebKit at 1440x900, 820x1180, 390x844 and 320x568, `FOJ_MOCK_CLAUDE=1`, next to a copy of fc2d57c. 522 focus cells before and after: only the WebKit rows above changed, apart from three Search cells where the old run was slow to close.
- Touch drags are real touch input in Chromium. Firefox and WebKit have no such input in Playwright, so there they are scripted pointer events. Taps are real in all three. Playwright has no wheel for WebKit at touch sizes; the swipe was checked in WebKit at 1440.
- `/api/claude`: no message sent. The Status window's own check is a GET to that address, answered by the test.
- `src/__tests__/sliderSnapFocus.test.tsx`: 22 tests; 15 of them fail on fc2d57c.

Not tested: a real iPhone, iPad or Safari.

## Seen, not fixed (the same before)

- All browsers: closing My Skills, Startup Ideas, Student Guide, Re-score, Sources or Status opened from the phone's More sheet leaves focus on the page body. So does Help > Re-score, and Help > Student Guide after its first opening. The row that opened them is gone by then.
- WebKit: closing the More sheet itself after a tap leaves focus on the page body. It is the kit's Drawer, with its own focus code.
- Firefox, simulated touch: a tap outside the More sheet does not close it.
- Firefox: a rare console error, `isReady`; nothing visible.
