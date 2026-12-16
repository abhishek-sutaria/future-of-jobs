/**
 * The shape and timing of one path line (docs/plans/map-paths.md): a quadratic
 * Bézier from the origin peak top to a target peak top, the dot that moves along
 * it, and the fade in. Pure, so world/PathArcs only draws what these say.
 */

export const ARC_SEGMENTS = 32;
/** Lift per display unit of ground distance. */
export const ARC_LIFT_RATIO = 0.2;
export const ARC_LIFT_MIN = 1.2;
export const ARC_LIFT_MAX = 5.5;
export const DOT_PERIOD_S = 2.4;
export const ARC_FADE_MS = 300;

type Point = readonly [number, number, number];

/** How far the middle of an arc rises above its higher end. */
export function arcLift(groundDistance: number): number {
    return Math.min(ARC_LIFT_MAX, Math.max(ARC_LIFT_MIN, groundDistance * ARC_LIFT_RATIO));
}

/** The control point's height: the one that puts the middle of the curve exactly at the top. */
function controlY(a: Point, b: Point): number {
    const top = Math.max(a[1], b[1]) + arcLift(Math.hypot(b[0] - a[0], b[2] - a[2]));
    return 2 * top - (a[1] + b[1]) / 2;
}

/** The point at t (0..1) on the curve. */
export function arcPointAt(a: Point, b: Point, t: number, out: [number, number, number]): void {
    const u = 1 - t;
    const wa = u * u;
    const wc = 2 * u * t;
    const wb = t * t;
    out[0] = wa * a[0] + wc * ((a[0] + b[0]) / 2) + wb * b[0];
    out[1] = wa * a[1] + wc * controlY(a, b) + wb * b[1];
    out[2] = wa * a[2] + wc * ((a[2] + b[2]) / 2) + wb * b[2];
}

const scratch: [number, number, number] = [0, 0, 0];

/** Writes ARC_SEGMENTS + 1 points (x,y,z) into out from index 0. */
export function arcPoints(a: Point, b: Point, out: Float32Array): void {
    for (let i = 0; i <= ARC_SEGMENTS; i++) {
        arcPointAt(a, b, i / ARC_SEGMENTS, scratch);
        out.set(scratch, i * 3);
    }
}

/** Where target `rank`'s dot is at this time, 0..1; null under reduced motion (no dots). */
export function dotT(seconds: number, rank: number, reduced: boolean): number | null {
    if (reduced) return null;
    const t = seconds / DOT_PERIOD_S + rank * 0.17;
    return t - Math.floor(t);
}

/** Arc opacity this long after landing. */
export function arcFade(msSinceLanding: number, reduced: boolean): number {
    if (reduced) return 1;
    return Math.min(1, Math.max(0, msSinceLanding / ARC_FADE_MS));
}
