// @vitest-environment jsdom
/**
 * The role selector says so when a search matches nothing: the desktop sidebar, the phone's
 * Modal fallback and its Drawer. The phone's other fix (one tap opens one thing) is in
 * clickFixesLabels.test.tsx, the map drawn again after a turn in landscapePause.test.ts. In real browsers: docs/final-phone-check/NOTES.md.
 */

import React, { act } from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import RoleSelectorBody from '../components/RoleSelectorBody';
import { RoleFilterSheet } from '../components/RoleFilterSheet';
import { loadKit } from '../components/kitChunk';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { fieldLevel, WORLD_LEVEL } from '../utils/worldLevel';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
beforeAll(async () => {
    // The field's scores first, so the list does not grow under a test.
    await useWorldStore.getState().loadContinent('13');
    window.matchMedia ??= ((query: string) => ({
        matches: false, media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
    useStore.setState({ mapView: 'tasks', selectedRoleIds: new Set() });
    useWorldStore.setState({ ...fieldLevel('13') });
    root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
    useStore.setState({ mapView: 'globe', selectedRoleIds: new Set() });
    useWorldStore.setState({ ...WORLD_LEVEL });
});

const mount = async (node: React.ReactNode) => {
    await act(async () => root.render(node));
    // Past the moment an opening window takes focus for itself.
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
};
const field = () => document.querySelector<HTMLInputElement>('input[aria-label="Search roles"]')!;
const rows = () => document.querySelectorAll('[data-role-filter-row]').length;
const status = () => [...document.querySelectorAll('[role="status"]')];
const type = (text: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field(), text);
    field().dispatchEvent(new Event('input', { bubbles: true }));
});
const button = (name: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === name);

async function checkEmptySearch() {
    const all = rows();
    const body = () => document.body.textContent ?? '';
    expect(all).toBeGreaterThan(0);
    // The region is there, silent, before there is anything to say.
    expect(status()).toHaveLength(1);
    const region = status()[0];
    expect(region.textContent).toBe('');
    field().focus();

    await type('nurse');
    expect(rows()).toBe(0);
    expect(status()).toEqual([region]);
    expect(region.textContent).toBe('No jobs found');
    expect(document.activeElement).toBe(field());
    expect(body()).toContain(`Showing all ${all} roles`);
    expect(button('Select all')).toBeTruthy();
    expect(button('Clear all')).toBeTruthy();

    await type('analyst');
    expect(rows()).toBeGreaterThan(0);
    expect(region.textContent).toBe('');

    await type('analystzz');
    expect(region.textContent).toBe('No jobs found');
    await type('');
    expect(rows()).toBe(all);
    expect(region.textContent).toBe('');
    expect(status()).toEqual([region]);
}

describe('a role search that finds nothing says "No jobs found"', () => {
    it('in the desktop sidebar', async () => {
        await mount(<RoleSelectorBody />);
        await checkEmptySearch();
    });

    it("in the phone's sheet before its chunk has loaded (Modal)", async () => {
        await mount(<RoleFilterSheet isOpen onClose={() => {}} />);
        expect(document.querySelector('[data-testid="role-filter-drawer"]')).toBeNull();
        await checkEmptySearch();
    });

    it("in the phone's Drawer", async () => {
        await loadKit();
        await mount(<RoleFilterSheet isOpen onClose={() => {}} />);
        expect(document.querySelector('[data-testid="role-filter-drawer"]')).not.toBeNull();
        await checkEmptySearch();
    });
});

describe('small screens keep everything in reach (jsdom has no layout: the rules, measured in real browsers)', () => {
    const src = (f: string) => readFileSync(join(__dirname, '../components', f), 'utf8');

    it('the search list is never taller than a phone on its side', () => {
        expect(src('kit/CommandPalette.tsx')).toContain('max-h-[min(22rem,calc(91dvh-4.5rem))]');
    });

    it('Tasks keeps room for the Sources pill only from 1024px, not on an upright iPad', () => {
        expect(src('TaskSplitView.tsx')).toContain("isMobile ? '' : 'lg:pr-[230px]'");
        expect(src('TaskSplitView.tsx')).not.toMatch(/paddingRight/);
    });
});
