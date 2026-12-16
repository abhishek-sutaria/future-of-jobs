/**
 * The numbered pins (docs/plans/map-paths.md, polish): numbering and spreading
 * of pins that would overlap. Pure.
 */

import { describe, it, expect } from 'vitest';
import { createPinLayout, layoutPins, LEADER_MIN_PX, pinNumber, PIN_GAP, PIN_PITCH, PIN_ROW_MAX, PIN_SIZE, type PinLayout } from '../utils/mapPathsPins';

function lay(ends: readonly [number, number][]): PinLayout {
    const layout = createPinLayout(ends.length);
    ends.forEach(([x, y], i) => {
        layout.endX[i] = x;
        layout.endY[i] = y;
    });
    layoutPins(layout);
    return layout;
}
const pins = (l: PinLayout) => Array.from({ length: l.count }, (_, i) => [l.x[i], l.y[i]] as const);
function nearest(l: PinLayout): number {
    let least = Infinity;
    for (let i = 0; i < l.count; i++) for (let j = i + 1; j < l.count; j++) least = Math.min(least, Math.hypot(l.x[i] - l.x[j], l.y[i] - l.y[j]));
    return least;
}

/** A small deterministic generator, so the random cases are the same every run. */
function rng(seed: number) {
    let s = seed;
    return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

describe('pin numbers', () => {
    it('count from 1 in shown order', () => {
        expect([0, 1, 2, 52].map(pinNumber)).toEqual([1, 2, 3, 53]);
    });

    it('the pin is 20px and neighbours keep a 2px gap', () => {
        expect(PIN_SIZE).toBe(20);
        expect(PIN_GAP).toBe(2);
        expect(PIN_PITCH).toBe(22);
    });
});

describe('layoutPins', () => {
    it('leaves a pin that overlaps nothing exactly on its line end, with no leader', () => {
        const l = lay([[100, 100], [300, 120], [500, 40]]);
        expect(pins(l)).toEqual([[100, 100], [300, 120], [500, 40]]);
        expect(Array.from(l.leader)).toEqual([0, 0, 0]);
    });

    it('spreads overlapping pins horizontally around their shared centre, 2px apart, each with a leader to its end', () => {
        const l = lay([[200, 100], [204, 100], [198, 103]]);
        const xs = [0, 1, 2].map((i) => l.x[i]).sort((a, b) => a - b);
        expect(xs[1] - xs[0]).toBeCloseTo(PIN_PITCH, 3);
        expect(xs[2] - xs[1]).toBeCloseTo(PIN_PITCH, 3);
        // One row, centred on the middle of the three ends.
        const cx = (200 + 204 + 198) / 3;
        const cy = (100 + 100 + 103) / 3;
        expect((xs[0] + xs[2]) / 2).toBeCloseTo(cx, 3);
        for (let i = 0; i < 3; i++) expect(l.y[i]).toBeCloseTo(cy, 3);
        // Left to right in the ends' own order: x 198, 200, 204 are pins 2, 0, 1.
        expect(l.x[2]).toBeLessThan(l.x[0]);
        expect(l.x[0]).toBeLessThan(l.x[1]);
        expect(Array.from(l.leader)).toEqual([1, 1, 1]);
    });

    it('a pin that stays within LEADER_MIN_PX of its end needs no leader', () => {
        // Two pins exactly PIN_PITCH - 0.001 apart: they join, and the row puts them PIN_PITCH apart, each about 0.0005px from its end.
        const l = lay([[100, 50], [100 + PIN_PITCH - 0.001, 50]]);
        expect(LEADER_MIN_PX).toBeGreaterThan(0.001);
        expect(Array.from(l.leader)).toEqual([0, 0]);
    });

    it('is deterministic: the same ends give the same pins, whatever the call before', () => {
        const ends: [number, number][] = [[10, 10], [14, 12], [11, 9], [300, 200], [302, 205], [10, 30]];
        const first = lay(ends);
        const again = createPinLayout(ends.length);
        again.endX.fill(1234);
        again.endY.fill(99);
        layoutPins(again);
        ends.forEach(([x, y], i) => { again.endX[i] = x; again.endY[i] = y; });
        layoutPins(again);
        expect(pins(again)).toEqual(pins(first));
        expect(Array.from(again.leader)).toEqual(Array.from(first.leader));
    });

    it('no two pins overlap afterwards, for random clusters (40 cases of 5 to 53 pins)', () => {
        const next = rng(7);
        for (let n = 0; n < 40; n++) {
            const count = 5 + Math.floor(next() * 49);
            const spread = 20 + next() * 400;
            const ends = Array.from({ length: count }, () => [next() * spread, next() * spread * 0.6] as [number, number]);
            const l = lay(ends);
            expect(nearest(l), `case ${n}`).toBeGreaterThanOrEqual(PIN_PITCH - 1e-3);
            // A pin that was not moved is on its end; a moved one has a leader.
            for (let i = 0; i < count; i++) {
                if (!l.leader[i]) expect(Math.hypot(l.x[i] - ends[i][0], l.y[i] - ends[i][1])).toBeLessThanOrEqual(LEADER_MIN_PX);
            }
        }
    });

    it('a row never has more than PIN_ROW_MAX pins: a big cluster becomes a block, not a strip', () => {
        const l = lay(Array.from({ length: 30 }, (_, i) => [100 + (i % 3) * 0.1, 100] as [number, number]));
        const rows = new Map<number, number>();
        for (let i = 0; i < 30; i++) rows.set(Math.round(l.y[i] * 10), (rows.get(Math.round(l.y[i] * 10)) ?? 0) + 1);
        expect(Math.max(...rows.values())).toBeLessThanOrEqual(PIN_ROW_MAX);
        expect(rows.size).toBe(3);
        expect(nearest(l)).toBeGreaterThanOrEqual(PIN_PITCH - 1e-3);
    });

    it('ignores a pin with no place on screen (NaN) and still lays out the rest', () => {
        const l = lay([[50, 50], [NaN, NaN], [52, 50]]);
        expect(Number.isNaN(l.x[1])).toBe(true);
        expect(Math.abs(l.x[0] - l.x[2])).toBeCloseTo(PIN_PITCH, 3);
    });

    it('allocates nothing per call: its buffers are the layout’s own', () => {
        const l = createPinLayout(4);
        const before = [l.x, l.y, l.leader, l.parent, l.order];
        l.endX.set([1, 2, 3, 4]);
        l.endY.set([1, 1, 1, 1]);
        layoutPins(l);
        layoutPins(l);
        expect([l.x, l.y, l.leader, l.parent, l.order]).toEqual(before);
    });
});
