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
import { SCENE } from '../../config/constants';
import { arcPointAt } from '../../utils/mapPathsArc';
import { createPinLayout, layoutPins, PIN_SIZE } from '../../utils/mapPathsPins';
import { MAX_FIT_SCALE, type FitRow, type StageView } from './framing';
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

/** Screen px of room around a pin, and around the highest point of a line. */
export const PINS_ROOM = { pin: PIN_SIZE / 2 + 2, apex: 3 } as const;
/** Screen px the origin's label keeps clear of the chrome: the label declutter keeps its own 6px from the paths bar, and would slide the label along the peak if it were any closer. */
const LABEL_ROOM = 8;
/** Samples along a line when looking for its highest screen point. */
const APEX_SAMPLES = 8;

const display: [number, number, number] = [0, 0, 0];
const originEnd = new Vector3();

/** The origin label, as the page measures it (half its width and height, px). */
export interface OriginLabelBox {
    halfWidth: number;
    halfHeight: number;
}

/**
 * Everything Paths mode keeps inside the free area at every size: each target's
 * numbered pin (centred on its line end), the highest point of each line, and
 * the origin's label above its peak. At 2025 and at 2035, so the year slider
 * never has to move the picture. `camera` is posed where the picture is looked
 * at from, with no view offset. `map` takes the world's ground to the screen's
 * at this level; `surface` is the drawn stage's, or null at the world.
 */
export function pathsPoints(
    camera: PerspectiveCamera,
    viewportWidth: number,
    viewportHeight: number,
    scene: WorldScene,
    selection: PathsSelection,
    map: PlaneMap,
    surface: DrawnSurface | null,
    label: OriginLabelBox | null,
): PathsPoints {
    const { origin, targets } = placePaths(selection, scene.peakByKey);
    const pinEnds: { x: number[]; y: number[] }[] = [];
    if (!origin) return { points: [], pinEnds };
    const points: FitPoint[] = [];
    const toScreen = (v: Vector3) => ({ x: ((v.x + 1) / 2) * viewportWidth, y: ((1 - v.y) / 2) * viewportHeight });
    const top = (end: { key: string; x: number; z: number }, mix: number) => {
        const entry = scene.peakByKey.get(end.key)!.entry;
        const onStage = surface?.stage.byKey.has(end.key) ? surface : null;
        return GROUND_Y + (onStage
            ? surfaceHeight(onStage.bake, mapX(onStage.stage.map, end.x), mapZ(onStage.stage.map, end.z), mix)
            : peakHeightAt(entry, mix ? YEAR_MAX : YEAR_MIN));
    };
    for (const mix of [0, 1]) {
        const ends = { x: [] as number[], y: [] as number[] };
        pinEnds.push(ends);
        const a: [number, number, number] = [mapX(map, origin.x), top(origin, mix), mapZ(map, origin.z)];
        const tip = toScreen(originEnd.set(a[0], a[1] + SCENE.LABEL.BASE_HEIGHT, a[2]).project(camera));
        const halfW = label?.halfWidth ?? 90;
        const halfH = label?.halfHeight ?? 12;
        points.push({ ...toScreen(originEnd.set(a[0], a[1], a[2]).project(camera)), left: PINS_ROOM.pin, right: PINS_ROOM.pin, above: PINS_ROOM.pin, below: PINS_ROOM.pin });
        points.push({ x: tip.x, y: tip.y, left: halfW + LABEL_ROOM, right: halfW + LABEL_ROOM, above: halfH + LABEL_ROOM, below: halfH + LABEL_ROOM });
        for (const t of targets) {
            const b: [number, number, number] = [mapX(map, t.x), top(t, mix), mapZ(map, t.z)];
            const end = toScreen(originEnd.set(b[0], b[1], b[2]).project(camera));
            ends.x.push(end.x);
            ends.y.push(end.y);
            points.push({ ...end, left: PINS_ROOM.pin, right: PINS_ROOM.pin, above: PINS_ROOM.pin, below: PINS_ROOM.pin });
            // The highest point of the line on screen.
            let high: { x: number; y: number } | null = null;
            for (let i = 1; i < APEX_SAMPLES; i++) {
                arcPointAt(a, b, i / APEX_SAMPLES, display);
                const p = toScreen(originEnd.set(display[0], display[1], display[2]).project(camera));
                if (!high || p.y < high.y) high = p;
            }
            if (high) points.push({ ...high, left: PINS_ROOM.apex, right: PINS_ROOM.apex, above: PINS_ROOM.apex, below: PINS_ROOM.apex });
        }
    }
    return { points, pinEnds };
}

/** What the picture keeps inside the free area (pathsPoints). */
export interface PathsPoints {
    points: FitPoint[];
    /** The target pin ends at 2025 and at 2035, in the unslid picture, in shown order. */
    pinEnds: { x: number[]; y: number[] }[];
}

/**
 * Where pins that would overlap move to, once the picture is `view`: the pins
 * layoutPins spreads, as room-carrying points in the unslid picture, so a fit
 * can keep them inside the free area too. Only moved pins are returned (an
 * unmoved pin is already a point of the fit).
 */
export function spreadPinPoints(pinEnds: PathsPoints['pinEnds'], view: StageView, viewportWidth: number): FitPoint[] {
    const out: FitPoint[] = [];
    const ox = (viewportWidth * (1 - view.scale)) / 2 + (view.offsetX ?? 0);
    const oy = view.offsetY;
    for (const ends of pinEnds) {
        const layout = createPinLayout(ends.x.length);
        for (let i = 0; i < ends.x.length; i++) {
            layout.endX[i] = (ends.x[i] - ox) / view.scale;
            layout.endY[i] = (ends.y[i] - oy) / view.scale;
        }
        layoutPins(layout);
        for (let i = 0; i < ends.x.length; i++) {
            if (!layout.leader[i]) continue;
            out.push({ x: ox + layout.x[i] * view.scale, y: oy + layout.y[i] * view.scale, left: PINS_ROOM.pin, right: PINS_ROOM.pin, above: PINS_ROOM.pin, below: PINS_ROOM.pin });
        }
    }
    return out;
}

/** A point of the unslid picture that must stay inside the free area, with the room it needs on each side, in screen pixels. */
export interface FitPoint {
    x: number;
    y: number;
    left: number;
    right: number;
    above: number;
    below: number;
}

/** The screen the picture may use: below the header, above the year slider, left of the legend. */
export interface FitArea {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

/**
 * A box (the paths bar) pinned to the area's top-left corner. Nothing of the
 * picture may be under it, so every point is either right of it or below it.
 */
export interface FitBox {
    right: number;
    bottom: number;
}

const FIT_EPS = 0.01;

/**
 * `base` changed as little as it must for every point to sit inside `area` and
 * clear of `box`: first a slide (right, down, left or up), and only when no
 * slide is enough, a zoom-out of the picture too, the least that works, so the
 * picture stays as large as it can. A point's own room (pin radius, the origin's
 * label) is part of it. `width` is the viewport width. A box as wide as the
 * area is just a lower top edge. Points that are NaN (behind the camera) are
 * ignored. If even the largest zoom-out cannot hold them all, the best slide at
 * that zoom is returned.
 */
export function fitPoints(
    base: StageView, points: readonly FitPoint[], area: FitArea, box: FitBox | null, width: number,
): StageView {
    const pts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    if (pts.length === 0) return base;
    let free = area;
    let obstacle = box;
    if (box && box.right >= area.right - 1) {
        free = { ...area, top: Math.max(area.top, box.bottom) };
        obstacle = null;
    }
    const bounds = (s: number) => {
        let oxMin = -Infinity;
        let oxMax = Infinity;
        let oyMin = -Infinity;
        let oyMax = Infinity;
        for (const p of pts) {
            oxMin = Math.max(oxMin, p.x - s * (free.right - p.right));
            oxMax = Math.min(oxMax, p.x - s * (free.left + p.left));
            oyMin = Math.max(oyMin, p.y - s * (free.bottom - p.below));
            oyMax = Math.min(oyMax, p.y - s * (free.top + p.above));
        }
        return { oxMin, oxMax, oyMin, oyMax };
    };
    // Sliding the picture right or down only ever helps with the box, so if any slide
    // clears it, the one furthest right and down does.
    const feasible = (s: number) => {
        const b = bounds(s);
        if (b.oxMin > b.oxMax + FIT_EPS || b.oyMin > b.oyMax + FIT_EPS) return false;
        if (!obstacle) return true;
        for (const p of pts) {
            const clearRight = b.oxMin <= p.x - s * (obstacle.right + p.left) + FIT_EPS;
            const clearBelow = b.oyMin <= p.y - s * (obstacle.bottom + p.above) + FIT_EPS;
            if (!clearRight && !clearBelow) return false;
        }
        return true;
    };

    let scale = base.scale;
    if (!feasible(scale)) {
        let lo = scale;
        let hi = scale;
        while (hi < MAX_FIT_SCALE && !feasible(hi)) {
            lo = hi;
            hi = Math.min(MAX_FIT_SCALE, hi * 1.02);
        }
        if (feasible(hi)) {
            for (let i = 0; i < 24; i++) {
                const mid = (lo + hi) / 2;
                if (feasible(mid)) hi = mid;
                else lo = mid;
            }
        }
        scale = hi;
    }

    const b = bounds(scale);
    // `base`'s own slide, rescaled about the middle of the band.
    const wantX = (width * (1 - scale)) / 2 + (base.offsetX ?? 0);
    const wantY = base.offsetY + ((base.scale - scale) * (area.top + area.bottom)) / 2;
    const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
    let best = { ox: clamp(wantX, b.oxMin, b.oxMax), oy: clamp(wantY, b.oyMin, b.oyMax) };
    if (obstacle && b.oxMin <= b.oxMax + FIT_EPS && b.oyMin <= b.oyMax + FIT_EPS) {
        // Where the pictures that clear the box are: past each point's own edge in x, else above its own edge in y.
        const edgeX = (p: FitPoint) => p.x - scale * (obstacle.right + p.left);
        const candidates = [clamp(wantX, b.oxMin, b.oxMax), b.oxMin, b.oxMax, ...pts.map(edgeX).filter((v) => v >= b.oxMin && v <= b.oxMax)];
        let bestDistance = Infinity;
        for (const ox of candidates) {
            // The points this slide leaves under the box's width must clear its height.
            let limit = b.oyMax;
            for (const p of pts) {
                if (ox > edgeX(p) + FIT_EPS) limit = Math.min(limit, p.y - scale * (obstacle.bottom + p.above));
            }
            if (b.oyMin > limit + FIT_EPS) continue;
            const oy = clamp(wantY, b.oyMin, Math.max(b.oyMin, limit));
            const distance = (ox - wantX) ** 2 + (oy - wantY) ** 2;
            if (distance < bestDistance) {
                bestDistance = distance;
                best = { ox, oy };
            }
        }
    }
    return { offsetY: best.oy, scale, offsetX: best.ox - (width * (1 - scale)) / 2 };
}

/** What Paths mode keeps its picture inside, at every screen size (framing fitPoints). */
export interface PathsRoom {
    area: FitArea;
    /** The paths bar, pinned top-left under the header; null while it is not on screen. */
    box: FitBox | null;
    /** The free band above the year slider, for the picture's own fit before the lines are placed. */
    headerBand: { top: number; bottom: number };
    /** What it was measured from, to see when the chrome changed. */
    signature: string;
}

/** Margin (px) kept between the picture and the chrome around it. */
const ROOM_MARGIN = 6;

export function pathsRoom(): PathsRoom | null {
    if (typeof document === 'undefined') return null;
    const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
    const slider = box('[data-tour="tour-slider"]');
    if (!slider || slider.width <= 0) return null;
    const top = Math.max(box('header')?.bottom ?? 0, box('[data-tour="tour-search"]')?.bottom ?? 0) + 2;
    const legend = box('[data-legend]');
    let right = window.innerWidth - ROOM_MARGIN;
    // The legend sits in the slider's row; where it stands taller than that, the picture stays left of it.
    if (legend && legend.width > 0 && legend.top < slider.top - 2) right = Math.min(right, legend.left - ROOM_MARGIN);
    const bottom = slider.top - 4;
    if (bottom <= top) return null;
    const bar = box('[data-world-bar]');
    const fitBox = bar && bar.width > 0 && bar.height > 0 ? { right: bar.right + ROOM_MARGIN, bottom: bar.bottom + ROOM_MARGIN } : null;
    const area = { left: ROOM_MARGIN, right, top, bottom };
    const signature = [area.left, area.right, area.top, area.bottom, fitBox?.right, fitBox?.bottom].map((v) => Math.round(v ?? -1)).join(',');
    return { area, box: fitBox, headerBand: { top, bottom: slider.top }, signature };
}

/**
 * Paths mode's picture for `selection`: `base` (the picture's own fit) moved or
 * shrunk as little as it must for every pin, arc top and the origin's label to
 * sit in the room. `eye` is a camera to pose; `flight` is where it will land.
 * Pins that overlap spread out, and the fit changes how much they overlap, so
 * it fits again with where they go.
 */
export function fitPaths(
    eye: PerspectiveCamera,
    flight: { toP: Vector3; toT: Vector3 } | null,
    size: { width: number; height: number },
    scene: WorldScene,
    selection: PathsSelection,
    map: PlaneMap,
    drawn: DrawnSurface | null,
    room: PathsRoom,
    base: StageView,
): StageView {
    eye.clearViewOffset();
    // In flight, look from where it will land.
    if (flight) {
        eye.position.copy(flight.toP);
        eye.lookAt(flight.toT);
    }
    eye.updateMatrixWorld();
    // This origin's own label: the last one's can still be mounted for a moment.
    const label = [...document.querySelectorAll<HTMLElement>('[data-path-origin-label]')].find((el) => el.dataset.pathOriginLabel === selection.originKey);
    const labelBox = label && label.offsetWidth > 0 ? { halfWidth: label.offsetWidth / 2, halfHeight: label.offsetHeight / 2 } : null;
    const built = pathsPoints(eye, size.width, size.height, scene, selection, map, drawn, labelBox);
    let goal = fitPoints(base, built.points, room.area, room.box, size.width);
    for (let pass = 0; pass < 3; pass++) {
        const spread = spreadPinPoints(built.pinEnds, goal, size.width);
        if (spread.length === 0) break;
        const next = fitPoints(base, [...built.points, ...spread], room.area, room.box, size.width);
        const same = Math.abs(next.scale - goal.scale) < 1e-3 && Math.abs(next.offsetY - goal.offsetY) < 0.5 && Math.abs((next.offsetX ?? 0) - (goal.offsetX ?? 0)) < 0.5;
        goal = next;
        if (same) break;
    }
    return goal;
}
