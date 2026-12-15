/**
 * The rows of the picture Paths mode keeps clear of the chrome on a phone:
 * both ends of every line, and room for the origin's label above its peak.
 * Heights are taken at 2025 and at 2035, so the year slider never has to move
 * the picture.
 */

import { Vector3, type PerspectiveCamera } from 'three';
import { YEAR_MAX, YEAR_MIN } from '../../config/constants';
import { placePaths, type PathsSelection } from '../../utils/mapPaths';
import { surfaceHeight } from '../../utils/stageBake';
import { mapX, mapZ, type PlaneMap } from '../../utils/stageMap';
import type { FitRow } from './framing';
import { GROUND_Y, peakHeightAt, type WorldScene } from './worldScene';
import type { DrawnSurface } from './worldView';

/** Screen px a line end keeps from the band's edges, and what the origin's label needs above its peak. */
export const PATHS_ROOM = { end: 10, originLabel: 14 } as const;

const point = new Vector3();

/**
 * `camera` is posed where the picture is looked at from, with no view offset.
 * `map` takes the world's ground to the screen's at this level; `surface` is
 * the drawn stage's, or null at the world.
 */
export function pathsRows(
    camera: PerspectiveCamera,
    viewportHeight: number,
    scene: WorldScene,
    selection: PathsSelection,
    map: PlaneMap,
    surface: DrawnSurface | null,
): FitRow[] {
    const { origin, targets } = placePaths(selection, scene.peakByKey);
    if (!origin) return [];
    const rows: FitRow[] = [];
    for (const end of [origin, ...targets]) {
        const entry = scene.peakByKey.get(end.key)!.entry;
        const onStage = surface?.stage.byKey.has(end.key) ? surface : null;
        for (const mix of [0, 1]) {
            const height = onStage
                ? surfaceHeight(onStage.bake, mapX(onStage.stage.map, end.x), mapZ(onStage.stage.map, end.z), mix)
                : peakHeightAt(entry, mix ? YEAR_MAX : YEAR_MIN);
            point.set(mapX(map, end.x), GROUND_Y + height, mapZ(map, end.z)).project(camera);
            rows.push({
                y: ((1 - point.y) / 2) * viewportHeight,
                above: end === origin ? PATHS_ROOM.originLabel : PATHS_ROOM.end,
                below: PATHS_ROOM.end,
            });
        }
    }
    return rows;
}
