import React, { useCallback, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useWorldStore } from '../../worldStore';
import { FIELD_ARRIVAL_ZOOM, labelsAt } from '../../utils/labelLevel';
import { EP_PATH_MAX } from '../../utils/occupationIndex';
import { stageKey } from '../../utils/stageLayout';
import { mapRect, stageTurned } from '../../utils/stageMap';
import { beginTransition, levelViewOf, viewAt, WORLD_LAYER, worldLevelView, type LevelView } from '../../utils/stageTransition';
import { WORLD_BOUNDS, type Rect } from '../../utils/worldLayout';
import { levelKind, zoomedOutOfLevel } from '../../utils/worldLevel';
import { attachWheelGate, flyingGate, landedGate, pressGate, releaseGate, stepGate, UNLANDED_GATE, WORLD_BASE, type ZoomOutGate } from '../../utils/zoomOutGate';
import { useIsMobile, useIsShort } from '../../hooks/useIsMobile';
import { prefersReducedMotion, stopInertia, worldCamera } from './worldCamera';
import {
    applyStageView, atDistance, framingDistance, NO_STAGE_VIEW, stageFitView, WORLD_BAND_MARGIN, stageFraming, stageViewOffset, viewedRect, worldFraming, type Framing, type StageView,
} from './framing';
import type { WorldScene } from './worldScene';
import type { PathsSelection } from '../../utils/mapPaths';
import { worldView } from './worldView';

const FLY_MS = 900;
/** How fast the picture slides to its offset at a stage, per second: about as long as a flight. */
const VIEW_OFFSET_RATE = 7;
/** The chrome settles this long after a resize, as it does during a flight. */
const CHROME_SETTLE_MS = 600;

/** The band of the screen the chrome leaves free, from the bottom of the controls to the top of the year slider, in pixels. */
function freeBand(): { top: number; bottom: number } | null {
    if (typeof document === 'undefined') return null;
    const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
    const top = Math.max(box('header')?.bottom ?? 0, box('[data-tour="tour-search"]')?.bottom ?? 0, box('[data-world-bar]')?.bottom ?? 0);
    const bottom = box('[data-tour="tour-slider"]')?.top;
    return bottom != null && bottom > top ? { top, bottom } : null;
}

/** The free band at the whole world: under the header, above the year slider (the field picker sits left of the map). */
function worldBand(): { top: number; bottom: number } | null {
    if (typeof document === 'undefined') return null;
    const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
    const top = box('header')?.bottom ?? 0;
    const bottom = box('[data-tour="tour-slider"]')?.top;
    return bottom != null && bottom > top ? { top, bottom } : null;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** The camera's compass bearing round its target, in radians: 0 from the south (+z), a quarter from the east. */
const bearingOf = (offset: Vector3) => Math.atan2(offset.x, offset.z);
const UP = new Vector3(0, 1, 0);
const flightFrom = new Vector3();
const flightTo = new Vector3();
const offsetFrom = new Vector3();
const offsetTo = new Vector3();
const flightOut = new Vector3();

/**
 * The camera's offset from its target k of the way through a flight. Both ends
 * are brought to one bearing, blended as straight lines, as every flight always
 * was, and the result turned to the bearing k of the way round by the short
 * way: a flight onto a stage seen from its side (stageTurned) swings round it
 * at the distance it is flying, rather than cutting across (Iteration 2, Step 4e).
 */
function flightOffset(from: Vector3, to: Vector3, k: number, out: Vector3): Vector3 {
    const a = bearingOf(from);
    let turn = bearingOf(to) - a;
    turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
    flightFrom.copy(from).applyAxisAngle(UP, -a);
    flightTo.copy(to).applyAxisAngle(UP, -(a + turn));
    return out.lerpVectors(flightFrom, flightTo, k).applyAxisAngle(UP, a + turn * k);
}

interface Flight {
    fromT: Vector3;
    fromP: Vector3;
    toT: Vector3;
    toP: Vector3;
    start: number;
    ms: number;
    /** Where it lands, for the labels and for the distance a hand zoom is measured from. */
    distance: number;
    /** Where the orbit target may pan once it lands: the level's rectangle on screen. */
    panBounds: Rect;
    /** A zoom-out's own flight: the scroll that started it is usually still coasting and must not stop it. */
    sticky: boolean;
    /** It lands on the world, which has no level to leave. */
    toWorld: boolean;
}

/**
 * Flies the camera between the whole world and a stage whenever the world store
 * asks (each bumps focusRequestId). Every family and field lands on the live
 * view's camera, looking at the middle of its rectangle. Any orbit gesture
 * cancels a flight in progress (worldCamera.cancel, called from Landscape's
 * OrbitControls onStart), except the one a hand zoom-out started.
 *
 * Each flight also moves worldView, on the same clock and easing as the camera:
 * the map from the world's ground to the screen's blends from the old level's
 * to the new one's, so the block being opened magnifies in place while
 * everything else fades (utils/stageTransition). A cancelled camera flight
 * leaves the view to finish on its own. Mounted before everything that draws,
 * so they all read this frame's view.
 *
 * Every frame it also decides the labels, from the zoom at the world and from
 * the level otherwise, and applies the zoom-out rule (utils/worldLevel) through
 * utils/zoomOutGate: it counts from the level's landing distance, and until the
 * camera has been still a moment after landing (and during a click) wheel-outs
 * are swallowed before OrbitControls sees them. During a flight the zoom it
 * reads is the landing's, so a flight home never flashes the field names on its
 * way past them.
 *
 * At a family or field the picture also slides with a view offset, so the
 * stage's whole rectangle sits in the band the chrome leaves free: on a phone
 * in the middle of it (stageViewOffset), on a desktop only as far as it must to
 * clear the year slider (stageFitView), which a tall window does not need. The
 * camera itself stays on the live numbers.
 *
 * In Paths mode, on every screen size and at every level the world included,
 * the picture also moves or shrinks as far as it must to keep every pin, every
 * arc's highest point and the origin's label inside the free area: below the
 * header, above the year slider, left of the legend and clear of the paths box
 * (framing fitPoints, pathsFit).
 * `homeDistance` is the distance of the default view (and Reset view), read once
 * like the rest of that framing; zoom counts from it or the current whole-world
 * framing, whichever is closer, so after a rotate both still read as zoomed out.
 */
export const CameraRig: React.FC<{
    controlsRef: React.RefObject<OrbitControlsImpl | null>;
    homeDistance: number;
    scene: WorldScene;
}> = ({ controlsRef, homeDistance, scene }) => {
    const requestId = useWorldStore((s) => s.focusRequestId);
    const camera = useThree((s) => s.camera) as PerspectiveCamera;
    const size = useThree((s) => s.size);
    const flight = useRef<Flight | null>(null);
    // The view's own clock: a cancelled camera flight does not stop it.
    const viewClock = useRef({ start: 0, ms: 1 });
    const handledRequestId = useRef(0);
    // The next flight is the zoom-out rule's own.
    const nextSticky = useRef(false);
    // What the zoom-out rule measures from, and whether it may fire yet.
    const gate = useRef<ZoomOutGate>(UNLANDED_GATE);
    const gl = useThree((s) => s.gl);
    const getThree = useThree((s) => s.get);
    const isMobile = useIsMobile();
    const isShort = useIsShort();
    // What Paths mode's fit was last measured against.
    const fitted = useRef({ selection: null as PathsSelection | null, stage: '', room: '' });
    const scratch = useRef(new PerspectiveCamera());
    // The Paths fit, loaded when the first Paths mode starts: the main bundle does not carry it.
    const pathsLib = useRef<typeof import('./pathsFit') | null>(null);
    const pathsLoading = useRef(false);
    // The picture's slide now, where it is heading, and until when to re-measure
    // the chrome. Measured only then: at rest a Kelley note must not move the view.
    const picture = useRef<StageView>(NO_STAGE_VIEW);
    const pictureGoal = useRef<StageView>(NO_STAGE_VIEW);
    const measureUntil = useRef(0);
    const aspect = size.width / Math.max(1, size.height);
    const baseDistance = Math.min(homeDistance, framingDistance(worldFraming(camera.fov, aspect)));
    const baseDistanceRef = useRef(baseDistance);
    useEffect(() => {
        baseDistanceRef.current = baseDistance;
    }, [baseDistance]);

    // Where the current level lands: a stage deeper than it is wide, from its side.
    const landing = useCallback((to: LevelView): Framing => {
        const world = useWorldStore.getState();
        if (levelKind(world) !== 'world') return stageFraming(camera.fov, stageTurned(to.rect));
        const home = worldFraming(camera.fov, aspect);
        // The Kelley filter needs job labels, which the broad view does not have.
        return world.kelleyZoom ? atDistance(home, baseDistance / FIELD_ARRIVAL_ZOOM) : home;
    }, [camera, aspect, baseDistance]);

    const land = useCallback((f: Flight, distance: number) => {
        gate.current = landedGate(f.toWorld ? WORLD_BASE : f.distance, distance, performance.now(), gate.current.pressed);
        worldCamera.panBounds = f.panBounds;
    }, []);

    const fly = useCallback((sticky: boolean) => {
        const controls = controlsRef.current;
        if (!controls) return;
        const to = levelViewOf(useWorldStore.getState(), scene);
        const framing = landing(to);
        const now = performance.now();
        const ms = prefersReducedMotion() ? 1 : FLY_MS;
        worldView.transition = beginTransition(worldView.level ?? worldLevelView(EP_PATH_MAX), to, worldView);
        worldView.level = to;
        viewClock.current = { start: now, ms };
        worldCamera.panBounds = null;
        gate.current = flyingGate(gate.current, now);
        stopInertia(controls);
        flight.current = {
            fromT: controls.target.clone(),
            fromP: camera.position.clone(),
            toT: new Vector3(...framing.target),
            toP: new Vector3(...framing.position),
            start: now,
            ms,
            distance: framingDistance(framing),
            panBounds: mapRect(to.map, to.rect),
            sticky,
            toWorld: to.key === WORLD_LAYER,
        };
    }, [camera, controlsRef, landing, scene]);

    useEffect(() => {
        worldCamera.cancel = (force = false) => {
            const f = flight.current;
            const controls = controlsRef.current;
            if (!f || (f.sticky && !force)) return;
            flight.current = null;
            if (!controls) return;
            // Stopped short: the rule counts from here.
            f.distance = Math.max(f.distance, controls.getDistance());
            land(f, controls.getDistance());
        };
        return () => {
            worldCamera.cancel = () => {};
        };
    }, [controlsRef, land]);

    // A resize changes what the offset means and what it should be.
    const appliedSize = useRef('');
    useEffect(() => {
        appliedSize.current = '';
        measureUntil.current = performance.now() + CHROME_SETTLE_MS;
    }, [size.width, size.height]);

    useEffect(() => () => camera.clearViewOffset(), [camera]);

    // Wheel-outs wait for the gate: a brush or a coasting scroll never zooms out
    // or cuts a flight short. Zoom-in always goes through.
    useEffect(() => attachWheelGate(
        window,
        // Where R3F listens, which holds the canvas and the labels: OrbitControls listens there too.
        () => (getThree().events.connected as Node | null | undefined) || gl.domElement.parentNode,
        { get: () => gate.current, set: (g) => { gate.current = g; } },
        () => performance.now(),
    ), [gl, getThree]);

    // A click with the main mouse or pen button holds the zoom-out rule off
    // until it has let go and the camera has been still a moment (zoomOutGate).
    useEffect(() => {
        const el = gl.domElement;
        let pointer: number | null = null;
        const onDown = (e: PointerEvent) => {
            if (e.pointerType === 'touch' || e.button !== 0) return;
            pointer = e.pointerId;
            gate.current = pressGate(gate.current, performance.now());
        };
        const release = () => {
            pointer = null;
            gate.current = releaseGate(gate.current, performance.now());
        };
        const onUp = (e: PointerEvent) => {
            if (e.pointerId === pointer) release();
        };
        el.addEventListener('pointerdown', onDown, true);
        window.addEventListener('pointerup', onUp, true);
        window.addEventListener('pointercancel', onUp, true);
        // A press let go outside the window may never report back.
        window.addEventListener('blur', release);
        return () => {
            el.removeEventListener('pointerdown', onDown, true);
            window.removeEventListener('pointerup', onUp, true);
            window.removeEventListener('pointercancel', onUp, true);
            window.removeEventListener('blur', release);
            release();
        };
    }, [gl]);

    // `fly` changes with the viewport and the scene, neither of which is a
    // request: only a new id flies.
    useEffect(() => {
        if (requestId === handledRequestId.current) return;
        handledRequestId.current = requestId;
        fly(nextSticky.current);
        nextSticky.current = false;
    }, [requestId, fly]);

    useFrame((_, delta) => {
        const now = performance.now();
        const transition = worldView.transition;
        if (transition) {
            const t = Math.min(1, (now - viewClock.current.start) / viewClock.current.ms);
            const view = viewAt(transition, ease(t));
            worldView.map = view.map;
            worldView.heightRef = view.heightRef;
            worldView.layers = view.layers;
            if (t >= 1) worldView.transition = null;
        }

        const f = flight.current;
        const controls = controlsRef.current;
        if (!controls) return;
        if (f) {
            const t = Math.min(1, (now - f.start) / f.ms);
            const k = ease(t);
            controls.target.lerpVectors(f.fromT, f.toT, k);
            flightOffset(offsetFrom.subVectors(f.fromP, f.fromT), offsetTo.subVectors(f.toP, f.toT), k, flightOut);
            camera.position.copy(controls.target).add(flightOut);
            controls.update();
            if (t >= 1) {
                flight.current = null;
                land(f, controls.getDistance());
            }
        }

        const world = useWorldStore.getState();
        const kind = levelKind(world);
        const distance = flight.current?.distance ?? controls.getDistance();
        const labels = labelsAt(kind, baseDistanceRef.current / distance, world.labels);
        if (labels !== world.labels) useWorldStore.setState({ labels });

        // Paths mode: the bar is tall and changes with what it shows (the list,
        // Show all), so a new bar, stage or set of lines is measured again.
        const phone = isMobile || isShort;
        const selection = world.pathsSelection;
        const last = fitted.current;
        if (world.pathsFrom && !pathsLib.current && !pathsLoading.current) {
            pathsLoading.current = true;
            void import('./pathsFit').then((m) => { pathsLib.current = m; });
        }
        const paths = pathsLib.current;
        const room = selection && paths ? paths.pathsRoom() : null;
        if (selection || last.selection) {
            const stage = world.drawnStage?.key ?? '';
            if (selection !== last.selection || stage !== last.stage || (room?.signature ?? '') !== last.room) {
                fitted.current = { selection, stage, room: room?.signature ?? '' };
                measureUntil.current = now + CHROME_SETTLE_MS;
            }
        }
        // While the next job's links load, the picture waits where it is.
        const loading = (!!world.pathsFrom && !world.pathsSelection) || (!!selection && !paths);

        if (loading) { /* keep the goal */ }
        else if (kind === 'world' && !selection) {
            // The whole world: its near edge stays above the year slider, as a stage's does.
            if (flight.current || now < measureUntil.current) {
                const band = world.kelleyZoom ? null : worldBand();
                pictureGoal.current = band
                    ? stageFitView(camera.fov, size.height, band.top, band.bottom, WORLD_BOUNDS, WORLD_BAND_MARGIN, worldFraming(camera.fov, aspect))
                    : NO_STAGE_VIEW;
            }
        } else if (flight.current || now < measureUntil.current) {
            // A phone fits the stage under the bar as before; elsewhere the bar is a box
            // beside the picture, which the fit below keeps clear of.
            const band = selection && !phone && room ? room.headerBand : freeBand();
            // Before the first flight the view has no level yet: it is the world's.
            const level = worldView.level ?? worldLevelView(EP_PATH_MAX);
            const atLevel = (stageKey(world) ?? WORLD_LAYER) === level.key ? level : null;
            const onStage = atLevel && kind !== 'world' ? mapRect(atLevel.map, atLevel.rect) : null;
            // Measured as the landing camera sees the stage: from its side when it is deeper than wide.
            const outline = onStage ? viewedRect(onStage, stageTurned(onStage)) : null;
            let goal: StageView = !band || !outline
                ? NO_STAGE_VIEW
                : isMobile
                    ? { offsetY: stageViewOffset(camera.fov, size.height, band.top, band.bottom, outline), scale: 1 }
                    : stageFitView(camera.fov, size.height, band.top, band.bottom, outline);
            // Above the world the line ends stand on the stage's surface: wait for it.
            const drawn = kind === 'world' ? undefined : worldView.surfaces.get(world.drawnStage?.key ?? '');
            if (paths && room && selection && atLevel && (kind === 'world' || drawn?.stage.key === atLevel.key)) {
                goal = paths.fitPaths(scratch.current.copy(camera), flight.current, size, scene, selection, atLevel.map, drawn ?? null, room, goal);
            }
            pictureGoal.current = goal;
        }
        const goal = pictureGoal.current;
        const step = prefersReducedMotion() ? 1 : 1 - Math.exp(-delta * VIEW_OFFSET_RATE);
        const was = picture.current;
        const nextY = was.offsetY + (goal.offsetY - was.offsetY) * step;
        const nextScale = was.scale + (goal.scale - was.scale) * step;
        const wasX = was.offsetX ?? 0;
        const goalX = goal.offsetX ?? 0;
        const nextX = wasX + (goalX - wasX) * step;
        const arrived = Math.abs(goal.offsetY - nextY) < 0.25 && Math.abs(goal.scale - nextScale) < 1e-4 && Math.abs(goalX - nextX) < 0.25;
        const slid: StageView = arrived ? goal : { offsetY: nextY, scale: nextScale, offsetX: nextX };
        const sizeKey = `${size.width}x${size.height}`;
        if (slid.offsetY !== was.offsetY || slid.scale !== was.scale || (slid.offsetX ?? 0) !== wasX || appliedSize.current !== sizeKey) {
            picture.current = slid;
            appliedSize.current = sizeKey;
            applyStageView(camera, size.width, size.height, slid);
        }

        // The request id check holds the rule off between asking for a flight and it starting.
        const flying = !!flight.current || handledRequestId.current !== world.focusRequestId;
        if (!flying) gate.current = stepGate(gate.current, distance, now);
        if (zoomedOutOfLevel(kind, distance, gate.current.base, flying, gate.current.armed)) {
            nextSticky.current = true;
            world.goUp();
        }
    });

    return null;
};
