/**
 * Paths on the map (docs/plans/map-paths.md): everything Paths mode shows,
 * decided here in pure functions. No data: the links come in from the store,
 * which loads them lazily, so this module stays in the main bundle and imports
 * only types from careerPaths.
 */

import type { CareerDirection, CareerTier } from './careerPaths';
import { familyOf } from '../config/socFamilies';
import { familyLevel, fieldLevel, WORLD_LEVEL, type WorldLevel } from './worldLevel';
import type { RoleEntry } from './roles';

export type PathGroup = 'up' | 'same' | 'down' | 'none';
export type StepGroup = Exclude<PathGroup, 'none'>;
export type PathFilters = Readonly<Record<StepGroup, boolean>>;

export const ALL_STEPS_ON: PathFilters = { up: true, same: true, down: true };
export const TOP_COUNT = 5;
/** Line colors (rule A). */
export const PATH_COLORS: Readonly<Record<PathGroup, string>> = { up: '#38bdf8', same: '#a78bfa', down: '#f472b6', none: '#94a3b8' };
/** Must equal careerPathsView GROUP_LABEL (a test checks). */
export const PATH_GROUP_LABEL: Readonly<Record<PathGroup, string>> = { up: 'Step up', same: 'Same level', down: 'Step down', none: 'Level not available' };
/**
 * Fixed wording, read by the UI and the tests. This object ships in the main
 * bundle; the card's hop label (PATHS_FROM_HERE) lives in PathsUi instead, so
 * audit T72 can tell by it that the bar and card stayed lazy.
 */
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
    title: string;
    /** Two-digit field code. */
    continent: string;
    family: number;
    group: PathGroup;
    color: string;
    /** 0-based position in O*NET order among ALL links. */
    rank: number;
    tier: CareerTier;
    jobZone: number | null;
}

export interface PathsSelection {
    originSoc: string;
    /** The origin's peak key. */
    originKey: string;
    originTitle: string;
    originContinent: string;
    originZone: number | null;
    /** False when the origin's own Job Zone is null (mixed): no chips, every line gray. */
    originHasLevel: boolean;
    /** All links. */
    total: number;
    /** Links in Top 5 / All. */
    pool: number;
    /** Pool links that have a peak, by group. */
    counts: Readonly<Record<PathGroup, number>>;
    /** Drawn, in O*NET order. */
    shown: readonly PathsTarget[];
    hiddenByFilter: number;
    /** Pool links with no peak. */
    notOnMap: number;
    /** Where Paths mode frames. */
    level: WorldLevel;
    /** Origin + shown SOCs, for dimming. */
    litSocs: ReadonlySet<string>;
    /** Origin + shown peak keys, for labels, pins and input. */
    litKeys: ReadonlySet<string>;
}

/** The peak a SOC draws to: the preferred role if it has this SOC, else the SOC's first entry. */
export function peakKeyForSoc(entries: readonly RoleEntry[], soc: string, preferredKey?: string | null): string | null {
    if (preferredKey && entries.some((e) => e.key === preferredKey && e.soc === soc)) return preferredKey;
    return entries.find((e) => e.soc === soc)?.key ?? null;
}

/** The smallest level that holds the origin and every target. */
export function pathsFramingLevel(originContinent: string, targetContinents: readonly string[]): WorldLevel {
    if (targetContinents.every((c) => c === originContinent)) return fieldLevel(originContinent);
    const family = familyOf(originContinent).id;
    return targetContinents.every((c) => familyOf(c).id === family) ? familyLevel(family) : WORLD_LEVEL;
}

/** Null when the origin SOC has no peak. */
export function selectPaths(input: PathsInput, entries: readonly RoleEntry[]): PathsSelection | null {
    const { data, filters, showAll } = input;
    const originKey = peakKeyForSoc(entries, data.soc, input.originKey);
    if (originKey === null) return null;
    const byKey = new Map(entries.map((e) => [e.key, e]));
    const origin = byKey.get(originKey)!;
    const originHasLevel = data.jobZone != null;
    const allOn = filters.up && filters.same && filters.down;

    const pool = showAll ? data.links : data.links.slice(0, TOP_COUNT);
    const counts: Record<PathGroup, number> = { up: 0, same: 0, down: 0, none: 0 };
    const shown: PathsTarget[] = [];
    let hiddenByFilter = 0;
    let notOnMap = 0;
    pool.forEach((link, rank) => {
        const key = peakKeyForSoc(entries, link.to);
        if (key === null) {
            notOnMap++;
            return;
        }
        const group: PathGroup = link.direction ?? 'none';
        counts[group]++;
        if (originHasLevel && !(group === 'none' ? allOn : filters[group])) {
            hiddenByFilter++;
            return;
        }
        const entry = byKey.get(key)!;
        shown.push({
            soc: link.to,
            key,
            title: entry.title,
            continent: entry.continent,
            family: familyOf(entry.continent).id,
            group,
            color: PATH_COLORS[group],
            rank,
            tier: link.tier,
            jobZone: link.jobZone,
        });
    });

    return {
        originSoc: data.soc,
        originKey,
        originTitle: origin.title,
        originContinent: origin.continent,
        originZone: data.jobZone,
        originHasLevel,
        total: data.links.length,
        pool: pool.length,
        counts,
        shown,
        hiddenByFilter,
        notOnMap,
        level: pathsFramingLevel(origin.continent, shown.map((t) => t.continent)),
        litSocs: new Set([data.soc, ...shown.map((t) => t.soc)]),
        litKeys: new Set([originKey, ...shown.map((t) => t.key)]),
    };
}

/** The selection with each peak's world ground position; a key with no peak is dropped. */
export function placePaths(
    sel: PathsSelection,
    peaks: ReadonlyMap<string, { x: number; z: number }>,
): { origin: { key: string; x: number; z: number } | null; targets: (PathsTarget & { x: number; z: number })[] } {
    const o = peaks.get(sel.originKey);
    const targets: (PathsTarget & { x: number; z: number })[] = [];
    for (const t of sel.shown) {
        const p = peaks.get(t.key);
        if (p) targets.push({ ...t, x: p.x, z: p.z });
    }
    return { origin: o ? { key: sel.originKey, x: o.x, z: o.z } : null, targets };
}

/**
 * Whether a job label opens its hover popup (jobs, growth). With a paths card
 * open a target keeps its plain chip: the card has the numbers.
 */
export function labelExpanded(hovered: boolean, pathMark: 'origin' | PathGroup | undefined, cardOpen: boolean): boolean {
    return hovered && !(cardOpen && pathMark !== undefined && pathMark !== 'origin');
}

export function sameLevel(a: WorldLevel | null, b: WorldLevel | null): boolean {
    if (a === null || b === null) return a === b;
    return a.focusedFamily === b.focusedFamily && a.focusedContinent === b.focusedContinent;
}
