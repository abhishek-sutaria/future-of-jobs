/**
 * The one map from the world map's ground to a family's or field's stage. A
 * stage is its rectangle on the world map, magnified: every job, field tile and
 * minor-group block lands where this map sends its world position, so nothing
 * changes neighbours between levels. Flights blend from one map to the next
 * (blendMaps), which is what makes a level change a zoom rather than a new scene.
 *
 * Pure, like worldLayout, so it can be tested without a camera.
 */

import { rectDepth, rectWidth, type Rect } from './worldLayout';

/**
 * A map of the ground: x' = sx x + tx, z' = sz z + tz. Both scales are positive,
 * so order along each axis is kept and no two points swap places.
 */
export interface PlaneMap {
    sx: number;
    sz: number;
    tx: number;
    tz: number;
}

export const IDENTITY_MAP: Readonly<PlaneMap> = { sx: 1, sz: 1, tx: 0, tz: 0 };

export const mapX = (m: PlaneMap, x: number): number => m.sx * x + m.tx;
export const mapZ = (m: PlaneMap, z: number): number => m.sz * z + m.tz;

export function mapPoint(m: PlaneMap, x: number, z: number): { x: number; z: number } {
    return { x: mapX(m, x), z: mapZ(m, z) };
}

export function mapRect(m: PlaneMap, r: Rect): Rect {
    return { x0: mapX(m, r.x0), z0: mapZ(m, r.z0), x1: mapX(m, r.x1), z1: mapZ(m, r.z1) };
}

export function invertMap(m: PlaneMap): PlaneMap {
    return { sx: 1 / m.sx, sz: 1 / m.sz, tx: -m.tx / m.sx, tz: -m.tz / m.sz };
}

/** `outer` after `inner`. */
export function composeMaps(outer: PlaneMap, inner: PlaneMap): PlaneMap {
    return { sx: outer.sx * inner.sx, sz: outer.sz * inner.sz, tx: outer.sx * inner.tx + outer.tx, tz: outer.sz * inner.tz + outer.tz };
}

/** The map's magnification (a stage map's is the same on both axes). */
export const mapScale = (m: PlaneMap): number => Math.sqrt(m.sx * m.sz);

export const isIdentityMap = (m: PlaneMap): boolean => m.sx === 1 && m.sz === 1 && m.tx === 0 && m.tz === 0;

/**
 * The box every stage is fitted into, in stage units, around the middle of the
 * live 3D view, across the screen and into it (so a stage seen from its side,
 * stageTurned, fits its depth into the width). 50 across is what a 390px phone shows with room at both edges
 * from its portrait camera, and the live disc's reach on a desktop; 38 deep
 * keeps the near edge clear of the year slider on a 1920x958 desktop. Shorter
 * laptop windows slide the picture up to clear it (stageFitView).
 */
export const STAGE_FIT = { width: 50, depth: 38 } as const;

/**
 * A stage deeper than it is wide is seen from its side (Iteration 2, Step 4e):
 * the camera turns a quarter round it (stageFraming), so its long side always
 * faces the viewer and runs across the screen. Its shape is never changed: the
 * stage is its rectangle on the world map, magnified, nothing stretched. (Until
 * then a field more than 1.2 times as long one way as the other had its short
 * side stretched toward a square, which padded thin fields with empty room.)
 */
export const stageTurned = (outline: Rect): boolean => rectDepth(outline) > rectWidth(outline);

/**
 * The stage map for a world rectangle: the rectangle's centre goes to the
 * middle of the view, where the camera looks and orbits, and one uniform scale
 * magnifies it to fill STAGE_FIT, measured as the camera sees it: across the
 * screen is the rectangle's width, or its depth when it is seen from its side.
 */
export function stageMapFor(rect: Rect): PlaneMap {
    const turned = stageTurned(rect);
    const across = turned ? rectDepth(rect) : rectWidth(rect);
    const deep = turned ? rectWidth(rect) : rectDepth(rect);
    const s = Math.min(STAGE_FIT.width / across, STAGE_FIT.depth / deep);
    return { sx: s, sz: s, tx: -s * (rect.x0 + rect.x1) / 2, tz: -s * (rect.z0 + rect.z1) / 2 };
}

/**
 * The map partway through a flight from `from` to `to`, at k from 0 to 1.
 * Scale moves evenly in log terms, as a camera zoom does, and the anchor (a
 * world point, the middle of the block being zoomed into or out of) slides in
 * a straight line from where `from` shows it to where `to` shows it. Both ends
 * are exact, and every point moves continuously in between.
 */
export function blendMaps(from: PlaneMap, to: PlaneMap, k: number, anchor: { x: number; z: number }): PlaneMap {
    const sx = from.sx * (to.sx / from.sx) ** k;
    const sz = from.sz * (to.sz / from.sz) ** k;
    const ax = mapX(from, anchor.x) + (mapX(to, anchor.x) - mapX(from, anchor.x)) * k;
    const az = mapZ(from, anchor.z) + (mapZ(to, anchor.z) - mapZ(from, anchor.z)) * k;
    if (k >= 1) return { ...to };
    return { sx, sz, tx: ax - sx * anchor.x, tz: az - sz * anchor.z };
}
