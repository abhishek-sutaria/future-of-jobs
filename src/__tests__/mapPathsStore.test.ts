// @vitest-environment jsdom
/**
 * Paths mode in worldStore: entering, the data arriving, walking, leaving, and
 * everything that ends it. The loader is held back (a promise that never
 * settles) so each test feeds setPathsData itself; one test lets the real one run.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ALL_STEPS_ON, type PathsData } from '../utils/mapPaths';
import { familyLevel, fieldLevel, WORLD_LEVEL } from '../utils/worldLevel';

const loader = vi.hoisted(() => ({ mode: 'hold' as 'hold' | 'real' | 'fail' }));
vi.mock('../utils/careerPaths', async (importOriginal) => {
    const real = await importOriginal<typeof import('../utils/careerPaths')>();
    return {
        ...real,
        getCareerPaths: (soc: string) =>
            loader.mode === 'real' ? real.getCareerPaths(soc)
                : loader.mode === 'fail' ? Promise.reject(new Error('no chunk'))
                    : new Promise<never>(() => {}),
    };
});

const { useStore } = await import('../store');
const { useWorldStore } = await import('../worldStore');

const world = () => useWorldStore.getState();
const level = () => ({ focusedFamily: world().focusedFamily, focusedContinent: world().focusedContinent });
const initialWorld = world();
const fetchSpy = vi.fn();

/** Five links inside field 29, so the selection frames that field. */
const NURSE: PathsData = {
    soc: '29-1141',
    jobZone: 3,
    links: ['29-1171', '29-1151', '29-2061', '29-1126', '29-1122'].map((to, i) => ({
        to, tier: 'Primary-Short' as const, index: i + 1, jobZone: 4, direction: 'up' as const,
    })),
};
const data = (soc: string): PathsData => ({ ...NURSE, soc });

/** Paths mode on 29-1141 with its data in, started from the world. */
function ready(): void {
    world().enterPaths('29-1141');
    world().setPathsData('29-1141', NURSE);
}

const expectOff = () => expect(world()).toMatchObject({
    pathsFrom: null, pathsTrail: [], pathsFilters: ALL_STEPS_ON, pathsShowAll: false, pathsStatus: null,
    pathsData: null, pathsSelection: null, pathsPrevLevel: null, pathsLevel: null, pathsCard: null,
});

beforeEach(() => {
    loader.mode = 'hold';
    useWorldStore.setState(initialWorld, true);
    useStore.setState({ selectedJob: null, mapView: 'globe', route: 'map' });
    fetchSpy.mockReset();
    vi.stubGlobal('fetch', fetchSpy);
});
afterEach(() => vi.unstubAllGlobals());

describe('entering', () => {
    it('closes the panels and Career Paths, records the level and starts loading', () => {
        world().focusContinent('13');
        useStore.getState().setSelectedJob(useStore.getState().jobs[0]);
        useWorldStore.setState({ selectedOccupationSoc: '11-1011', careerPathsOpen: true });
        world().enterPaths('29-1141', 'soc:29-1141');
        expect(useStore.getState().selectedJob).toBeNull();
        expect(world()).toMatchObject({
            selectedOccupationSoc: null,
            careerPathsOpen: false,
            pathsFrom: '29-1141',
            pathsTrail: [{ soc: '29-1141', key: 'soc:29-1141' }],
            pathsPrevLevel: fieldLevel('13'),
            pathsStatus: 'loading',
        });
    });

    it('flies to the selection’s level once when the data arrives', () => {
        world().enterPaths('29-1141');
        const before = world().focusRequestId;
        world().setPathsData('29-1141', NURSE);
        expect(world()).toMatchObject({ pathsStatus: 'ready', pathsLevel: fieldLevel('29'), pathsFrom: '29-1141' });
        expect(world().pathsSelection!.shown).toHaveLength(5);
        expect(level()).toEqual(fieldLevel('29'));
        expect(world().focusRequestId).toBe(before + 1);
    });

    it('does not fly when already at that level', () => {
        world().focusContinent('29');
        const before = world().focusRequestId;
        ready();
        expect(world().focusRequestId).toBe(before);
        expect(world().pathsLevel).toEqual(fieldLevel('29'));
    });

    it('ignores a late answer for an old origin', () => {
        world().enterPaths('29-1141');
        world().enterPaths('13-2011');
        world().setPathsData('29-1141', NURSE);
        expect(world()).toMatchObject({ pathsStatus: 'loading', pathsData: null, pathsSelection: null });
        expect(level()).toEqual(WORLD_LEVEL);
    });

    it('says empty without moving the map, and error when the load fails', () => {
        world().enterPaths('29-1141');
        world().setPathsData('29-1141', null);
        expect(world().pathsStatus).toBe('empty');
        world().setPathsData('29-1141', { ...NURSE, links: [] });
        expect(world().pathsStatus).toBe('empty');
        world().setPathsData('29-1141', null, true);
        expect(world().pathsStatus).toBe('error');
        expect(level()).toEqual(WORLD_LEVEL);
    });

    it('the real loader brings Registered Nurses’ links', async () => {
        loader.mode = 'real';
        world().enterPaths('29-1141');
        await vi.waitFor(() => expect(world().pathsStatus).toBe('ready'));
        expect(world().pathsData!.soc).toBe('29-1141');
        expect(world().pathsSelection!.shown).toHaveLength(5);
        expect(Object.keys(world().pathsData!.links[0]).sort()).toEqual(['direction', 'index', 'jobZone', 'to', 'tier'].sort());
    });

    it('a failed load sets error, and Try again reloads', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        loader.mode = 'fail';
        world().enterPaths('29-1141');
        await vi.waitFor(() => expect(world().pathsStatus).toBe('error'));
        loader.mode = 'real';
        world().retryPaths();
        expect(world().pathsStatus).toBe('loading');
        await vi.waitFor(() => expect(world().pathsStatus).toBe('ready'));
        log.mockRestore();
    });
});

describe('filters and walking', () => {
    it('a filter change re-selects and closes the card', () => {
        ready();
        world().setPathsCard({ key: 'soc:29-1171', soc: '29-1171', x: 1, y: 2, pinned: true });
        world().setPathsFilter('up', false);
        expect(world().pathsCard).toBeNull();
        expect(world().pathsSelection!.shown).toHaveLength(0);
        world().setPathsShowAll(true);
        expect(world().pathsShowAll).toBe(true);
    });

    it('before the data is in, a filter change only updates the value', () => {
        world().enterPaths('29-1141');
        world().setPathsFilter('down', false);
        world().setPathsShowAll(true);
        expect(world()).toMatchObject({ pathsFilters: { up: true, same: true, down: false }, pathsShowAll: true, pathsSelection: null });
    });

    it('hop pushes the trail and keeps filters and the first level; back pops', () => {
        world().focusContinent('13');
        ready();
        world().setPathsFilter('down', false);
        world().hopPaths('29-1171', 'soc:29-1171');
        expect(world()).toMatchObject({
            pathsFrom: '29-1171', pathsStatus: 'loading', pathsData: null, pathsSelection: null,
            pathsFilters: { up: true, same: true, down: false }, pathsPrevLevel: fieldLevel('13'),
        });
        expect(world().pathsTrail.map((t) => t.soc)).toEqual(['29-1141', '29-1171']);
        world().hopPaths('29-1171', 'soc:29-1171');
        expect(world().pathsTrail).toHaveLength(2);
        world().backPaths();
        expect(world()).toMatchObject({ pathsFrom: '29-1141', pathsStatus: 'loading', pathsPrevLevel: fieldLevel('13') });
        world().backPaths();
        expect(world().pathsTrail).toEqual([{ soc: '29-1141', key: null }]);
    });

    it('the trail keeps the last 20', () => {
        ready();
        for (let i = 0; i < 25; i++) world().hopPaths(`29-${1000 + i}`, `soc:29-${1000 + i}`);
        expect(world().pathsTrail).toHaveLength(20);
        expect(world().pathsTrail[19].soc).toBe('29-1024');
        expect(world().pathsTrail[0].soc).toBe('29-1005');
    });
});

describe('leaving', () => {
    it('Exit resets everything and flies back', () => {
        world().focusFamily(3);
        ready();
        expect(level()).toEqual(fieldLevel('29'));
        world().exitPaths();
        expectOff();
        expect(level()).toEqual(familyLevel(3));
    });

    it('can stay put', () => {
        ready();
        world().exitPaths({ restoreLevel: false });
        expectOff();
        expect(level()).toEqual(fieldLevel('29'));
    });

    const endings: [string, () => void][] = [
        ['focusContinent of another field', () => world().focusContinent('13')],
        ['goUp', () => world().goUp()],
        ['resetLevel', () => world().resetLevel()],
        ['the Kelley filter', () => world().setKelleyOnly(true)],
        ['a school', () => world().setSchool({ id: 'x', name: 'X', socs: new Set<string>() })],
        ['opening Career Paths', () => world().openCareerPaths()],
        ['the state map', () => useStore.setState({ mapView: 'map' })],
        ['the dashboard route', () => useStore.setState({ route: 'dashboard' })],
        ['a Kelley panel opened from outside', () => useStore.getState().setSelectedJob(useStore.getState().jobs[0])],
        ['an occupation panel', () => useWorldStore.setState({ selectedOccupationSoc: '11-1011' })],
    ];
    it.each(endings)('%s ends it and stays where the user went', (_name, act) => {
        world().focusContinent('15');
        ready();
        act();
        const after = level();
        expectOff();
        expect(after).not.toEqual(fieldLevel('15'));
    });

    it('a level change while loading ends it', () => {
        world().enterPaths('29-1141');
        world().focusContinent('13');
        expectOff();
        expect(level()).toEqual(fieldLevel('13'));
    });
});

it('never calls fetch, so never Claude', () => {
    ready();
    world().setPathsFilter('up', false);
    world().setPathsShowAll(true);
    world().hopPaths('29-1171', 'soc:29-1171');
    world().setPathsData('29-1171', data('29-1171'));
    world().backPaths();
    world().setPathsData('29-1141', NURSE);
    world().exitPaths();
    expect(fetchSpy).not.toHaveBeenCalled();
});
