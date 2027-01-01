// @vitest-environment jsdom
/**
 * Click fixes 2 and 3 (1 is clickFixesLabels.test.tsx):
 * 2. the job panel is a dialog that keeps keyboard focus: in on open, Tab stays inside, back on close;
 * 3. the state map's card lists whole rows and counts the rest: it takes no pointer, so it cannot scroll.
 * In real Firefox, Chromium and WebKit: docs/click-fixes/NOTES.md.
 */

import React, { act } from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('react-simple-maps', () => ({
    ComposableMap: ({ children }: { children: React.ReactNode }) => <svg>{children}</svg>,
    ZoomableGroup: ({ children }: { children: React.ReactNode }) => <g>{children}</g>,
    Geographies: ({ children }: { children: (a: { geographies: unknown[] }) => React.ReactNode }) => (
        <g>{children({ geographies: ['California'].map((name) => ({ rsmKey: name, properties: { name } })) })}</g>
    ),
    Geography: ({ geography, onMouseEnter }: { geography: { properties: { name: string } } } & React.SVGProps<SVGPathElement>) => (
        <path data-state={geography.properties.name} onMouseEnter={onMouseEnter} />
    ),
    Marker: ({ children }: { children: React.ReactNode }) => <g>{children}</g>,
    useMapContext: () => ({ projection: () => [400, 300] as [number, number] }),
}));

import { PanelShell } from '../components/panel/PanelShell';
import { OccupationPanel } from '../components/OccupationPanel';
import { Modal } from '../components/ui/Modal';
import { MapView } from '../components/MapView';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { fieldLevel, WORLD_LEVEL } from '../utils/worldLevel';
import { stateRowsFor } from '../utils/stateMapData';
import { INDEX_OCCUPATION_BY_SOC } from '../utils/occupationIndex';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
const mount = (node: React.ReactNode) => act(async () => root.render(node));
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

beforeAll(() => {
    window.matchMedia ??= ((query: string) => ({
        matches: false, media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});
beforeEach(() => {
    host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
});
afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
});

describe('2. keyboard focus in the job panel', () => {
    const $ = (id: string) => document.getElementById(id)!;
    const focused = () => document.activeElement?.id || document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName;
    const tab = (shiftKey = false) => act(async () => {
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }));
    });
    const App: React.FC<{ open: boolean; over?: boolean; opener?: boolean }> = ({ open, over = false, opener = true }) => (
        <>
            {opener && <button id="opener">Loan Officer</button>}
            <button id="dock" data-testid="dock-search">Search</button>
            {open && (
                <PanelShell onClose={() => {}} label="Loan Officer" padClass="" panelClass="">
                    <button id="first">Roadmap</button>
                    <button id="off" disabled>Off</button>
                    <details><summary id="tasks" tabIndex={0}>All tasks</summary></details>
                    <button id="last">Build</button>
                </PanelShell>
            )}
            <Modal isOpen={over} onClose={() => {}} title="Roadmap window"><button id="inwindow">Print</button></Modal>
            <input id="slider" type="range" />
        </>
    );

    it('is a labelled dialog and takes focus itself, not its first button', async () => {
        await mount(<App open />);
        const dialog = document.querySelector('[role="dialog"]')!;
        expect(dialog.getAttribute('aria-label')).toBe('Loan Officer');
        expect(dialog.getAttribute('aria-modal')).toBe('true');
        expect(document.activeElement).toBe(dialog);
    });

    it('Tab and Shift+Tab go round inside it', async () => {
        await mount(<App open />);
        const seen = [];
        for (let i = 0; i < 4; i++) { await tab(); seen.push(focused()); }
        expect(seen).toEqual(['first', 'tasks', 'last', 'first']);
        await tab(true);
        expect(focused()).toBe('last');
        // From the page itself (a click on nothing), Tab comes in.
        act(() => (document.activeElement as HTMLElement).blur());
        await tab();
        expect(focused()).toBe('first');
    });

    it('brings back focus that lands behind it, to the control last used', async () => {
        await mount(<App open />);
        $('last').focus();
        $('slider').focus();
        expect(focused()).toBe('last');
    });

    it('closing gives focus back to what opened it, or to the dock when that is gone', async () => {
        await mount(<App open={false} />);
        $('opener').focus();
        await mount(<App open />);
        expect(focused()).toBe('Loan Officer');
        await mount(<App open={false} />);
        expect(focused()).toBe('opener');
        await mount(<App open />);
        await mount(<App open opener={false} />);
        await mount(<App open={false} opener={false} />);
        expect(focused()).toBe('dock');
    });

    it('a window over it has focus and Tab, and hands them back', async () => {
        await mount(<App open />);
        $('last').focus();
        await mount(<App open over />);
        await wait(50);
        const over = document.querySelector('[data-foj-window]')!;
        expect(over.contains(document.activeElement)).toBe(true);
        $('inwindow').focus();
        expect(focused()).toBe('inwindow');
        await tab();
        expect(over.contains(document.activeElement)).toBe(true);
        await mount(<App open />);
        await wait(20);
        expect(focused()).toBe('last');
    });

    it('Escape closes a window over the unscored panel first, then the panel', async () => {
        await useWorldStore.getState().loadContinent('29');
        const closePanel = vi.fn();
        const closeWindow = vi.fn();
        const Both = ({ over }: { over: boolean }) => (
            <><OccupationPanel soc="29-1029" onClose={closePanel} /><Modal isOpen={over} onClose={closeWindow} title="Methodology">Text</Modal></>
        );
        const esc = () => act(async () => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
        await mount(<Both over />);
        await wait(50);
        expect(document.querySelector(`[role="dialog"][aria-label="${INDEX_OCCUPATION_BY_SOC.get('29-1029')!.title}"]`)).not.toBeNull();
        await esc();
        expect([closeWindow.mock.calls.length, closePanel.mock.calls.length]).toEqual([1, 0]);
        await mount(<Both over={false} />);
        await esc();
        expect(closePanel).toHaveBeenCalledTimes(1);
    });
});

describe('3. the state card', () => {
    const card = () => document.querySelector('[data-testid="state-card"]');
    const inCalifornia = [...INDEX_OCCUPATION_BY_SOC.keys()].filter((s) => s.startsWith('29-'));
    const show = async (socs: string[]) => {
        useStore.setState({ selectedRoleIds: new Set(socs.map((s) => `soc:${s}`)) });
        await mount(<MapView />);
        await act(async () => { host.querySelector('path[data-state]')!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: 10, clientY: 10 })); });
        await vi.waitFor(async () => { await wait(20); expect(card()?.textContent).toContain('California'); }, { timeout: 3000 });
        return { rows: card()!.querySelectorAll('.truncate.max-w-\\[140px\\]').length, more: card()!.querySelector('[data-testid="state-card-more"]')?.textContent ?? null, text: card()!.textContent! };
    };
    let listed: string[] = [];

    beforeEach(async () => {
        useWorldStore.setState({ ...fieldLevel('29'), selectedOccupationSoc: null });
        await useWorldStore.getState().loadContinent('29');
        await useWorldStore.getState().loadStateMap('29');
        listed = inCalifornia.filter((s) => stateRowsFor(s)?.some((r) => r.name === 'California'));
    });
    afterEach(() => useWorldStore.setState({ ...WORLD_LEVEL }));

    it('lists the 4 largest jobs whole, counts the rest and ends with its source, with nothing to scroll', async () => {
        const { rows, more, text } = await show([]);
        expect(listed.length).toBeGreaterThan(5);
        expect(rows).toBe(4);
        expect(more).toBe(`+${listed.length - 4} more jobs`);
        expect(text).toMatch(/more jobsBLS OEWS May 2025 · TOT_EMP by SOC$/);
        expect(card()!.innerHTML).not.toMatch(/overflow-y|max-h-/);
        const employment = listed.map((s) => stateRowsFor(s)!.find((r) => r.name === 'California')!.employment).sort((a, b) => b - a);
        const at = employment.slice(0, 4).map((n) => text.indexOf(n.toLocaleString()));
        expect(at.every((i, k) => i > (at[k - 1] ?? 0))).toBe(true);
    });

    it('says "1 more job" for five, and nothing for four or fewer', async () => {
        expect(await show(listed.slice(0, 5))).toMatchObject({ rows: 4, more: '+1 more job' });
        expect(await show(listed.slice(0, 4))).toMatchObject({ rows: 4, more: null });
        expect(await show(listed.slice(0, 1))).toMatchObject({ rows: 1, more: null });
    });
});
