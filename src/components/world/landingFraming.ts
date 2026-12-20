import type { Framing } from './framing';
import { rectDepth, rectWidth, WORLD_BOUNDS } from '../../utils/worldLayout';
import { GROUND_Y } from './worldScene';

/** The room kept clear at each edge of the screen: a share of that side, never under 24px. */
const LANDING_MARGIN = 0.06;
const LANDING_MARGIN_MIN_PX = 24;

/**
 * Straight down over the whole map (the look test's `landingPose`), far enough
 * that every field and every peak's tip fits with room to spare at all four
 * edges. A peak stands up toward the camera, so near an edge its tip reaches
 * past the ground's outline: each is checked at its own height. A hair south of
 * overhead so north stays up on screen.
 */
export function topDownFraming(
    fovDeg: number,
    width: number,
    height: number,
    peaks: readonly { x: number; z: number; radius: number; h: number }[] = [],
): Framing {
    const aspect = width / Math.max(1, height);
    const tanV = Math.tan(((fovDeg * Math.PI) / 180) / 2);
    const tanH = tanV * aspect;
    const share = (px: number) => Math.max(0.05, 1 - (2 * Math.max(LANDING_MARGIN * px, LANDING_MARGIN_MIN_PX)) / Math.max(1, px));
    // How much of each half of the screen the map may use.
    const limX = tanH * share(width);
    const limZ = tanV * share(height);
    const cx = (WORLD_BOUNDS.x0 + WORLD_BOUNDS.x1) / 2;
    const cz = (WORLD_BOUNDS.z0 + WORLD_BOUNDS.z1) / 2;
    // The ground's corners, then each peak's tip (its height above the ground, its footprint's far edge).
    let dist = Math.max((rectWidth(WORLD_BOUNDS) / 2) / limX, (rectDepth(WORLD_BOUNDS) / 2) / limZ);
    for (const p of peaks) {
        const dx = Math.abs(p.x - cx);
        const dz = Math.abs(p.z - cz);
        dist = Math.max(dist, dx / limX + p.h, dz / limZ + p.h, (dx + p.radius) / limX, (dz + p.radius) / limZ);
    }
    return { target: [cx, GROUND_Y, cz], position: [cx, GROUND_Y + dist, cz + 0.01] };
}

