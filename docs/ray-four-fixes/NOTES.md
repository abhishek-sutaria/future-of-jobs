# Ray's four fixes

Branch `ray-four-fixes` from `feat/continents-phase2` (20b182d). Three of the four are here. The fourth, the Vercel Toolbar icon, is a Vercel project setting. Screenshots: `docs/screenshots/ray-four-fixes/before` and `after`.

## 1. Year slider: only year marks

`YearSlider.tsx` passes `tickEvery={TENTHS}` (was 1): one mark per year, 2025 to 2035.

| Marks | 1440 | 820 | 390 | 320 |
|---|---|---|---|---|
| Before | 101 | 101 | 21 | 21 |
| After | 11 | 11 | 11 | 11 |

The card's size and place, the labels, the highlighted year, press, drag, arrow keys, Home and End are the same as before. It still moves in tenths of a year.

## 2. Career Paths: fast on the first click

There were two causes. The click downloaded three files, and React holds a Suspense fallback for 300 ms once it has shown. Fetching the files early did not help on its own: with all three already there, the first open still took 309 to 314 ms and "Loading Career Paths…" still showed.

- `careerPaths/careerPathsChunk.ts` fetches the view once the landing is gone and the browser is idle, or when a pointer or focus reaches a Career Paths button. No per-field data file is fetched.
- `CareerPathsHost` draws the loaded view directly, without `React.lazy` and Suspense. "Loading Career Paths…" shows only while the files are on their way.
- `fetchQuietly` in `utils/staleBuild.ts`: a failed early fetch does not reload the page. Safari's error names no file, so there any chunk that fails during those moments is also left without a reload.

Click to search box, production build, 1440x900 (first open / later opens):

| | Before | After |
|---|---|---|
| Chromium | 312 to 314 ms / 14 to 16 ms | 31 to 35 ms / 15 ms |
| Firefox | 309 to 315 ms / 13 to 15 ms | 9 to 16 ms / 13 to 16 ms |
| WebKit | 318 to 326 ms / 18 to 21 ms | 17 to 25 ms / 12 to 16 ms |
| Chromium, 4x CPU slowdown, 1.6 Mbps, 150 ms latency | 319 to 329 ms / 17 to 19 ms | 54 to 58 ms / 16 to 18 ms |

- Files downloaded by the first click: three before, none after.
- At 820, 390 and 320 the first open takes 7 to 17 ms in all three browsers.
- Files held back 1.5 s, clicked straight away: "Loading Career Paths…", then the view as soon as they arrive.
- Early fetch blocked: no reload and no message. Files back, then a click: it opens (28 to 68 ms). Files still blocked: the click reloads once, as before, and the next one shows "Career Paths could not open. Close it and try again."
- Trying again after that message now works. Before, the failure was kept until a reload.
- Landscape showing, slow run: 9.7 s before and after. Main bundle: 706.77 to 707.28 kB gz.

## 3. Search: the close box of the other windows

The "Esc" hint is now `ui/CloseButton` ("Close search"), which takes a `ref`. The row's right padding is 12 px (was 16), so the X stands 13 px from the window's edge, as in My Skills.

- 44x44 px at every size. The row is still 57 px tall and nothing overflows at 320.
- Same as before in all three browsers and four sizes: Escape from the box, the button or the page closes it; Tab goes between the box and the button; Enter and Space on the button close it and open no job; focus goes back to the dock's Search button.

Escape closes My Skills, Startup Ideas, Career Paths, Student Guide, Take the Tour, About and Search (1440 and 390, three browsers). It also leaves `/dashboard`, opened by address: this build has no accounts, so its button is not shown.

## Checked

Playwright, real Chromium, Firefox and WebKit at 1440x900, 820x1180, 390x844 and 320x568, `FOJ_MOCK_CLAUDE=1`. `/api/claude` requests: 0.

## Seen, not fixed

The other early fetches (`WorldBar`'s breadcrumb, `HelpMenuButton`, `kitChunk`) go through the same `vite:preloadError` handler, so from the code a failed one can still reload the page. Not reproduced.
