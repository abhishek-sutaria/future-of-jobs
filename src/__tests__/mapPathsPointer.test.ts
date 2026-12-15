/**
 * Paths mode's hit test (utils/mapPathsPointer): which target is under the pointer.
 */

import { describe, it, expect } from 'vitest';
import { arcEnds, DOT_HIT_PX, hitPathTarget, PATH_HIT } from '../utils/mapPathsPointer';

const anchors = new Map([
    ['origin', { x: 0, y: 0 }],
    ['a', { x: 100, y: 0 }],
    ['b', { x: 0, y: 100 }],
]);
// Screen points [x0,y0,x1,y1,...]: a's line runs along y = 0, b's along x = 0.
const arcs = new Map([
    ['a', new Float32Array([0, 0, 50, 0, 100, 0])],
    ['b', new Float32Array([0, 0, 0, 50, 0, 100])],
]);
const targets = new Set(['a', 'b']);

describe('hitPathTarget', () => {
    it('takes a peak before an arc', () => {
        // Right on a's line, but within reach of b's peak.
        const near = new Map([['b', { x: 40, y: 20 }]]);
        expect(hitPathTarget(40, 0, near, arcs, targets)).toBe('b');
        expect(hitPathTarget(40, 0, new Map(), arcs, targets)).toBe('a');
    });

    it('takes the nearest peak, and the nearest arc within the radius', () => {
        const two = new Map([['a', { x: 20, y: 0 }], ['b', { x: 12, y: 0 }]]);
        expect(hitPathTarget(10, 0, two, new Map(), targets)).toBe('b');
        expect(hitPathTarget(6, 45, new Map(), arcs, targets)).toBe('b');
        expect(hitPathTarget(45, 6, new Map(), arcs, targets)).toBe('a');
        // Between two points of a line, not only at them.
        expect(hitPathTarget(75, -8, new Map(), arcs, targets)).toBe('a');
    });

    it('is null on empty map', () => {
        expect(hitPathTarget(300, 300, anchors, arcs, targets)).toBeNull();
        expect(hitPathTarget(60, 45, anchors, arcs, targets)).toBeNull();
    });

    it('never returns the origin', () => {
        expect(hitPathTarget(0, 0, anchors, new Map(), targets)).toBeNull();
        expect(hitPathTarget(1, 1, anchors, new Map([['origin', new Float32Array([0, 0, 2, 2])]]), targets)).toBeNull();
    });

    it('gives a finger more room on the line', () => {
        expect(PATH_HIT.touch.line).toBeGreaterThan(PATH_HIT.mouse.line);
        expect(PATH_HIT.touch.peak).toBe(28);
        expect(PATH_HIT.mouse).toEqual({ peak: 28, line: 10 });
        const off = [50, 13] as const;
        expect(hitPathTarget(...off, new Map(), arcs, targets, PATH_HIT.mouse.peak, PATH_HIT.mouse.line)).toBeNull();
        expect(hitPathTarget(...off, new Map(), arcs, targets, PATH_HIT.touch.peak, PATH_HIT.touch.line)).toBe('a');
    });

    it('skips points behind the camera', () => {
        const behind = new Map([['a', new Float32Array([NaN, NaN, NaN, NaN])]]);
        expect(hitPathTarget(0, 0, arcEnds(behind), behind, targets)).toBeNull();
    });
});

describe('the end dots', () => {
    it('sit at each line’s last point, so a tap on a dot hits its target', () => {
        const ends = arcEnds(arcs);
        expect(ends.get('a')).toEqual({ x: 100, y: 0 });
        expect(ends.get('b')).toEqual({ x: 0, y: 100 });
        expect(hitPathTarget(104, 3, ends, new Map(), targets, DOT_HIT_PX)).toBe('a');
        expect(hitPathTarget(100 + DOT_HIT_PX + 1, 0, ends, new Map(), targets, DOT_HIT_PX)).toBeNull();
    });
});
