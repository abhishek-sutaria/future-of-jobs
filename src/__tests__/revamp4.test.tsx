// @vitest-environment jsdom
/**
 * Revamp Step 4: the new looks show the same things in the same order.
 *
 *   - Career Paths, for a Kelley job, a scored BLS job and one of the 47 with
 *     no O*NET links, on a desktop and on a phone: the same groups, cards and
 *     order as the stored links, each card in a kit Animated List item, the
 *     centre card's three figures in kit Stat tiles; the trail (kit
 *     Breadcrumb) walks and steps back; Esc with the list open keeps the text;
 *     no Claude call.
 *   - Tasks view: the kit Data Table lists the same roles, in the same order,
 *     with the same AI-capable % as orderRolesByRisk.
 *   - Saved page: the same five sections in the kit Tabs, the same columns and
 *     row order in the kit Data Tables, the account section as it was.
 *   - Roadmap: every phase is on the page, stacked, none hidden.
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import CareerPathsView from '../components/careerPaths/CareerPathsView';
import { TaskSplitView } from '../components/TaskSplitView';
import { DashboardPage } from '../components/dashboard/DashboardPage';
import { RoadmapReport } from '../components/reports/RoadmapReport';
import { useWorldStore } from '../worldStore';
import { useStore } from '../store';
import { useUserStore } from '../userStore';
import { getCareerPaths, CAREER_PATHS_NO_LINKS } from '../utils/careerPaths';
import { roleScaleFor } from '../utils/allRoleScale';
import { getRoleEntries } from '../utils/roles';
import { DEFAULT_SHOWN, groupOf, NO_RELATED_TEXT, titleOf, visibleCards, type CareerGroupId } from '../utils/careerPathsView';
import { useScoredRolesInScope } from '../hooks/useScoredRoles';
import { orderRolesByRisk, publishedRisk } from '../utils/taskSplitMath';
import { percentOf } from '../utils/scoreRounding';
import type { Job } from '../types';
import type { RoadmapResult } from '../utils/analysis';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DESKTOP = 1376;
const PHONE = 358;
let root: Root;
let container: HTMLDivElement;
let fetchSpy: ReturnType<typeof vi.fn>;

const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T & HTMLElement>(sel);
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
async function until(cond: () => unknown, what: string, tries = 400) {
    for (let i = 0; i < tries; i++) {
        if (cond()) return;
        await tick();
    }
    throw new Error(`timed out waiting for ${what}`);
}
const click = (el: Element) => act(async () => { (el as HTMLElement).click(); });
const loaded = () => until(() => q('[data-testid="career-count"]') || q('[data-testid="career-no-links"]'), 'the related jobs');
const centreSoc = () => q('[data-testid="career-centre"]')?.getAttribute('data-soc');
const noClaude = () => expect(fetchSpy.mock.calls.filter(([u]) => String(u).includes('/api/claude'))).toEqual([]);

beforeAll(() => {
    window.matchMedia = ((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
    fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    useWorldStore.setState({ careerPathsOpen: false, careerTrail: [], careerRoleKey: null, selectedOccupationSoc: null });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

// ---------------------------------------------------------------- Career Paths

async function openOn(soc: string, width: number) {
    useWorldStore.setState({ careerPathsOpen: true, careerTrail: [soc], careerRoleKey: null });
    await act(async () => root.render(<CareerPathsView layoutWidth={width} />));
    await loaded();
}

/** The cards on screen against the stored links: same groups, same order, each in a kit list item. */
async function expectSameCards(soc: string, layout: 'desktop' | 'stacked') {
    const cp = (await getCareerPaths(soc))!;
    const scale = roleScaleFor(useStore.getState().jobs);
    const want = visibleCards(cp, DEFAULT_SHOWN, scale);
    expect(q('[data-career-paths]')!.dataset.layout).toBe(layout);
    const order: CareerGroupId[] = layout === 'desktop' ? ['down', 'same', 'up', 'none'] : ['up', 'same', 'down', 'none'];
    expect(qa('[data-career-list]').map((l) => l.dataset.careerList)).toEqual(order.filter((g) => want.some((c) => c.group === g)));
    for (const g of order) {
        const cards = qa(`[data-career-list="${g}"] [data-career-card]`);
        const exp = want.filter((c) => c.group === g);
        expect(cards.map((c) => c.dataset.careerCard), `${soc} ${g}`).toEqual(exp.map((c) => c.soc));
        // Same card: label, pay chip and AI text as utils/careerPathsView builds them.
        cards.forEach((el, i) => {
            expect(el.getAttribute('aria-label')).toBe(exp[i].ariaLabel);
            expect(el.querySelector('[data-pay]')!.getAttribute('data-pay')).toBe(exp[i].pay.exact);
            expect(el.querySelector('[data-testid="career-card-title"]')!.textContent).toBe(exp[i].title);
            // Inside the kit Animated List: a list item of a plain list (each card is its own button).
            const item = el.closest('[data-index]')!;
            expect(item.getAttribute('role')).toBe('listitem');
            expect(item.parentElement!.closest('[role="list"]')).not.toBeNull();
        });
        for (const c of exp) expect(groupOf(cp.links.find((l) => l.to === c.soc)!)).toBe(g);
    }
    // The centre card's three figures, in kit Stat tiles, same labels.
    const tiles = qa('[data-testid="career-centre"] dl > div');
    expect(tiles.map((t) => t.querySelector('dt')!.textContent)).toEqual(['Median pay', 'AI Exposure', 'Level']);
}

function kelleySocWithLinks(): string {
    const entries = getRoleEntries(useStore.getState().jobs);
    const e = entries.find((x) => x.kind === 'kelley' && !CAREER_PATHS_NO_LINKS.has(x.soc));
    return e!.soc;
}

describe('Career Paths: same groups, cards and order for three jobs', () => {
    const SCORED_BLS = '29-1141'; // Registered Nurses
    const NO_LINKS = '11-9039'; // Education Administrators, All Other (one of the 47)

    for (const [layout, width] of [['desktop', DESKTOP], ['stacked', PHONE]] as const) {
        it(`a Kelley job and a scored BLS job (${layout})`, async () => {
            const kelley = kelleySocWithLinks();
            expect(getRoleEntries(useStore.getState().jobs).some((e) => e.kind === 'kelley' && e.soc === kelley)).toBe(true);
            await openOn(kelley, width);
            expect(centreSoc()).toBe(kelley);
            await expectSameCards(kelley, layout);
            act(() => root.unmount());
            root = createRoot(container);
            await openOn(SCORED_BLS, width);
            await expectSameCards(SCORED_BLS, layout);
            noClaude();
        });

        it(`a job with no O*NET links says so and lists nothing (${layout})`, async () => {
            expect(CAREER_PATHS_NO_LINKS.has(NO_LINKS)).toBe(true);
            await openOn(NO_LINKS, width);
            expect(q('[data-testid="career-no-links"]')!.textContent).toBe(NO_RELATED_TEXT);
            expect(qa('[data-career-list]')).toEqual([]);
            expect(qa('[data-career-card]')).toEqual([]);
            noClaude();
        });
    }

    it('the trail (kit Breadcrumb) grows with two links followed and steps back', async () => {
        await openOn(SCORED_BLS, DESKTOP);
        const steps = () => qa('[data-testid="career-trail"] li:not([aria-hidden="true"])').map((li) => li.textContent);
        const first = q('[data-career-card]')!.dataset.careerCard!;
        await click(q(`[data-career-card="${first}"]`)!);
        await until(() => centreSoc() === first, 'the first link');
        await loaded();
        const second = q('[data-career-card]')!.dataset.careerCard!;
        await click(q(`[data-career-card="${second}"]`)!);
        await until(() => centreSoc() === second, 'the second link');
        await loaded();
        expect(steps()).toEqual([titleOf(SCORED_BLS), titleOf(first), titleOf(second)]);
        expect(q('[data-testid="career-trail"]')!.tagName).toBe('NAV');
        expect(q('[data-testid="career-trail"] [aria-current="step"]')!.textContent).toBe(titleOf(second));
        await click(qa('[data-testid="career-trail"] li:not([aria-hidden="true"]) button')[0]);
        await until(() => centreSoc() === SCORED_BLS, 'back to the start');
        await loaded();
        expect(useWorldStore.getState().careerTrail).toEqual([SCORED_BLS]);
        await expectSameCards(SCORED_BLS, 'desktop');
        noClaude();
    });

    it('Esc with the search list open closes the list and keeps the typed text (kit Search Field)', async () => {
        useWorldStore.setState({ careerPathsOpen: true, careerTrail: [], careerRoleKey: null });
        await act(async () => root.render(<CareerPathsView layoutWidth={DESKTOP} />));
        const input = q<HTMLInputElement>('[data-career-search]')!;
        await act(async () => {
            input.focus();
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'nurse');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        expect(input.getAttribute('aria-expanded')).toBe('true');
        await act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
        expect(input.getAttribute('aria-expanded')).toBe('false');
        expect(input.value).toBe('nurse');
        expect(useWorldStore.getState().careerPathsOpen).toBe(true);
    });
});

// ---------------------------------------------------------------- Tasks view

describe('Tasks view: the kit Data Table lists the same roles in the same order', () => {
    it('one row per scored role in the field, ordered by orderRolesByRisk, with the same AI-capable %', async () => {
        const seen: { roles: Job[] } = { roles: [] };
        const Probe = () => {
            const { roles } = useScoredRolesInScope();
            React.useEffect(() => {
                seen.roles = orderRolesByRisk(roles);
            }, [roles]);
            return null;
        };
        // The whole map: every field loads, every scored role is listed.
        useWorldStore.setState({ focusedFamily: null, focusedContinent: null });
        await act(async () => root.render(<><Probe /><TaskSplitView /></>));
        await until(() => qa('[data-role-row]').length > 0 && qa('[data-role-row]').length === seen.roles.length, 'the role rows', 4000);
        const expected = seen.roles;
        const rows = qa('[data-role-row]');
        expect(rows.length).toBe(expected.length);
        expect(rows.map((r) => r.getAttribute('data-role-row'))).toEqual(expected.map((j) => j.id));
        rows.forEach((r, i) => {
            const pct = percentOf(publishedRisk(expected[i]));
            expect(r.textContent).toContain(expected[i].title);
            expect(r.textContent).toContain(`${pct}%`);
        });
        expect(q('[data-testid="task-role-table"] [role="grid"]')).not.toBeNull();
    }, 60_000); // it loads all 22 fields
});

// ---------------------------------------------------------------- Saved page

describe('Saved page: same sections, columns and rows', () => {
    const day = (n: number) => new Date(Date.UTC(2026, 11, n, 15)).toISOString();

    beforeEach(() => {
        const jobs = useStore.getState().jobs;
        const [a, b, c] = [jobs[0], jobs[7], jobs[15]];
        useUserStore.setState({
            authStatus: 'anonymous',
            isLoadingActivity: false,
            activity: {
                savedRoles: [
                    { jobId: b.id, jobTitle: b.title, createdAt: day(12) },
                    { jobId: a.id, jobTitle: a.title, createdAt: day(18) },
                    { jobId: 'soc:29-1141', jobTitle: 'Registered Nurses', createdAt: day(16) },
                ],
                recentViews: [
                    { jobId: a.id, jobTitle: a.title, viewCount: 1, lastViewedAt: day(14) },
                    { jobId: c.id, jobTitle: c.title, viewCount: 4, lastViewedAt: day(19) },
                ],
                upskillCompletions: [],
                artifacts: [
                    { id: 'r1', kind: 'scenario', jobId: a.id, jobTitle: a.title, cacheKey: 'k1', payload: { story: 'A day.' }, updatedAt: day(18) },
                    { id: 'r2', kind: 'roadmap', jobId: 'soc:29-1141', jobTitle: 'Registered Nurses', cacheKey: 'k2', payload: { phases: [{ title: 'First phase' }] }, updatedAt: day(13) },
                ],
            },
        });
    });

    it('the five sections in the kit Tabs; Saved roles and Recently viewed in kit Data Tables, same columns and order', async () => {
        const jobs = useStore.getState().jobs;
        await act(async () => root.render(<DashboardPage />));
        expect(qa('[role="tab"]').map((t) => t.textContent)).toEqual(['Saved roles', 'Explored', 'Training', 'Reports', 'Account']);
        expect(q('[role="tab"][aria-selected="true"]')!.textContent).toBe('Saved roles');
        // Saved: newest first (the default sort), same headers as before.
        const headers = () => qa('[role="grid"] [role="columnheader"]').map((h) => h.textContent);
        expect(headers()).toEqual(['Role', 'Cluster', 'AI Exposure', 'Growth', 'Saved', '']);
        expect(qa('[data-activity-row]').map((r) => r.getAttribute('data-activity-row'))).toEqual([jobs[0].id, 'soc:29-1141', jobs[7].id]);
        expect(qa('[data-activity-row] button[aria-label^="Remove "]')).toHaveLength(3);
        expect(q('input[aria-label="Search"]')!.getAttribute('placeholder')).toBe('Search by title…');

        await click(q('[role="tab"][data-dashboard-tab="explored"]')!);
        await until(() => q('[role="tab"][aria-selected="true"]')!.textContent === 'Explored', 'the Explored tab');
        expect(headers()).toEqual(['Role', 'Cluster', 'AI Exposure', 'Growth', 'Last viewed']);
        // Most viewed first (the Explored default), with its "×4".
        expect(qa('[data-activity-row]').map((r) => r.getAttribute('data-activity-row'))).toEqual([jobs[15].id, jobs[0].id]);
        expect(qa('[data-activity-row]')[0].textContent).toContain('×4');
    });

    it('Reports lists every saved report in stored order with its chip and buttons; Account is unchanged', async () => {
        await act(async () => root.render(<DashboardPage />));
        await click(q('[role="tab"][data-dashboard-tab="reports"]')!);
        await until(() => qa('[data-report-row]').length === 2, 'the reports');
        const rows = qa('[data-report-row]');
        expect(rows.map((r) => r.getAttribute('data-report-row'))).toEqual(['r1', 'r2']);
        expect(rows[0].textContent).toContain('Scenario');
        expect(rows[1].textContent).toContain('Roadmap');
        expect(rows.some((r) => /Day in the Life|Career Roadmap/.test(r.textContent ?? ''))).toBe(false);
        expect(rows[1].textContent).toContain('First phase');
        expect(rows.map((r) => [...r.querySelectorAll('button')].map((b) => b.textContent!.includes('Open this role')))).toEqual([[false, true], [false, true]]);

        await click(q('[role="tab"][data-dashboard-tab="account"]')!);
        await until(() => document.body.textContent!.includes('You’re browsing as a guest'), 'the account section');
        expect(qa('[data-report-row]')).toEqual([]);
    });
});

// ---------------------------------------------------------------- Roadmap

describe('Roadmap: every phase is on the page', () => {
    it('stacks all phases, in order, none hidden', async () => {
        const result: RoadmapResult = {
            phases: [1, 2, 3, 4, 5].map((n) => ({ title: `Phase ${n} title`, items: [`Step ${n}a`, `Step ${n}b`] })),
            courses: [],
            resources: [],
            successMetrics: [],
        };
        await act(async () => root.render(<RoadmapReport result={result} />));
        const phases = qa('[data-testid="roadmap-phases"] [data-roadmap-phase]');
        expect(phases.map((p) => p.dataset.roadmapPhase)).toEqual(['0', '1', '2', '3', '4']);
        phases.forEach((p, i) => {
            expect(p.textContent).toContain(`Phase ${i + 1} title`);
            expect(p.textContent).toContain(`Step ${i + 1}b`);
            expect(p.closest('[hidden],[aria-hidden="true"],[inert]')).toBeNull();
        });
        // No carousel controls.
        expect(qa('button')).toEqual([]);
    });
});

