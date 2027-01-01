import type { PerspectiveCamera } from 'three';
import { SCENE } from '../../config/constants';
import { rectDepth, rectWidth, WORLD_BOUNDS, type Rect } from '../../utils/worldLayout';
import { GROUND_Y } from './worldScene';

export interface Framing {
    target: [number, number, number];
    position: [number, number, number];
}

/**
 * Share of the viewport height left for the terrain between the header and the
 * year slider. Iteration 2: the header is one dock row (about 64px, was 134) and
 * the slider one row, so the band grew from 0.68 to about 0.8 of the screen.
 */
const USABLE_HEIGHT = 0.78;

/** The home camera's angle above the ground, in degrees (iteration 2: lower, so the peaks stand up; was 46 and 76). */
export const HOME_ELEVATION_DEG = { landscape: 36, portrait: 58 } as const;

/**
 * Camera framing that fits a rectangle of the ground in the viewport, seen
 * from the south (+z). Portrait screens look down more steeply so the depth
 * uses their height.
 */
export function frameRect(rect: Rect, fovDeg: number, aspect: number): Framing {
    const portrait = aspect < 1;
    const elevation = ((portrait ? HOME_ELEVATION_DEG.portrait : HOME_ELEVATION_DEG.landscape) * Math.PI) / 180;
    // No extra room around the rectangle (was 1.06): it fills the band.
    const margin = 1.0;
    const vHalf = ((fovDeg * Math.PI) / 180) / 2;
    const hHalf = Math.atan(Math.tan(vHalf) * aspect);
    const w = rectWidth(rect) * margin;
    const d = rectDepth(rect) * margin;
    // The near edge is closer to the camera than the target, so it projects
    // wider; leave room for that on top of the plain half-width.
    const byWidth = (w / 2) / Math.tan(hHalf) + (d / 2) * Math.cos(elevation);
    const byDepth = ((d / 2) * Math.sin(elevation) + 2) / (Math.tan(vHalf) * USABLE_HEIGHT);
    const dist = Math.min(SCENE.MAX_CAMERA_DISTANCE, Math.max(SCENE.MIN_CAMERA_DISTANCE + 4, byWidth, byDepth));
    const cx = (rect.x0 + rect.x1) / 2;
    const cz = (rect.z0 + rect.z1) / 2;
    // Aim below the centre: the peaks stand up above the far edge, and the year
    // slider covers more of the bottom of the screen than the dock covers of the
    // top, so the map sits in the middle of the band with its peaks included.
    const target: [number, number, number] = [cx, GROUND_Y + 1, cz + d * (portrait ? 0.04 : 0.1)];
    return {
        target,
        position: [target[0], target[1] + dist * Math.sin(elevation), target[2] + dist * Math.cos(elevation)],
    };
}

export function worldFraming(fovDeg: number, aspect: number): Framing {
    return frameRect(WORLD_BOUNDS, fovDeg, aspect);
}

/**
 * Every family and field: the live 3D view's camera, the same numbers every
 * time, looking at the middle of the stage's rectangle (the stage map puts it
 * at the origin), so orbiting turns it about its own centre. Portrait and
 * landscape as the live view picks them, from the camera's fov. A stage deeper
 * than it is wide (stageTurned) is seen from its east side instead: the same
 * camera turned a quarter round the centre, so its long side runs across the
 * screen (Iteration 2, Step 4e).
 */
export function stageFraming(fovDeg: number, turned = false): Framing {
    const [x, y, z] = fovDeg === SCENE.CAMERA_PORTRAIT_FOV ? SCENE.CAMERA_PORTRAIT_POSITION : SCENE.CAMERA_INITIAL_POSITION;
    return { target: [0, 0, 0], position: turned ? [z, y, 0 - x] : [x, y, z] };
}

/**
 * A stage's rectangle as its own camera sees it: unchanged from the south; for
 * a stage seen from its east side (stageFraming turned), turned the opposite
 * quarter, so the side nearest the camera is the near edge (z1) and the width
 * across the screen is the stage's depth. stageFitView and stageViewOffset
 * measure in this frame, with the unturned camera.
 */
export function viewedRect(outline: Rect, turned: boolean): Rect {
    return turned ? { x0: -outline.z1, x1: -outline.z0, z0: outline.x0, z1: outline.x1 } : outline;
}

/**
 * How far down the viewport a point on the ground straight ahead of `framing`,
 * at depth z, lands from that camera, in pixels. The camera looks from its
 * position to its target in the y-z plane (x does not matter straight ahead).
 */
export function groundY(framing: Framing, fovDeg: number, viewportHeight: number, z = 0): number {
    const [, py, pz] = framing.position;
    const [, ty, tz] = framing.target;
    const length = Math.hypot(ty - py, tz - pz);
    const [fy, fz] = [(ty - py) / length, (tz - pz) / length];
    const [uy, uz] = [-fz, fy];
    const [dy, dz] = [GROUND_Y - py, z - pz];
    const ndcY = (dy * uy + dz * uz) / ((dy * fy + dz * fz) * Math.tan((fovDeg * Math.PI) / 360));
    return ((1 - ndcY) / 2) * viewportHeight;
}

/** How far down the viewport a point on the stage's ground straight ahead, at depth z, lands from the stage's home camera, in pixels. */
export function stageGroundY(fovDeg: number, viewportHeight: number, z = 0): number {
    return groundY(stageFraming(fovDeg), fovDeg, viewportHeight, z);
}

/**
 * The y offset for camera.setViewOffset that lands the stage's rectangle in the
 * middle of the free band on a phone, half way between where its far and near
 * edges land, without moving the camera: the position, the angle and the fov
 * all stay the live view's, and only the picture slides. Negative slides it
 * down. It goes through the projection matrix, so anything that projects or
 * raycasts with the camera follows it exactly.
 */
export function stageViewOffset(fovDeg: number, viewportHeight: number, bandTop: number, bandBottom: number, outline: Rect): number {
    const middle = (stageGroundY(fovDeg, viewportHeight, outline.z0) + stageGroundY(fovDeg, viewportHeight, outline.z1)) / 2;
    return middle - (bandTop + bandBottom) / 2;
}

/** How far inside the free band a desktop stage's near and far edges stay, in pixels. */
export const STAGE_BAND_MARGIN = 8;

/**
 * The whole world's margin: more than a stage's, so the slider's caption, which
 * sits just above the slider card, never touches the world's near edge on a
 * short laptop window (1470x801; Iteration 2, Step 3).
 */
export const WORLD_BAND_MARGIN = 20;

/** How the picture is moved on screen at a stage, without moving the camera. */
export interface StageView {
    /** Pixels the picture slides up (negative: down), as stageViewOffset gives them. */
    offsetY: number;
    /** How many times more of the scene the picture shows: 1, unless the band is too short for the rectangle at the live camera. */
    scale: number;
    /** Pixels the picture slides left (negative: right) from the middle; 0 when absent. Only Paths mode moves it sideways. */
    offsetX?: number;
}

export const NO_STAGE_VIEW: Readonly<StageView> = { offsetY: 0, scale: 1 };

/**
 * The desktop's view of a stage: the least slide that puts its rectangle
 * between the top chrome and the year slider, `margin` clear of both. A window
 * tall enough for it (1920x958) keeps the picture where it is; a short laptop
 * window (1470x723, down to 1280x680) slides it up until the near edge clears
 * the slider. Only a window too short even for that also shows a little more of
 * the scene, centred in the band. The camera's position, angle and fov never
 * change, so orbiting still turns about the rectangle's centre and the hand
 * zoom-out rule measures the same distance. Apply with applyStageView. The
 * whole world's view uses it too, with its own home framing: the world's near
 * edge no longer runs under the year slider.
 */
export function stageFitView(
    fovDeg: number, viewportHeight: number, bandTop: number, bandBottom: number, outline: Rect, margin = STAGE_BAND_MARGIN,
    framing: Framing = stageFraming(fovDeg),
): StageView {
    const far = groundY(framing, fovDeg, viewportHeight, outline.z0);
    const near = groundY(framing, fovDeg, viewportHeight, outline.z1);
    const top = bandTop + margin;
    const bottom = bandBottom - margin;
    if (near - far > bottom - top) {
        const scale = (near - far) / Math.max(1, bottom - top);
        return { offsetY: (far + near) / 2 - (scale * (bandTop + bandBottom)) / 2, scale };
    }
    if (near > bottom) return { offsetY: near - bottom, scale: 1 };
    if (far < top) return { offsetY: far - top, scale: 1 };
    return { ...NO_STAGE_VIEW };
}

/** A row of the unslid picture that must stay in the free band, with the room it needs above and below it, in screen pixels. */
export interface FitRow {
    y: number;
    above: number;
    below: number;
}

/** The most a fit zooms the picture out, for a band too short to hold the rows otherwise. */
export const MAX_FIT_SCALE = 6;

/**
 * `base` changed as little as it must for every row to sit between bandTop and
 * bandBottom: a slide, and only when the rows are further apart than the band,
 * a zoom-out of the picture too. Paths mode on phones fits its line ends with
 * it, under the paths bar (which is taller than the field picker).
 */
export function fitRows(base: StageView, rows: readonly FitRow[], bandTop: number, bandBottom: number): StageView {
    if (rows.length === 0) return base;
    let scale = base.scale;
    for (const low of rows) {
        for (const high of rows) {
            if (low.y > high.y) scale = Math.max(scale, (low.y - high.y) / Math.max(1, bandBottom - bandTop - low.below - high.above));
        }
    }
    scale = Math.min(scale, MAX_FIT_SCALE);
    // A row y lands at (y - offsetY) / scale on screen.
    const least = Math.max(...rows.map((r) => r.y - scale * (bandBottom - r.below)));
    const most = Math.min(...rows.map((r) => r.y - scale * (bandTop + r.above)));
    // `base`'s own slide, rescaled about the middle of the band.
    const wanted = base.offsetY + ((base.scale - scale) * (bandTop + bandBottom)) / 2;
    return { offsetY: least > most ? (least + most) / 2 : Math.min(most, Math.max(least, wanted)), scale };
}

/**
 * Puts a StageView on the camera through setViewOffset: the picture slides by
 * offsetY and, past scale 1, shows that much more about the same centre. It
 * goes through the projection matrix, so labels, pins and hit tests follow it.
 */
export function applyStageView(camera: PerspectiveCamera, width: number, height: number, view: StageView): void {
    const offsetX = view.offsetX ?? 0;
    if (view.offsetY === 0 && view.scale === 1 && offsetX === 0) camera.clearViewOffset();
    else camera.setViewOffset(width, height, (width * (1 - view.scale)) / 2 + offsetX, view.offsetY, width * view.scale, height * view.scale);
}

/** `framing` moved along its own line of sight to `distance` from its target. */
export function atDistance(framing: Framing, distance: number): Framing {
    const k = distance / framingDistance(framing);
    const [tx, ty, tz] = framing.target;
    const [px, py, pz] = framing.position;
    return { target: framing.target, position: [tx + (px - tx) * k, ty + (py - ty) * k, tz + (pz - tz) * k] };
}

export function framingDistance({ position: p, target: t }: Framing): number {
    return Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]);
}
