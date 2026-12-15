/**
 * The path line's shape and timing (utils/mapPathsArc), pure math.
 */

import { describe, it, expect } from 'vitest';
import {
    ARC_FADE_MS,
    ARC_LIFT_MAX,
    ARC_LIFT_MIN,
    ARC_LIFT_RATIO,
    ARC_SEGMENTS,
    arcFade,
    arcLift,
    arcPointAt,
    arcPoints,
    DOT_PERIOD_S,
    dotT,
} from '../utils/mapPathsArc';

const a: [number, number, number] = [-3, 2, 1];
const b: [number, number, number] = [9, 0.5, 6];

describe('arc points', () => {
    const out = new Float32Array((ARC_SEGMENTS + 1) * 3);
    arcPoints(a, b, out);
    const at = (i: number) => [...out.slice(i * 3, i * 3 + 3)];

    it('starts at the origin peak and ends at the target peak', () => {
        expect(at(0)).toEqual(a);
        expect(at(ARC_SEGMENTS)).toEqual(b);
    });

    it('puts the middle exactly at the higher end plus the lift', () => {
        const mid: [number, number, number] = [0, 0, 0];
        arcPointAt(a, b, 0.5, mid);
        expect(Math.abs(mid[1] - (Math.max(a[1], b[1]) + arcLift(Math.hypot(b[0] - a[0], b[2] - a[2]))))).toBeLessThan(1e-9);
        expect(mid[0]).toBeCloseTo((a[0] + b[0]) / 2, 9);
        expect(mid[2]).toBeCloseTo((a[2] + b[2]) / 2, 9);
    });

    it('writes the same curve arcPointAt gives', () => {
        const p: [number, number, number] = [0, 0, 0];
        arcPointAt(a, b, 5 / ARC_SEGMENTS, p);
        at(5).forEach((v, k) => expect(v).toBeCloseTo(p[k], 5));
    });
});

describe('arc lift', () => {
    it('grows with distance, clamped at both ends', () => {
        expect(arcLift(10)).toBeCloseTo(10 * ARC_LIFT_RATIO, 9);
        expect(arcLift(20)).toBeGreaterThan(arcLift(10));
        expect(arcLift(0)).toBe(ARC_LIFT_MIN);
        expect(arcLift(1000)).toBe(ARC_LIFT_MAX);
    });
});

describe('moving dots', () => {
    it('stay in [0, 1) and move forward with time', () => {
        for (let rank = 0; rank < 53; rank++) {
            for (const s of [0, 0.5, 7.9, 100.3]) {
                const t = dotT(s, rank, false)!;
                expect(t).toBeGreaterThanOrEqual(0);
                expect(t).toBeLessThan(1);
            }
        }
        expect(dotT(0.2, 0, false)! - dotT(0.1, 0, false)!).toBeCloseTo(0.1 / DOT_PERIOD_S, 9);
        expect(dotT(0, 1, false)).toBeCloseTo(0.17, 9);
    });

    it('are gone with reduced motion', () => {
        expect(dotT(1, 0, true)).toBeNull();
    });
});

describe('arc fade', () => {
    it('goes from 0 at landing to 1, or is 1 at once with reduced motion', () => {
        expect(arcFade(0, false)).toBe(0);
        expect(arcFade(ARC_FADE_MS / 2, false)).toBeCloseTo(0.5, 9);
        expect(arcFade(ARC_FADE_MS, false)).toBe(1);
        expect(arcFade(10_000, false)).toBe(1);
        expect(arcFade(0, true)).toBe(1);
    });
});
