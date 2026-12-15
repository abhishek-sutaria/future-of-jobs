/**
 * Paths mode's dimming, through the same highlight the Kelley and school filters
 * use, and a source check that every view that builds it reads the selection.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { highlightKey, highlightOn, isHighlighted, type Highlight } from '../utils/iuSchools';
import { peakFilterTargets, WORLD_DIM_EMPHASIS } from '../utils/schoolLook';
import type { RoleKind } from '../utils/roles';

const role = (soc: string, kind: RoleKind = 'bls') => ({ soc, kind });
const school = { id: 'luddy', name: 'Luddy', socs: new Set(['15-1212']) };
const paths = new Set(['29-1141', '11-1011']);
const h: Highlight = { kelleyOnly: true, school, paths };

describe('the highlight in Paths mode', () => {
    it('lights the lit jobs only, whatever the Kelley and school filters say', () => {
        expect(highlightOn({ kelleyOnly: false, school: null, paths })).toBe(true);
        // Neither Kelley nor in the school, but on a path.
        expect(isHighlighted(h, role('29-1141'))).toBe(true);
        // Kelley and in the school, but not on a path.
        expect(isHighlighted(h, role('15-1212', 'kelley'))).toBe(false);
    });

    it('dims the rest of the world and sinks nothing', () => {
        for (const soc of paths) expect(peakFilterTargets(h, role(soc))).toEqual({ emphasis: 1, out: 0 });
        expect(peakFilterTargets(h, role('15-1212', 'kelley'))).toEqual({ emphasis: WORLD_DIM_EMPHASIS, out: 0 });
    });

    it('changes its key when the lit set changes, not when its order does', () => {
        const key = (socs: string[] | null) => highlightKey({ kelleyOnly: false, school: null, paths: socs && new Set(socs) });
        expect(key(['29-1141', '11-1011'])).toBe(key(['11-1011', '29-1141']));
        expect(key(['29-1141'])).not.toBe(key(['29-1141', '11-1011']));
        expect(key(['29-1141'])).not.toBe(key(null));
        expect(key(null)).toBe('|');
    });

    it('leaves the filters as they were when Paths mode is off', () => {
        const off: Highlight = { kelleyOnly: false, school, paths: null };
        expect(isHighlighted(off, role('15-1212'))).toBe(true);
        expect(peakFilterTargets(off, role('29-1141'))).toEqual({ emphasis: 1, out: 1 });
    });
});

describe('every view that draws a highlight reads the path selection', () => {
    for (const file of ['WorldMarkers', 'StageTerrain', 'WorldTerrain', 'SchoolRings']) {
        it(file, () => {
            const src = readFileSync(join(__dirname, `../components/world/${file}.tsx`), 'utf8');
            expect(src).toMatch(/[sl](evel)?\.pathsSelection\b/);
            expect(src).toMatch(/\{ kelleyOnly: false, school: null, paths \}/);
        });
    }
});
