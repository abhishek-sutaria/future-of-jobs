/**
 * Paths on the map, the pure rules (utils/mapPaths): small fixtures, then every
 * job with links, on the real career paths data.
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
    ALL_STEPS_ON,
    PATH_COLORS,
    PATH_GROUP_LABEL,
    PATHS_TEXT,
    pathsFramingLevel,
    peakKeyForSoc,
    placePaths,
    sameLevel,
    selectPaths,
    type PathsData,
    type PathsLink,
    type PathsSelection,
} from '../utils/mapPaths';
import { GROUP_LABEL } from '../utils/careerPathsView';
import { CAREER_PATHS_COVERAGE, CAREER_PATHS_NO_LINKS, getCareerPaths, type CareerDirection, type CareerTier } from '../utils/careerPaths';
import { familyLevel, fieldLevel, levelKind, WORLD_LEVEL } from '../utils/worldLevel';
import { getRoleEntries, type RoleEntry } from '../utils/roles';

const { useStore } = await import('../store');

const ROOT = path.resolve(__dirname, '../..');

const entry = (soc: string, key = `soc:${soc}`, title = key): RoleEntry => ({
    key, kind: key.startsWith('soc:') ? 'bls' : 'kelley', title, soc, continent: soc.slice(0, 2),
    blsTitle: title, ep2025: 1, ep2035: 1, epPercentChange: 0, scored: true,
});

const link = (to: string, direction: CareerDirection | null, i: number, tier: CareerTier = 'Primary-Short'): PathsLink => ({
    to, tier, index: i, jobZone: direction ? 3 : null, direction,
});

// 13-1020 is shared by two Kelley titles; 99-0000 has no entry at all.
const ENTRIES = [
    entry('11-1011'), entry('13-1020', 'job-1', 'Buyer'), entry('13-1020', 'job-2', 'Purchasing Agent'),
    entry('13-2011'), entry('13-2051'), entry('15-1212'), entry('17-2011'), entry('29-1141'), entry('41-1011'),
];

const DATA: PathsData = {
    soc: '13-2011',
    jobZone: 4,
    links: [
        link('13-2051', 'up', 1), link('13-1020', 'down', 2), link('11-1011', 'same', 3), link('15-1212', null, 4),
        link('17-2011', 'up', 5), link('29-1141', 'same', 6, 'Primary-Short'), link('41-1011', 'down', 7),
    ],
};

const select = (over: Partial<Parameters<typeof selectPaths>[0]> = {}): PathsSelection =>
    selectPaths({ data: DATA, originKey: null, filters: ALL_STEPS_ON, showAll: false, ...over }, ENTRIES)!;

describe('wording and colors', () => {
    it('uses the Career Paths screen’s group labels', () => {
        expect(PATH_GROUP_LABEL).toEqual(GROUP_LABEL);
    });

    it('counts the jobs not on the map in the singular and plural', () => {
        expect(PATHS_TEXT.notOnMap(1)).toBe('1 related job is not on the map');
        expect(PATHS_TEXT.notOnMap(3)).toBe('3 related jobs are not on the map');
    });

    it('mapPaths has no value import of careerPaths or careerPathsView (audit T71)', () => {
        const code = fs.readFileSync(path.join(ROOT, 'src/utils/mapPaths.ts'), 'utf-8');
        expect(code).toMatch(/^import type \{[^}]*\} from '\.\/careerPaths';$/m);
        expect(code).not.toMatch(/^import (?!type )[^;]*from '\.\/careerPaths(View)?'/m);
        expect(code).not.toMatch(/import\(\s*'\.\/careerPaths/);
    });
});

describe('selectPaths', () => {
    it('Top 5 takes the first 5 in input order, even when a later link has a lower tier', () => {
        const links = DATA.links.map((l, i) => ({ ...l, tier: (i < 5 ? 'Supplemental' : 'Primary-Short') as CareerTier }));
        const sel = select({ data: { ...DATA, links } });
        expect(sel.shown.map((t) => t.soc)).toEqual(['13-2051', '13-1020', '11-1011', '15-1212', '17-2011']);
        expect(sel.shown.map((t) => t.rank)).toEqual([0, 1, 2, 3, 4]);
        expect(sel).toMatchObject({ total: 7, pool: 5, counts: { up: 2, same: 1, down: 1, none: 1 } });
        expect(sel.shown[1]).toMatchObject({ key: 'job-1', title: 'Buyer', continent: '13', family: 1, group: 'down', color: PATH_COLORS.down });
        expect([...sel.litSocs]).toEqual(['13-2011', '13-2051', '13-1020', '11-1011', '15-1212', '17-2011']);
        expect([...sel.litKeys]).toEqual(['soc:13-2011', 'soc:13-2051', 'job-1', 'soc:11-1011', 'soc:15-1212', 'soc:17-2011']);
    });

    it('Show all takes every link', () => {
        const sel = select({ showAll: true });
        expect(sel.shown.map((t) => t.soc)).toEqual(DATA.links.map((l) => l.to));
        expect(sel.pool).toBe(7);
    });

    it('turning a chip off hides its links and the gray ones; on again brings both back', () => {
        const off = select({ filters: { ...ALL_STEPS_ON, up: false } });
        expect(off.shown.map((t) => t.group)).toEqual(['down', 'same']);
        expect(off.hiddenByFilter).toBe(3);
        expect(off.counts).toEqual(select().counts);
        expect(select().shown.map((t) => t.group)).toEqual(['up', 'down', 'same', 'none', 'up']);
    });

    it('pool = shown + hidden + not on the map, for every filter and Top 5 / all', () => {
        const data = { ...DATA, links: [link('99-0000', 'up', 0), ...DATA.links] };
        let cases = 0;
        for (const up of [true, false]) for (const same of [true, false]) for (const down of [true, false]) for (const showAll of [true, false]) {
            const sel = select({ data, filters: { up, same, down }, showAll });
            expect(sel.shown.length + sel.hiddenByFilter + sel.notOnMap).toBe(sel.pool);
            cases++;
        }
        expect(cases).toBe(16);
    });

    it('an origin with no Job Zone shows every link gray and ignores the filters', () => {
        const data: PathsData = { ...DATA, jobZone: null, links: DATA.links.map((l) => ({ ...l, direction: null })) };
        const sel = select({ data, filters: { up: false, same: false, down: false }, showAll: true });
        expect(sel.originHasLevel).toBe(false);
        expect(sel.shown).toHaveLength(7);
        expect(sel.shown.every((t) => t.group === 'none' && t.color === PATH_COLORS.none)).toBe(true);
        expect(sel.hiddenByFilter).toBe(0);
    });

    it('a link to a SOC with no peak is counted and never shown', () => {
        const sel = select({ data: { ...DATA, links: [link('99-0000', 'up', 1), ...DATA.links] } });
        expect(sel.notOnMap).toBe(1);
        expect(sel.shown.map((t) => t.soc)).not.toContain('99-0000');
        expect(sel.counts.up).toBe(1);
    });

    it('no links: nothing shown, the origin’s field', () => {
        const sel = select({ data: { ...DATA, links: [] } });
        expect(sel).toMatchObject({ total: 0, pool: 0, shown: [], counts: { up: 0, same: 0, down: 0, none: 0 }, level: fieldLevel('13') });
    });

    it('an origin with no peak gives null', () => {
        expect(selectPaths({ data: { ...DATA, soc: '99-0000' }, originKey: null, filters: ALL_STEPS_ON, showAll: false }, ENTRIES)).toBeNull();
    });
});

describe('peakKeyForSoc, pathsFramingLevel, placePaths, sameLevel', () => {
    it('a preferred Kelley key wins; else the first entry; a shared SOC gives one key', () => {
        expect(peakKeyForSoc(ENTRIES, '13-1020', 'job-2')).toBe('job-2');
        expect(peakKeyForSoc(ENTRIES, '13-1020')).toBe('job-1');
        expect(peakKeyForSoc(ENTRIES, '13-1020', 'soc:11-1011')).toBe('job-1');
        expect(peakKeyForSoc(ENTRIES, '99-0000')).toBeNull();
        expect(select({ data: { ...DATA, soc: '13-1020', links: [] }, originKey: 'job-2' }).originTitle).toBe('Purchasing Agent');
    });

    it('frames the field, the family or the world', () => {
        expect(pathsFramingLevel('13', ['13', '13'])).toEqual(fieldLevel('13'));
        expect(pathsFramingLevel('13', ['13', '29'])).toEqual(familyLevel(1));
        expect(pathsFramingLevel('13', ['11', '41'])).toEqual(WORLD_LEVEL);
        expect(pathsFramingLevel('13', [])).toEqual(fieldLevel('13'));
    });

    it('drops a target with no peak position', () => {
        const sel = select();
        const peaks = new Map(ENTRIES.filter((e) => e.key !== 'job-1').map((e, i) => [e.key, { x: i, z: -i }]));
        const placed = placePaths(sel, peaks);
        expect(placed.origin).toMatchObject({ key: 'soc:13-2011' });
        expect(placed.targets.map((t) => t.key)).toEqual(sel.shown.map((t) => t.key).filter((k) => k !== 'job-1'));
        expect(placePaths(sel, new Map()).origin).toBeNull();
    });

    it('compares levels', () => {
        expect(sameLevel(null, null)).toBe(true);
        expect(sameLevel(null, WORLD_LEVEL)).toBe(false);
        expect(sameLevel(fieldLevel('13'), { ...fieldLevel('13') })).toBe(true);
        expect(sameLevel(fieldLevel('13'), familyLevel(1))).toBe(false);
    });
});

describe('every job, real data', () => {
    const entries = getRoleEntries(useStore.getState().jobs);
    const dir = path.join(ROOT, 'src/data/career_paths');
    const socs = fs.readdirSync(dir).filter((f) => /^\d\d\.json$/.test(f))
        .flatMap((f) => Object.entries(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')).socs as Record<string, { links: unknown[] }>))
        .filter(([, job]) => job.links.length > 0)
        .map(([soc]) => soc);

    const all = (showAll: boolean) => Promise.all(socs.map(async (soc) =>
        selectPaths({ data: (await getCareerPaths(soc))!, originKey: null, filters: ALL_STEPS_ON, showAll }, entries)));

    const levelCounts = (sels: (PathsSelection | null)[]) => {
        const n = { field: 0, family: 0, world: 0 };
        for (const sel of sels) n[levelKind(sel!.level)]++;
        return n;
    };

    it('Top 5: every job selects 5, all on the map, and frames 233 / 159 / 391', async () => {
        expect(socs).toHaveLength(783);
        const sels = await all(false);
        expect(sels.filter((s) => !s)).toHaveLength(0);
        expect(sels.filter((s) => s!.notOnMap !== 0)).toHaveLength(0);
        expect(sels.filter((s) => s!.shown.length !== 5)).toHaveLength(0);
        expect(levelCounts(sels)).toEqual({ field: 233, family: 159, world: 391 });
    });

    it('Show all frames 28 / 101 / 654; 15-1299 shows 53; the mixed-zone jobs have no level', async () => {
        const sels = await all(true);
        expect(sels.filter((s) => !s)).toHaveLength(0);
        expect(sels.filter((s) => s!.notOnMap !== 0)).toHaveLength(0);
        expect(levelCounts(sels)).toEqual({ field: 28, family: 101, world: 654 });
        const bySoc = new Map(sels.map((s) => [s!.originSoc, s!]));
        expect(bySoc.get('15-1299')!.shown).toHaveLength(53);
        expect(CAREER_PATHS_COVERAGE.mixedZones).toHaveLength(13);
        for (const soc of CAREER_PATHS_COVERAGE.mixedZones) expect(bySoc.get(soc)!.originHasLevel, soc).toBe(false);
    });

    it('the jobs with no links are exactly the unscored roles (rule B: no button in OccupationPanel)', () => {
        const unscored = new Set(entries.filter((e) => !e.scored).map((e) => e.soc));
        expect([...unscored].sort()).toEqual([...CAREER_PATHS_NO_LINKS].sort());
        expect(unscored.size).toBe(47);
    });
});
