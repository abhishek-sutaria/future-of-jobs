// @vitest-environment jsdom
/**
 * Paths mode's controls, rendered for real: the panel button, "See on map",
 * the paths bar, the card, Esc and leaving. No test may reach /api/claude.
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { JobDetailPanel } from '../components/JobDetailPanel';
import { OccupationPanel } from '../components/OccupationPanel';
import CareerPathsView from '../components/careerPaths/CareerPathsView';
import { PathsBarHost, PathsCardHost } from '../components/mapPaths/PathsHosts';
import { CARD_LINGER_MS } from '../components/mapPaths/PathsUi';
import { WorldBar } from '../components/WorldBar';
import { pathsScreen } from '../components/world/pathsScreen';
import { useOccupationRole } from '../hooks/useOccupationRole';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { CAREER_PATHS_NO_LINKS, payChangeFor } from '../utils/careerPaths';
import { payChangeExact } from '../utils/careerPathsView';
import { PATHS_TEXT, type PathsData, type PathsLink } from '../utils/mapPaths';
import { getRoleEntries } from '../utils/roles';
import { fieldLevel, WORLD_LEVEL } from '../utils/worldLevel';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;
let fetchSpy: ReturnType<typeof vi.fn>;
let phone = false;
/** A phone on its side: `max-height: 480px`. */
let short = false;
const initialWorld = useWorldStore.getState();

const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T & HTMLElement>(sel);
const testid = (id: string) => q(`[data-testid="${id}"]`);
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
async function until(cond: () => unknown, what: string) {
    for (let i = 0; i < 300; i++) {
        if (cond()) return;
        await tick();
    }
    throw new Error(`timed out waiting for ${what}`);
}
const click = (el: Element | null) => {
    if (!el) throw new Error('nothing to click');
    return act(async () => { (el as HTMLElement).click(); });
};
const render = (node: React.ReactNode) => act(async () => root.render(node));
const world = () => useWorldStore.getState();
const level = () => ({ focusedFamily: world().focusedFamily, focusedContinent: world().focusedContinent });

beforeAll(() => {
    window.matchMedia = ((query: string) => ({
        matches: query.includes('prefers-reduced-motion') ? true
            : query.includes('max-height: 480px') ? short
                : query.includes('max-width: 767px') || query.includes('pointer: coarse') ? phone : false,
        media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
    phone = false;
    short = false;
    fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    useWorldStore.setState(initialWorld, true);
    useStore.setState({ selectedJob: null, mapView: 'globe', route: 'map' });
    pathsScreen.hoverOut = false;
    pathsScreen.opener = null;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
    const urls = fetchSpy.mock.calls.map((c) => String(c[0]));
    vi.unstubAllGlobals();
    expect(urls.filter((u) => u.includes('/api/claude'))).toEqual([]);
});

const link = (to: string, direction: PathsLink['direction'], index: number): PathsLink => ({
    to, tier: 'Primary-Short', index, jobZone: direction === 'up' ? 5 : direction === 'down' ? 3 : direction === 'same' ? 4 : null, direction,
});
/** Seven links from Registered Nurses: the first five are up, up, down, same, none. */
const NURSE: PathsData = {
    soc: '29-1141',
    jobZone: 4,
    links: [
        link('29-1171', 'up', 1), link('29-1151', 'up', 2), link('29-2061', 'down', 3), link('29-1126', 'same', 4),
        link('29-1122', null, 5), link('29-1071', 'up', 6), link('29-2043', 'down', 7),
    ],
};

/** Paths mode with fixture data in, without waiting on the real loader. */
async function ready(data: PathsData = NURSE) {
    await act(async () => {
        useWorldStore.setState({
            pathsFrom: data.soc, pathsTrail: [{ soc: data.soc, key: null }], pathsStatus: 'loading', pathsPrevLevel: WORLD_LEVEL,
        });
        world().setPathsData(data.soc, data);
    });
}

async function showBar(data?: PathsData) {
    await ready(data);
    await render(<PathsBarHost />);
    await until(() => testid('paths-chips'), 'the paths bar');
}

const chips = () => ['up', 'same', 'down'].map((g) => testid(`paths-chip-${g}`)!.textContent);
const notes = () => testid('paths-notes')!.textContent;

describe('“Show paths on map” on the role panel', () => {
    const panelProps = {
        analysisResult: null, analysisLoading: false, analysisError: null, missingApiKey: false,
        onClose: () => {}, onSetAnalysisResult: () => {}, onSetAnalysisLoading: () => {}, onShowMethodology: () => {},
    };

    it('is on a scored BLS role, closes the panel and starts Paths mode', async () => {
        const Panel = () => {
            const soc = useWorldStore((s) => s.selectedOccupationSoc);
            const { occupation, job } = useOccupationRole(soc);
            return job ? <JobDetailPanel {...panelProps} job={job} occupation={occupation} /> : null;
        };
        world().openOccupation('29-1141');
        await render(<Panel />);
        await until(() => testid('panel-paths-on-map'), 'the role panel');
        expect(testid('panel-paths-on-map')!.textContent).toBe(PATHS_TEXT.button);
        await click(testid('panel-paths-on-map'));
        expect(world()).toMatchObject({ selectedOccupationSoc: null, pathsFrom: '29-1141' });
        expect(world().pathsTrail).toEqual([{ soc: '29-1141', key: 'soc:29-1141' }]);
        expect(testid('panel-paths-on-map')).toBeNull();
    });

    it('is on a Kelley role, and passes its title’s key', async () => {
        const job = useStore.getState().jobs[0];
        const entry = getRoleEntries(useStore.getState().jobs).find((e) => e.key === job.id)!;
        const Panel = () => {
            const selected = useStore((s) => s.selectedJob);
            return selected ? <JobDetailPanel {...panelProps} job={selected} occupation={null} /> : null;
        };
        useStore.getState().setSelectedJob(job);
        await render(<Panel />);
        await click(testid('panel-paths-on-map'));
        expect(useStore.getState().selectedJob).toBeNull();
        expect(world()).toMatchObject({ pathsFrom: entry.soc });
        expect(world().pathsTrail).toEqual([{ soc: entry.soc, key: job.id }]);
    });

    it('is never on the numbers-only panel', async () => {
        const soc = [...CAREER_PATHS_NO_LINKS][0];
        await render(<OccupationPanel soc={soc} onClose={() => {}} />);
        await until(() => testid('panel-career-paths'), 'the occupation panel');
        expect(testid('panel-paths-on-map')).toBeNull();
    });
});

describe('“See on map” in Career Paths', () => {
    async function openView(soc: string) {
        await act(async () => useWorldStore.getState().openCareerPaths(soc));
        await render(<CareerPathsView layoutWidth={1376} />);
        await until(() => testid('career-count') || testid('career-no-links'), 'the related jobs');
    }

    it('shows for a job with links, closes the view and enters Paths mode on the centre', async () => {
        await openView('13-2011');
        expect(testid('career-see-on-map')!.textContent).toBe(PATHS_TEXT.seeOnMap);
        await click(testid('career-see-on-map'));
        expect(world()).toMatchObject({ careerPathsOpen: false, pathsFrom: '13-2011' });
        expect(['loading', 'ready']).toContain(world().pathsStatus);
    });

    it('is left out for a job with no links', async () => {
        await openView([...CAREER_PATHS_NO_LINKS][0]);
        expect(testid('career-open-details')).not.toBeNull();
        expect(testid('career-see-on-map')).toBeNull();
    });

    it.each([
        ['the state map', { mapView: 'map' as const }],
        ['the tasks view', { mapView: 'tasks' as const }],
        ['the dashboard', { route: 'dashboard' as const }],
    ])('from %s ends on the 3D map with Paths mode on', async (_, from) => {
        useStore.setState(from);
        await openView('29-1141');
        await click(testid('career-see-on-map'));
        expect(useStore.getState()).toMatchObject({ mapView: 'globe', route: 'map' });
        expect(world().pathsFrom).toBe('29-1141');
        expect(['loading', 'ready']).toContain(world().pathsStatus);
        // The data arrives and Paths mode is still on.
        await until(() => world().pathsStatus === 'ready', 'the links');
        expect(world().pathsSelection!.shown).toHaveLength(5);
    });
});

describe('the paths bar', () => {
    it('counts each step for the top 5 and for all, and keeps the count when a chip is off', async () => {
        const spy = vi.fn(world().setPathsFilter);
        useWorldStore.setState({ setPathsFilter: spy });
        await showBar();
        expect(testid('paths-title')!.textContent).toBe(PATHS_TEXT.barTitle('Registered Nurses'));
        expect(chips()).toEqual(['Step up (2)', 'Same level (1)', 'Step down (1)']);
        expect(testid('paths-show-all')!.textContent).toBe('Show all (7)');
        await click(testid('paths-show-all'));
        expect(world().pathsShowAll).toBe(true);
        expect(testid('paths-show-all')!.textContent).toBe(PATHS_TEXT.topFive);
        expect(chips()).toEqual(['Step up (3)', 'Same level (1)', 'Step down (2)']);

        await click(testid('paths-chip-up'));
        expect(spy).toHaveBeenCalledWith('up', false);
        expect(testid('paths-chip-up')!.getAttribute('aria-pressed')).toBe('false');
        expect(chips()).toEqual(['Step up (3)', 'Same level (1)', 'Step down (2)']);
        expect(q('[aria-live="polite"]')!.textContent).toBe('Paths from Registered Nurses: 3 similar jobs shown.');
    });

    it('disables a step with no job', async () => {
        await showBar({ ...NURSE, links: [link('29-1171', 'up', 1)] });
        expect((testid('paths-chip-down') as HTMLButtonElement).disabled).toBe(true);
        expect((testid('paths-chip-up') as HTMLButtonElement).disabled).toBe(false);
    });

    it('hides the Show all button at five links or fewer, and Back at the first job', async () => {
        await showBar({ ...NURSE, links: NURSE.links.slice(0, 5) });
        expect(testid('paths-show-all')).toBeNull();
        expect(testid('paths-back')).toBeNull();
        await act(async () => useWorldStore.setState({ pathsTrail: [{ soc: '29-1171', key: null }, { soc: '29-1141', key: null }] }));
        expect(testid('paths-back')).not.toBeNull();
    });

    it('Exit flies back to the level from before', async () => {
        await showBar();
        await act(async () => useWorldStore.setState({ pathsPrevLevel: fieldLevel('13') }));
        const exit = testid('paths-exit')!;
        expect(exit.getAttribute('aria-label')).toBe('Exit paths');
        await click(exit);
        expect(world().pathsFrom).toBeNull();
        expect(level()).toEqual(fieldLevel('13'));
    });

    it('notes jobs not on the map only when there are some', async () => {
        await showBar();
        expect(notes()).not.toContain('not on the map');
        await act(async () => world().setPathsData('29-1141', { ...NURSE, links: [...NURSE.links.slice(0, 4), link('99-9999', 'up', 5)] }));
        expect(notes()).toContain(PATHS_TEXT.notOnMap(1));
    });

    it('explains gray lines only when there are some', async () => {
        await showBar();
        expect(notes()).toContain(PATHS_TEXT.meaning);
        expect(notes()).toContain(PATHS_TEXT.noLevelNote);
        await act(async () => world().setPathsData('29-1141', { ...NURSE, links: NURSE.links.slice(0, 4) }));
        expect(notes()).not.toContain(PATHS_TEXT.noLevelNote);
    });

    it('for a job with a mixed Job Zone: no chips, the origin note, and Show all still there', async () => {
        await ready({ soc: '29-1141', jobZone: null, links: NURSE.links.map((l) => ({ ...l, direction: null })) });
        await render(<PathsBarHost />);
        await until(() => testid('paths-show-all'), 'the paths bar');
        expect(testid('paths-chip-up')).toBeNull();
        expect(notes()).toContain(PATHS_TEXT.originNoLevel);
        expect(notes()).not.toContain(PATHS_TEXT.noLevelNote);
    });

    it('says when loading, failed or empty', async () => {
        await act(async () => useWorldStore.setState({ pathsFrom: '29-1141', pathsTrail: [{ soc: '29-1141', key: null }], pathsStatus: 'loading' }));
        await render(<PathsBarHost />);
        await until(() => testid('paths-bar'), 'the paths bar');
        expect(testid('paths-bar')!.textContent).toContain(PATHS_TEXT.loading);
        const retry = vi.fn();
        await act(async () => useWorldStore.setState({ pathsStatus: 'error', retryPaths: retry }));
        expect(testid('paths-bar')!.textContent).toContain(PATHS_TEXT.failed);
        await act(async () => useWorldStore.setState({ pathsStatus: 'empty' }));
        expect(testid('paths-bar')!.textContent).toContain(PATHS_TEXT.noLinks);
        await act(async () => useWorldStore.setState({ pathsStatus: 'error' }));
        await click([...testid('paths-bar')!.querySelectorAll('button')].find((b) => b.textContent === PATHS_TEXT.retry)!);
        expect(retry).toHaveBeenCalled();
    });
});

/** Paths mode on Accountants and Auditors (real data), its card pinned on Financial Managers. */
async function openCard(pinned = true) {
    await act(async () => world().enterPaths('13-2011'));
    await until(() => world().pathsStatus === 'ready', 'the links');
    await act(async () => world().setPathsShowAll(true));
    await render(<PathsCardHost />);
    await act(async () => { await import('../components/mapPaths/PathsUi'); });
    const target = world().pathsSelection!.shown.find((t) => t.soc === '11-3031')!;
    await act(async () => world().setPathsCard({ key: target.key, soc: target.soc, x: 100, y: 100, pinned }));
    await until(() => testid('paths-card'), 'the card');
    return target;
}

describe('the card', () => {
    it('shows the job, the step with both Job Zones, the pay change and AI Exposure', async () => {
        await openCard();
        expect(testid('paths-card-title')!.textContent).toBe('Financial Manager'); // the Kelley title on that peak
        expect(testid('paths-card-step')!.textContent).toBe(
            'Same level: Job Zone 4 (Considerable Preparation Needed) → Job Zone 4 (Considerable Preparation Needed)',
        );
        const pay = payChangeFor('13-2011', '11-3031');
        const exact = payChangeExact(pay!.kind === 'change' ? pay!.difference : 0);
        expect(exact).toBe('+$82,890');
        expect(testid('paths-card-pay')!.textContent).toBe(`Pay: ${exact} a year (median, BLS May 2025)`);
        expect(testid('paths-card-pay')!.title).toContain('for Accountant & Auditor:'); // the origin's Kelley title
        expect(testid('paths-card-ai')!.textContent).toMatch(/^AI Exposure \d{1,3}%$/);
    });

    const button = (text: string) => [...testid('paths-card')!.querySelectorAll('button')].find((b) => b.textContent === text)!;

    it('“Paths from here” hops to the job', async () => {
        const hop = vi.fn();
        useWorldStore.setState({ hopPaths: hop });
        const target = await openCard();
        await click(button('Paths from here'));
        expect(hop).toHaveBeenCalledWith('11-3031', target.key);
    });

    it('“Open job” leaves Paths mode without flying back, then opens the role', async () => {
        const exit = vi.fn();
        const open = vi.fn();
        useWorldStore.setState({ exitPaths: exit, openRole: open });
        const target = await openCard();
        await click(button(PATHS_TEXT.openJob));
        expect(exit).toHaveBeenCalledWith({ restoreLevel: false });
        expect(open).toHaveBeenCalledWith(getRoleEntries(useStore.getState().jobs).find((e) => e.key === target.key));
        expect(exit.mock.invocationCallOrder[0]).toBeLessThan(open.mock.invocationCallOrder[0]);
    });

    it('closes with ✕, and gives focus back to the label that opened it', async () => {
        const label = document.createElement('button');
        document.body.appendChild(label);
        pathsScreen.opener = label;
        await openCard();
        expect(document.activeElement).toBe(button('Paths from here'));
        await click(q('[data-testid="paths-card"] [aria-label="Close"]'));
        expect(world().pathsCard).toBeNull();
        expect(testid('paths-card')).toBeNull();
        expect(document.activeElement).toBe(label);
    });

    it('is a bottom sheet on a phone, and ignores the click of the tap that opened it', async () => {
        phone = true;
        const hop = vi.fn();
        useWorldStore.setState({ hopPaths: hop });
        await openCard();
        expect(testid('paths-card')!.className).toContain('bottom-0');
        const from = button('Paths from here');
        const tapClick = () => act(async () => { from.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); });
        await tapClick();
        expect(hop).not.toHaveBeenCalled();
        await act(async () => { from.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); });
        await tapClick();
        expect(hop).toHaveBeenCalledTimes(1);
    });

    it('lingers a moment when the pointer leaves a hovered target, and closes at once otherwise', async () => {
        const target = await openCard(false);
        await act(async () => {
            pathsScreen.hoverOut = true;
            world().setPathsCard(null);
        });
        expect(testid('paths-card')).not.toBeNull();
        await act(async () => { await new Promise((r) => setTimeout(r, CARD_LINGER_MS + 30)); });
        expect(testid('paths-card')).toBeNull();

        await act(async () => world().setPathsCard({ key: target.key, soc: target.soc, x: 10, y: 10, pinned: false }));
        await act(async () => world().setPathsCard(null));
        expect(testid('paths-card')).toBeNull();
    });
});

describe('on a short screen (a phone on its side)', () => {
    const esc = () => act(async () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
    const sheet = () => testid('paths-notes-sheet');

    async function showShortBar() {
        short = true;
        await render(<><WorldBar /><PathsCardHost /></>);
        await ready();
        await until(() => testid('paths-chips'), 'the paths bar');
    }

    it('puts the notes behind an “i” button, in a bottom sheet', async () => {
        await showShortBar();
        expect(testid('paths-notes')).toBeNull();
        expect(sheet()).toBeNull();
        await click(testid('paths-info'));
        expect(sheet()!.textContent).toContain(PATHS_TEXT.meaning);
        expect(sheet()!.textContent).toContain(PATHS_TEXT.noLevelNote);
        expect(sheet()!.className).toContain('bottom-0');
        await click(sheet()!.querySelector('[aria-label="Close"]'));
        expect(sheet()).toBeNull();
        expect(world().pathsFrom).toBe('29-1141');
    });

    it('has no “i” button on any other screen', async () => {
        await showBar();
        expect(testid('paths-info')).toBeNull();
        expect(notes()).toContain(PATHS_TEXT.meaning);
    });

    it('Esc closes the notes first, then exits', async () => {
        await showShortBar();
        await click(testid('paths-info'));
        await esc();
        expect(sheet()).toBeNull();
        expect(world().pathsFrom).toBe('29-1141');
        await esc();
        expect(world().pathsFrom).toBeNull();
    });

    it('shows one sheet at a time: the card is a bottom sheet and takes the notes’ place', async () => {
        await showShortBar();
        await click(testid('paths-info'));
        await act(async () => world().setPathsCard({ key: 'soc:29-1171', soc: '29-1171', x: 1, y: 1, pinned: true }));
        await until(() => testid('paths-card'), 'the card');
        expect(sheet()).toBeNull();
        expect(testid('paths-card')!.className).toContain('bottom-0');
        expect(testid('paths-card')!.querySelectorAll('[aria-label="Close"]')).toHaveLength(1);
        await click(testid('paths-info'));
        expect(world().pathsCard).toBeNull();
        expect(sheet()).not.toBeNull();
    });
});

describe('leaving', () => {
    const esc = () => act(async () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });

    it('Esc closes the card first, then exits, and nothing underneath sees it', async () => {
        const below = vi.fn();
        await render(<WorldBar />);
        document.addEventListener('keydown', below);
        window.addEventListener('keydown', below);
        await showBarInWorldBar();
        await act(async () => world().setPathsCard({ key: 'soc:29-1171', soc: '29-1171', x: 1, y: 1, pinned: true }));
        await esc();
        expect(world().pathsCard).toBeNull();
        expect(world().pathsFrom).toBe('29-1141');
        await esc();
        expect(world().pathsFrom).toBeNull();
        expect(below).not.toHaveBeenCalled();
        document.removeEventListener('keydown', below);
        window.removeEventListener('keydown', below);
    });

    async function showBarInWorldBar() {
        await ready();
        await until(() => testid('paths-bar'), 'the paths bar');
    }

    it('a level change ends Paths mode, and the bar goes back to the picker', async () => {
        await render(<WorldBar />);
        expect(q('[data-field-picker]')).not.toBeNull();
        await showBarInWorldBar();
        expect(q('[data-field-picker]')).toBeNull();
        await act(async () => world().focusContinent('13'));
        expect(world().pathsFrom).toBeNull();
        expect(testid('paths-bar')).toBeNull();
        expect(q('[data-field-picker]')).not.toBeNull();
        expect(level()).toEqual(fieldLevel('13'));
    });
});
