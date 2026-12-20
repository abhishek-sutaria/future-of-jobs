import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { circleRadius, placeStateLabels, STATE_LABEL_PX } from '../utils/stateLabels';
import { groundY, stageFitView, stageFraming, stageGroundY, worldFraming } from '../components/world/framing';
import { WORLD_BOUNDS } from '../utils/worldLayout';
import { ROLE_LIST_DOT_COLOR } from '../config/theme';

const src = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');

describe('state labels on the map', () => {
    const at = (name: string, x: number, y: number, radius = 6) => ({ name, x, y, radius });
    it('draws a label that is clear, and skips one that would run into a bigger state\'s label', () => {
        const shown = placeStateLabels([at('Texas', 200, 300), at('Ohio', 210, 300), at('Florida', 300, 300)], { width: 390, height: 600 });
        expect(shown.map((l) => l.name)).toEqual(['Texas', 'Florida']);
    });
    it('skips a label that would hang off the edge of the map', () => {
        const shown = placeStateLabels([at('Massachusetts', 380, 300), at('California', 5, 300), at('Texas', 200, 300)], { width: 390, height: 600 });
        expect(shown.map((l) => l.name)).toEqual(['Texas']);
    });
    it('labels are at least 11px, and a long name keeps its first word', () => {
        expect(STATE_LABEL_PX).toBeGreaterThanOrEqual(11);
        expect(placeStateLabels([at('North Carolina', 200, 300)], { width: 390, height: 600 })[0].text).toBe('North');
        expect(circleRadius(0)).toBe(3);
    });
});

describe('the whole world clears the year slider', () => {
    const fov = 45;
    const home = worldFraming(fov, 1280 / 680);
    it('groundY is the stage formula for a stage camera', () => {
        expect(groundY(stageFraming(fov), fov, 680, 5)).toBeCloseTo(stageGroundY(fov, 680, 5), 9);
    });
    it('slides or zooms the picture until the near edge is above the slider', () => {
        const sliderTop = 680 - 24 - 102;
        const view = stageFitView(fov, 680, 126, sliderTop, WORLD_BOUNDS, 8, home);
        const near = (groundY(home, fov, 680, WORLD_BOUNDS.z1) - view.offsetY) / view.scale;
        // The offset is in the unslid picture's pixels: after it, the near edge is above the slider.
        expect(near + 0.5).toBeLessThanOrEqual(sliderTop);
    });
});

describe('quick wins in the markup', () => {
    it('the Role Selector dots are neutral gray, never an exposure colour', () => {
        expect(ROLE_LIST_DOT_COLOR).toBe('#6b7280');
        for (const f of ['components/RoleSelectorBody.tsx', 'components/RoleFilterSheet.tsx']) expect(src(f)).not.toMatch(/FALLBACK_COLORS/);
    });
    it('the role panel has no solid blue or purple button and its path buttons are 44px on touch', () => {
        const panel = src('components/JobDetailPanel.tsx');
        // Roadmap and Scenario (header and phone row) are quiet glass: no solid fill before their icons.
        expect(panel).not.toMatch(/bg-purple-[56]00/);
        expect(panel.match(/<Icon(?:Target|Sparkles) size=\{14\} className="text-(?:cyan-400|violet-300|accent-ink)"/g)).toHaveLength(4);
        for (const f of ['components/careerPaths/OpenCareerPathsButton.tsx', 'components/mapPaths/ShowPathsOnMapButton.tsx']) expect(src(f)).toContain('[@media(pointer:coarse)]:min-h-[44px]');
    });
    it('the legend says AI Exposure, and no UI text says Job Security Index', () => {
        expect(src('components/Legend.tsx')).toContain('AI Exposure');
        for (const f of ['components/Legend.tsx', 'components/Modals/studentGuideFeatures.ts', 'components/MethodologyModal.tsx', 'config/theme.ts']) expect(src(f)).not.toMatch(/Job Security/);
        expect(readFileSync(join(__dirname, '../../public/student-guide.html'), 'utf8')).not.toMatch(/Job Security/);
    });
    it('no UI text is under 11px and none is the low-contrast grays', () => {
        const walk = (dir: string): string[] => {
            return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? (n === '__tests__' ? [] : walk(p)) : p.endsWith('.tsx') ? [p] : []; });
        };
        for (const file of walk(join(__dirname, '..', 'components'))) {
            const text = readFileSync(file, 'utf8');
            expect(text, file).not.toMatch(/text-\[(?:[1-9]|10)(?:\.\d+)?px\]/);
            expect(text.replace(/print:text-gray-\d+/g, ''), file).not.toMatch(/(?<![\w-])text-(?:gray|slate|zinc|neutral)-(?:500|600|700|800)(?![\w/])/);
        }
    });
});
