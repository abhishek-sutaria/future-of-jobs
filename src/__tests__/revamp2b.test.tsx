// @vitest-environment jsdom
/**
 * Step 2b fixes: the landing's top-down fit (whole map and every peak tip on
 * screen, inside the margin), the shorter Explore move on a slow device, the
 * year ruler's whole 2025–2035 range, and the job palette loading on the first
 * Cmd/Ctrl+K. The Help menu's intro item is in mapPathsPolish.test.tsx, the
 * lazy breadcrumb in worldBar.test.tsx.
 */

import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PerspectiveCamera, Vector3 } from 'three';
import { topDownFraming } from '../components/world/landingFraming';
import { WORLD_BOUNDS } from '../utils/worldLayout';
import { GROUND_Y } from '../components/world/worldScene';
import {
    exploreTimeScale, landingFrame, LANDING_TIMELINE, SLOW_MIN_SAMPLES, SLOW_TIME_SCALE, useLandingStore,
} from '../components/landing/landingStore';
import { Scrub } from '../components/kit/TimeScrubber';
import { useStore } from '../store';
import { YearSlider } from '../components/YearSlider';
import { JobPaletteLauncher, PALETTE_TRIGGER_CLASS } from '../components/JobPaletteLauncher';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
const mount = async (node: React.ReactNode) => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    await act(async () => root!.render(node));
    return host;
};
beforeAll(() => {
    // jsdom has no scrollIntoView; the palette scrolls its active row into view.
    Element.prototype.scrollIntoView ??= () => {};
    window.matchMedia ??= ((query: string) => ({
        matches: false, media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});
afterEach(async () => {
    if (root) await act(async () => root!.unmount());
    root = null;
    host?.remove();
    document.body.innerHTML = '';
});

describe('landing top-down fit', () => {
    const { x0, x1, z0, z1 } = WORLD_BOUNDS;
    // Tall peaks right at the four corners and edges: the hardest case for the fit.
    const peaks = [
        { x: x0 + 2, z: z0 + 2, radius: 3, h: 14 },
        { x: x1 - 2, z: z0 + 2, radius: 3, h: 10 },
        { x: x0 + 2, z: z1 - 2, radius: 3, h: 12 },
        { x: x1 - 2, z: z1 - 2, radius: 3, h: 9 },
        { x: (x0 + x1) / 2, z: z0 + 1, radius: 2, h: 16 },
    ];
    const sizes: [number, number, number][] = [[1470, 801, 45], [1440, 900, 45], [1280, 800, 45], [1024, 768, 45], [390, 844, 70], [844, 390, 45]];

    for (const [w, h, fov] of sizes) {
        it(`${w}×${h}: the ground and every peak tip sit inside the margin`, () => {
            const f = topDownFraming(fov, w, h, peaks);
            const cam = new PerspectiveCamera(fov, w / h, 0.1, 5000);
            cam.position.set(...f.position);
            cam.lookAt(new Vector3(...f.target));
            cam.updateMatrixWorld();
            const px = (p: Vector3) => {
                const n = p.clone().project(cam);
                return { x: ((n.x + 1) / 2) * w, y: ((1 - n.y) / 2) * h };
            };
            const margin = (side: number) => Math.max(0.06 * side, 24) - 0.5;
            const points = [
                new Vector3(x0, GROUND_Y, z0), new Vector3(x1, GROUND_Y, z0), new Vector3(x0, GROUND_Y, z1), new Vector3(x1, GROUND_Y, z1),
                ...peaks.map((p) => new Vector3(p.x, GROUND_Y + p.h, p.z)),
            ];
            for (const p of points) {
                const s = px(p);
                expect(s.x).toBeGreaterThanOrEqual(margin(w));
                expect(s.x).toBeLessThanOrEqual(w - margin(w));
                expect(s.y).toBeGreaterThanOrEqual(margin(h));
                expect(s.y).toBeLessThanOrEqual(h - margin(h));
            }
        });
    }

    it('with no peaks it still frames the whole ground, centred, from straight above', () => {
        const f = topDownFraming(45, 1440, 900);
        expect(f.target[0]).toBeCloseTo((x0 + x1) / 2);
        expect(f.target[2]).toBeCloseTo((z0 + z1) / 2);
        expect(f.position[0]).toBeCloseTo(f.target[0]);
        expect(f.position[1]).toBeGreaterThan(f.target[1]);
    });
});

describe('Explore move on a slow device', () => {
    const frames = (ms: number, n = 60) => Array.from({ length: n }, () => ms);

    it('plays at full length at 60 fps, and before there are enough frames to judge', () => {
        expect(exploreTimeScale(frames(16.7))).toBe(1);
        expect(exploreTimeScale(frames(40, SLOW_MIN_SAMPLES - 1))).toBe(1);
    });

    it('plays the same move shorter when the landing ran under ~50 fps (median, so one hitch does not count)', () => {
        expect(exploreTimeScale(frames(27))).toBe(SLOW_TIME_SCALE);
        expect(exploreTimeScale([...frames(16.7, 50), ...frames(120, 10)])).toBe(1);
    });

    it('the shorter move is about 1.6 s and still ends exactly where the full one does', () => {
        const total = LANDING_TIMELINE.total * SLOW_TIME_SCALE;
        expect(total).toBeCloseTo(1.6, 1);
        // LandingDirector advances time by delta / scale: the move is the same frames, sooner.
        const atEnd = landingFrame(total / SLOW_TIME_SCALE, WORLD_BOUNDS.z0, WORLD_BOUNDS.z1, false);
        expect(atEnd).toMatchObject({ camera: 1, look: 1, done: true });
        const half = landingFrame((total / 2) / SLOW_TIME_SCALE, WORLD_BOUNDS.z0, WORLD_BOUNDS.z1, false);
        expect(half).toEqual(landingFrame(LANDING_TIMELINE.total / 2, WORLD_BOUNDS.z0, WORLD_BOUNDS.z1, false));
    });
});

describe('year ruler (fit)', () => {
    it('shows the whole range, first and last year labelled, with the current year marked', async () => {
        const el = await mount(
            <Scrub value={20270} min={20250} max={20350} step={1} fit tickEvery={1} majorEvery={10} formatTick={(u) => String(u / 10)} ariaLabel="Year" />,
        );
        const labels = [...el.querySelectorAll('.tms-hour')].map((l) => l.textContent);
        expect(labels[0]).toBe('2025');
        expect(labels[labels.length - 1]).toBe('2035');
        expect(el.querySelectorAll('.tms-hour[data-current]')).toHaveLength(1);
        expect(el.querySelector('.tms-hour[data-current]')!.textContent).toBe('2027');
        expect(el.querySelector('.tms-fit')).not.toBeNull();
        const slider = el.querySelector('[role="slider"]')!;
        expect([slider.getAttribute('aria-valuemin'), slider.getAttribute('aria-valuemax')]).toEqual(['20250', '20350']);
    });

    it('the year slider draws one mark per year, 2025 to 2035, and follows the year in tenths', async () => {
        const el = await mount(<YearSlider />);
        const marks = [...el.querySelectorAll('.tms-tick')];
        expect(marks).toHaveLength(11);
        expect(marks.every((m) => m.getAttribute('data-kind') === 'hour')).toBe(true);
        const before = useStore.getState().year;
        await act(async () => useStore.getState().setYear(2027.3));
        expect(el.querySelector('[role="slider"]')!.getAttribute('aria-valuenow')).toBe('20273');
        expect(el.querySelectorAll('.tms-tick')).toHaveLength(11);
        await act(async () => useStore.getState().setYear(before));
    });
});

describe('job palette', () => {
    it('loads and opens on the first Cmd/Ctrl+K, once the landing is gone', async () => {
        useLandingStore.setState({ phase: 'off' });
        await mount(<JobPaletteLauncher onSelectRole={() => {}} />);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        const trigger = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Search jobs'))!;
        expect(trigger).toBeDefined();
        // Step 5: the palette's own trigger is never shown and takes no tab stop (display: none); the dock's Search button is the way in.
        expect(PALETTE_TRIGGER_CLASS).toBe('[&>button]:hidden');
        expect(trigger.parentElement!.className).toBe(PALETTE_TRIGGER_CLASS);
        await act(async () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
        });
        await act(async () => { await import('../components/JobCommandPalette'); await new Promise((r) => setTimeout(r, 50)); });
        expect(document.querySelector('[role="dialog"] input')).not.toBeNull();
    });

    it('after Cmd/Ctrl+K, closing the palette gives focus to the dock Search button (its own trigger is hidden)', async () => {
        useLandingStore.setState({ phase: 'off' });
        const { JobCommandPalette } = await import('../components/JobCommandPalette');
        await mount(
            <>
                <button type="button" data-testid="dock-search" aria-label="Search jobs" />
                <JobCommandPalette onSelectRole={() => {}} />
            </>,
        );
        const palette = document.querySelector<HTMLElement>('[class="[&>button]:hidden"]')!;
        expect(palette).not.toBeNull();
        await act(async () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
            await new Promise((r) => setTimeout(r, 50));
        });
        const input = document.querySelector<HTMLInputElement>('[role="dialog"] input')!;
        expect(input).not.toBeNull();
        // The palette focuses its input a moment after it opens.
        await vi.waitFor(() => expect(document.activeElement).toBe(input));
        await act(async () => {
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        });
        await vi.waitFor(() => expect(document.activeElement).toBe(document.querySelector('[data-testid="dock-search"]')));
    });

    it('leaves the keys alone while the landing is up', async () => {
        useLandingStore.setState({ phase: 'intro' });
        await mount(<JobPaletteLauncher onSelectRole={() => {}} />);
        await act(async () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
            await new Promise((r) => setTimeout(r, 50));
        });
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        useLandingStore.setState({ phase: 'off' });
    });
});
