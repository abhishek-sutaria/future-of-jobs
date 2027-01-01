// @vitest-environment jsdom
/**
 * Paths mode's phone framing (Step 5): every line end and room for the
 * origin's label stay between the paths bar and the year slider.
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { PerspectiveCamera } from 'three';
import { fitRows, MAX_FIT_SCALE, NO_STAGE_VIEW, worldFraming, type FitRow, type StageView } from '../components/world/framing';
import { pathsRows } from '../components/world/pathsFit';
import { buildWorldScene } from '../components/world/worldScene';
import { useStore } from '../store';
import { getCareerPaths } from '../utils/careerPaths';
import { ALL_STEPS_ON, labelExpanded, selectPaths } from '../utils/mapPaths';
import { getRoleEntries } from '../utils/roles';
import { IDENTITY_MAP } from '../utils/stageMap';

const row = (y: number, above = 10, below = 10): FitRow => ({ y, above, below });
const onScreen = (view: StageView, y: number) => (y - view.offsetY) / view.scale;
/** Every row, with its room, inside the band. */
function expectInside(view: StageView, rows: readonly FitRow[], top: number, bottom: number) {
    for (const r of rows) {
        expect(onScreen(view, r.y)).toBeGreaterThanOrEqual(top + r.above - 1e-6);
        expect(onScreen(view, r.y)).toBeLessThanOrEqual(bottom - r.below + 1e-6);
    }
}

describe('fitRows', () => {
    it('leaves the picture alone when every row is already in the band', () => {
        const base = { offsetY: -20, scale: 1 };
        expect(fitRows(base, [row(400), row(500)], 354, 642)).toEqual(base);
        expect(fitRows(base, [], 354, 642)).toEqual(base);
    });

    it('slides the least that clears the bar, or the slider, without zooming', () => {
        const down = fitRows(NO_STAGE_VIEW, [row(300, 32), row(450)], 354, 642);
        expect(down.scale).toBe(1);
        expect(onScreen(down, 300)).toBeCloseTo(354 + 32);
        const up = fitRows(NO_STAGE_VIEW, [row(500), row(700)], 354, 642);
        expect(up.scale).toBe(1);
        expect(onScreen(up, 700)).toBeCloseTo(642 - 10);
    });

    it('zooms out only when the rows are further apart than the band', () => {
        const rows = [row(100, 14), row(300), row(400)];
        const view = fitRows(NO_STAGE_VIEW, rows, 222, 308);
        expect(view.scale).toBeGreaterThan(1);
        expectInside(view, rows, 222, 308);
        expect(fitRows(NO_STAGE_VIEW, [row(0), row(5000)], 300, 310).scale).toBe(MAX_FIT_SCALE);
    });
});

describe('the line ends on a phone', () => {
    const entries = getRoleEntries(useStore.getState().jobs);
    const scene = buildWorldScene(useStore.getState().jobs);
    // The bands measured in the browser: under the paths bar, over the year slider.
    const screens = [
        { name: '390x844', width: 390, height: 844, fov: 70, top: 383, bottom: 642 },
        { name: '844x390', width: 844, height: 390, fov: 45, top: 222, bottom: 308 },
    ];

    it.each(screens)('all fit the band at the world view, $name', async ({ width, height, fov, top, bottom }) => {
        const framing = worldFraming(fov, width / height);
        const camera = new PerspectiveCamera(fov, width / height, 0.1, 1000);
        camera.position.set(...framing.position);
        camera.lookAt(...framing.target);
        camera.updateMatrixWorld();
        for (const soc of ['13-2011', '11-1021']) {
            const paths = (await getCareerPaths(soc))!;
            const selection = selectPaths(
                { data: { soc, jobZone: paths.jobZone, links: paths.links }, originKey: null, filters: ALL_STEPS_ON, showAll: false },
                entries,
            )!;
            const rows = pathsRows(camera, height, scene, selection, IDENTITY_MAP, null);
            // Both years, for the origin and each target.
            expect(rows).toHaveLength(2 * (selection.shown.length + 1));
            expectInside(fitRows(NO_STAGE_VIEW, rows, top, bottom), rows, top, bottom);
        }
    });
});

describe('the hover popup beside a paths card', () => {
    it('is off for targets while a card is open, and as before otherwise', () => {
        for (const mark of ['up', 'same', 'down', 'none'] as const) {
            expect(labelExpanded(true, mark, true)).toBe(false);
            expect(labelExpanded(true, mark, false)).toBe(true);
            expect(labelExpanded(false, mark, false)).toBe(false);
        }
        expect(labelExpanded(true, 'origin', true)).toBe(true);
        expect(labelExpanded(true, undefined, true)).toBe(true);
    });

    it('is what WorldMarkers asks', () => {
        const source = fs.readFileSync(path.resolve(__dirname, '../components/world/WorldMarkers.tsx'), 'utf-8');
        expect(source).toContain('labelExpanded(isHovered, pathMark, pathsCardOpen)');
        expect(source).not.toContain('expanded={isHovered} year={year}');
    });
});
