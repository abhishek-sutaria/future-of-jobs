// @vitest-environment jsdom
/**
 * A path-lines chunk that fails to download must cost only the lines
 * (world/LinesBoundary), with one warning, not the 3D view around them.
 */

import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { LinesBoundary } from '../components/world/LinesBoundary';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // React reports a caught error itself; keep the run quiet.
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
    host.remove();
    vi.restoreAllMocks();
});

const Scene = ({ Lines, paths }: { Lines: React.ComponentType; paths: boolean }) => (
    <div>
        <span>the map</span>
        <LinesBoundary>
            {paths && (
                <React.Suspense fallback={null}>
                    <Lines />
                </React.Suspense>
            )}
        </LinesBoundary>
        <span>its labels</span>
    </div>
);

const failing: Record<string, () => Promise<{ default: React.ComponentType }>> = {
    'a chunk that does not download': () => Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
    'a lazy child that throws': () => Promise.resolve({ default: () => { throw new Error('boom'); } }),
};

describe('LinesBoundary', () => {
    for (const [what, load] of Object.entries(failing)) {
        it(`leaves the rest rendered around ${what}, and warns once`, async () => {
            const Lines = React.lazy(load);
            const root = createRoot(host);
            await act(async () => root.render(<Scene Lines={Lines} paths />));
            expect(host.textContent).toBe('the mapits labels');
            // Leaving Paths mode and coming back does not warn again.
            await act(async () => root.render(<Scene Lines={Lines} paths={false} />));
            await act(async () => root.render(<Scene Lines={Lines} paths />));
            expect(host.textContent).toBe('the mapits labels');
            expect(warn).toHaveBeenCalledTimes(1);
            act(() => root.unmount());
        });
    }

    it('draws lines that load', async () => {
        const Lines = React.lazy(() => Promise.resolve({ default: () => <span> lines </span> }));
        const root = createRoot(host);
        await act(async () => root.render(<Scene Lines={Lines} paths />));
        expect(host.textContent).toBe('the map lines its labels');
        expect(warn).not.toHaveBeenCalled();
        act(() => root.unmount());
    });

    it('is what Landscape wraps the lines in', () => {
        const src = readFileSync(join(__dirname, '../components/Landscape.tsx'), 'utf8');
        expect(src).toMatch(/<LinesBoundary>[\s\S]{0,300}<PathArcs [\s\S]{0,200}<\/LinesBoundary>/);
    });
});
