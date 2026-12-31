// @vitest-environment jsdom
/**
 * Ray fixes 1, one block per bug he found:
 * 1. the job panel's text showed twice in Firefox (the glass copied it: GlassSurface's "mirror" renderer);
 * 2. the state map's card did not show over the circles, or after the window lost focus;
 * 3. Escape did not close the job search once a click had taken focus out of its box.
 * Pixels, in real Firefox, Chromium and WebKit: docs/ray-fixes-1/NOTES.md.
 */

import React, { act } from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';

const STATES = ['California', 'Texas', 'Montana'];

vi.mock('react-simple-maps', () => ({
    ComposableMap: ({ children }: { children: React.ReactNode }) => <svg>{children}</svg>,
    ZoomableGroup: ({ children }: { children: React.ReactNode }) => <g>{children}</g>,
    Geographies: ({ children }: { children: (a: { geographies: unknown[] }) => React.ReactNode }) => (
        <g>{children({ geographies: STATES.map((name) => ({ rsmKey: name, properties: { name } })) })}</g>
    ),
    Geography: ({ geography, onMouseEnter, onMouseMove, onMouseLeave, onPointerUp }: { geography: { properties: { name: string } } } & React.SVGProps<SVGPathElement>) => (
        <path data-state={geography.properties.name} {...{ onMouseEnter, onMouseMove, onMouseLeave, onPointerUp }} />
    ),
    Marker: ({ children }: { children: React.ReactNode }) => <g data-marker="">{children}</g>,
    useMapContext: () => ({ projection: (c: [number, number]) => [400 + (c[0] + 97) * 8, 300 - (c[1] - 38) * 8] as [number, number] }),
}));

import GlassSurface from '../components/kit/GlassSurface';
import { CommandPalette } from '../components/kit/CommandPalette';
import { CloseButton } from '../components/ui/CloseButton';
import { MapView } from '../components/MapView';
import { WorldBar } from '../components/WorldBar';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { fieldLevel, WORLD_LEVEL } from '../utils/worldLevel';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const mount = (node: React.ReactNode) => act(async () => root.render(node));
const key = (target: EventTarget, init: KeyboardEventInit) => act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
});

beforeAll(() => {
    Element.prototype.scrollIntoView ??= () => {};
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
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('1. the glass in Firefox', () => {
    beforeEach(() => {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0');
        // What Firefox has and jsdom lacks: everything the mirror renderer asks for, and backdrop blur.
        vi.stubGlobal('CSS', { supports: () => true });
        if (!('replaceSync' in CSSStyleSheet.prototype)) Object.defineProperty(CSSStyleSheet.prototype, 'replaceSync', { value: () => {}, configurable: true });
        if (!('adoptedStyleSheets' in document)) Object.defineProperty(document, 'adoptedStyleSheets', { value: [], configurable: true, writable: true });
    });
    const lens = () => host.querySelector('[data-glass-lens]');

    it('is the frosted blur, never a copy of the panel', async () => {
        await mount(<div><p>Accountant</p><GlassSurface width={200} height={100} /></div>);
        expect(lens()).toBeNull();
        expect((host.querySelector('p + div') as HTMLElement).style.backdropFilter).toContain('blur(12px)');
    });

    it('still mirrors when a caller asks for it by name', async () => {
        await mount(<div><p>Accountant</p><GlassSurface width={200} height={100} renderer="mirror" /></div>);
        expect(lens()).not.toBeNull();
    });
});

describe('2. the state map card', () => {
    const card = () => document.querySelector('[data-testid="state-card"]')?.textContent ?? '';
    const shape = (name: string) => host.querySelector(`path[data-state="${name}"]`)!;
    const enter = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: 10, clientY: 10 })); });
    const move = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 14, clientY: 12 })); });
    const shows = (name: string) => vi.waitFor(async () => { await wait(20); expect(card()).toContain(name); }, { timeout: 3000 });
    const hides = () => vi.waitFor(async () => { await wait(20); expect(card()).toBe(''); }, { timeout: 3000 });

    beforeEach(async () => {
        useWorldStore.setState({ ...fieldLevel('29'), selectedOccupationSoc: null });
        useStore.setState({ selectedRoleIds: new Set(['soc:29-1141']) });
        await useWorldStore.getState().loadContinent('29');
        await useWorldStore.getState().loadStateMap('29');
        await mount(<MapView />);
    });
    afterEach(() => useWorldStore.setState({ ...WORLD_LEVEL }));

    it('the circles you see take no pointer; their hit areas lie under the states', () => {
        const seen = [...host.querySelectorAll('[data-marker] circle')];
        const areas = [...host.querySelectorAll('[data-state-hit]')];
        expect(seen).toHaveLength(15);
        for (const c of seen) expect(c.getAttribute('pointer-events')).toBe('none');
        expect(areas).toHaveLength(15);
        for (const a of areas) expect(a.compareDocumentPosition(shape('California')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("a circle over water shows its own state's card, for a mouse and for a tap", async () => {
        await enter(host.querySelector('[data-state-hit="Texas"]')!);
        await shows('Texas');
        const area = host.querySelector('[data-state-hit="California"]')!;
        await act(async () => {
            for (const type of ['pointerdown', 'pointerup']) {
                const e = new MouseEvent(type, { bubbles: true, clientX: 5, clientY: 5 });
                Object.defineProperty(e, 'pointerType', { value: 'touch' });
                area.dispatchEvent(e);
            }
        });
        await shows('California');
    });

    it('comes back on a move inside the state after the window loses focus', async () => {
        await enter(shape('Montana'));
        await shows('Montana');
        await act(async () => { window.dispatchEvent(new Event('blur')); });
        await hides();
        await move(shape('Montana'));
        await shows('Montana');
    });

    it('after Escape stays hidden on a move, until the pointer enters a state', async () => {
        await enter(shape('Montana'));
        await shows('Montana');
        await key(document.body, { key: 'Escape' });
        await hides();
        await move(shape('Montana'));
        await wait(300);
        expect(card()).toBe('');
        await enter(shape('Texas'));
        await shows('Texas');
    });
});

describe('3. Escape and the job search', () => {
    const items = [{ id: 'a', group: 'Matching jobs', title: 'Nurse' }, { id: 'b', group: 'Matching jobs', title: 'Welder' }];
    const dialog = () => document.querySelector<HTMLElement>('[role="dialog"][aria-label="Command palette"]');
    const input = () => dialog()!.querySelector('input')!;
    const isOpen = () => host.querySelector('[aria-haspopup="dialog"]')!.getAttribute('aria-expanded') === 'true';
    const under = vi.fn();
    const onDocument = (e: KeyboardEvent) => { if (e.key === 'Escape') under(); };
    const picked = vi.fn();

    beforeEach(async () => {
        under.mockClear();
        picked.mockClear();
        document.addEventListener('keydown', onDocument);
        await mount(
            <>
                <button type="button" id="dock">Search</button>
                <CommandPalette items={items.map((i) => ({ ...i, onSelect: () => picked(i.id) }))} defaultOpen returnFocus={() => document.querySelector('#dock')} />
            </>,
        );
        await vi.waitFor(() => expect(document.activeElement).toBe(input()));
    });
    afterEach(() => document.removeEventListener('keydown', onDocument));

    it('closes it with focus on the page, tells nothing underneath, and gives focus back', async () => {
        input().blur();
        await key(document.body, { key: 'Escape' });
        expect(isOpen()).toBe(false);
        expect(under).not.toHaveBeenCalled();
        await vi.waitFor(() => expect(document.activeElement?.id).toBe('dock'));
        // Closed: the key belongs to the page again.
        await key(document.body, { key: 'Escape' });
        expect(under).toHaveBeenCalledTimes(1);
    });

    it('a press inside it, outside the box, does not take focus', async () => {
        const press = (el: Element) => { const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; };
        expect(press(dialog()!.querySelector('h3')!)).toBe(true);
        expect(press(dialog()!.querySelector('ul p')!)).toBe(true);
        expect(press(input())).toBe(false);
    });

    it('leaves Escape and Enter to an input method that is composing', async () => {
        for (const k of ['Escape', 'Enter']) {
            await key(input(), { key: k, isComposing: true });
            await key(input(), { key: k, keyCode: 229 } as KeyboardEventInit);
        }
        expect(isOpen()).toBe(true);
        expect(picked).not.toHaveBeenCalled();
        expect(under).not.toHaveBeenCalled();
    });

    it('has the same close button as the other windows, reached with Tab', async () => {
        const esc = dialog()!.querySelector<HTMLButtonElement>('button[aria-label="Close search"]')!;
        // The app's CloseButton itself, not a lookalike: the same markup, X, size and hover.
        expect(dialog()!.textContent).not.toContain('Esc');
        expect(esc.outerHTML).toBe(renderToStaticMarkup(<CloseButton onClick={() => {}} label="Close search" />));
        expect(esc.className).toContain('w-11 h-11');
        await key(input(), { key: 'Tab' });
        expect(document.activeElement).toBe(esc);
        // Enter on it is its own press, not "open the first job".
        await key(esc, { key: 'Enter' });
        expect(picked).not.toHaveBeenCalled();
        await key(esc, { key: 'Tab' });
        expect(document.activeElement).toBe(input());
        await act(async () => esc.click());
        expect(isOpen()).toBe(false);
    });

    it('over paths on the map, Escape leaves the paths alone', async () => {
        useWorldStore.setState({ pathsFrom: '13-2011' });
        await act(async () => root.render(<><CommandPalette items={items} defaultOpen /><WorldBar /></>));
        await key(document.body, { key: 'Escape' });
        expect(useWorldStore.getState().pathsFrom).toBe('13-2011');
        useWorldStore.setState({ pathsFrom: null });
    });
});
