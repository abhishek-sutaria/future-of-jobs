// @vitest-environment jsdom
/**
 * Revamp Step 2: the landing (when it shows and when it is skipped), the
 * lines-only to colour blend reaching full colour after Explore, the Split Flap
 * titles coming from the store's own jobs, Cmd/Ctrl+K opening the job palette
 * (and Cmd/Ctrl+S not), and the header's actions still doing what they did.
 */

import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useStore } from '../store';
import { getRoleEntries } from '../utils/roles';
import { YEAR_MAX, YEAR_MIN } from '../config/constants';
import { INDEX_CONTINENTS } from '../utils/occupationIndex';
import {
    LANDING_TIMELINE, initialLandingPhase, landingFrame, landingStats, landingTitles, useLandingStore,
} from '../components/landing/landingStore';
import { lookUniforms } from '../components/world/sceneLook';
import { UI } from '../config/constants';
import { INTRO_CLOSED_EVENT } from '../utils/installTip';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let reduced = false;
let root: Root | null = null;
let box: HTMLDivElement | null = null;

beforeAll(() => {
    window.matchMedia = ((query: string) => ({
        matches: query.includes('prefers-reduced-motion') ? reduced : false,
        media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
    reduced = false;
    localStorage.clear();
    useLandingStore.setState({ phase: 'intro', auto: false, ready: true, exit: null, pendingRole: null });
});

afterEach(async () => {
    if (root) await act(async () => root!.unmount());
    root = null;
    box?.remove();
    box = null;
});

async function mount(node: React.ReactNode) {
    box = document.createElement('div');
    document.body.appendChild(box);
    root = createRoot(box);
    await act(async () => root!.render(node));
    return box;
}

const key = (k: string, mods: KeyboardEventInit = {}) =>
    act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...mods })); });

describe('when the landing shows', () => {
    it('first visit: the landing, waiting for Explore', () => {
        expect(initialLandingPhase({ seen: false, route: 'map', hash: '' })).toEqual({ phase: 'intro', auto: false });
    });

    it('returning visitor: the landing, dissolving on its own', () => {
        expect(initialLandingPhase({ seen: true, route: 'map', hash: '' })).toEqual({ phase: 'intro', auto: true });
    });

    it('a shared link to another page, or a sign-in return, skips it', () => {
        expect(initialLandingPhase({ seen: false, route: 'dashboard', hash: '' }).phase).toBe('off');
        expect(initialLandingPhase({ seen: false, route: 'map', hash: '#access_token=abc&type=magiclink' }).phase).toBe('off');
        expect(initialLandingPhase({ seen: true, route: 'map', hash: '#error_description=expired' }).phase).toBe('off');
    });

    it('Esc skips it straight to the landscape', async () => {
        const { default: Landing } = await import('../components/landing/Landing');
        await mount(<Landing />);
        expect(document.querySelector('[data-landing]')).not.toBeNull();
        await key('Escape');
        expect(useLandingStore.getState()).toMatchObject({ phase: 'leaving', exit: 'skip' });
    });

    it('reduced motion: a plain fade, no slide, and the scene lands on its end state at once', async () => {
        reduced = true;
        const { default: Landing } = await import('../components/landing/Landing');
        await mount(<Landing />);
        await act(async () => useLandingStore.getState().explore());
        // Iteration 2 dropped the split-flap row: the stats line under the title fades the same way.
        const row = document.querySelector<HTMLElement>('[data-landing-stats]')!;
        expect(row.style.transform === '' || row.style.transform === 'none').toBe(true);
        expect(landingFrame(0, -40, 40, true)).toMatchObject({ camera: 1, look: 1, scanAmt: 0, done: true });
    });

    it('finishing remembers the visit and tells the install tip, as closing the old intro did', () => {
        const heard = vi.fn();
        window.addEventListener(INTRO_CLOSED_EVENT, heard);
        useLandingStore.getState().explore();
        useLandingStore.getState().finish();
        window.removeEventListener(INTRO_CLOSED_EVENT, heard);
        expect(useLandingStore.getState().phase).toBe('off');
        expect(localStorage.getItem(UI.INTRO_STORAGE_KEY)).not.toBeNull();
        expect(heard).toHaveBeenCalledTimes(1);
    });
});

describe('the blend after Explore', () => {
    it('runs from lines only to full colour, and the uniform reads 1 when the move is done', () => {
        lookUniforms.uLook.value = 0;
        const start = landingFrame(0, -40, 40, false);
        expect(start.look).toBe(0);
        expect(start.done).toBe(false);
        let last = 0;
        for (let t = 0; t <= LANDING_TIMELINE.total + 0.05; t += 1 / 60) {
            const f = landingFrame(t, -40, 40, false);
            expect(f.look).toBeGreaterThanOrEqual(last - 1e-9);
            last = f.look;
            lookUniforms.uLook.value = f.look;
        }
        expect(last).toBe(1);
        useLandingStore.getState().explore();
        useLandingStore.getState().finish();
        expect(lookUniforms.uLook.value).toBe(1);
    });
});

describe('the hero', () => {
    it('cycles real job titles, the largest by 2025 employment, from the store', () => {
        const jobs = useStore.getState().jobs;
        const titles = landingTitles(jobs);
        expect(titles.length).toBe(8);
        const expected = getRoleEntries(jobs)
            .filter((r) => r.ep2025 != null && r.title.length <= 22)
            .sort((a, b) => (b.ep2025 ?? 0) - (a.ep2025 ?? 0))
            .slice(0, 8);
        expect(titles.map((t) => t.key)).toEqual(expected.map((r) => r.key));
        for (let i = 1; i < titles.length; i++) expect(titles[i - 1].ep2025!).toBeGreaterThanOrEqual(titles[i].ep2025!);
    });

    it('counts 830 jobs, 22 fields and 2025 to 2035 from the data', () => {
        expect(landingStats()).toEqual({ jobs: 830, fields: INDEX_CONTINENTS.length, from: YEAR_MIN, to: YEAR_MAX });
        expect(INDEX_CONTINENTS.length).toBe(22);
    });
});

describe('Cmd/Ctrl+K', () => {
    it('opens the job palette once the landing is gone, and Cmd/Ctrl+S does not', async () => {
        useLandingStore.setState({ phase: 'off' });
        const { JobCommandPalette } = await import('../components/JobCommandPalette');
        const picked = vi.fn();
        await mount(<JobCommandPalette onSelectRole={picked} />);
        const dialog = () => document.querySelector('[role="dialog"][aria-label="Command palette"]');
        expect(dialog()).toBeNull();
        await key('s', { metaKey: true });
        await key('s', { ctrlKey: true });
        expect(dialog()).toBeNull();
        await key('k', { metaKey: true });
        expect(dialog()).not.toBeNull();
        await key('k', { metaKey: true });
        // It closes through its exit animation.
        await vi.waitFor(() => expect(dialog()).toBeNull(), { timeout: 3000 });
        await key('k', { ctrlKey: true });
        expect(dialog()).not.toBeNull();
    });

    it('stays shut while the landing is up', async () => {
        const { JobCommandPalette } = await import('../components/JobCommandPalette');
        await mount(<JobCommandPalette onSelectRole={() => {}} />);
        await key('k', { metaKey: true });
        expect(document.querySelector('[role="dialog"][aria-label="Command palette"]')).toBeNull();
    });
});

describe('header actions', () => {
    it('Skills, Startup Ideas and the three views still do what they did; the title is plain text (the intro is in Help)', async () => {
        useLandingStore.setState({ phase: 'off' });
        const calls = { skills: 0, ideas: 0, intro: 0 };
        const { Header } = await import('../components/Header');
        useStore.setState({ mapView: 'globe' });
        const el = await mount(
            <Header
                economyData={null}
                loadingEconomy={false}
                onOpenSkillsModal={() => { calls.skills++; }}
                onOpenStartupIdeasModal={() => { calls.ideas++; }}
                onStartTour={() => {}}
                onOpenStudentGuide={() => {}}
                onOpenHealthCheck={() => {}}
                onOpenAbout={() => {}}
                onShowMethodology={() => {}}
                onOpenIntro={() => { calls.intro++; }}
            />,
        );
        const named = (name: string) => [...el.querySelectorAll<HTMLElement>('button, [role="radio"]')].find((b) => b.textContent?.trim().toLowerCase() === name.toLowerCase());
        await act(async () => named('My Skills')!.click());
        await act(async () => named('Startup Ideas')!.click());
        expect(calls).toMatchObject({ skills: 1, ideas: 1 });
        const group = el.querySelector('[data-tour="tour-toggle"]')!;
        expect(group.getAttribute('aria-label')).toBe('View');
        const view = (label: string) => group.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
        await act(async () => view('Map').click());
        expect(useStore.getState().mapView).toBe('map');
        await act(async () => view('Tasks').click());
        expect(useStore.getState().mapView).toBe('tasks');
        await act(async () => view('3D').click());
        expect(useStore.getState().mapView).toBe('globe');
        expect(el.querySelector('h1 button')).toBeNull();
        // Iteration 2: plain white text, one string (no box, no gradient span on "AI").
        expect(el.querySelector('h1')!.textContent).toBe('AI & Future of Work');
        expect(calls.intro).toBe(0);
    });
});
