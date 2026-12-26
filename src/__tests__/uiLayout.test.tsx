// @vitest-environment jsdom
/**
 * UI layout fixes (Step 3 of 3): phone chrome on a short screen, one header in
 * every view, and a role panel that pins only its title row and buttons.
 * The pixel results are checked in headless Chrome (see the PR); these tests
 * hold the rules that make them hold.
 */

import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { BlsRoleScore } from '../utils/blsScores';
import type { OccupationEntry } from '../utils/occupationIndex';
import type React from 'react';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let narrow = false;
let short = false;

beforeAll(() => {
    window.matchMedia = ((query: string) => ({
        matches: query.includes('max-height: 480px') ? short : query.includes('max-width: 767px') ? narrow : false,
        media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
    narrow = false;
    short = false;
});

// The header reads the stores, which a server render ignores: mount it for real.
let mounted: { root: Root; box: HTMLDivElement } | null = null;
const mount = async (el: React.ReactElement) => {
    const box = document.createElement('div');
    document.body.appendChild(box);
    const root = createRoot(box);
    await act(async () => { root.render(el); });
    mounted = { root, box };
    return box;
};
afterEach(async () => {
    if (mounted) {
        const m = mounted;
        mounted = null;
        await act(async () => { m.root.unmount(); });
        m.box.remove();
    }
    useStore.setState({ mapView: 'globe', isDefaultView: true });
    useWorldStore.setState({ focusedFamily: null, focusedContinent: null });
});

const read = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('phone chrome', () => {
    it('is a narrow screen or a short one, and the CSS variant is the complement of `tall`', async () => {
        const { useIsCompact } = await import('../hooks/useIsMobile');
        const Probe = () => <i>{String(useIsCompact())}</i>;
        const read1 = () => renderToStaticMarkup(<Probe />);
        expect(read1()).toBe('<i>false</i>');
        narrow = true;
        expect(read1()).toBe('<i>true</i>');
        narrow = false;
        short = true;
        expect(read1()).toBe('<i>true</i>');
        const css = read('index.css');
        expect(css).toMatch(/@custom-variant tall \(@media \(min-width: 768px\) and \(min-height: 481px\)\)/);
        expect(css).toMatch(/@custom-variant compact \(@media \(max-width: 767px\), \(max-height: 480px\)\)/);
    });

    it('folds the legend into a Key button on a short screen, and keeps the card elsewhere', async () => {
        const { Legend } = await import('../components/Legend');
        const card = parse(renderToStaticMarkup(<Legend />));
        expect(card.querySelector('[data-legend]')).not.toBeNull();
        expect(card.querySelector('[data-testid="legend-toggle"]')).toBeNull();
        // Iteration 2, Step 3: green is Human-Centric, never Safe.
        expect(card.body.textContent).toContain('Human-Centric');
        expect(card.body.textContent).not.toMatch(/\bSafe\b/);

        short = true;
        const folded = parse(renderToStaticMarkup(<Legend />));
        const toggle = folded.querySelector('[data-testid="legend-toggle"]')!;
        expect(toggle.textContent).toBe('Key');
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        expect(toggle.getAttribute('aria-label')).toBe('AI Exposure key');
        // Closed, the card is not on screen, so nothing measures it as an obstacle.
        expect(folded.querySelector('[data-legend]')).toBeNull();
        expect(folded.querySelector('[data-bar-obstacle]')).toBeNull();
    });

    it('keeps the year slider\'s caption on a short screen, as a tooltip and for screen readers', async () => {
        const { YearSlider } = await import('../components/YearSlider');
        const caption = 'Peak height = number of jobs (BLS)'; // B9
        const tall = parse(renderToStaticMarkup(<YearSlider />));
        expect(tall.body.textContent).toContain(caption);
        expect(tall.querySelector('[data-tour="tour-slider"]')!.getAttribute('title')).toBeNull();

        short = true;
        const slim = parse(renderToStaticMarkup(<YearSlider />));
        expect(slim.body.textContent).toContain(caption);
        expect(slim.querySelector('[data-tour="tour-slider"]')!.getAttribute('title')).toBe(caption);
        // Iteration 2: the caption is one line above the card on a desktop, and on phone chrome only for screen readers.
        expect(slim.querySelector('[data-tour="tour-slider"] > p')!.className).toBe('sr-only');
        expect(tall.querySelector('[data-tour="tour-slider"] > p')!.className).not.toContain('sr-only');
    });
});

describe('one header in every view', () => {
    const props = { onOpenSkillsModal: () => {}, onOpenStartupIdeasModal: () => {}, onStartTour: () => {}, onOpenStudentGuide: () => {}, onOpenHealthCheck: () => {}, onShowMethodology: () => {}, onOpenAbout: () => {} };
    const header = async (view: 'globe' | 'map' | 'tasks') => {
        const { Header } = await import('../components/Header');
        useStore.setState({ mapView: view });
        const box = await mount(<Header {...props} />);
        const html = box.innerHTML;
        await act(async () => { mounted!.root.unmount(); });
        mounted = null;
        box.remove();
        return html;
    };

    it('renders the same header whichever view is open (only the highlighted view changes)', async () => {
        const strip = (html: string) => {
            const doc = parse(html);
            const names = [...doc.querySelectorAll('[data-tour="tour-toggle"] button')].map((b) => b.getAttribute('aria-label'));
            // The view switcher is a segmented control (revamp Step 2): its selection is marked by
            // aria-checked and data-selected where the old buttons used aria-pressed.
            doc.querySelectorAll('[data-tour="tour-toggle"] button').forEach((b) => { ['aria-pressed', 'aria-checked', 'data-selected', 'class'].forEach((a) => b.removeAttribute(a)); });
            // React's generated ids (useId, in the kit's menu, combobox and glass) count up per render.
            return { names, html: doc.body.innerHTML.replace(/_r_[0-9a-z]+_/g, 'ID') };
        };
        // The glass bar behind the header is lazy (decorative): one render first, so every header compared has it.
        await import('../components/kit/GlassSurface');
        await header('globe');
        const globe = strip(await header('globe'));
        expect(globe.names).toEqual(['3D', 'Map', 'Tasks']);
        expect(globe.html).toContain('data-tour="tour-toggle"');
        // `toBe` on a bool: a failure must not print the whole header.
        expect(strip(await header('map')).html === globe.html).toBe(true);
        expect(strip(await header('tasks')).html === globe.html).toBe(true);
    });

    it('never wraps its buttons or shifts the title for the sidebar', async () => {
        useStore.setState({ mapView: 'tasks' });
        const { Header } = await import('../components/Header');
        const box = await mount(<Header {...props} />);
        const row = box.querySelector('[data-tour="tour-toggle"]')!.parentElement!;
        expect(row.className).toContain('flex-nowrap');
        expect(row.className).not.toMatch(/flex-wrap/);
        expect(box.querySelector('header h1')!.parentElement!.getAttribute('style')).toBeNull();
    });

    it('puts the Role Selector under the header, not beside it', () => {
        const ui = read('components/UI.tsx');
        expect(ui).toContain("top: 'var(--header-h, 0px)'");
        expect(ui).not.toMatch(/absolute left-0 top-0 bottom-0/);
        expect(read('components/Header.tsx')).toContain("'--header-h'");
    });

    it('puts Reset view in the dock on a desktop, right after Search (iteration 2, audit Section C)', async () => {
        useStore.setState({ mapView: 'globe', isDefaultView: false });
        useWorldStore.setState({ focusedFamily: 1, focusedContinent: null });
        const { Header } = await import('../components/Header');
        const box = await mount(<Header {...props} />);
        const reset = box.querySelector('[aria-label="Reset view"]')!;
        expect(reset).not.toBeNull();
        const search = box.querySelector('[data-tour="tour-search"]')!;
        expect(box.querySelector('[data-tour="tour-toggle"]')!.parentElement!.contains(reset)).toBe(true);
        expect(search.nextElementSibling).toBe(reset);
    });

    it('goes to phone chrome on a short screen: icon dock, one row, Reset beside the field picker', async () => {
        short = true;
        useStore.setState({ mapView: 'globe', isDefaultView: false });
        const { Header } = await import('../components/Header');
        const box = await mount(<Header {...props} />);
        expect(box.querySelector('[data-testid="more-button"]')).not.toBeNull();
        expect(box.querySelector('[data-testid="help-menu-button"]')).toBeNull();
        // The dock is one row of icons; Reset view moved out of it, beside the field picker (WorldBar).
        expect(box.querySelector('[aria-label="Reset view"]')).toBeNull();
        expect(box.querySelector('[data-tour="tour-toggle"]')!.parentElement!.className).toContain('flex-nowrap');
        expect(read('components/WorldBar.tsx')).toMatch(/<ResetViewButton placement="fields"/);
        await act(async () => { mounted!.root.unmount(); });
        mounted = null;
        box.remove();
        const { ResetViewButton } = await import('../components/ResetViewButton');
        const fields = await mount(<ResetViewButton placement="fields" className="glass-control" />);
        expect(fields.querySelector('[aria-label="Reset view"]')).not.toBeNull();
        // Inside a family or field the way back is Back and Esc, as on a phone.
        useWorldStore.setState({ focusedFamily: 1, focusedContinent: null });
        await act(async () => {});
        expect(fields.querySelector('[aria-label="Reset view"]')).toBeNull();
    });
});

describe('the role panel pins only its title row and buttons', () => {
    const FIXTURE: BlsRoleScore = {
        soc: '99-0001',
        title: 'Fixture Occupation',
        tasks: [
            { name: 'Fixture task A', aiCapabilityScore: 0.8, humanCriticalityScore: 0.2, onetCode: '99-0001.00', taskId: 1 },
            { name: 'Fixture task B', aiCapabilityScore: 0.2, humanCriticalityScore: 0.9, onetCode: '99-0001.00', taskId: 2 },
        ],
        automationCostIndex: 0.5,
        humanCriticality: 0.55,
        scoredAt: '2026-01-02T12:00:00.000Z',
        model: 'claude-sonnet-5',
        onetCodes: ['99-0001.00'],
    };
    const occupation = {
        soc: '99-0001', title: 'Fixture Occupation', major: '99-0000', minor: '99-0000', broad: null, oewsRows: [], oewsOGroups: [],
        employment: 1000, annualMedian: 50000, annualMean: 52000, hourlyMedian: null, hourlyMean: null, annualPct10: null, annualPct90: null,
        annualOnly: false, hourlyOnly: false, topcoded: {}, ep: null, onetCode: '99-0001.00', onetTaskSource: '.00', onetSubCodes: [],
        description: null, tasks: [], dedupedTasks: 0, aiStatus: 'fixture', sources: {}, nullReasons: {},
    } as unknown as OccupationEntry;

    const panel = async () => {
        const { JobDetailPanel } = await import('../components/JobDetailPanel');
        const { blsRoleJob } = await import('../utils/blsRoleJob');
        const { roleScaleFor } = await import('../utils/allRoleScale');
        const job = blsRoleJob(occupation, FIXTURE, roleScaleFor(useStore.getState().jobs));
        return parse(renderToStaticMarkup(
            <JobDetailPanel
                job={job}
                occupation={occupation}
                analysisResult={null}
                analysisLoading={false}
                analysisError={null}
                missingApiKey={false}
                onClose={() => {}}
                onSetAnalysisResult={() => {}}
                onSetAnalysisLoading={() => {}}
                onShowMethodology={() => {}}
            />,
        ));
    };

    it('pins the title, its chips and the Roadmap / Scenario / close buttons', async () => {
        const doc = await panel();
        const pinned = doc.querySelector('h2')!.closest('.flex-none')!;
        expect(pinned.textContent).toContain('Fixture Occupation');
        expect(pinned.textContent).toContain('BLS 99-0001');
        expect(pinned.textContent).toContain('Scenario');
        expect(pinned.querySelector('[aria-label="Close panel"]')).not.toBeNull();
    });

    it('scrolls pay, the data badges, the four tiles, the note and the paths buttons with the content', async () => {
        const doc = await panel();
        const pinned = doc.querySelector('h2')!.closest('.flex-none')!;
        const scroller = doc.querySelector('[data-testid="risk-tile"]')!.closest('.overflow-y-auto')!;
        const inScroll = [
            '[aria-label="Data sources for this role"]',
            '[data-testid="risk-tile"]',
            '[data-testid="human-value"]',
            '[data-testid="resilience-label"]',
            '[data-testid="rank-scope"]',
        ];
        for (const sel of inScroll) {
            expect(pinned.querySelector(sel), `${sel} is not pinned`).toBeNull();
            expect(scroller.querySelector(sel), `${sel} scrolls`).not.toBeNull();
        }
        expect(pinned.textContent).not.toContain('Tap any badge');
        expect(scroller.textContent).toContain('Tap any badge for a simple explanation.');
        expect(scroller.textContent).toContain('rated separately');
        // The two paths buttons lead the scrolling part, not the pinned row.
        expect(pinned.textContent).not.toMatch(/Career paths|Show paths on map/i);
        expect(scroller.textContent).toMatch(/Career paths/i);
        // One scroll area for all of it: the main content is not a second one.
        expect(scroller.querySelectorAll('.overflow-y-auto')).toHaveLength(0);
        expect(pinned.contains(scroller)).toBe(false);
    });

    it('uses the room of a short screen', () => {
        const panelSrc = read('components/JobDetailPanel.tsx');
        expect(panelSrc).toContain('[@media(max-height:480px)]:!max-h-[calc(100vh-var(--safe-top)-var(--safe-bottom)-1rem)]');
        expect(panelSrc).toContain('[@media(max-height:480px)]:![--pad:0.5rem]');
    });
});
