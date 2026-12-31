// @vitest-environment jsdom
/**
 * 1. The year slider rests on a whole year however it was moved, and follows the hand until then.
 * 2. A window gives focus back to the button that opened it when that button never had focus
 *    (Safari: a click leaves focus on the page body). jsdom's click() does not focus either.
 * In real Chromium, Firefox and WebKit: docs/slider-snap-focus/NOTES.md.
 */

import React, { act, useState } from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { YearSlider } from '../components/YearSlider';
import { Modal } from '../components/ui/Modal';
import { CareerPathsHost } from '../components/careerPaths/CareerPathsHost';
import { loadKit } from '../components/kitChunk';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { JUST_PRESSED_MS, windowOpener } from '../utils/windowOpener';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let reduce = false;
const mount = (node: React.ReactNode) => act(async () => root.render(node));
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

beforeAll(() => {
    window.matchMedia = ((query: string) => ({
        matches: reduce && query.includes('reduce'), media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});
beforeEach(() => { root = createRoot(document.body.appendChild(document.createElement('div'))); });
afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
    reduce = false;
    vi.restoreAllMocks();
});

describe('1. the year slider settles on a year', () => {
    beforeEach(() => { vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'] }); });
    afterEach(() => { vi.useRealTimers(); });
    /** Frames of the glide, 16 ms each. */
    const run = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });
    const ruler = () => document.querySelector<HTMLElement>('[role="slider"]')!;
    const year = () => useStore.getState().year;
    /** Where a year stands on the ruler as jsdom has it: 264px wide from 0, 18px kept at each end. */
    const at = (y: number) => 18 + ((y - 2025) / 10) * (264 - 36);
    const pointer = (type: string, y: number) => act(async () => {
        ruler().dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: at(y) }));
    });
    const drag = async (to: number) => {
        await pointer('pointerdown', year());
        for (let i = 1; i <= 4; i++) await pointer('pointermove', year() + ((to - year()) * i) / 4);
    };
    const key = (k: string) => act(async () => { ruler().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });
    /** The pointer, the number, the highlighted label and the peaks (the store's year). */
    const shows = (y: number) => {
        expect(year()).toBe(y);
        expect(ruler().getAttribute('aria-valuenow')).toBe(String(y * 10));
        expect(ruler().getAttribute('aria-label')).toBe(`Timeline Slider, currently ${y}`);
        const mark = Number(/translateX\((-?[\d.]+)px\)/.exec(document.querySelector<HTMLElement>('.tms-mark')!.style.transform)![1]);
        expect(mark).toBeCloseTo(at(y) - 132, 2);
        const label = document.querySelector('.tms-hour[data-current]');
        if (label) expect(label.textContent).toBe(String(y));
    };
    /** It comes to rest on `y`, and stays there. */
    const restsOn = async (y: number) => {
        await run(2000);
        shows(y);
        await run(2000);
        shows(y);
    };
    const start = async (y: number) => {
        useStore.getState().setYear(y);
        await mount(<YearSlider />);
    };

    for (const [from, to, rest] of [[2028, 2029.4, 2029], [2028, 2029.6, 2030], [2031, 2030.47, 2030], [2025, 2025.3, 2025], [2035, 2034.6, 2035], [2033, 2040, 2035], [2027, 2020, 2025]]) {
        it(`dragged from ${from} and let go at ${to}: ${rest}`, async () => {
            await start(from);
            await drag(to);
            const held = Math.min(2035, Math.max(2025, to));
            expect(Math.abs(year() - held)).toBeLessThanOrEqual(0.11); // with the hand, in tenths
            await pointer('pointerup', to);
            await restsOn(rest);
        });
    }

    it('the glide goes one way, passes through the tenths and never shows another year', async () => {
        await start(2028);
        await drag(2029.4);
        const seen: number[] = [];
        const stop = useStore.subscribe((s) => { seen.push(s.year); });
        await pointer('pointerup', 2029.4);
        await restsOn(2029);
        stop();
        expect(seen).toEqual([...seen].sort((a, b) => b - a));
        expect(new Set(seen).size).toBeGreaterThan(3);
        expect(new Set(seen.map(Math.round))).toEqual(new Set([2029]));
    });

    it('while the hand is down the number is the year it would settle on, right up to the half', async () => {
        await start(2031);
        await drag(2030.47);
        expect(Math.round(year())).toBe(2030);
        await pointer('pointermove', 2030.53);
        expect(Math.round(year())).toBe(2031);
    });

    it('a press between two marks: a quick one settles on the nearest, a held one waits under the hand', async () => {
        await start(2027);
        await pointer('pointerdown', 2029.6);
        await pointer('pointerup', 2029.6);
        await restsOn(2030);
        await pointer('pointerdown', 2032.4);
        await run(2000);
        expect(Math.abs(year() - 2032.4)).toBeLessThanOrEqual(0.11);
        await pointer('pointerup', 2032.4);
        await restsOn(2032);
    });

    it('grabbed again during the glide, it goes with the hand and settles again', async () => {
        await start(2025);
        await key('End');
        await run(130);
        const mid = year();
        expect(mid).toBeLessThan(2035);
        await pointer('pointerdown', mid);
        await pointer('pointermove', 2031.4);
        expect(Math.abs(year() - 2031.4)).toBeLessThanOrEqual(0.11);
        await pointer('pointerup', 2031.4);
        await restsOn(2031);
    });

    it('a sideways swipe moves as far as the fingers, however small its steps, then settles', async () => {
        await start(2028);
        // 2.28px is a tenth of a year here: every event is worth less than a tenth.
        for (let i = 0; i < 32; i++) {
            await act(async () => { ruler().dispatchEvent(new WheelEvent('wheel', { deltaX: 1, bubbles: true, cancelable: true })); });
        }
        expect(Math.abs(year() - 2029.4)).toBeLessThanOrEqual(0.11);
        await restsOn(2029);
    });

    it('arrow keys move one year, Home and End go to the ends, and it stops there', async () => {
        await start(2027);
        for (const [k, y] of [['ArrowRight', 2028], ['ArrowUp', 2029], ['ArrowLeft', 2028], ['ArrowDown', 2027], ['End', 2035], ['ArrowRight', 2035], ['ArrowLeft', 2034], ['Home', 2025], ['ArrowLeft', 2025]] as const) {
            await key(k);
            await restsOn(y);
        }
        await key('ArrowRight');
        await key('ArrowRight');
        await key('ArrowRight');
        await restsOn(2028);
    });

    it('with reduced motion it is on the year at once', async () => {
        reduce = true;
        await start(2028);
        await drag(2029.6);
        await pointer('pointerup', 2029.6);
        shows(2030);
        await key('ArrowLeft');
        shows(2029);
        await pointer('pointerdown', 2032.4);
        shows(2032);
        await pointer('pointerup', 2032.4);
        shows(2032);
    });
});

describe('2. focus goes back to the button that was pressed', () => {
    const $ = (id: string) => document.getElementById(id)!;
    const press = (id: string) => act(async () => { $(id).click(); });
    const escape = () => act(async () => {
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    const bodyHasFocus = () => expect(document.activeElement).toBe(document.body);

    const App: React.FC<{ opener?: boolean }> = ({ opener = true }) => {
        const [open, setOpen] = useState(false);
        return (
            <>
                {opener && <button id="opener" onClick={() => setOpen(true)}><svg id="icon" /></button>}
                <button id="other">Other</button>
                <p id="text">Text</p>
                <Modal isOpen={open} onClose={() => setOpen(false)} title="Window"><button id="inside">Inside</button></Modal>
            </>
        );
    };

    for (const kit of [false, true]) {
        describe(kit ? 'the kit window' : 'the window before the kit has loaded', () => {
            beforeEach(async () => { if (kit) await loadKit(); });
            const opened = async () => { await wait(60); expect(document.querySelector('[role="dialog"]')!.contains(document.activeElement)).toBe(true); };

            it('opened by a press that left focus on the body', async () => {
                await mount(<App />);
                bodyHasFocus();
                await press('opener');
                await opened();
                await escape();
                expect(document.activeElement).toBe($('opener'));
            });

            it('a control that has focus is still the one that gets it back', async () => {
                await mount(<App />);
                $('other').focus();
                await press('opener');
                await opened();
                await escape();
                expect(document.activeElement).toBe($('other'));
            });

            it('an opener that is gone by then gets nothing', async () => {
                await mount(<App />);
                await press('opener');
                await opened();
                const gone = $('opener');
                await mount(<App opener={false} />);
                await escape();
                expect(gone.isConnected).toBe(false);
                expect(document.activeElement).not.toBe(gone);
            });
        });
    }

    it('Career Paths: back to the pressed button, but not after "Open job details"', async () => {
        await mount(<><button id="paths" onClick={() => useWorldStore.getState().openCareerPaths()}>Career Paths</button><CareerPathsHost /></>);
        const close = (opts?: { restoreFocus?: boolean }) => act(async () => useWorldStore.getState().closeCareerPaths(opts));
        bodyHasFocus();
        await press('paths');
        await close();
        expect(document.activeElement).toBe($('paths'));
        $('paths').blur();
        await press('paths');
        await close({ restoreFocus: false });
        expect(document.activeElement).not.toBe($('paths'));
    });

    it('only the control just pressed counts: not an old press, nor one before a press on something else', async () => {
        await mount(<App />);
        await act(async () => { $('icon').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
        await escape();
        (document.activeElement as HTMLElement).blur();
        expect(windowOpener()).toBe($('opener')); // the button, not the icon in it
        await press('text');
        expect(windowOpener()).toBeNull();
        await press('other');
        expect(windowOpener()).toBe($('other'));
        const now = performance.now();
        vi.spyOn(performance, 'now').mockReturnValue(now + JUST_PRESSED_MS + 1);
        expect(windowOpener()).toBeNull();
    });
});
