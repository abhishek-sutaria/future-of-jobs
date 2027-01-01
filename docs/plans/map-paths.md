# Paths on the map: build plan

Written 2026-12-14, against main `4bbfb94`. Read this whole file before you change anything.

This plan is for the agent who builds the feature. Every product decision is already made. Follow the rules as written. If the code makes a rule impossible, stop, say which rule and why in your PR, and do not invent a new design.

## What the feature is

A student can see glowing lines on the 3D map from one job to its related jobs. The related jobs are O*NET's "similar jobs you could move to". They are NOT records of real job moves. Each line is colored by step up, same level or step down, from the O*NET Job Zone comparison that the Career Paths screen already uses.

## Rules (final)

1. **Not automatic.** A "Show paths on map" button sits next to the existing "Career paths" button in `JobDetailPanel`. The Career Paths view gets a "See on map" button next to "Open job details". Clicking either one closes the panel or view and starts Paths mode.
2. **Framing.** Paths mode flies to the smallest level that holds the origin and every shown target: the field if they all share one field, the family if they all share one family, otherwise the world. The rest of the map dims. Only the origin and the shown targets have labels.
3. **Top 5 by default.** Top 5 means the first 5 links in O*NET order (tier, then Index), which is the order `getCareerPaths` already returns. A "Show all (N)" button shows every link. While all links are shown, the same button reads "Top 5".
4. **Filter chips.** "Step up (n)", "Same level (n)" and "Step down (n)", all on by default, each in its line color. The counts follow the Top 5 / Show all choice. Links with a null direction (mixed or missing Job Zone) are gray, labelled "Level not available", and show only while all three chips are on.
5. **Not on the map.** A target with no peak is not drawn. A small note says "N related jobs are not on the map" (only when N > 0).
6. **Lines.** 3D arcs run from the origin peak top to each target peak top at the current slider year, so they move with the year slider. Arc height grows with distance. Soft glow. Small dots move from origin to target to show direction. With `prefers-reduced-motion`, there are no moving dots.
7. **Card.** Hovering (desktop) or tapping (touch) a target or its line opens a small card: job title, step (with Job Zone names), pay change and AI Exposure, from the `careerPaths.ts` / `careerPathsView.ts` helpers. Buttons: "Paths from here" re-centers paths on that job and pushes it onto a trail. "Open job" opens the normal role panel. The paths bar has Back (pops the trail) and Exit.
8. **Exit.** The Exit button or Esc ends Paths mode, and the map flies back to the level it was on before Paths mode started. Any level change also ends it.
9. **No Claude.** Paths mode makes NO Claude or API calls. Only "Open job" can lead to one, through the existing role panel.
10. **Phone** (390x844 portrait and 844x390 landscape): the paths bar wraps cleanly, the card becomes a bottom sheet, every tap target is at least 44px, and nothing hides behind the year slider or the header.
11. **Wording.** Say "Similar jobs you could move to", and say these are not real job moves (as the Career Paths screen does).
12. **Out of scope.** See "Later" at the end.

### Rules adjusted because of the code (read these)

- **A. Line colors are new.** The Career Paths screen has no step colors. Its arrows are faint white, and "Level not available" arrows are dashed gray (`CareerPathsView.tsx`, `Arrows`). The map can't reuse colors that don't exist, and it can't use green / amber / red, because the peaks already mean AI Exposure in those colors. So the map uses these colors, defined once in `src/utils/mapPaths.ts` as `PATH_COLORS`:
  - Step up `#38bdf8` (sky)
  - Same level `#a78bfa` (violet)
  - Step down `#f472b6` (pink)
  - Level not available `#94a3b8` (slate gray, the same gray as the screen's dashed arrows, and dashed on the map too)

  The step rule itself (`directionFor`) and the labels (`GROUP_LABEL`) are the screen's own. The Career Paths screen does not change.
- **B. No button in `OccupationPanel`.** That panel only opens the 47 unscored "All Other" jobs, and O*NET lists no related jobs for any of them (`careerPathsView.test.tsx` already relies on this). The button could never do anything there, so it is left out. A test proves that every SOC `OccupationPanel` can open is in `CAREER_PATHS_NO_LINKS`.
- **C. "Any level change" ends Paths mode where the user went.** Exit and Esc fly back to the level from before Paths mode. A level change the user makes (breadcrumb, field picker, zooming out past a level, Reset view, search, "Open job") ends Paths mode and stays at the level the user picked. Flying them back would undo their click.
- **D. Esc closes an open card first.** With a card open, Esc closes the card. With no card open, Esc exits Paths mode. Same pattern as the field picker's list.
- **E. The Kelley and IU school filters pause during Paths mode.** While Paths mode is on, the map dims by paths only, and the Kelley dimming, school sinking and crimson rings are off. Their settings stay in the store and come back on exit. Turning either filter on or off during Paths mode ends Paths mode (as a level change does), then applies the filter.
- **F. Audit T71 changes.** Paths mode loads `utils/careerPaths` with a dynamic import. That makes `careerPaths.ts` its own lazy chunk, shared by the Career Paths view and Paths mode, so O*NET's credit line moves out of the `CareerPathsView-*.js` chunk. T71 is changed to check what it is really for: the credit line and the "not records of actual job moves" line are absent from the main bundle and present in some lazy chunk (Step 2 does this).

## How the code works today (facts the plan relies on)

- **Levels.** `src/utils/worldLevel.ts`: `WorldLevel = { focusedFamily, focusedContinent }`, `levelKind`, `fieldLevel(code)`, `familyLevel(id)`, `WORLD_LEVEL`, `isOnStage`, `clickAction`, `escapeGoesUp`. A field's family always comes from `familyOf` (`src/config/socFamilies.ts`; families: 1 = majors 11 to 29, 2 = 31 to 39, 3 = 41 to 43, 4 = 45 to 49, 5 = 51 to 53).
- **Store.** `src/worldStore.ts` (`useWorldStore`). `goToLevel(level)` sets the level, bumps `focusRequestId` and `CameraRig` flies there. `resetLevel()` sets the world with no flight. `openRole(entry)` flies to the job's field and opens its panel. Career Paths state: `careerPathsOpen`, `careerTrail`, `careerRoleKey`, `openCareerPaths`, `closeCareerPaths`, `setCareerTrail`. The main store is `src/store.ts` (`useStore`: `jobs`, `year`, `selectedJob`, `setSelectedJob`, `mapView`, `route`, `isOrbiting`).
- **Peaks.** `src/components/world/worldScene.ts`: `buildWorldScene(jobs)` gives `peakByKey: Map<roleKey, ScenePeak>` (`x`, `z` on the world ground, `entry`). `peakHeightAt(entry, year)` is a world peak's height and `GROUND_Y` the ground. Role keys are `job-<n>` for the 50 Kelley titles and `soc:<SOC>` for the other occupations (`src/utils/roles.ts`, `getRoleEntries(jobs)`, `blsRoleKey`). A SOC with Kelley titles has no `soc:` entry, only its Kelley titles (two titles share 13-1020, 11-2021 and 15-2051).
- **Drawing through the view.** Everything in 3D is drawn through `worldView` (`src/components/world/worldView.ts`): `toDisplayX(x)`, `toDisplayZ(z)` map world ground to screen ground each frame. At a family or field, heights come from the baked stage surface: `stageSurfaceAt(worldView.surfaces.get(stage.key), x, z)`. At the world, height is `peakHeightAt(entry, year) * layerOf(WORLD_LAYER).mult * (worldView.peakSink.get(key) ?? 1)`. This is exactly what `WorldMarkers.tsx` does in its `useFrame` (search for `const top = onStage ?`). `worldView.transition` is non-null during a flight. `useWorldStore.drawnStage` is the stage that is fully drawn.
- **Labels and input.** `src/components/world/WorldMarkers.tsx` owns every label and all canvas pointer input. Labels are drei `Html` with `pointer-events:none`, and taps are hit-tested in `onUp` / `onMove` against `peakAnchors` and `placements`. `tappablePeaks` and `labelledPeakKeys` choose the peaks. `peakMarker(p, year)` (world) and `stagePeakMarker(p)` (stage) build peak labels. `sortMarkers(out, isFront, filterOn)` puts front items first.
- **Dimming.** `src/utils/iuSchools.ts`: `Highlight = { kelleyOnly, school }`, `highlightOn`, `isHighlighted`, `highlightKey`. World peaks dim through `peakFilterTargets` (`src/utils/schoolLook.ts`) into the `aEmph` attribute (`WorldTerrain.tsx`). Stages re-bake colors through `emphasisFor(highlight)` and fade with the `uKelley` uniform (`StageTerrain.tsx`). Pins: `StagePins.tsx`. School rings: `SchoolRings.tsx`.
- **Frame loop.** `src/components/Landscape.tsx` pauses the canvas (`frameloop: 'never'`) under panels, Career Paths, the dashboard, a hidden tab and phone idle. Its wake effect has an exact dependency list that `src/__tests__/landscapePause.test.ts` checks with a regex. Every new state that changes the picture must be added there, or fades freeze partway.
- **Esc.** `WorldBar.tsx` has a window capture-phase Esc handler that calls `goUp()` when `escapeGoesUp(...)`. The Career Paths view has its own capture handler.
- **Career Paths data.** `src/utils/careerPaths.ts` is the only importer of the data chunks. `getCareerPaths(soc)` returns `{ soc, jobZone, jobZoneRule, links: [{ to, tier, index, rows, jobZone, direction }] }` in O*NET order, or `null` when O*NET has nothing. Other exports used here: `directionFor`, `payChangeFor`, `aiExposureFor`, `JOB_ZONE_NAMES` ("1" to "5", for example "Job Zone Four: Considerable Preparation Needed"), `CAREER_PATHS_NO_LINKS`. `src/utils/careerPathsView.ts`: `GROUP_LABEL`, `payView(fromSoc, toSoc, toTitle, fromTitle)`, `aiView(aiExposureFor(soc, scale))`, `titleOf`. Scale: `roleScaleFor(jobs)` from `src/utils/allRoleScale.ts`.
- **Bundle rule.** `careerPaths.ts` imports `src/data/career_paths/index.json`, which holds O*NET's credit line. `careerPathsView.ts` holds "not records of actual job moves". Audit T71 fails if either text lands in the main bundle. So **no main-bundle file may import `careerPaths.ts` or `careerPathsView.ts` as a value.** `import type` is fine. Code that needs them must sit in a lazy chunk, or load them with `import()`.
- **CI.** `.github/workflows/ci.yml` runs only on PRs into `main`. PRs into `feat/map-paths` get NO CI. You must run every check yourself.

## Data facts (measured 2026-12-14 on main 4bbfb94)

- 830 jobs. 783 have links, all with 13 or more. 47 have none (`CAREER_PATHS_NO_LINKS`, the same 47 that are unscored).
- 14,896 links. Median 19 per job, min 13, max 53 (15-1299).
- Every link target is one of the 830 app SOCs, so today **0 targets are not on the map**. The note in rule 5 is still built and tested, with a fixture.
- 746 links have a null direction (either side mixed or missing a Job Zone). 13 jobs have a mixed zone, including Kelley codes 13-1020, 13-2099 and 15-1299. For those 13, every link is "Level not available".
- Framing level with all chips on:
  - Top 5: 233 jobs frame at their field, 159 at their family, 391 at the world.
  - Show all: 28 at the field, 101 at the family, 654 at the world.

  Step 2's real-data test must reproduce these six numbers exactly.

## Branching and PRs (every step)

- `main` is the live site. Never push to it, never merge into it, never open a PR into it.
- `feat/continents-phase2` is Ray's view-only preview. Never push to it directly.
- `feat/map-paths` is the integration branch. Step 1 (this doc) is its only commit beyond main.
- Each step N: `git fetch origin`, then branch `feat/map-paths-step-N` from the latest `origin/feat/map-paths`. Push it and open a **draft** PR with base `feat/map-paths`, titled "Map paths: <what> (Step N of 5)". The body lists what changed, every check with its numbers, and the Vercel preview link once Vercel posts it (branch previews look like `https://futureofjobscursor-git-<branch-slug>-abhishek-sutarias-projects.vercel.app`, behind Vercel login).
- Nobody merges anything without the owner typing "merge" in chat. Not you, not a reviewer.
- If Step 1's PR (`feat/map-paths` → `feat/continents-phase2`) is still open when a later step merges into `feat/map-paths`, that PR grows to include it. Say so in your PR body. When the owner wants Ray to see the finished feature, a new PR `feat/map-paths` → `feat/continents-phase2` does it.

## Do not touch (any step)

- `main`, the live site, Vercel settings, and Ray's branch directly.
- `src/data/career_paths/**`, `data/career_paths/**`, `data/db_30_1_text/**`, `scripts/build_career_paths.ts`, `scripts/lib/careerPaths.ts`, `scripts/verify_career_paths.py`.
- `src/data/ai_scores_bls.json`, `src/data/ai_scores.json`, `data/bls_score_plan_all.json`.
- `api/claude.ts`, `api/_lib/**`, `src/shared/aiFeatures.ts`, `src/shared/aiPrompts.ts`, `src/shared/dataVersion.ts`.
- The Career Paths screen's look and behavior. Step 4 only adds one button to it.
- No new npm dependencies. `@react-three/drei` (already installed) has `Line`, which is all the lines need.

## Gotchas

- **Opening a role panel on a Vercel preview fires a live Claude call** (Strategic Insight, on the app's paid key), unless a saved answer exists. Check panels and "Open job" only on the local mock server: `FOJ_MOCK_CLAUDE=1 npm run dev`. Before and after a check, `curl -s localhost:5173/__mock/claude-calls` lists what Claude was asked. Paths mode must add nothing to that list. On a Vercel preview you may enter and use Paths mode, but never click "Open job" and never open a role panel. (To enter Paths mode on a preview you have to open a panel first, which fires a call. So on previews, only check pages that need no panel, or use the Career Paths header button → search → "See on map".)
- **Heavy tests time out or run out of memory under load.** `displayedNumbers.test.tsx` once ran out of memory at 2 GB. If a test times out, re-run that one file alone (`npx vitest run src/__tests__/<file>`) before you conclude anything. If memory runs out, use `NODE_OPTIONS=--max-old-space-size=4096`. Never raise a timeout to make a failing test pass.
- **`npx tsc --noEmit` at the root checks nothing** (`files: []`). Use `npx tsc -p tsconfig.app.json --noEmit`.
- **No Canvas in jsdom.** R3F components can't render in vitest. Put every rule in a pure function and test that. Check the 3D look in a real browser.
- **The Landscape wake list is checked by a regex** (`landscapePause.test.ts`). Update the test together with the code.
- **`worldView` is read every frame.** Never keep it as a start value without copying it (AGENTS.md). Never allocate new arrays per frame in `useFrame`. Reuse `Float32Array`s.
- **A dynamic `import()` inside the store** is fine for Vite and vitest. Don't turn it into a static import (T71).

## Check commands and today's baseline

Run these from the repo root, in this order, at the end of every step. Record the numbers in the PR body. Today's numbers (main 4bbfb94, fresh `npm ci`, macOS, 2026-12-14):

| Check | Command | Baseline |
|---|---|---|
| Types | `npx tsc -p tsconfig.app.json --noEmit` | 0 errors |
| Lint | `npm run lint` | 16 problems (13 errors, 3 warnings), all old, none in files this plan touches. Must stay 16. |
| Tests | `npx vitest run` | 79 files, 1232 passed, 10 skipped, 0 failed |
| Build | `npm run build` | passes. Main JS `index-*.js` 2,738.00 kB (gzip 750.78 kB). CSS 115.04 kB. `CareerPathsView-*.js` 35.54 kB |
| Audit | `node scripts/audit.mjs` (needs a fresh `npm run build`) | 67 passed, 0 failed |
| Career paths data | `npx tsx scripts/build_career_paths.ts --check` | "Up to date: 830 jobs, 783 with at least 1 link, ... 14896 links ..." |
| Career paths verifier | `python3 scripts/verify_career_paths.py` | "All checks passed." |

A step may add tests and change the bundle size. It may not add a lint problem, fail a test, or change the two career paths data checks. Report the main JS size change in kB.

---

## Step 2: paths logic and store (no visuals)

**Goal.** One pure module that decides everything Paths mode shows, plus the store state and actions to run it. Nothing changes on screen yet.

### Files

- Create `src/utils/mapPaths.ts`.
- Edit `src/worldStore.ts`.
- Edit `scripts/audit.mjs` (T71 only, see rule F).
- Create `src/__tests__/mapPaths.test.ts` and `src/__tests__/mapPathsStore.test.ts`.

### `src/utils/mapPaths.ts`

This module must stay in the main bundle and must not pull in data. Its imports are: `import type { CareerDirection, CareerTier } from './careerPaths'` (type only), `familyOf` from `../config/socFamilies`, `fieldLevel`, `familyLevel`, `WORLD_LEVEL`, `type WorldLevel` from `./worldLevel`, and `type RoleEntry` from `./roles`.

```ts
export type PathGroup = 'up' | 'same' | 'down' | 'none';
export type StepGroup = Exclude<PathGroup, 'none'>;
export type PathFilters = Readonly<Record<StepGroup, boolean>>;

export const ALL_STEPS_ON: PathFilters = { up: true, same: true, down: true };
export const TOP_COUNT = 5;
/** Line colors (rule A). */
export const PATH_COLORS: Readonly<Record<PathGroup, string>> = { up: '#38bdf8', same: '#a78bfa', down: '#f472b6', none: '#94a3b8' };
/** Must equal careerPathsView GROUP_LABEL (a test checks). */
export const PATH_GROUP_LABEL: Readonly<Record<PathGroup, string>> = { up: 'Step up', same: 'Same level', down: 'Step down', none: 'Level not available' };
/** Fixed wording, read by the UI and the tests. */
export const PATHS_TEXT = {
    button: 'Show paths on map',
    seeOnMap: 'See on map',
    barTitle: (title: string) => `Paths from ${title}`,
    meaning: 'Similar jobs you could move to (O*NET, by similar skills and work). These are not real job moves.',
    showAll: (n: number) => `Show all (${n})`,
    topFive: 'Top 5',
    notOnMap: (n: number) => `${n} related ${n === 1 ? 'job is' : 'jobs are'} not on the map`,
    noLevelNote: 'Gray lines: level not available. They show only while all three steps are on.',
    originNoLevel: 'This job has no single O*NET Job Zone, so steps up or down are not shown.',
    loading: 'Loading related jobs…',
    failed: 'Could not load related jobs.',
    retry: 'Try again',
    noLinks: 'O*NET lists no related jobs for this one.',
    back: 'Back',
    exit: 'Exit',
    pathsFromHere: 'Paths from here',
    openJob: 'Open job',
} as const;

/** One link as getCareerPaths returns it (the fields this module reads). */
export interface PathsLink { to: string; tier: CareerTier; index: number; jobZone: number | null; direction: CareerDirection | null }
/** getCareerPaths' result, trimmed: what the store keeps. */
export interface PathsData { soc: string; jobZone: number | null; links: readonly PathsLink[] }

export interface PathsInput {
    data: PathsData;
    /** The role key the origin peak should be (a Kelley title from its panel), or null for the SOC's first peak. */
    originKey: string | null;
    filters: PathFilters;
    showAll: boolean;
}

export interface PathsTarget {
    soc: string;
    /** Role key of the peak the line goes to. */
    key: string;
    title: string;          // RoleEntry.title
    continent: string;      // two-digit field code
    family: number;         // familyOf(continent).id
    group: PathGroup;
    color: string;          // PATH_COLORS[group]
    rank: number;           // 0-based position in O*NET order among ALL links
    tier: CareerTier;
    jobZone: number | null;
}

export interface PathsSelection {
    originSoc: string;
    originKey: string;      // the origin's peak key
    originTitle: string;
    originContinent: string;
    originZone: number | null;
    /** False when the origin's own Job Zone is null (mixed): no chips, every line gray. */
    originHasLevel: boolean;
    total: number;          // all links
    pool: number;           // links in Top 5 / All
    counts: Readonly<Record<PathGroup, number>>;  // pool links that have a peak, by group
    shown: readonly PathsTarget[];                // drawn, in O*NET order
    hiddenByFilter: number;
    notOnMap: number;       // pool links with no peak
    level: WorldLevel;      // where Paths mode frames
    litSocs: ReadonlySet<string>;                 // origin + shown SOCs, for dimming
    litKeys: ReadonlySet<string>;                 // origin + shown peak keys, for labels, pins and input
}

export function peakKeyForSoc(entries: readonly RoleEntry[], soc: string, preferredKey?: string | null): string | null;
export function pathsFramingLevel(originContinent: string, targetContinents: readonly string[]): WorldLevel;
export function selectPaths(input: PathsInput, entries: readonly RoleEntry[]): PathsSelection | null;
export function placePaths(sel: PathsSelection, peaks: ReadonlyMap<string, { x: number; z: number }>):
    { origin: { key: string; x: number; z: number } | null; targets: (PathsTarget & { x: number; z: number })[] };
export function sameLevel(a: WorldLevel | null, b: WorldLevel | null): boolean;
```

Rules, in this order:

1. **`peakKeyForSoc`.** If `preferredKey` is given and an entry with that key has this SOC, return it. Otherwise return the key of the FIRST entry in `entries` (SOC layout order) whose `soc` matches. With no match, return `null`. So a SOC shared by two Kelley titles draws to the first title, and the other title is not counted as missing.
2. **Origin.** `originKey = peakKeyForSoc(entries, data.soc, input.originKey)`. If that is null, `selectPaths` returns `null` (the store then shows `PATHS_TEXT.noLinks` and does not move the map). `originContinent` is the origin entry's `continent`.
3. **No links.** If `data.links.length === 0`, return a selection with `total 0`, `shown []`, all counts 0, `level = fieldLevel(originContinent)`.
4. **Group.** `group = link.direction ?? 'none'`. `originHasLevel = data.jobZone != null`. When it is false, every link is already `'none'` (because `directionFor` returns null), and the filters are ignored (rule 7 below).
5. **Pool.** `pool = showAll ? links : links.slice(0, TOP_COUNT)`. Never re-sort: the input is already in O*NET order (tier, then Index). `rank` is the link's index in `data.links`.
6. **Not on map.** A pool link whose `peakKeyForSoc(entries, link.to)` is null counts in `notOnMap` and goes nowhere else. Counts are of pool links WITH a peak.
7. **Chips.** A pool link with a peak is shown when:
   - `originHasLevel` is false (all shown, gray), or
   - its group is a step and `filters[group]` is true, or
   - its group is `'none'` and all three filters are true.

   Every other pool link with a peak counts in `hiddenByFilter`. So `pool === shown.length + hiddenByFilter + notOnMap` always.
8. **Level.** `level = pathsFramingLevel(originContinent, shown.map(t => t.continent))`. If every continent equals the origin's, use `fieldLevel(origin)`. Else, if every family equals the origin's family, use `familyLevel(id)`. Else use `WORLD_LEVEL`. With nothing shown, use the origin's field.
9. **Lit sets.** `litSocs` = origin SOC + shown SOCs. `litKeys` = origin key + shown keys.
10. **`placePaths`.** Attach `x`, `z` from `peaks` (pass `scene.peakByKey`). A target whose key is missing from `peaks` is dropped (it can't happen with today's data, since every entry gets a peak, but don't crash). Origin is null if its key is missing.
11. **`sameLevel`.** True when both are null, or both have equal `focusedFamily` and `focusedContinent`.

### Store: `src/worldStore.ts`

Add to `WorldState` (keep every existing field and action as it is):

```ts
/** Origin SOC of Paths mode; null when Paths mode is off. Equal to the last trail item's soc. */
pathsFrom: string | null;
/** Origins walked so far with "Paths from here", oldest first. */
pathsTrail: { soc: string; key: string | null }[];
pathsFilters: PathFilters;
pathsShowAll: boolean;
pathsStatus: 'loading' | 'ready' | 'empty' | 'error' | null;
pathsData: PathsData | null;
pathsSelection: PathsSelection | null;
/** The level before Paths mode started (Exit and Esc fly back to it). */
pathsPrevLevel: WorldLevel | null;
/** The level Paths mode put on screen; a level change to anything else ends Paths mode. */
pathsLevel: WorldLevel | null;
/** The open card (Step 4 fills it). pinned: opened by a click or tap, not by hover. */
pathsCard: { key: string; soc: string; x: number; y: number; pinned: boolean } | null;
enterPaths: (soc: string, roleKey?: string | null) => void;
exitPaths: (opts?: { restoreLevel?: boolean }) => void;
hopPaths: (soc: string, key: string) => void;
backPaths: () => void;
retryPaths: () => void;
setPathsFilter: (group: StepGroup, on: boolean) => void;
setPathsShowAll: (on: boolean) => void;
setPathsCard: (card: WorldState['pathsCard']) => void;
/** For the loader and the tests: the data for `soc` arrived (null: O*NET has none), or failed. */
setPathsData: (soc: string, data: PathsData | null, failed?: boolean) => void;
```

Initial values: `pathsFrom null`, `pathsTrail []`, `pathsFilters ALL_STEPS_ON`, `pathsShowAll false`, `pathsStatus null`, `pathsData null`, `pathsSelection null`, `pathsPrevLevel null`, `pathsLevel null`, `pathsCard null`.

Actions:

- **`enterPaths(soc, roleKey = null)`**
  1. Close panels: `useStore.getState().setSelectedJob(null)` and `selectedOccupationSoc: null`.
  2. Close Career Paths if it is open: `closeCareerPaths({ restoreFocus: false })`.
  3. Set `pathsPrevLevel` to the current `{ focusedFamily, focusedContinent }`. Only when `pathsFrom` was null: a hop never changes it.
  4. Set `pathsTrail: [{ soc, key: roleKey }]`, `pathsFrom: soc`, `pathsFilters: ALL_STEPS_ON`, `pathsShowAll: false`, `pathsCard: null`, `pathsLevel: null`, `pathsData: null`, `pathsSelection: null`, `pathsStatus: 'loading'`.
  5. Call the module-level `loadPathsData(soc)`.
- **`loadPathsData(soc)`** (module function, not exported):
  ```ts
  import('./utils/careerPaths').then((m) => m.getCareerPaths(soc))
  ```
  On success, `setPathsData(soc, paths && { soc, jobZone: paths.jobZone, links: paths.links.map(({ to, tier, index, jobZone, direction }) => ({ to, tier, index, jobZone, direction })) })`. On failure, `setPathsData(soc, null, true)`. This is the ONLY way the store reaches career paths data. No `fetch`, nothing else.
- **`setPathsData(soc, data, failed)`**. Ignore it if `soc !== pathsFrom` (a late answer for an old origin). If `failed`, set status `'error'`. If `data` is null or has no links, set status `'empty'`. Otherwise set `pathsData` and status `'ready'`, then `refreshPaths()`.
- **`refreshPaths()`** (module function). Build the selection with `selectPaths({ data, originKey: trail's last key, filters, showAll }, getRoleEntries(useStore.getState().jobs))`. If it returns null, set status `'empty'`. Otherwise set `pathsSelection`. If `!sameLevel(selection.level, currentLevel)`, set `pathsLevel: selection.level` FIRST, then call `goToLevel(selection.level)`. Otherwise set `pathsLevel` to the current level.
- **`setPathsFilter` / `setPathsShowAll`.** Update the value, clear `pathsCard`, call `refreshPaths()`. With `pathsData` not loaded yet, only update the value.
- **`hopPaths(soc, key)`.** Push `{ soc, key }` onto `pathsTrail` (keep at most 20; drop the oldest). Set `pathsFrom: soc`. Keep filters and showAll. Clear card, data and selection. Set status `'loading'`, then `loadPathsData(soc)`. If `soc` is already the current origin, do nothing.
- **`backPaths()`.** With trail length ≤ 1, do nothing. Otherwise pop, set `pathsFrom` to the new last item, clear card, data and selection, set status `'loading'`, then `loadPathsData`.
- **`retryPaths()`.** If `pathsFrom` is set, set status `'loading'` and `loadPathsData(pathsFrom)`.
- **`exitPaths({ restoreLevel = true } = {})`.** If `pathsFrom` is null, do nothing. Keep `prev = pathsPrevLevel`. Reset EVERY paths field to its initial value in ONE `set` (so `pathsFrom` is null before any level change). Then, if `restoreLevel && prev`, call `goToLevel(prev)`.
- **`setPathsCard(card)`.** Plain set.

Endings, as subscriptions at the bottom of `worldStore.ts`, next to the existing `useStore.subscribe`:

```ts
useWorldStore.subscribe((s, prev) => {
    if (!s.pathsFrom || !prev.pathsFrom) return;
    const moved = s.focusedFamily !== prev.focusedFamily || s.focusedContinent !== prev.focusedContinent;
    if (moved && !sameLevel(s, s.pathsLevel)) return s.exitPaths({ restoreLevel: false });
    if (s.kelleyOnly !== prev.kelleyOnly || s.school !== prev.school) return s.exitPaths({ restoreLevel: false });
    if (s.careerPathsOpen && !prev.careerPathsOpen) return s.exitPaths({ restoreLevel: false });
});
useStore.subscribe((s, prev) => {
    const w = useWorldStore.getState();
    if (!w.pathsFrom) return;
    if (s.mapView !== 'globe' || s.route !== prev.route || (s.selectedJob && s.selectedJob !== prev.selectedJob)) w.exitPaths({ restoreLevel: false });
});
// and in the same place: a non-null selectedOccupationSoc set while Paths mode is on ends it (restoreLevel false).
```

Notes for the subscriptions:
- The `prev.pathsFrom` check stops the subscription from firing on the `set` that turns Paths mode on.
- `enterPaths` closes the panel BEFORE it sets `pathsFrom`, so that close doesn't end Paths mode.
- During loading, `pathsLevel` is null, so any level change ends Paths mode. That's correct: the user moved.
- Check `route` against the real values in `src/store.ts`. Read it, don't guess.

### `scripts/audit.mjs` (T71)

Change only the T71 condition and its message. It passes when:
- there is exactly one main chunk, and
- exactly one `CareerPathsView-*.js` chunk, and
- neither needle is in the main chunk, and
- each needle is in at least one non-main `.js` chunk in `dist/assets`.

Keep the check's name and the count of 67.

### Tests

`src/__tests__/mapPaths.test.ts` (pure, plus real data):

- `PATH_GROUP_LABEL` equals `GROUP_LABEL` from `careerPathsView`.
- Fixture tests on a small hand-made entries list and `PathsData`:
  - Top 5 takes the first 5 in input order, even when later links have a lower tier.
  - Show all takes every link.
  - Chips: turning "up" off moves up-links to `hiddenByFilter`, and the "none" links disappear. Turning it back on brings both back.
  - The pool equation holds for every combination of the 3 filters × showAll (16 cases).
  - An origin with `jobZone: null` shows every link gray and ignores the filters.
  - A link to a SOC with no entry counts in `notOnMap` and is never shown. `PATHS_TEXT.notOnMap(1)` and `(3)` read right.
  - `peakKeyForSoc`: a preferred Kelley key wins. With no preference, it takes the first entry. A shared SOC returns one key.
  - `pathsFramingLevel`: all same field → field. Same family, other fields → family. Mixed families → world. Empty → origin field.
  - `placePaths` drops a target whose key is missing from the map.
- Real data. Use `getCareerPaths` for all 783 SOCs with links (loop over the codes in `src/data/career_paths/*.json` the way `careerPaths.test.ts` does) and entries from `getRoleEntries(useStore.getState().jobs)`, all chips on:
  - Every one returns a non-null selection.
  - `notOnMap` is 0 for every job.
  - Top 5 `shown.length` is 5 for every job.
  - The Top 5 level counts are exactly field 233, family 159, world 391.
  - The Show all counts are exactly field 28, family 101, world 654.
  - 15-1299 with Show all has 53 shown.
  - The 13 mixed-zone jobs (`CAREER_PATHS_COVERAGE.mixedZones`) have `originHasLevel === false`.
  - Every SOC in `CAREER_PATHS_NO_LINKS` is an unscored role, and every unscored role is in it (this is rule B's proof).

  If any number differs, stop and report it. Don't change the expected number.

`src/__tests__/mapPathsStore.test.ts` (store, with `setPathsData` called directly with fixture data; also one test that lets the real `loadPathsData` run for `29-1141` and waits for status `'ready'`):

- `enterPaths` closes an open Kelley panel and an open occupation panel, closes Career Paths, records `pathsPrevLevel`, and sets status `'loading'`.
- After `setPathsData`, the level becomes the selection's level and `focusRequestId` goes up once. When the selection's level is already the current level, `focusRequestId` does not change.
- A late `setPathsData` for an old SOC is ignored.
- `hopPaths` pushes the trail, keeps filters, and keeps `pathsPrevLevel`. `backPaths` pops. Back at length 1 does nothing. The trail caps at 20.
- `exitPaths()` resets every paths field and flies back to `pathsPrevLevel`. `exitPaths({ restoreLevel: false })` stays put.
- Endings, each a separate test: `focusContinent` of another field, `goUp`, `resetLevel`, `setKelleyOnly(true)`, `setSchool(x)`, `openCareerPaths`, `useStore.setState({ mapView: 'map' })`, a `setSelectedJob(job)` from outside. Each ends Paths mode WITHOUT restoring the level. A `goToLevel` done by `refreshPaths` itself does not end it.
- No Claude: stub `fetch` with `vi.stubGlobal` and run enter → data → filter → showAll → hop → back → exit. `fetch` is never called.

### Done when

- [ ] `mapPaths.ts` has no value import of `careerPaths` or `careerPathsView` (a test reads the file and checks with a regex).
- [ ] All the tests above pass. The full suite is 1232 + new, 0 failed, 10 skipped.
- [ ] tsc 0, lint 16, build passes, audit 67/67 with the new T71, both career paths data checks unchanged.
- [ ] The build has a new lazy chunk containing `utils/careerPaths`. Name it in the PR, with its size and the main JS change (expect a small rise, well under 5 kB).
- [ ] Nothing on screen changed. Say so in the PR.
- [ ] Draft PR `feat/map-paths-step-2` → `feat/map-paths`.

---

## Step 3: lines on the map

**Goal.** In Paths mode the map shows the arcs, the glow, the moving dots, the dimming, and labels on the origin and targets only, framed by Step 2. There are still no buttons, so you enter it from the console (dev only, below).

### Files

- Create `src/utils/mapPathsArc.ts` (pure math).
- Create `src/components/world/PathArcs.tsx`.
- Create `src/components/world/pathsScreen.ts` (frame-shared screen positions, like `worldPointer.ts`).
- Edit `src/utils/iuSchools.ts`, `src/utils/schoolLook.ts`, `src/components/world/WorldTerrain.tsx`, `StageTerrain.tsx`, `StagePins.tsx`, `SchoolRings.tsx`, `WorldMarkers.tsx`, `src/components/Landscape.tsx`, `src/main.tsx`.
- Create `src/__tests__/mapPathsArc.test.ts` and `src/__tests__/mapPathsLook.test.ts`. Edit `src/__tests__/landscapePause.test.ts`.

### `src/utils/mapPathsArc.ts`

```ts
export const ARC_SEGMENTS = 32;
export const ARC_LIFT_RATIO = 0.3;   // lift per display unit of ground distance
export const ARC_LIFT_MIN = 1.2;
export const ARC_LIFT_MAX = 9;
export const DOT_PERIOD_S = 2.4;
export const ARC_FADE_MS = 300;

export function arcLift(groundDistance: number): number;  // clamp(groundDistance * ARC_LIFT_RATIO, MIN, MAX)
/** Writes ARC_SEGMENTS + 1 points (x,y,z) into out from index 0. */
export function arcPoints(a: readonly [number, number, number], b: readonly [number, number, number], out: Float32Array): void;
/** The point at t (0..1) on the same curve. */
export function arcPointAt(a, b, t: number, out: [number, number, number]): void;
/** Where target `rank`'s dot is at this time, 0..1; null under reduced motion (no dots). */
export function dotT(seconds: number, rank: number, reduced: boolean): number | null; // frac(seconds / DOT_PERIOD_S + rank * 0.17)
/** Arc opacity this long after landing. */
export function arcFade(msSinceLanding: number, reduced: boolean): number; // reduced: 1; else clamp(ms / ARC_FADE_MS, 0, 1)
```

The curve is a quadratic Bézier from `a` to `b`:
- `d` = ground distance `hypot(bx - ax, bz - az)`
- `top = max(ay, by) + arcLift(d)`
- control point = (`(ax + bx) / 2`, `2 * top - (ay + by) / 2`, `(az + bz) / 2`)

This makes the middle of the curve exactly `top`.

### `src/components/world/pathsScreen.ts`

```ts
/** Written by PathArcs each frame, read by WorldMarkers' pointer code (Step 4). */
export const pathsScreen = {
    /** Screen points of each drawn arc, by target key: [x0,y0,x1,y1,...] in CSS px. */
    arcs: new Map<string, Float32Array>(),
    /** True once the arcs are on screen (landed and faded in). */
    visible: false,
};
```

### `src/components/world/PathArcs.tsx`

Mount it in `Landscape.tsx` right after `<WorldMarkers scene={scene} />`. It renders nothing unless `pathsSelection` is set and `mapView === 'globe'`.

- Read `pathsSelection` and `pathsCard` from `useWorldStore`, and the scene from its prop (`<PathArcs scene={scene} />`). Use `placePaths(selection, scene.peakByKey)`.
- **Endpoint height each frame.** Same rule as `WorldMarkers`:
  - If the level's stage is drawn and has the peak (`drawnStage?.byKey.has(key)`), use `stageSurfaceAt(worldView.surfaces.get(stage.key), x, z)`.
  - Otherwise use `peakHeightAt(entry, year) * layerOf(WORLD_LAYER).mult`.

  Add `GROUND_Y` to either. Screen ground is `toDisplayX(x)`, `toDisplayZ(z)`. Ignore `peakSink` (school sinking is off in Paths mode).
- **When it draws.** Only when the flight has landed: `worldView.transition === null`, and the drawn stage matches the level (world: `drawnStage === null`; family or field: `drawnStage?.key === stageKey(level)`). The arcs then fade in with `arcFade`. Leaving that state hides them at once. Set `pathsScreen.visible` to match.
- **Recompute arc points** only when something changed: the year, the selection, the drawn stage, `worldView.map` (compare `sx`, `sz`, `tx`, `tz` to last frame's), or the layer mult. At rest with the year fixed, no points are rewritten. Reuse one `Float32Array((ARC_SEGMENTS + 1) * 3)` per target.
- **Lines.** Per target, two drei `<Line>`:
  - glow: `lineWidth 7`, `opacity 0.18 * fade`
  - core: `lineWidth 2`, `opacity 0.9 * fade`
  - both `color = target.color`, `transparent`, `depthWrite={false}`, `toneMapped={false}`, `renderOrder` above the terrain.
  - The `'none'` group's core is `dashed` (`dashSize 0.6`, `gapSize 0.4`).

  Update points through the line's ref (`line.geometry.setPositions(array)`) only when they change, and call `computeLineDistances()` after for dashed lines. With a card open (`pathsCard`), that target's core goes to `lineWidth 3`, `opacity 1`, and every other line goes to `0.45` of its opacity.
- **Moving dots.** One `<points>` with a reused `Float32Array(53 * 3)` position buffer and a per-vertex color buffer, `pointsMaterial size 6`, `sizeAttenuation={false}`, `vertexColors`, `transparent`, `depthWrite={false}`. Each frame, for each target, `dotT(clock.elapsedTime, rank, prefersReducedMotion())`: null → draw range 0. Else `arcPointAt` into the buffer. Draw range = the target count.
- **Origin marker.** A small white ring at the origin's peak top (copy the ring look from `StagePins.tsx`, white, opacity 0.9).
- **Screen points for input.** After updating, project each arc's points with the camera (`Vector3.project`, then to CSS px as `WorldMarkers` does for `peakAnchors`) into `pathsScreen.arcs`. Clear the map when not visible.

### Dimming: reuse the highlight

- `src/utils/iuSchools.ts`: add an optional field `paths?: ReadonlySet<string> | null` (SOCs) to `Highlight`.
  - `highlightOn` is true when `paths` is non-null.
  - `isHighlighted` returns `h.paths.has(role.soc)` when `paths` is set, and ignores `kelleyOnly` and `school` then (rule E).
  - `highlightKey` appends `|p:` plus the sorted SOCs joined by `,` when set.
- `src/utils/schoolLook.ts` `peakFilterTargets`: when `h.paths` is set, return `{ emphasis: h.paths.has(role.soc) ? 1 : WORLD_DIM_EMPHASIS, out: 0 }`.
- Everywhere a `Highlight` is built from the store (`WorldTerrain.tsx`, `StageTerrain.tsx` `useFrame`, `WorldMarkers.tsx`, `SchoolRings.tsx`), build it as:
  ```ts
  const paths = s.pathsSelection?.litSocs ?? null;
  const highlight = paths ? { kelleyOnly: false, school: null, paths } : { kelleyOnly, school };
  ```
  In `WorldTerrain`, add `pathsSelection` to the effect's dependencies. `StageTerrain` already re-bakes when `highlightKey` changes.
- `SchoolRings.tsx`: draw nothing while `pathsSelection` is set.
- `StagePins.tsx`: while `pathsSelection` is set, draw pins only for keys in `litKeys`.

### Labels: `WorldMarkers.tsx`

Add a Paths branch. Read `pathsSelection` with `useWorldStore`. When it is set:

- `tappablePeaks` = the peaks for `litKeys` that are on stage (use `scene.peakByKey`, keep the existing `isOnStage` checks), at ANY level, the world included, with no `labels.jobs` requirement.
- `labelledPeakKeys` = all of `litKeys`.
- `items` = only those peak markers: `stagePeakMarker(p)` on a stage, `peakMarker(p, year)` at the world. No region, group or family markers.
- `sortMarkers`: the origin always counts as front, so it never loses a collision.
- `PeakLabel` gets an optional prop `pathMark?: 'origin' | PathGroup`:
  - origin: `ring-2 ring-white/80` and a small "From" tag before the title
  - target: a 3px left bar in `PATH_COLORS[group]` (`box-shadow: inset 3px 0 0 <color>`)
- Add `pathsSelection` to `viewKey`, so hover and tap reset when it changes.
- Pointer input is Step 4. In Step 3, while Paths mode is on, `onUp` does nothing (`return` before `clickAction`), so a click can't change level. Hover still works for labels.

### `Landscape.tsx`

- Mount `<PathArcs scene={scene} />` after `<WorldMarkers scene={scene} />`.
- Add `pathsSelection` to the wake effect. The dependency list ends `..., focusRequestId, careerPathsOpen, pathsSelection]`. Update the regex in `landscapePause.test.ts` to match, and add a test line saying Paths mode wakes the loop.
- Don't add Paths mode to `pauseLoop`. On phones, the idle pause still stops the frame loop after a while. The dots stop with it, and that's fine.

### Dev-only entry (for checking Step 3 without buttons)

In `src/main.tsx`, inside the existing `if (import.meta.env.DEV)` block, add:

```ts
void import('./worldStore').then((m) => { (window as unknown as { __fojWorld?: unknown }).__fojWorld = m.useWorldStore; });
```

Then, in the browser console of `FOJ_MOCK_CLAUDE=1 npm run dev`, run `__fojWorld.getState().enterPaths('29-1141')`. Production builds drop this block (check that the built main JS has no `__fojWorld`).

### Tests

- `mapPathsArc.test.ts`:
  - the first and last points equal `a` and `b`
  - the middle point's y equals `max(ay, by) + arcLift(d)` (within 1e-9)
  - `arcLift` grows with distance and is clamped at both ends
  - `dotT` is in [0, 1), moves forward with time, and is null when reduced
  - `arcFade` is 0 at 0 ms, 1 at `ARC_FADE_MS`, and 1 at once when reduced
- `mapPathsLook.test.ts`:
  - `isHighlighted` with `paths` ignores Kelley and school
  - `peakFilterTargets` with `paths` dims the rest at `WORLD_DIM_EMPHASIS`, sinks nothing, and lights the origin and targets
  - `highlightKey` changes when the lit set changes
  - a source check that `WorldMarkers.tsx`, `StageTerrain.tsx`, `WorldTerrain.tsx` and `SchoolRings.tsx` each read `pathsSelection` (regex on the file, as `landscapePause.test.ts` does)
- `landscapePause.test.ts`: the updated regex.

### Browser check (required)

Run `FOJ_MOCK_CLAUDE=1 npm run dev`. With the console entry, check these four, at 1440x900 and at 390x844:

| SOC | Job | Expected framing (Top 5) |
|---|---|---|
| `15-1212` | Information Security Analysts | field |
| `11-1011` | Chief Executives | family |
| `11-1021` | General and Operations Managers | world |
| `15-1299` | a mixed-zone job | gray lines only; then Show all = 53 lines (set `pathsShowAll` from the console) |

For each, check:
- the arcs start and end on peak tops
- dragging the year slider moves the endpoints
- the rest of the map is dimmed
- only the origin and targets have labels
- the dots move
- with reduced motion on (DevTools rendering panel), there are no dots
- `curl -s localhost:5173/__mock/claude-calls` is empty before and after

Save these screenshots in the PR (not in the repo yet).

### Done when

- [ ] All checks pass against the baseline (tests 1232 + Step 2's + Step 3's, lint 16, tsc 0, audit 67/67, data checks unchanged).
- [ ] The browser check passed at both sizes, with screenshots in the PR body.
- [ ] The built main JS has no `__fojWorld`.
- [ ] With Paths mode off, the map looks and behaves exactly as before: the Kelley filter, the school filter and the rings unchanged (spot-check, and the existing tests pass).
- [ ] Draft PR `feat/map-paths-step-3` → `feat/map-paths`. Say the Vercel preview shows nothing new yet (no buttons until Step 4).

---

## Step 4: controls

**Goal.** Students can use the feature: the buttons, the paths bar, the card, Esc, and clicks on the map.

### Files

- Create `src/components/mapPaths/ShowPathsOnMapButton.tsx` (main bundle; must not import `careerPaths` or `careerPathsView` as values).
- Create `src/components/mapPaths/PathsUi.tsx` (LAZY chunk; exports `PathsBar` and `PathsCard`; this is where the `careerPathsView` / `careerPaths` helpers are used).
- Create `src/components/mapPaths/PathsHosts.tsx` (main bundle; `React.lazy` wrappers `PathsBarHost` and `PathsCardHost`, both from `import('./PathsUi')`, in `Suspense` with a null fallback).
- Create `src/utils/mapPathsPointer.ts` (pure hit test).
- Edit `src/components/JobDetailPanel.tsx`, `src/components/careerPaths/CareerPathsView.tsx` (one button only), `src/components/WorldBar.tsx`, `src/components/world/WorldMarkers.tsx`, `src/components/UI.tsx`, `scripts/audit.mjs` (add T72).
- Create `src/__tests__/mapPathsUi.test.tsx` and `src/__tests__/mapPathsPointer.test.ts`.

### Buttons

- **`ShowPathsOnMapButton({ soc, roleKey })`**: same look as `OpenCareerPathsButton` (copy its classes, including the `::after` 44px tap area), text `PATHS_TEXT.button`, `data-testid="panel-paths-on-map"`, `title="Show paths on the 3D map: similar jobs you could move to (O*NET)"`. On click: `useWorldStore.getState().enterPaths(soc, roleKey ?? null)`. Icon: `IconMap` from `src/components/ui/Icons` at size 12 with `aria-hidden`. Don't add a new icon.
- **`JobDetailPanel.tsx`**: right after `{soc && <OpenCareerPathsButton soc={soc} roleKey={job.id} />}`, add `{soc && <ShowPathsOnMapButton soc={soc} roleKey={job.id} />}`. NOT in `OccupationPanel` (rule B).
- **`CareerPathsView.tsx`**: in the centre card, next to `OpenDetails` (both places it renders), add a "See on map" button with the same classes as `OpenDetails`, `data-testid="career-see-on-map"`. Show it only when the centre's paths are loaded and have at least one link. On click: `close({ restoreFocus: false }); enterPaths(centreSoc, roleKey)`. Change nothing else in that file.

### Paths bar: `PathsBar` in `PathsUi.tsx`

`WorldBar.tsx`: when `useWorldStore(s => s.pathsFrom)` is set, render `<PathsBarHost />` INSIDE the existing `div[data-world-bar]` root, INSTEAD OF the picker, crumbs, info line and school controls. The root and its `data-world-bar` attribute stay, so `CameraRig` and `WorldMarkers` keep measuring it.

Content, top to bottom:
1. **Title row.** `PATHS_TEXT.barTitle(origin title)` (bold, wraps), then Back (only when `pathsTrail.length > 1`) and Exit (`aria-label="Exit paths"`).
2. **Status line.**
   - Loading: `PATHS_TEXT.loading`.
   - Error: `PATHS_TEXT.failed` plus a Retry button (`retryPaths`).
   - Empty: `PATHS_TEXT.noLinks`.
3. **Chips row** (only when status is `'ready'` and `originHasLevel`). Three toggle buttons, `aria-pressed`:
   - each reads `PATH_GROUP_LABEL[g] (counts[g])` with a 10px dot in `PATH_COLORS[g]`
   - on: filled tint of its color
   - off: outlined, text dimmed
   - a chip whose count is 0 is shown but disabled (`disabled`, 50% opacity)

   Then the Top 5 / Show all button: `PATHS_TEXT.showAll(total)` when not showing all, `PATHS_TEXT.topFive` when showing all. Hidden when `total <= TOP_COUNT`.
4. **Notes** (small, gray):
   - `PATHS_TEXT.meaning`, always
   - `PATHS_TEXT.noLevelNote` when `counts.none > 0` and `originHasLevel`
   - `PATHS_TEXT.originNoLevel` when `!originHasLevel`
   - `PATHS_TEXT.notOnMap(notOnMap)` when `notOnMap > 0`
5. A visually hidden `aria-live="polite"` line: "Paths from {title}: {shown.length} similar jobs shown."

Every button is at least 44px tall on touch (`[@media(pointer:coarse)]:min-h-[44px]`) and at least 32px on desktop. The bar wraps (`flex-wrap`) and never scrolls sideways. At 390px it sits below the header and above the year slider. Check that with `freeBand()` thinking: the bar is inside `[data-world-bar]`, so the stage already fits below it.

### Card: `PathsCard` in `PathsUi.tsx`

Mount `<PathsCardHost />` in `UI.tsx` next to `<WorldBar />`, when `mapView === 'globe'`. It renders when `pathsCard` is set.

Contents, for the target `pathsCard.soc` from the origin `pathsFrom`:
- **Title**: the target's `title` from `pathsSelection.shown`.
- **Step line**:
  - with a group: `"<PATH_GROUP_LABEL[group]>: Job Zone <from> (<name>) → Job Zone <to> (<name>)"`, where the name is `JOB_ZONE_NAMES[String(z)]` with `/^Job Zone \w+: /` removed
  - with group `'none'`: `"Level not available"`
  - with the group's color dot in front
- **Pay**: `payView(pathsFrom, soc, title, originTitle)`. Show `"Pay: <exact> a year (median, BLS May 2025)"`, or `"Pay: no data"`, or `"Pay: top-coded"`, with `title=` its tooltip.
- **AI Exposure**: `aiView(aiExposureFor(soc, roleScaleFor(jobs)))`. Show `"AI Exposure <percentText>"` with its color dot, or `"AI Exposure: not scored"`.
- **Buttons**:
  - `PATHS_TEXT.pathsFromHere` → `hopPaths(soc, key)`
  - `PATHS_TEXT.openJob` → `exitPaths({ restoreLevel: false })`, then `openRole(entry)` where `entry` is the role entry with that key (from `getRoleEntries(jobs)`)
  - a close ✕ (`aria-label="Close"`) → `setPathsCard(null)`
- **Desktop (`min-width: 768px`)**: `position: fixed` at `pathsCard.x + 12`, `pathsCard.y + 12`, clamped inside the window with 8px margins and kept above the year slider's top (measure `[data-tour="tour-slider"]`). Width 280px. z-index `Z.sidebar`.
- **Phone (below 768px)**: a bottom sheet, full width, `padding-bottom: calc(12px + var(--safe-bottom))`, z-index `Z.sidebar` (above the year slider while open), max height 50vh, scrolls inside. Buttons full width, 44px.
- **Hover rules (desktop only)**: an unpinned card closes 250 ms after the pointer leaves both the target and the card. Entering the card cancels that. A pinned card closes only by ✕, Esc, a click on empty map, or opening another card.
- **Focus**: when a pinned card opens from the keyboard (below), focus moves to its first button. On close, focus goes back to the label button that opened it.

### Map input: `WorldMarkers.tsx` + `src/utils/mapPathsPointer.ts`

```ts
/** The target under the pointer: a peak anchor within radius, else an arc within lineRadius. Null for empty map. */
export function hitPathTarget(
    x: number, y: number,
    anchors: ReadonlyMap<string, { x: number; y: number }>,
    arcs: ReadonlyMap<string, Float32Array>,
    targetKeys: ReadonlySet<string>,
    peakRadius = 28, lineRadius = 10,
): string | null;
```

- It checks peaks first (nearest anchor within `peakRadius`, only for keys in `targetKeys`, never the origin), then arcs (nearest point-to-segment distance over each arc's screen points, within `lineRadius`).
- Touch uses `peakRadius 28` and `lineRadius 16`.

In `WorldMarkers.tsx`, while `pathsSelection` is set:
- **`onUp`**: skip `clickAction` completely.
  - With `pathsScreen.visible`: `hitPathTarget(...)`. A hit sets `setPathsCard({ key, soc, x: clientX, y: clientY, pinned: true })`. A miss sets `setPathsCard(null)`.
  - It never changes level.
- **`onMove`** (not touch, not orbiting):
  - a hit with no pinned card open sets an unpinned card
  - no hit keeps the existing 250 ms close rule (the card component owns the timer; `WorldMarkers` only calls `setPathsCard`)
  - cursor `pointer` on a hit
- **Target labels become buttons** (keyboard and screen readers), like `FamilyLabel`: the label is wrapped in a `<button type="button" aria-label="<title>, <group label>">` that stays `pointer-events:none` (the canvas hit-tests pointers). Enter or Space opens a pinned card at the label's on-screen spot. Tab order follows `shown` order.
- **Orbiting start** (`isOrbiting` becomes true) closes an unpinned card.

### Esc: `WorldBar.tsx`

At the top of the existing capture-phase Esc handler, before the dashboard and input checks:

```ts
if (world.pathsFrom) {
    e.stopPropagation();
    if (world.pathsCard) world.setPathsCard(null);
    else world.exitPaths();
    return;
}
```

### Audit T72

Add T72 to `scripts/audit.mjs` (the count becomes 68):
- a `PathsUi-*.js` chunk exists, and
- the main chunk does not contain the string `"Paths from here"`

That proves the bar and card are lazy. Update the header comment's count.

### Tests

`src/__tests__/mapPathsUi.test.tsx` (jsdom, React 19 `act`, `fetch` stubbed and asserted never called with `/api/claude` in EVERY test, the way `careerPathsView.test.tsx` does):

- `JobDetailPanel` for a scored BLS role and for a Kelley role shows `panel-paths-on-map`. Clicking it closes the panel, sets `pathsFrom`, and passes the Kelley key. `OccupationPanel` never has it.
- In the Career Paths view, "See on map" shows for a job with links and not for one without. Clicking it closes the view and enters Paths mode on the centre.
- `PathsBar` with fixture data:
  - the chip counts for Top 5 and for Show all
  - toggling a chip calls `setPathsFilter`, and the count text stays
  - the toggle text flips between `Show all (N)` and `Top 5`
  - the toggle is hidden at `total ≤ 5`
  - Back is hidden at trail length 1
  - Exit restores the level
  - the not-on-map note shows only for N > 0
  - the gray-line note shows only when `counts.none > 0`
  - for a mixed-zone origin: no chips, the origin note shows
- `PathsCard`:
  - the title, the step line with both Job Zone names, pay text, and AI text, for a fixture with known values (take them from `careerPathsView.test.tsx`'s known cases)
  - "Paths from here" calls `hopPaths`
  - "Open job" exits without restoring the level and calls `openRole`
  - ✕ closes
- Esc: with a card open, the first Esc closes the card and the second exits. A role panel underneath never sees either.
- A level change via `focusContinent` ends Paths mode, and the bar goes back to the picker.

`src/__tests__/mapPathsPointer.test.ts`:
- a peak hit beats an arc hit
- a nearest arc within the radius
- a miss returns null
- the origin key is never returned
- touch radii are larger

### Browser check (required)

Run `FOJ_MOCK_CLAUDE=1 npm run dev`, at 1440x900:
1. Open Registered Nurses from search (the mock answers the panel's call).
2. Click "Show paths on map": the panel closes, the map flies, there are 5 lines.
3. Toggle every chip and Show all.
4. Hover a target line: the card shows. Click to pin it.
5. "Paths from here", then Back, then Exit: the map is back at the Registered Nurses field.
6. Esc twice.
7. From the Career Paths header button, search "accountants", "See on map".

Then `curl -s localhost:5173/__mock/claude-calls`: the ONLY calls listed are from the role panels you opened. Paths mode added none. Put the call list in the PR body.

### Done when

- [ ] All checks pass (lint 16, tsc 0, audit 68/68 with T72, all tests).
- [ ] `PathsUi-*.js` chunk size reported. Main JS change reported (expect under 10 kB).
- [ ] The browser check passed, with screenshots in the PR body.
- [ ] Draft PR `feat/map-paths-step-4` → `feat/map-paths`, with the Vercel preview link. On the preview, only check the Career Paths route ("See on map"). Never open a role panel there.

---

## Step 5: phones, words, screenshots, final check

**Goal.** Phone layouts are clean, the Student Guide and Methodology explain the feature, screenshots are in the repo, and everything is checked once more end to end.

### Phone layouts

Check in Chrome device mode at **390x844** and **844x390** (landscape), touch on.

Fix anything that breaks these:
- The paths bar wraps with no sideways scroll, and doesn't cover the stage's own fit (`CameraRig` measures `[data-world-bar]`; if the bar is taller than the picker, the stage view offset must still clear it: compare the screenshot against the field picker's).
- Every button and chip is at least 44px tall. Check with `getBoundingClientRect()` in the console and list the smallest in the PR.
- The bottom sheet card sits above the safe area and doesn't hide the bar.
- Labels clear the header and the year slider (they already use `safeBand`).
- In landscape 844x390, the bar takes at most 2 rows of chips. If it needs more, the notes row collapses into a single "i" button that opens the notes in the bottom sheet. This is the ONLY layout change allowed beyond spacing fixes.

### Words

- **Student Guide.** Add ONE feature card to `src/components/Modals/studentGuideFeatures.ts`, directly after "Career Roadmap":
  ```ts
  {
      emoji: '🧭',
      title: 'Career Paths',
      description: 'For any job, see the similar jobs you could move to, from O*NET (by similar skills and work, not real job moves): step up, same level or step down by O*NET Job Zone, with the pay change and AI Exposure. Open it from the header or a job panel, or press "Show paths on map" to see the top 5 as glowing lines on the 3D map.',
      tip: 'On the map, use the chips to show only step-ups, and "Paths from here" to walk from job to job. Esc or Exit takes you back.',
      color: 'cyan',
  },
  ```
  (`cyan` is in `StudentGuideModal.tsx`'s `colorMap`.) Copy the card word for word into `public/student-guide.html` (`studentGuide.test.ts` checks it).
- **Student Guide PDF.** The repo has NO script for the PDF (AGENTS.md: "printed with headless Chrome, fonts in public/fonts/"). Regenerate it with:
  ```
  "<chrome>" --headless --no-pdf-header-footer --print-to-pdf=public/student-guide.pdf "file://$PWD/public/student-guide.html"
  ```
  `<chrome>` is `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` on a Mac, or `google-chrome` / `chromium` on Linux. Open the PDF and check the page count and that the new card is on it. If no Chrome is available, don't touch the PDF, and say so in the PR (the owner regenerates it).
- **Methodology.** In `src/components/MethodologyModal.tsx`, after the "3D peak height" block, add a divider and this block (same markup as the blocks around it, icon of your choice from the ones the file already imports):
  - Heading: **Career paths on the map**
  - Text: "The lines show the jobs O*NET 30.1 lists as related to the one you picked (Related Occupations: similar skills and work), not records of real job moves. The top 5 are O*NET's first five, in its own order. Colors compare O*NET Job Zones: blue is a step up (more preparation), violet the same level, pink a step down, and gray when O*NET gives no single Job Zone for one of the two jobs. Line ends sit on each peak at the year on the slider."

  Don't write "not records of actual job moves" anywhere in the main bundle. That exact phrase is T71's needle. The wording above is different on purpose. Check `MethodologyModal` is in the main bundle and that T71 still passes.

### Screenshots: `docs/screenshots/map-paths/`

Take them from `FOJ_MOCK_CLAUDE=1 npm run dev`, never from a Vercel preview. Before the first and after the last, run `curl -s localhost:5173/__mock/claude-calls`. Paths mode must add zero calls; only the panels you opened to reach the button may appear. Save that output as `docs/screenshots/map-paths/claude-calls.txt`.

PNG files, under 400 kB each (resize or crop if needed, total under 4 MB):

| File | Size | What |
|---|---|---|
| `desktop-field-top5.png` | 1440x900 | Information Security Analysts (15-1212), Top 5, field framing |
| `desktop-family-top5.png` | 1440x900 | Chief Executives (11-1011), Top 5, family framing |
| `desktop-world-top5.png` | 1440x900 | General and Operations Managers (11-1021), world framing |
| `desktop-show-all-53.png` | 1440x900 | 15-1299, Show all, 53 gray lines |
| `desktop-chips-up-only.png` | 1440x900 | Registered Nurses, only Step up on |
| `desktop-card.png` | 1440x900 | a pinned card on a target |
| `phone-bar-card.png` | 390x844 | bar + bottom-sheet card |
| `phone-landscape.png` | 844x390 | bar + lines |

Use any browser automation you have (Claude in Chrome, or headless Chrome over the DevTools protocol with a small Node script kept in your scratchpad, not in the repo). If you have no browser at all, say so in the PR and skip the screenshots. Never make up a picture.

### Final full check

1. `git fetch`, then rebase or merge `origin/feat/map-paths` into your branch (no conflicts expected).
2. Run every command in the baseline table. Record the numbers.
3. `python3 scripts/verify_career_paths.py` and `--check`: unchanged.
4. A clean run on the mock server of every step's browser check, once, at 1440x900 and 390x844.
5. In the PR body, write a short "for the owner" list in plain words: what a student sees, how to try it on the preview without opening a role panel (Career Paths → search → "See on map"), and what is left in "Later".

### Done when

- [ ] Every check is green against the baseline, with the numbers listed. Audit 68/68.
- [ ] The guide card, guide HTML (and the PDF, or a note why not), and the Methodology block are in, and `studentGuide.test.ts` passes.
- [ ] The screenshots and `claude-calls.txt` are in `docs/screenshots/map-paths/`.
- [ ] Draft PR `feat/map-paths-step-5` → `feat/map-paths` with the Vercel preview link and the owner list.

---

## Later (not in this plan)

- Bundle lines that go to the same field into one thicker line with a count.
- Use the same step colors on the Career Paths screen's arrows (needs the owner's OK; the screen stays as it is now).
- A link from a target card to "How do I get there?" (Roadmap for that move).
