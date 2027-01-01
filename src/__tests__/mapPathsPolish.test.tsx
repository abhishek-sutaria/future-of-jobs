// @vitest-environment jsdom
/**
 * Paths mode polish: the list of jobs in the paths bar (rows match the pins, in
 * order; hover and click link row, pin and card), no target text labels on the
 * map, the header's planning group and its Help menu. No test may reach
 * /api/claude.
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRoot, type Root } from 'react-dom/client';
import { PathsBarHost, PathsCardHost } from '../components/mapPaths/PathsHosts';
import { HelpMenu, HELP_ITEMS } from '../components/HelpMenu';
import { HelpMenuButton } from '../components/HelpMenuButton';
import { pathsScreen } from '../components/world/pathsScreen';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { PATH_GROUP_LABEL, type PathsData, type PathsLink } from '../utils/mapPaths';
import { pinNumber } from '../utils/mapPathsPins';
import { WORLD_LEVEL } from '../utils/worldLevel';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;
let fetchSpy: ReturnType<typeof vi.fn>;
let phone = false;
let short = false;
const initialWorld = useWorldStore.getState();

const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T & HTMLElement>(sel);
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const testid = (id: string) => q(`[data-testid="${id}"]`);
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
async function until(cond: () => unknown, what: string) {
    for (let i = 0; i < 300; i++) {
        if (cond()) return;
        await tick();
    }
    throw new Error(`timed out waiting for ${what}`);
}
const click = (el: Element | null) => {
    if (!el) throw new Error('nothing to click');
    return act(async () => { (el as HTMLElement).click(); });
};
const render = (node: React.ReactNode) => act(async () => root.render(node));
const world = () => useWorldStore.getState();
const over = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); });
const out = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })); });
const key = (el: Element, k: string) => act(async () => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });

beforeAll(() => {
    window.matchMedia = ((query: string) => ({
        matches: query.includes('prefers-reduced-motion') ? true
            : query.includes('max-height: 480px') ? short
                : query.includes('max-width: 767px') || query.includes('pointer: coarse') ? phone : false,
        media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
    phone = false;
    short = false;
    fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    useWorldStore.setState(initialWorld, true);
    useStore.setState({ selectedJob: null, mapView: 'globe', route: 'map' });
    pathsScreen.hoverOut = false;
    pathsScreen.opener = null;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
    const urls = fetchSpy.mock.calls.map((c) => String(c[0]));
    vi.unstubAllGlobals();
    expect(urls.filter((u) => u.includes('/api/claude'))).toEqual([]);
});

const link = (to: string, direction: PathsLink['direction'], index: number): PathsLink => ({
    to, tier: 'Primary-Short', index, jobZone: direction === 'up' ? 5 : direction === 'down' ? 3 : direction === 'same' ? 4 : null, direction,
});
const NURSE: PathsData = {
    soc: '29-1141',
    jobZone: 4,
    links: [
        link('29-1171', 'up', 1), link('29-1151', 'up', 2), link('29-2061', 'down', 3), link('29-1126', 'same', 4),
        link('29-1122', null, 5), link('29-1071', 'up', 6), link('29-2043', 'down', 7),
    ],
};

async function showBar(data: PathsData = NURSE) {
    await act(async () => {
        useWorldStore.setState({ pathsFrom: data.soc, pathsTrail: [{ soc: data.soc, key: null }], pathsStatus: 'loading', pathsPrevLevel: WORLD_LEVEL });
        world().setPathsData(data.soc, data);
    });
    await render(<><PathsBarHost /><PathsCardHost /></>);
    await until(() => testid('paths-chips'), 'the paths bar');
}
const rows = () => qa('[data-testid="paths-row"]');

describe('the list under the chips', () => {
    it('has one row per shown target, in the pins’ order, “number · Title · step”', async () => {
        await showBar();
        const shown = world().pathsSelection!.shown;
        expect(shown).toHaveLength(5);
        expect(rows().map((r) => r.dataset.key)).toEqual(shown.map((t) => t.key));
        rows().forEach((row, i) => {
            const t = shown[i];
            // The pin number, in the target's own colour, then the title, then the step.
            const pin = row.querySelector('span[aria-hidden="true"]') as HTMLElement;
            expect(pin.textContent).toBe(String(pinNumber(i)));
            expect(pin.style.backgroundColor).not.toBe('');
            expect(row.textContent).toBe(`${pinNumber(i)}${t.title} · ${PATH_GROUP_LABEL[t.group]}`);
        });
        // All four wordings are the chips' own.
        expect(new Set(shown.map((t) => PATH_GROUP_LABEL[t.group])).size).toBeGreaterThan(1);
    });

    it('follows the chips and Show all: rows are always exactly the shown targets', async () => {
        await showBar();
        await click(testid('paths-chip-up'));
        expect(rows().map((r) => r.dataset.key)).toEqual(world().pathsSelection!.shown.map((t) => t.key));
        await click(testid('paths-chip-up'));
        await click(testid('paths-show-all'));
        expect(rows()).toHaveLength(7);
        expect(rows().map((r) => r.dataset.key)).toEqual(world().pathsSelection!.shown.map((t) => t.key));
    });

    it('a “Level not available” row says so, and its pin is gray with a dashed outline', async () => {
        await showBar();
        const none = world().pathsSelection!.shown.findIndex((t) => t.group === 'none');
        expect(none).toBeGreaterThanOrEqual(0);
        const row = rows()[none];
        expect(row.textContent).toContain(`· ${PATH_GROUP_LABEL.none}`);
        const pin = row.querySelector('span[aria-hidden="true"]') as HTMLElement;
        expect(pin.style.border).toContain('dashed');
        expect(pin.style.backgroundColor).toBe('rgb(148, 163, 184)');
    });

    it('rows are buttons in the tab order (Enter opens the card); the list has a name', async () => {
        await showBar();
        for (const row of rows()) {
            expect(row.tagName).toBe('BUTTON');
            expect(row.getAttribute('type')).toBe('button');
            expect(row.tabIndex).toBeGreaterThanOrEqual(0);
        }
        expect(testid('paths-list')!.getAttribute('aria-label')).toBeTruthy();
    });

    it('hovering a row lights that target (line and pin) and the row; leaving clears it', async () => {
        await showBar();
        const target = world().pathsSelection!.shown[2];
        await over(rows()[2]);
        expect(world().pathsHover).toBe(target.key);
        expect(rows().map((r) => r.dataset.lit)).toEqual(['false', 'false', 'true', 'false', 'false']);
        await out(rows()[2]);
        expect(world().pathsHover).toBeNull();
        expect(rows().every((r) => r.dataset.lit === 'false')).toBe(true);
    });

    it('focusing a row lights it too, as hover does (keyboard)', async () => {
        await showBar();
        await act(async () => rows()[1].focus());
        expect(world().pathsHover).toBe(world().pathsSelection!.shown[1].key);
        await act(async () => rows()[1].blur());
        expect(world().pathsHover).toBeNull();
    });

    it('hovering a pin on the map (the store’s pathsHover) highlights the matching row', async () => {
        await showBar();
        const target = world().pathsSelection!.shown[3];
        await act(async () => world().setPathsHover(target.key));
        expect(rows().map((r) => r.dataset.lit)).toEqual(['false', 'false', 'false', 'true', 'false']);
        await act(async () => world().setPathsHover(null));
        expect(rows().every((r) => r.dataset.lit === 'false')).toBe(true);
    });

    it('clicking a row opens the pinned card at that pin, and the row stays lit while it is open', async () => {
        await showBar();
        const pin = document.createElement('div');
        pin.dataset.pathPin = world().pathsSelection!.shown[1].key;
        pin.getBoundingClientRect = () => ({ left: 100, top: 200, width: 20, height: 20, right: 120, bottom: 220, x: 100, y: 200, toJSON: () => ({}) });
        document.body.appendChild(pin);
        await click(rows()[1]);
        const target = world().pathsSelection!.shown[1];
        expect(world().pathsCard).toMatchObject({ key: target.key, soc: target.soc, pinned: true, x: 110, y: 210 });
        await until(() => testid('paths-card'), 'the card');
        expect(testid('paths-card-title')!.textContent).toBe(target.title);
        expect(rows()[1].dataset.lit).toBe('true');
        // Closing the card gives focus back to the row that opened it.
        await click(q('[data-paths-card] button[aria-label="Close"]'));
        expect(world().pathsCard).toBeNull();
        expect(document.activeElement).toBe(rows()[1]);
    });

    it('a pin that is not drawn yet falls back to the row’s own spot', async () => {
        await showBar();
        await click(rows()[0]);
        expect(world().pathsCard).toMatchObject({ key: world().pathsSelection!.shown[0].key, pinned: true });
    });

    it('is open on a desktop with no “Jobs” button', async () => {
        await showBar();
        expect(testid('paths-jobs-toggle')).toBeNull();
        expect(testid('paths-list')).not.toBeNull();
    });

    it('on a phone it is collapsed behind “Jobs (N)”, which opens and closes it', async () => {
        phone = true;
        await showBar();
        expect(testid('paths-list')).toBeNull();
        const toggle = testid('paths-jobs-toggle')!;
        expect(toggle.textContent).toBe('Jobs (5)');
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        await click(toggle);
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        expect(rows()).toHaveLength(5);
        expect(toggle.getAttribute('aria-controls')).toBe(q('[data-testid="paths-list-box"]')!.id);
        await click(toggle);
        expect(testid('paths-list')).toBeNull();
    });

    it('on a short landscape phone it is collapsed too, and the count follows Show all', async () => {
        short = true;
        await showBar();
        expect(testid('paths-list')).toBeNull();
        await click(testid('paths-show-all'));
        expect(testid('paths-jobs-toggle')!.textContent).toBe('Jobs (7)');
    });

    it('the box is 340px wide on a desktop, full width on a phone', async () => {
        await showBar();
        expect(testid('paths-bar')!.className).toContain('md:w-[340px]');
        expect(testid('paths-bar')!.className).toContain('w-full');
        expect(testid('paths-bar')!.className).not.toContain('w-[34rem]');
    });

    it('its list scrolls inside the box', async () => {
        await showBar();
        expect(testid('paths-list')!.className).toContain('overflow-y-auto');
    });
});

describe('no target labels on the map', () => {
    const src = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');

    it('WorldMarkers labels only the origin, names no target, and has no hover popup for a peak in Paths mode', () => {
        const markers = src('components/world/WorldMarkers.tsx');
        expect(markers).toMatch(/if \(pathsSelection\) return new Set\(\[pathsSelection\.originKey\]\)/);
        expect(markers).toMatch(/\[pathsSelection\.originKey\]\s*\.map\(\(key\) => scene\.peakByKey\.get\(key\)\)/);
        expect(markers).not.toMatch(/data-path-target/);
        expect(markers).toMatch(/!pathsSelection\) extra\.add\(hoveredId\)/);
        // The origin's label never keeps a nudge it took while the picture slid.
        expect(markers).toMatch(/labelOffsets\.current\.delete\(pathsSelectionRef\.current\.originKey\)/);
    });

    it('the pins are page elements numbered in shown order, 20px, with a dashed outline for “none”', () => {
        const arcs = src('components/world/PathArcs.tsx');
        expect(arcs).toMatch(/pinNumber\(i\)/);
        expect(arcs).toMatch(/PIN_SIZE/);
        expect(arcs).toMatch(/dashed \? 'dashed' : 'solid'/);
        expect(arcs).toMatch(/layoutPins\(pins\)/);
        expect(arcs).not.toMatch(/pointer-events:auto/);
        // The layer the pins live in takes no pointer.
        expect(arcs).toMatch(/pointer-events:none/);
    });

    it('a click or hover is tested against the pins first', () => {
        const markers = src('components/world/WorldMarkers.tsx');
        expect(markers).toMatch(/hitPathTarget\(x, y, pathsScreen\.pins/);
    });
});

describe('the header: planning group and Help', () => {
    const props = { onOpenSkillsModal: () => {}, onOpenStartupIdeasModal: () => {}, onStartTour: () => {}, onOpenStudentGuide: () => {}, onOpenHealthCheck: () => {}, onShowMethodology: () => {}, onOpenAbout: () => {} };
    const html = async () => {
        const { Header } = await import('../components/Header');
        return new DOMParser().parseFromString(renderToStaticMarkup(<Header {...props} />), 'text/html');
    };
    const names = (el: Element) => [...el.querySelectorAll('button')].map((b) => (b.textContent ?? '').trim() || b.getAttribute('aria-label'));

    it('desktop: the Tools group reads My Skills, Startup Ideas, Career Paths, in that order', async () => {
        const doc = await html();
        const tools = doc.querySelector('[role="group"][aria-label="Tools"]')!;
        expect(names(tools)).toEqual(['My Skills', 'Startup Ideas', 'Career Paths']);
        // Same style as its neighbours.
        const buttons = [...tools.querySelectorAll('button')];
        expect(new Set(buttons.map((b) => b.className.replace(/\s+/g, ' ')))).toHaveProperty('size', 1);
        expect(tools.querySelector('[data-testid="header-career-paths"]')).not.toBeNull();
    });

    it('desktop: the Guide and Tour buttons are one Help button; Search is one icon in the dock', async () => {
        const doc = await html();
        const text = (doc.body.textContent ?? '');
        expect(doc.querySelector('[data-testid="help-menu-button"]')!.textContent).toContain('Help');
        expect(doc.querySelector('[aria-label="Take a guided tour"]')).toBeNull();
        expect(text).not.toMatch(/\bGuide\b/);
        expect(text).not.toMatch(/\bTour\b/);
        // Iteration 2 (audit Section C): one dock, one row; Search opens the Cmd/Ctrl+K palette.
        const search = doc.querySelector('[data-tour="tour-search"]')!;
        expect(search.getAttribute('aria-label')).toBe('Search jobs');
        const dock = doc.querySelector('[data-tour="tour-toggle"]')!.parentElement!;
        expect(dock.contains(search)).toBe(true);
        expect(search.closest('[role="group"][aria-label="Tools"]')).toBeNull();
    });

    it('phone: a one-tap Career Paths button stays after the search, and the tour is in More', async () => {
        phone = true;
        const doc = await html();
        const search = doc.querySelector('[data-tour="tour-search"]')!;
        expect(search.parentElement!.querySelector('[data-testid="header-career-paths"]')).not.toBeNull();
        // The Career Paths button comes after Search in the dock.
        const order = [...search.parentElement!.querySelectorAll('button')];
        expect(order.indexOf(doc.querySelector<HTMLButtonElement>('[data-testid="header-career-paths"]')!)).toBeGreaterThan(order.indexOf(search as HTMLButtonElement));
        // The tour's own button left the phone dock for the More drawer (coss Drawer), where its row keeps an icon.
        expect(doc.querySelector('[data-testid="more-button"]')).not.toBeNull();
        expect(readFileSync(join(__dirname, '..', 'components/MobileMoreSheet.tsx'), 'utf8')).toMatch(/label: 'Take the tour', icon: <Icon/);
        // Step 5: the tour's icon is not Sources' "i", in the More sheet and in the Help menu.
        const sheet = readFileSync(join(__dirname, '..', 'components/MobileMoreSheet.tsx'), 'utf8');
        const tourIcon = sheet.match(/label: 'Take the tour', icon: <(Icon\w+)/)![1];
        const sourcesIcon = sheet.match(/label: 'Sources', icon: <(Icon\w+)/)![1];
        expect(tourIcon).not.toBe(sourcesIcon);
        expect(readFileSync(join(__dirname, '..', 'components/HelpMenu.tsx'), 'utf8')).toContain(`return <${tourIcon} size={14}`);
        expect(doc.querySelector('[data-testid="help-menu-button"]')).toBeNull();
        expect(doc.querySelector('[role="group"][aria-label="Tools"] [data-testid="header-career-paths"]')).toBeNull();
    });

    it('the guided tour has no step on a button that moved, and every target it names exists', async () => {
        const tour = readFileSync(join(__dirname, '..', 'components/GuidedTour.tsx'), 'utf8');
        const header = readFileSync(join(__dirname, '..', 'components/Header.tsx'), 'utf8');
        const targets = [...tour.matchAll(/target: '(tour-[a-z-]+)'/g)].map((m) => m[1]);
        expect(targets.length).toBeGreaterThan(0);
        const everything = ['components/Header.tsx', 'components/UI.tsx', 'components/YearSlider.tsx', 'components/WorldBar.tsx', 'components/HelpMenu.tsx']
            .map((f) => readFileSync(join(__dirname, '..', f), 'utf8')).join('\n');
        for (const t of targets) expect(everything, t).toContain(t);
        // The planning group still carries the Skills step's target.
        expect(header).toContain('data-tour="tour-skills"');
    });
});

describe('the Help menu', () => {
    const calls = { guide: 0, tour: 0, about: 0 };
    beforeEach(() => { calls.guide = 0; calls.tour = 0; calls.about = 0; });
    const props = {
        onOpenStudentGuide: () => { calls.guide++; },
        onStartTour: () => { calls.tour++; },
        onOpenAbout: () => { calls.about++; },
        buttonClassName: 'b',
    };
    const mount = async () => {
        await render(<HelpMenu {...props} />);
    };
    // The menu moves focus to its first item in a requestAnimationFrame loop after it opens
    // (HelpMenu's open effect). Keys sent before that land on <body>, which the menu never
    // sees: that race made the Esc and Tab tests flaky. So wait, frame by frame, until an
    // item really has focus, and say so if it never does.
    const onItem = () => document.activeElement?.getAttribute('role') === 'menuitem';
    const frames = async () => {
        for (let i = 0; i < 30 && !onItem(); i++) {
            await act(async () => { await new Promise((r) => requestAnimationFrame(() => r(null))); });
        }
        expect(onItem(), 'a menu item has focus').toBe(true);
    };
    const button = () => testid('help-menu-button')!;

    it('is closed to start, with the right aria on its button', async () => {
        await mount();
        expect(button().getAttribute('aria-haspopup')).toBe('menu');
        expect(button().getAttribute('aria-expanded')).toBe('false');
        expect(q('[role="menu"]')).toBeNull();
    });

    it('opens on click: a menu named Help with “Student Guide”, “Take the tour” and “About”; the button points at it', async () => {
        await mount();
        await click(button());
        await frames();
        const menu = q('[role="menu"]')!;
        expect(menu.getAttribute('aria-label')).toBe('Help');
        expect(button().getAttribute('aria-expanded')).toBe('true');
        expect(button().getAttribute('aria-controls')).toBe(menu.id);
        const items = qa('[role="menuitem"]');
        expect(items.map((i) => i.querySelector('span span')!.textContent)).toEqual(['Student Guide', 'Take the tour', 'About']);
        expect(HELP_ITEMS.map((i) => i.label)).toEqual(['Student Guide', 'Take the tour']);
        // The first item takes focus.
        expect(document.activeElement).toBe(items[0]);
    });

    it('has no “AI & Future of Work” item: that old window is gone (Iteration 2, Step 3)', async () => {
        await mount();
        await click(button());
        expect(testid('help-item-intro')).toBeNull();
        expect(q('[role="menu"]')!.textContent).not.toContain('AI & Future of Work');
    });

    it('“Student Guide” opens the guide and closes the menu', async () => {
        await mount();
        await click(button());
        await click(testid('help-item-guide'));
        expect(calls).toEqual({ guide: 1, tour: 0, about: 0 });
        expect(q('[role="menu"]')).toBeNull();
    });

    it('“Take the tour” starts the tour and closes the menu', async () => {
        await mount();
        await click(button());
        await click(testid('help-item-tour'));
        expect(calls).toEqual({ guide: 0, tour: 1, about: 0 });
        expect(q('[role="menu"]')).toBeNull();
        expect(button().getAttribute('aria-expanded')).toBe('false');
    });

    it('Esc closes it, gives focus back to the button, and nothing else sees the key', async () => {
        await mount();
        await click(button());
        await frames();
        const outer = vi.fn();
        document.addEventListener('keydown', outer);
        await key(document.activeElement!, 'Escape');
        document.removeEventListener('keydown', outer);
        expect(q('[role="menu"]')).toBeNull();
        expect(document.activeElement).toBe(button());
        expect(outer).not.toHaveBeenCalled();
    });

    it('an outside click closes it', async () => {
        await mount();
        await click(button());
        await act(async () => { document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); });
        expect(q('[role="menu"]')).toBeNull();
    });

    it('arrow keys move between the items, Home and End jump, and ArrowDown on the button opens it', async () => {
        await mount();
        await key(button(), 'ArrowDown');
        await frames();
        const [guide, tour, about] = qa('[role="menuitem"]');
        expect(document.activeElement).toBe(guide);
        await key(guide, 'ArrowDown');
        expect(document.activeElement).toBe(tour);
        await key(tour, 'ArrowDown');
        expect(document.activeElement).toBe(about);
        await key(about, 'ArrowDown');
        expect(document.activeElement).toBe(guide);
        await key(guide, 'ArrowUp');
        expect(document.activeElement).toBe(about);
        await key(about, 'Home');
        expect(document.activeElement).toBe(guide);
        await key(guide, 'End');
        expect(document.activeElement).toBe(about);
    });

    it('loads on the first press: a light button until then, then the menu, already open, in its place', async () => {
        await render(<HelpMenuButton {...props} />);
        expect(q('[role="menu"]')).toBeNull();
        expect(button().getAttribute('aria-haspopup')).toBe('menu');
        expect(button().getAttribute('aria-expanded')).toBe('false');
        expect(button().getAttribute('data-tour')).toBe('tour-help');
        await click(button());
        await act(async () => { await import('../components/HelpMenu'); });
        await frames();
        expect(qa('[role="menuitem"]').map((i) => i.querySelector('span span')!.textContent)).toEqual(['Student Guide', 'Take the tour', 'About']);
        expect(button().getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(qa('[role="menuitem"]')[0]);
    });

    it('Tab out of the menu closes it', async () => {
        await mount();
        await click(button());
        await frames();
        await key(document.activeElement!, 'Tab');
        expect(q('[role="menu"]')).toBeNull();
    });

    it('Esc with the menu open does not leave Paths mode or go up a level (WorldBar leaves the key to the menu)', () => {
        const bar = readFileSync(join(__dirname, '..', 'components/WorldBar.tsx'), 'utf8');
        const esc = bar.indexOf("document.querySelector('[data-help-menu]')");
        expect(esc).toBeGreaterThan(0);
        expect(esc).toBeLessThan(bar.indexOf('if (world.pathsFrom) {'));
    });
});
