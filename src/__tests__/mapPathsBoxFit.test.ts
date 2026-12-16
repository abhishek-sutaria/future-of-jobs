/**
 * Paths mode's fit with the paths box as a rectangle obstacle (polish): every
 * pin, arc top and the origin's label stay inside the free area and out from
 * under the box, at every size. Pure.
 */

import { describe, it, expect } from 'vitest';
import { MAX_FIT_SCALE, NO_STAGE_VIEW, type StageView } from '../components/world/framing';
import { fitPoints, type FitArea, type FitBox, type FitPoint } from '../components/world/pathsFit';

const W = 1440;
/** Below the header, above the year slider, left of the legend; the box under the header at the left. */
const AREA: FitArea = { left: 6, right: 1200, top: 140, bottom: 740 };
const BOX: FitBox = { right: 378, bottom: 490 };

const pt = (x: number, y: number, room = 12): FitPoint => ({ x, y, left: room, right: room, above: room, below: room });
const land = (view: StageView, p: FitPoint) => {
    const ox = (W * (1 - view.scale)) / 2 + (view.offsetX ?? 0);
    return { x: (p.x - ox) / view.scale, y: (p.y - view.offsetY) / view.scale };
};
/** Every point, with its room, inside the area and clear of the box. */
function expectFits(view: StageView, points: readonly FitPoint[], area = AREA, box: FitBox | null = BOX) {
    for (const p of points) {
        const s = land(view, p);
        expect(s.x - p.left).toBeGreaterThanOrEqual(area.left - 0.05);
        expect(s.x + p.right).toBeLessThanOrEqual(area.right + 0.05);
        expect(s.y - p.above).toBeGreaterThanOrEqual(area.top - 0.05);
        expect(s.y + p.below).toBeLessThanOrEqual(area.bottom + 0.05);
        if (box) {
            const clearRight = s.x - p.left >= box.right - 0.05;
            const clearBelow = s.y - p.above >= box.bottom - 0.05;
            expect(clearRight || clearBelow, `(${p.x},${p.y}) -> (${s.x.toFixed(1)},${s.y.toFixed(1)}) is under the box`).toBe(true);
        }
    }
}

describe('fitPoints with a box', () => {
    it('leaves the picture alone when everything is already clear', () => {
        const pts = [pt(700, 400), pt(900, 500), pt(800, 300)];
        expect(fitPoints(NO_STAGE_VIEW, pts, AREA, BOX, W)).toEqual({ ...NO_STAGE_VIEW, offsetX: 0 });
        expect(fitPoints(NO_STAGE_VIEW, [], AREA, BOX, W)).toBe(NO_STAGE_VIEW);
    });

    it('slides the picture right or down, without zooming, when that clears the box', () => {
        // Under the box at the top left, with room to the right and below.
        const pts = [pt(200, 300), pt(600, 420), pt(900, 600)];
        const view = fitPoints(NO_STAGE_VIEW, pts, AREA, BOX, W);
        expect(view.scale).toBe(1);
        expectFits(view, pts);
        // Moved right (offsetX negative) or down (offsetY negative), and only as far as it must.
        expect((view.offsetX ?? 0) < 0 || view.offsetY < 0).toBe(true);
        const nudged = { ...view, offsetX: (view.offsetX ?? 0) + 2, offsetY: view.offsetY + 2 };
        const worse = pts.some((p) => {
            const s = land(nudged, p);
            return !(s.x - p.left >= BOX.right - 0.05 || s.y - p.above >= BOX.bottom - 0.05) && land(view, p).x - p.left < BOX.right + 1;
        });
        expect(worse || (view.offsetX ?? 0) === 0 || view.offsetY === 0).toBe(true);
    });

    it('zooms out only when no slide is enough, and by the least', () => {
        // Wider and taller than the free space beside and below the box.
        const pts = [pt(100, 150), pt(1100, 150), pt(100, 720), pt(1100, 720)];
        const view = fitPoints(NO_STAGE_VIEW, pts, AREA, BOX, W);
        expect(view.scale).toBeGreaterThan(1);
        expectFits(view, pts);
        // A slightly smaller zoom-out no longer fits.
        const tighter = fitPoints({ ...NO_STAGE_VIEW, scale: view.scale - 0.02 }, pts, AREA, BOX, W);
        expect(tighter.scale).toBeGreaterThanOrEqual(view.scale - 1e-3);
    });

    it('keeps the picture as large as it can: shifting beats zooming whenever shifting works', () => {
        const pts = [pt(150, 200), pt(650, 650)];
        const free = fitPoints(NO_STAGE_VIEW, pts, AREA, null, W);
        const boxed = fitPoints(NO_STAGE_VIEW, pts, AREA, BOX, W);
        expect(free.scale).toBe(1);
        expect(boxed.scale).toBe(1);
        expectFits(boxed, pts);
    });

    it('treats a box as wide as the area as a lower top edge (a phone’s bar)', () => {
        const full: FitBox = { right: AREA.right + 6, bottom: 300 };
        const pts = [pt(300, 200), pt(700, 500)];
        const view = fitPoints(NO_STAGE_VIEW, pts, AREA, full, W);
        expectFits(view, pts, { ...AREA, top: 300 }, null);
        expect(view.offsetX ?? 0).toBe(0);
    });

    it('with no box, fits the area on every side', () => {
        const pts = [pt(-40, 100), pt(1500, 800)];
        const view = fitPoints(NO_STAGE_VIEW, pts, AREA, null, W);
        expectFits(view, pts, AREA, null);
        expect(view.scale).toBeGreaterThan(1);
    });

    it('ignores points behind the camera (NaN)', () => {
        const view = fitPoints(NO_STAGE_VIEW, [pt(NaN, NaN), pt(700, 400)], AREA, BOX, W);
        expectFits(view, [pt(700, 400)]);
    });

    it('never zooms out past MAX_FIT_SCALE, and still returns the best slide', () => {
        const view = fitPoints(NO_STAGE_VIEW, [pt(0, 0), pt(100000, 100000)], AREA, BOX, W);
        expect(view.scale).toBe(MAX_FIT_SCALE);
        expect(Number.isFinite(view.offsetX ?? 0) && Number.isFinite(view.offsetY)).toBe(true);
    });

    it('re-fits when the box changes size (list toggled, Show all): a taller box pushes the picture further', () => {
        const pts = [pt(250, 330), pt(450, 470), pt(900, 600)];
        const short = fitPoints(NO_STAGE_VIEW, pts, AREA, { right: 378, bottom: 250 }, W);
        const tall = fitPoints(NO_STAGE_VIEW, pts, AREA, { right: 378, bottom: 620 }, W);
        expectFits(short, pts, AREA, { right: 378, bottom: 250 });
        expectFits(tall, pts, AREA, { right: 378, bottom: 620 });
        expect(tall).not.toEqual(short);
    });

    it('holds for 60 random sets of points at three sizes (the property the browser check measures)', () => {
        let seed = 11;
        const next = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
        const areas: { area: FitArea; box: FitBox; w: number }[] = [
            { area: { left: 6, right: 1200, top: 140, bottom: 740 }, box: { right: 378, bottom: 490 }, w: 1440 },
            { area: { left: 6, right: 1040, top: 140, bottom: 519 }, box: { right: 378, bottom: 517 }, w: 1280 },
            { area: { left: 6, right: 604, top: 166, bottom: 304 }, box: { right: 378, bottom: 278 }, w: 844 },
        ];
        for (const { area, box, w } of areas) {
            for (let n = 0; n < 20; n++) {
                const count = 2 + Math.floor(next() * 40);
                const pts = Array.from({ length: count }, () => pt(next() * w, 100 + next() * 600, 3 + Math.floor(next() * 12)));
                const view = fitPoints(NO_STAGE_VIEW, pts, area, box, w);
                if (view.scale >= MAX_FIT_SCALE) continue;
                for (const p of pts) {
                    const ox = (w * (1 - view.scale)) / 2 + (view.offsetX ?? 0);
                    const sx = (p.x - ox) / view.scale;
                    const sy = (p.y - view.offsetY) / view.scale;
                    expect(sx - p.left).toBeGreaterThanOrEqual(area.left - 0.05);
                    expect(sx + p.right).toBeLessThanOrEqual(area.right + 0.05);
                    expect(sy - p.above).toBeGreaterThanOrEqual(area.top - 0.05);
                    expect(sy + p.below).toBeLessThanOrEqual(area.bottom + 0.05);
                    expect(sx - p.left >= box.right - 0.05 || sy - p.above >= box.bottom - 0.05).toBe(true);
                }
            }
        }
    });
});
