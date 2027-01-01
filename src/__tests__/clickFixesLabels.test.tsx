// @vitest-environment jsdom
/**
 * Click fixes 1: a press on a hovered job name opens that job, wherever on its card.
 * The real WorldMarkers, on a field's stage, with three.js drawing left out: the press
 * itself ends the hover (OrbitControls) and shrinks the card, as in the app.
 * In real Firefox, Chromium and WebKit: docs/click-fixes/NOTES.md.
 */

import React, { act } from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { PerspectiveCamera, Vector3 } from 'three';

const three = vi.hoisted(() => ({ canvas: null as unknown as HTMLCanvasElement, gl: null as unknown, camera: null as unknown, frame: null as null | ((s: unknown) => void) }));
vi.mock('@react-three/fiber', () => ({
    useFrame: (fn: (s: unknown) => void) => { three.frame = fn; },
    useThree: (pick: (s: unknown) => unknown) => pick({ gl: three.gl, get: getThree }),
}));
const getThree = () => ({ camera: three.camera });
vi.mock('@react-three/drei', () => ({ Html: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import { WorldMarkers } from '../components/world/WorldMarkers';
import { buildWorldScene } from '../components/world/worldScene';
import { stageFraming } from '../components/world/framing';
import { worldView, resetWorldView } from '../components/world/worldView';
import { createLabelPress, PRESS_MAX_MS, PRESS_SLOP_PX } from '../components/world/labelPress';
import { bakeStage, STAGE_BLEND, STAGE_BLEND_POWER, stageSegments } from '../utils/stageBake';
import { buildStage, stageEdgeBand } from '../utils/stageLayout';
import { fieldLevel, WORLD_LEVEL } from '../utils/worldLevel';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('createLabelPress', () => {
    it('gives back the label the press began on, once', () => {
        const press = createLabelPress<string>();
        press.down(100, 100, 0, 'loan officer');
        expect(press.up(103, 104, 110)).toEqual({ label: 'loan officer' });
        expect(press.up(103, 104, 120)).toBeNull();
    });

    it('a press on no label is still a click', () => {
        const press = createLabelPress<string>();
        press.down(100, 100, 0, null);
        expect(press.up(100, 100, 110)).toEqual({ label: null });
    });

    it('a drag, a long press or a dropped press is nothing', () => {
        const press = createLabelPress<string>();
        press.down(100, 100, 0, 'a');
        expect(press.up(100 + PRESS_SLOP_PX, 100, 110)).toBeNull();
        press.down(100, 100, 0, 'a');
        expect(press.up(100, 100, PRESS_MAX_MS)).toBeNull();
        press.down(100, 100, 0, 'a');
        press.drop();
        expect(press.up(100, 100, 110)).toBeNull();
    });
});

describe('a job name on a field', () => {
    const W = 1470;
    const H = 801;
    const CHIP = 18;
    const CARD = 52;
    const scene = buildWorldScene(useStore.getState().jobs);
    const stage = buildStage(fieldLevel('13'), scene)!;
    let root: Root;
    let host: HTMLDivElement;
    let openRole: ReturnType<typeof vi.fn>;
    const realOpenRole = useWorldStore.getState().openRole;

    // A name is a chip at rest and a card, with its jobs and growth, while hovered.
    const isCard = (el: HTMLElement) => /growth|jobs/.test(el.textContent ?? '');
    const frame = () => act(async () => three.frame!({ camera: three.camera, size: { width: W, height: H } }));
    const fire = (type: string, x: number, y: number, pointerType = 'mouse') => act(async () => {
        const e = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });
        Object.defineProperty(e, 'pointerType', { value: pointerType });
        three.canvas.dispatchEvent(e);
    });
    const setOrbiting = (on: boolean) => act(async () => useStore.getState().setIsOrbiting(on));
    const cards = () => [...host.querySelectorAll<HTMLElement>('.foj-label-fade')].filter(isCard);

    beforeAll(() => {
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return isCard(this) ? CARD : CHIP; });
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => 130);
    });
    beforeEach(async () => {
        const framing = stageFraming(45);
        const camera = new PerspectiveCamera(45, W / H, 0.1, 2000);
        camera.position.set(...framing.position);
        camera.lookAt(new Vector3(...framing.target));
        camera.updateMatrixWorld();
        three.camera = camera;
        three.canvas = document.body.appendChild(document.createElement('canvas'));
        three.gl = { domElement: three.canvas };
        three.canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: W, bottom: H, width: W, height: H, x: 0, y: 0 }) as DOMRect;
        worldView.map = { ...stage.map };
        worldView.surfaces.set(stage.key, { stage, bake: bakeStage(stage, stageSegments(stage.outline, 64), STAGE_BLEND, STAGE_BLEND_POWER, stageEdgeBand(stage)) });
        openRole = vi.fn();
        useStore.setState({ mapView: 'globe', isOrbiting: false });
        useWorldStore.setState({ ...fieldLevel('13'), drawnStage: stage, labels: { ...useWorldStore.getState().labels, level: 'field', families: false, fields: false, jobs: true } as never, openRole: openRole as never });
        // OrbitControls is on the canvas before the labels: its press ends the hover first.
        three.canvas.addEventListener('pointerdown', () => useStore.getState().setIsOrbiting(true));
        vi.spyOn(console, 'error').mockImplementation(() => {}); // three.js elements in a plain DOM
        host = document.body.appendChild(document.createElement('div'));
        root = createRoot(host);
        await act(async () => root.render(<WorldMarkers scene={scene} />));
        await frame();
        await frame();
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        document.body.innerHTML = '';
        worldView.surfaces.clear();
        resetWorldView();
        useStore.setState({ isOrbiting: false });
        useWorldStore.setState({ ...WORLD_LEVEL, drawnStage: null, openRole: realOpenRole });
    });

    const openTitle = () => (cards().length === 1 ? cards()[0].querySelector('span')!.textContent! : null);
    const moveTo = async (x: number, y: number) => { await fire('pointermove', x, y); await frame(); };
    const away = () => moveTo(5, 5);

    /** A point on a name whose card opens there and is a card's height tall, with how far up and down the card reaches from it. */
    const findCard = async () => {
        for (let y = 150; y < 620; y += 12) {
            for (let x = 300; x < 1200; x += 60) {
                await away();
                await moveTo(x, y);
                const title = openTitle();
                if (!title) continue;
                const reach = async (dir: 1 | -1) => {
                    await away();
                    await moveTo(x, y);
                    let n = 0;
                    while (n < CARD) { await moveTo(x, y + dir * (n + 1)); if (openTitle() !== title) break; n++; }
                    return n;
                };
                const up = await reach(-1);
                const down = await reach(1);
                // Its own card, not the hill under it, which reaches further.
                if (up + down >= CARD - 4 && up + down <= CARD) return { title, x, y, up, down };
            }
        }
        throw new Error('no card opened');
    };
    const opened = () => openRole.mock.calls.map(([e]) => (e as { title: string }).title);

    it('opens from the top, the middle and the bottom of its card, though the press shrinks it', async () => {
        const { title, x, y, up, down } = await findCard();
        for (const at of [y - up, y, y + down]) {
            await away();
            await moveTo(x, y);
            await moveTo(x, at);
            expect(openTitle()).toBe(title);
            await fire('pointerdown', x, at);
            await frame();
            expect(cards()).toHaveLength(0);
            await fire('pointerup', x, at);
            await setOrbiting(false);
        }
        expect(opened()).toEqual([title, title, title]);
    });

    it('a drag, a cancelled pointer and a change of level open nothing', async () => {
        const { x, y } = await findCard();
        await away();
        await moveTo(x, y);
        await fire('pointerdown', x, y);
        await fire('pointerup', x + 40, y);
        await fire('pointerdown', x, y);
        await fire('pointercancel', x, y);
        await fire('pointerup', x, y);
        await fire('pointerdown', x, y);
        await act(async () => useWorldStore.setState({ ...fieldLevel('11') }));
        await act(async () => useWorldStore.setState({ ...fieldLevel('13') }));
        await fire('pointerup', x, y);
        expect(openRole).not.toHaveBeenCalled();
        // The same press, let go in place, does open it.
        await fire('pointerdown', x, y);
        await fire('pointerup', x, y);
        expect(openRole).toHaveBeenCalledTimes(1);
    });

    /** A finger lifting: true when the page used the tap, so the browser sends no click after it. */
    const liftUsesTap = () => {
        const e = new Event('touchend', { bubbles: true, cancelable: true });
        three.canvas.dispatchEvent(e);
        return e.defaultPrevented;
    };

    it('a tap that opens a job keeps its click from the panel under the finger; no other touch or click is used up', async () => {
        const { title, x, y } = await findCard();
        // On touch a name is a chip: its middle is where the card was found.
        await away();
        await fire('pointerdown', x, y, 'touch');
        await fire('pointerup', x, y, 'touch');
        expect(opened()).toEqual([title]);
        expect(liftUsesTap()).toBe(true);
        // That tap only: the next lift is its own.
        expect(liftUsesTap()).toBe(false);

        // A drag opens nothing, and its touch is left alone.
        await fire('pointerdown', x, y, 'touch');
        await fire('pointerup', x + 40, y, 'touch');
        expect(liftUsesTap()).toBe(false);

        // A mouse opens the job as before and uses up nothing.
        await moveTo(x, y);
        await fire('pointerdown', x, y);
        await fire('pointerup', x, y);
        expect(opened()).toEqual([title, title]);
        expect(liftUsesTap()).toBe(false);
    });
});
