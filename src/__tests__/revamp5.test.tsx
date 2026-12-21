// @vitest-environment jsdom
/**
 * Revamp Step 5: the last kit components keep today's words and behaviour.
 * - Toasts (beUI Animated Toast Stack): the same messages, a close button on each,
 *   read out by a polite live region.
 * - Guided tour (21st.dev Product Tour): the same steps, text and order; Esc and the
 *   close button ("Close tour", the tour's skip) end it; a step whose target is not on
 *   screen is left out, as before.
 * - Error and no-3D screens (beUI Not Found): the same heading, line and button.
 * - Tasks list: long job names are shown in full, never cut with "…".
 * - Map: no state label is placed under the header.
 */
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { act } from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRoot, type Root } from 'react-dom/client';
import { toast } from '../components/ui/Toast';
import { Toaster } from '../components/kit/AnimatedToastStack';
import { toastStore } from '../components/kit/support/beui/animated-toast-stack/toast-store';
import { GuidedTour } from '../components/GuidedTour';
import { WebGLFallback } from '../components/WebGLFallback';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useStore } from '../store';
import { placeStateLabels } from '../utils/stateLabels';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement;
const render = async (node: React.ReactNode) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(node));
};
const tick = (ms = 0) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const q = (sel: string) => document.querySelector<HTMLElement>(sel);
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const key = (k: string) => act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });

beforeAll(() => {
    // jsdom has no layout, so no scrollIntoView (the tour scrolls each target into view).
    Element.prototype.scrollIntoView = () => {};
    window.matchMedia = ((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});

afterEach(async () => {
    if (root) await act(async () => root!.unmount());
    root = null;
    document.body.innerHTML = '';
    toastStore.dismiss();
});

const read = (file: string) => readFileSync(join(__dirname, '..', '..', file), 'utf8');

describe('toasts', () => {
    it('the app calls keep their kind and message, word for word', () => {
        const seen: { status?: string; title: unknown }[] = [];
        const off = toastStore.subscribe(() => { const t = toastStore.getSnapshot().at(-1); if (t) seen.push({ status: t.status, title: t.title }); });
        toast.success('AI analysis complete');
        toast.error('Failed to parse PDF. Try pasting text manually.');
        toast.warning('AI analysis rate limited. Try again in a moment.');
        toast.info('File loaded');
        off();
        expect(seen).toEqual([
            { status: 'success', title: 'AI analysis complete' },
            { status: 'error', title: 'Failed to parse PDF. Try pasting text manually.' },
            { status: 'warning', title: 'AI analysis rate limited. Try again in a moment.' },
            { status: 'info', title: 'File loaded' },
        ]);
    });

    it('every message the app shows is still passed as written (no call site was changed)', () => {
        const sites = ['src/components/UI.tsx', 'src/hooks/useResumeInput.ts', 'src/components/SkillsModal.tsx', 'src/components/StartupIdeasModal.tsx', 'src/components/dashboard/AccountSection.tsx', 'src/components/dashboard/DashboardPage.tsx'];
        const all = sites.map(read).join('\n');
        // Iteration 2 removed the header's US Unemployment chip, and with it the BLS fetch whose
        // failure toast was 'Live economic data unavailable. Showing cached data.'.
        for (const msg of ['AI analysis complete', 'Resume extracted successfully', 'Report saved to your activity', 'Dashboard saved to your activity']) {
            expect(all).toContain(`'${msg}'`);
        }
    });

    it('shows the toast with a close button, reads it out politely, and the close button removes it', async () => {
        await render(<Toaster position="bottom-right" closeButton richColors hotkey={[]} labels={{ dismiss: 'Dismiss' }} />);
        await tick();
        // The live region is there before the first toast, so the first one is announced too.
        const live = q('[aria-live="polite"]');
        expect(live).not.toBeNull();
        await act(async () => { toast.success('Resume extracted successfully'); });
        await tick();
        expect(live!.textContent).toContain('Resume extracted successfully');
        const shown = qa('li').filter((li) => li.textContent?.includes('Resume extracted successfully'));
        expect(shown.length).toBe(1);
        // The whole message is shown: never cut with an ellipsis.
        expect(shown[0].innerHTML).not.toMatch(/truncate|line-clamp-1/);
        const close = shown[0].querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]');
        expect(close).not.toBeNull();
        await act(async () => { close!.click(); });
        expect(toastStore.getSnapshot()).toEqual([]);
    });

    it('stays on the toast layer, clear of the safe areas', () => {
        const src = read('src/components/ui/Toast.tsx');
        expect(src).toContain('calc(1.5rem + var(--safe-bottom))');
        expect(read('src/components/kit/AnimatedToastStack.tsx')).toContain('zIndex: Z.toast');
    });
});

describe('guided tour', () => {
    const TITLES = ['Welcome — quick tour', 'Fields', 'AI Timeline', 'Tasks view', 'Search any role', 'My Skills', 'Switch view', 'Data & sources'];
    const targets = ['tour-fields', 'tour-slider', 'tour-tasks', 'tour-search', 'tour-skills', 'tour-toggle', 'tour-methodology'];

    /** Puts every target on screen (jsdom has no layout), except those named. */
    function placeTargets(hidden: string[] = []) {
        targets.forEach((t, i) => {
            const el = document.createElement('button');
            el.dataset.tour = t;
            el.textContent = t;
            document.body.appendChild(el);
            const on = !hidden.includes(t);
            el.getClientRects = () => (on ? [{}] : []) as unknown as DOMRectList;
            el.getBoundingClientRect = () => ({ top: 20 + i * 40, left: 20, width: on ? 100 : 0, height: on ? 30 : 0, right: 120, bottom: 50 + i * 40, x: 20, y: 20, toJSON: () => ({}) }) as DOMRect;
        });
    }
    const dialog = () => q('[role="dialog"][aria-modal="true"]');
    const button = (text: string) => qa('[role="dialog"] button').find((b) => b.textContent === text);

    it('walks the same eight steps, with the same words, in the same order', async () => {
        placeTargets();
        const onClose = vi.fn();
        await render(<GuidedTour isActive onClose={onClose} />);
        await tick(60);
        const seen: string[] = [];
        for (let i = 0; i < TITLES.length; i++) {
            const d = dialog()!;
            expect(d.querySelector('h3')!.textContent).toBe(TITLES[i]);
            expect(d.textContent).toContain(`${i + 1} / ${TITLES.length}`);
            seen.push(d.querySelector('h3')!.textContent!);
            if (i < TITLES.length - 1) {
                expect(button('Next →')).toBeDefined();
                if (i > 0) expect(button('← Back')).toBeDefined();
                await act(async () => { button('Next →')!.click(); });
            }
        }
        expect(seen).toEqual(TITLES);
        await act(async () => { button('Done ✓')!.click(); });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('keeps each step’s text exactly as it was', () => {
        const src = read('src/components/GuidedTour.tsx');
        expect(src).toContain("description: 'Drag the slider from 2025 → 2035. Peak height is the number of jobs from BLS Employment Projections — a straight line between the official 2025 and 2035 levels.'");
        expect(src).toContain("description: \"Paste your CV or skills list here. You'll get a personalised AI exposure score, skill gaps, and a 6-month upskilling roadmap.\"");
    });

    it('Esc ends it', async () => {
        placeTargets();
        const onClose = vi.fn();
        await render(<GuidedTour isActive onClose={onClose} />);
        await tick(60);
        expect(dialog()).not.toBeNull();
        await key('Escape');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('the close button (skip) ends it from any step', async () => {
        placeTargets();
        const onClose = vi.fn();
        await render(<GuidedTour isActive onClose={onClose} />);
        await tick(60);
        await act(async () => { button('Next →')!.click(); });
        await act(async () => { q('[role="dialog"] button[aria-label="Close tour"]')!.click(); });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('leaves out a step whose target is not on screen at this size, as before', async () => {
        placeTargets(['tour-skills', 'tour-methodology']);
        await render(<GuidedTour isActive onClose={() => {}} />);
        await tick(60);
        expect(dialog()!.textContent).toContain('1 / 6');
    });
});

describe('error, no-3D and empty screens', () => {
    it('no-3D: same heading, line and button, and the button still switches to the map', async () => {
        const setMapView = vi.spyOn(useStore.getState(), 'setMapView');
        useStore.setState({ setMapView });
        await render(<WebGLFallback />);
        expect(q('h2')!.textContent).toBe('3D View Unavailable');
        expect(container.textContent).toContain("Your browser doesn't support WebGL or the 3D renderer encountered an error. You can still use the 2D map view.");
        const btn = qa('button');
        expect(btn.map((b) => b.textContent)).toEqual(['Switch to Map View']);
        await act(async () => { btn[0].click(); });
        expect(setMapView).toHaveBeenCalledWith('map');
    });

    it('error: same heading, line and button (Reload Application)', async () => {
        const Boom = () => { throw new Error('boom'); };
        const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
        await render(<ErrorBoundary><Boom /></ErrorBoundary>);
        quiet.mockRestore();
        expect(q('h1')!.textContent).toBe('Something went wrong');
        expect(container.textContent).toContain('The application encountered an unexpected error. This has been logged automatically.');
        expect(qa('button').map((b) => b.textContent)).toEqual(['Reload Application']);
    });

    it('the Saved page’s “Accounts aren’t set up” screen keeps its two lines and has no button', () => {
        const src = read('src/components/dashboard/DashboardPage.tsx');
        expect(src).toContain('title="Accounts aren’t set up for this build"');
        expect(src).toContain('description="There’s nothing to show here yet — see README “Individual user activity” to enable saving."');
        expect(src).not.toMatch(/NotFoundStacked[^>]*primary=/);
    });
});

describe('Tasks list and Map', () => {
    it('Tasks: the role cell wraps the whole title and is never clamped or truncated', () => {
        const src = read('src/components/TaskSplitView.tsx');
        const cell = src.match(/<span data-role-title className="([^"]*)">\{r\.job\.title\}<\/span>/);
        expect(cell).not.toBeNull();
        expect(cell![1]).not.toMatch(/truncate|line-clamp|text-ellipsis|whitespace-nowrap/);
        expect(cell![1]).toContain('break-words');
    });

    it('Map: a state label under the header band is not placed; the same label below it is', () => {
        const at = (name: string, y: number) => ({ name, x: 200, y, radius: 6 });
        expect(placeStateLabels([at('Washington', 80)], { width: 1440, height: 900, top: 134 })).toEqual([]);
        expect(placeStateLabels([at('Washington', 200)], { width: 1440, height: 900, top: 134 }).map((l) => l.name)).toEqual(['Washington']);
        // Without a header band, as before.
        expect(placeStateLabels([at('Washington', 80)], { width: 1440, height: 900 }).map((l) => l.name)).toEqual(['Washington']);
    });
});
