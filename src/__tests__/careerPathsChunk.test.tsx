// @vitest-environment jsdom
/**
 * Career Paths opens fast the first time (Ray's four fixes): its chunk is
 * fetched ahead of the click, the loaded view is drawn with no "Loading…"
 * frame, and a failed early fetch is silent and asked for again on the click.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The stand-in for the network: how often the view was asked for, and what happens then. */
const net = { asked: 0, load: async () => {} };

let root: Root;
let host: HTMLDivElement;
/** Fresh modules, so the chunk is not loaded yet. */
async function fresh() {
    vi.resetModules();
    vi.doMock('../components/careerPaths/CareerPathsView', async () => {
        net.asked += 1;
        await net.load();
        return { default: () => <div data-career-paths /> };
    });
    const [{ CareerPathsHost }, { OpenCareerPathsButton }, { useWorldStore }, { useLandingStore }, chunk] = await Promise.all([
        import('../components/careerPaths/CareerPathsHost'),
        import('../components/careerPaths/OpenCareerPathsButton'),
        import('../worldStore'),
        import('../components/landing/landingStore'),
        import('../components/careerPaths/careerPathsChunk'),
    ]);
    return { CareerPathsHost, OpenCareerPathsButton, world: useWorldStore, landing: useLandingStore, chunk };
}
const loadingShown = () => document.body.textContent!.includes('Loading Career Paths…');
const viewShown = () => document.querySelector('[data-career-paths]') !== null;

beforeEach(() => {
    net.asked = 0;
    net.load = async () => {};
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
});
afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

describe('Career Paths chunk', () => {
    it('is fetched when a pointer or focus reaches the button, once; the first open then has no loading text', async () => {
        const { CareerPathsHost, OpenCareerPathsButton, world, chunk } = await fresh();
        await act(async () => root.render(<><OpenCareerPathsButton soc="13-2011" /><CareerPathsHost /></>));
        expect(net.asked).toBe(0);
        const button = host.querySelector('button')!;
        await act(async () => { button.dispatchEvent(new MouseEvent('pointerover', { bubbles: true })); button.focus(); });
        await vi.waitFor(() => expect(chunk.getCareerPathsView()).not.toBeNull());
        expect(net.asked).toBe(1);
        // Synchronous: what the very first frame holds.
        act(() => world.getState().openCareerPaths());
        expect(viewShown()).toBe(true);
        expect(loadingShown()).toBe(false);
    });

    it('waits for the landscape, then for the browser to be idle', async () => {
        let idle: (() => void) | null = null;
        vi.stubGlobal('requestIdleCallback', (cb: () => void) => { idle = cb; return 1; });
        vi.stubGlobal('cancelIdleCallback', () => { idle = null; });
        const { CareerPathsHost, landing, chunk } = await fresh();
        landing.setState({ phase: 'intro' });
        await act(async () => root.render(<CareerPathsHost />));
        expect(idle).toBeNull();
        await act(async () => landing.setState({ phase: 'off' }));
        expect(idle).not.toBeNull();
        expect(net.asked).toBe(0);
        idle!();
        await vi.waitFor(() => expect(chunk.getCareerPathsView()).not.toBeNull());
        expect(net.asked).toBe(1);
    });

    it('a click before the files arrive shows the loading text, then the view', async () => {
        let arrive!: () => void;
        net.load = () => new Promise<void>((r) => { arrive = r; });
        const { CareerPathsHost, world } = await fresh();
        await act(async () => root.render(<CareerPathsHost />));
        await act(async () => world.getState().openCareerPaths());
        expect(loadingShown()).toBe(true);
        await vi.waitFor(() => expect(arrive).toBeDefined());
        await act(async () => arrive());
        await vi.waitFor(() => expect(viewShown()).toBe(true));
        expect(loadingShown()).toBe(false);
    });

    it('a failed early fetch is silent; a click asks again, and shows the message if that fails too', async () => {
        net.load = async () => { throw new TypeError('Failed to fetch dynamically imported module'); };
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { CareerPathsHost, world, chunk } = await fresh();
        await act(async () => root.render(<CareerPathsHost />));
        await act(async () => chunk.prefetchCareerPaths());
        await vi.waitFor(() => expect(net.asked).toBe(1));
        expect(logged).not.toHaveBeenCalled();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        await act(async () => world.getState().openCareerPaths());
        await vi.waitFor(() => expect(document.body.textContent).toContain('Career Paths could not open. Close it and try again.'));
        expect(net.asked).toBeGreaterThan(1);
        // Back on: closing it and trying again works.
        net.load = async () => {};
        await act(async () => world.getState().closeCareerPaths());
        await act(async () => world.getState().openCareerPaths());
        await vi.waitFor(() => expect(viewShown()).toBe(true));
        logged.mockRestore();
    });
});
