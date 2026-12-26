// @vitest-environment jsdom
/**
 * Iteration 2, Step 6: the dock sits on the window's centre line (the year
 * slider's axis) whenever it fits beside the title, and moves right only as far
 * as the title needs. jsdom has no layout, so these tests hold the rules that
 * make it hold; the pixels (13 sizes in Chromium and WebKit, and every 8px from
 * 320 to 1920) are measured in headless browsers, see the PR.
 */

import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type React from 'react';
import { useUserStore } from '../userStore';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
    // A desktop window: no phone chrome.
    window.matchMedia = ((query: string) => ({
        matches: false,
        media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});

let mounted: { root: Root; box: HTMLDivElement } | null = null;
const mountHeader = async () => {
    const { Header } = await import('../components/Header');
    const props = { onOpenSkillsModal: () => {}, onOpenStartupIdeasModal: () => {}, onStartTour: () => {}, onOpenStudentGuide: () => {}, onOpenHealthCheck: () => {}, onShowMethodology: () => {}, onOpenAbout: () => {} };
    const box = document.createElement('div');
    document.body.appendChild(box);
    const root = createRoot(box);
    await act(async () => { root.render(<Header {...props} /> as React.ReactElement); });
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
    useUserStore.setState((s) => ({ authStatus: 'disabled', activity: { ...s.activity, savedRoles: [] } }));
});

const classes = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/);

describe('the dock on the centre line (Iteration 2, Step 6)', () => {
    it('is the middle of three columns, the outer two sharing the room equally', async () => {
        const box = await mountHeader();
        const header = classes(box.querySelector('header[data-header]'));
        expect(header).toContain('grid');
        expect(header).toContain('grid-cols-[1fr_auto_1fr]');
        // The old row pushed the dock to the right edge.
        expect(header).not.toContain('justify-between');
        expect(header).not.toContain('sm:justify-between');
        expect(header).not.toContain('justify-end');
        const dock = box.querySelector('[data-tour="tour-toggle"]')!.parentElement!;
        expect(classes(dock)).toContain('col-start-2');
        expect(classes(dock)).toContain('flex-nowrap');
    });

    it('keeps 24px between title and dock: the title column never gets narrower than the title plus its padding', async () => {
        const box = await mountHeader();
        const title = classes(box.querySelector('header h1')!.parentElement);
        expect(title).toContain('col-start-1');
        // pr-6 = 24px. min-w-0 would let the column shrink under the title, so the dock could cover it.
        expect(title).toContain('pr-6');
        expect(title).not.toContain('min-w-0');
        expect(classes(box.querySelector('header h1'))).toContain('whitespace-nowrap');
        // Below 640px the title is for screen readers only (out of the grid), so the dock is simply centred.
        expect(title).toContain('max-sm:sr-only');
    });

    it('keeps the header on the safe area (installed phone app) and its short-screen padding', () => {
        const src = readFileSync(join(__dirname, '..', 'components', 'Header.tsx'), 'utf8');
        for (const c of ['top-[var(--safe-top)]', 'left-[var(--safe-left)]', 'right-[var(--safe-right)]', 'px-4 pt-2 tall:px-6 tall:pt-4', '[@media(max-height:480px)]:!pt-1.5']) {
            expect(src).toContain(c);
        }
    });

    it('shows the view words from 1024px, like the tools, so below that the dock is icons only', async () => {
        const box = await mountHeader();
        const word = [...box.querySelectorAll('[data-tour="tour-toggle"] span span')].find((s) => s.textContent === 'Map')!;
        expect(classes(word)).toContain('lg:inline');
        expect(classes(word)).not.toContain('sm:inline');
        const tool = [...box.querySelectorAll('header button span span')].find((s) => s.textContent === 'My Skills')!;
        expect(classes(tool)).toContain('lg:inline');
    });

    it('puts the Saved count beside its icon, in one row of the dock\'s button height', async () => {
        useUserStore.setState((s) => ({
            authStatus: 'anonymous',
            activity: { ...s.activity, savedRoles: Array.from({ length: 12 }, (_, i) => ({ jobId: `job-${i + 1}`, jobTitle: `Role ${i + 1}`, createdAt: '2026-12-21T00:00:00.000Z' })) },
        }));
        const box = await mountHeader();
        const saved = box.querySelector('button[aria-label="Saved"]')!;
        expect(saved).not.toBeNull();
        expect(saved.textContent).toBe('12');
        // ButtonGroupItem wraps children in a span; the svg is a block there, so the span must be a flex row.
        const row = saved.firstElementChild!;
        expect(row.tagName).toBe('SPAN');
        expect(row.querySelector(':scope > svg')).not.toBeNull();
        expect(row.querySelector(':scope > span')!.textContent).toBe('12');
        expect(classes(saved)).toContain('[&>span]:inline-flex');
        expect(classes(saved)).toContain('[&>span]:items-center');
        // The one dock button (same height as the rest, from .glass-item), never the icon-only square.
        expect(classes(saved)).toContain('glass-item');
        expect(classes(saved)).not.toContain('px-0');
    });
});
