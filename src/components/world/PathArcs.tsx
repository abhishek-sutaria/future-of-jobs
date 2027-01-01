import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import type { Line2 } from 'three-stdlib';
import {
    BufferAttribute,
    BufferGeometry,
    Color,
    DataTexture,
    DoubleSide,
    DynamicDrawUsage,
    RingGeometry,
    Vector3,
    type Group,
    type Mesh,
    type MeshBasicMaterial,
    type Points,
    type PointsMaterial,
} from 'three';
import { useStore } from '../../store';
import { useWorldStore } from '../../worldStore';
import { SCENE } from '../../config/constants';
import { placePaths, type PathsSelection } from '../../utils/mapPaths';
import { ARC_SEGMENTS, arcFade, arcPointAt, arcPoints, dotT } from '../../utils/mapPathsArc';
import { createPinLayout, layoutPins, pinNumber, PIN_SIZE, type PinLayout } from '../../utils/mapPathsPins';
import { stageKey, type Stage } from '../../utils/stageLayout';
import { WORLD_LAYER } from '../../utils/stageTransition';
import type { RoleEntry } from '../../utils/roles';
import { GROUND_Y, peakHeightAt, type WorldScene } from './worldScene';
import { layerOf, stageSurfaceAt, toDisplayX, toDisplayZ, worldView } from './worldView';
import { prefersReducedMotion } from './worldCamera';
import { pathsScreen } from './pathsScreen';

const GLOW_WIDTH = 7;
const GLOW_OPACITY = 0.18;
const CORE_WIDTH = 2;
const CORE_OPACITY = 0.9;
/** The open card's own line. */
const CARD_WIDTH = 3;
/** Every other line while a card is open, as a share of its usual opacity. */
const CARD_REST = 0.45;
const ORIGIN_RING_OPACITY = 0.9;
/** Screen px: the dot that moves along a line. */
const MOVING_DOT_PX = 6;
/** The numbered pins sit over everything on the canvas (the front job labels are at 2147483000 in index.css). The 3D view's isolated layer keeps them under the app's chrome. */
const PINS_Z = 2147483001;
/** Every pin but the lit one, while one is lit (a hovered row or pin, or the open card). */
const PIN_REST = 0.45;
/** The most links any job has (15-1299). */
const MAX_DOTS = 53;
/** Over the terrain's layers and the school rings. */
const ORDER = { glow: 4, core: 5, top: 6 } as const;
/** A line is built flat and gets its real points on its first frame. One array, so drei never rebuilds it. */
const FLAT_ARC: [number, number, number][] = Array.from({ length: ARC_SEGMENTS + 1 }, () => [0, 0, 0]);

type Point = [number, number, number];
type Placed = ReturnType<typeof placePaths>;

interface Arc {
    key: string;
    rank: number;
    color: string;
    x: number;
    z: number;
    entry: RoleEntry;
    a: Point;
    b: Point;
    /** World points of the curve, rewritten only when something it stands on moves. */
    points: Float32Array;
    /** The same points on screen, CSS px. */
    screen: Float32Array;
    /** The numbered pin and its leader line on the page, and where each was last put. */
    pin: HTMLDivElement | null;
    leader: HTMLDivElement | null;
    pinX: number;
    pinY: number;
    leaderOn: boolean;
    lit: boolean | null;
}

/** Pin centres and where the lines end, one set per set of lines. */
type Pins = PinLayout;

const projected = new Vector3();
const tint = new Color();
const dot: Point = [0, 0, 0];

/** A round dot: without it a point is a square. */
function makeDotTexture(): DataTexture {
    const size = 32;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const inside = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) <= size / 2;
            data.set([255, 255, 255, inside ? 255 : 0], (y * size + x) * 4);
        }
    }
    const texture = new DataTexture(data, size, size);
    texture.needsUpdate = true;
    return texture;
}

function makeDotGeometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    for (const name of ['position', 'color']) {
        geometry.setAttribute(name, new BufferAttribute(new Float32Array(MAX_DOTS * 3), 3).setUsage(DynamicDrawUsage));
    }
    geometry.setDrawRange(0, 0);
    return geometry;
}

function hideScreen(): void {
    pathsScreen.visible = false;
    pathsScreen.arcs.clear();
    pathsScreen.pins.clear();
}

/** A pin: a numbered circle in its step's colour, a dashed outline when the level is not available. */
function makePin(arc: Arc, number: number, dashed: boolean): HTMLDivElement {
    const el = document.createElement('div');
    el.dataset.pathPin = arc.key;
    el.textContent = String(number);
    el.style.cssText = [
        'position:absolute;top:0;left:0',
        `width:${PIN_SIZE}px;height:${PIN_SIZE}px;box-sizing:border-box;border-radius:50%`,
        `background:${arc.color};border:1px ${dashed ? 'dashed' : 'solid'} rgba(15,23,42,0.9)`,
        'color:#fff;font:700 11px/18px Inter,system-ui,sans-serif;text-align:center',
        'text-shadow:0 0 2px rgba(0,0,0,0.65);will-change:transform',
    ].join(';');
    return el;
}

/** A pin's leader line: one pixel, in the pin's colour, from its centre to the exact line end. */
function makeLeader(arc: Arc): HTMLDivElement {
    const el = document.createElement('div');
    el.dataset.pathLeader = arc.key;
    el.style.cssText = `position:absolute;top:0;left:0;height:1px;width:0;transform-origin:0 0;background:${arc.color};display:none`;
    return el;
}

/**
 * The lines themselves. Each runs from the origin peak's top to a target peak's
 * top as they stand right now (the same heights WorldMarkers gives labels), so
 * they follow the year slider. Drawn only once a flight has landed on the level.
 */
const Arcs: React.FC<{ scene: WorldScene; selection: PathsSelection; cardKey: string | null }> = ({ scene, selection, cardKey }) => {
    const placed = useMemo(() => placePaths(selection, scene.peakByKey), [selection, scene]);

    const group = useRef<Group>(null);
    const ring = useRef<Mesh>(null);
    const dots = useRef<Points>(null);
    const endLayer = useRef<HTMLDivElement | null>(null);
    const glows = useRef(new Map<string, Line2>());
    const cores = useRef(new Map<string, Line2>());
    const landedAt = useRef<number | null>(null);
    // What the points were last built from.
    const drawn = useRef({
        placed: null as Placed | null,
        arcs: [] as Arc[],
        pins: null as Pins | null,
        lit: null as string | null,
        layer: null as HTMLDivElement | null,
        version: 0,
        year: NaN,
        yearMix: NaN,
        stage: null as Stage | null,
        sx: NaN,
        sz: NaN,
        tx: NaN,
        tz: NaN,
        mult: NaN,
        sink: NaN,
    });

    const ringGeometry = useMemo(() => new RingGeometry(SCENE.ANCHOR.RING_INNER, SCENE.ANCHOR.RING_OUTER, SCENE.ANCHOR.RING_SEGMENTS), []);
    const dotGeometry = useMemo(makeDotGeometry, []);
    const dotTexture = useMemo(makeDotTexture, []);
    useEffect(() => () => { ringGeometry.dispose(); dotGeometry.dispose(); dotTexture.dispose(); }, [ringGeometry, dotGeometry, dotTexture]);
    useEffect(() => hideScreen, []);

    // The pins are page elements beside the origin's label: a label is drawn over
    // the canvas, so a dot inside the scene would disappear under it.
    const canvas = useThree((s) => s.gl.domElement);
    const connected = useThree((s) => s.events.connected) as HTMLElement | undefined;
    useEffect(() => {
        const layer = document.createElement('div');
        layer.dataset.pathEnds = '';
        layer.setAttribute('aria-hidden', 'true');
        layer.style.cssText = `position:absolute;top:0;left:0;pointer-events:none;visibility:hidden;z-index:${PINS_Z}`;
        (connected ?? canvas.parentElement)?.appendChild(layer);
        endLayer.current = layer;
        return () => {
            layer.remove();
            endLayer.current = null;
        };
    }, [canvas, connected]);

    useFrame((state) => {
        const root = group.current;
        const points = dots.current;
        const originRing = ring.current;
        const layer = endLayer.current;
        if (!root || !points || !originRing || !layer) return;

        const world = useWorldStore.getState();
        const wanted = stageKey(world);
        const stage = world.drawnStage;
        const surface = stage ? worldView.surfaces.get(stage.key) : undefined;
        const landed = worldView.transition === null && (wanted === null ? stage === null : stage?.key === wanted && !!surface);
        if (!landed) {
            landedAt.current = null;
            root.visible = false;
            layer.style.visibility = 'hidden';
            hideScreen();
            return;
        }

        // Not the R3F clock: it restarts at 0 each time the loop pauses and wakes (phone
        // idle, a hidden tab), which would put the landing in the future and hide the lines.
        const now = performance.now() / 1000;
        const reduced = prefersReducedMotion();
        landedAt.current ??= now;
        const fade = arcFade((now - landedAt.current) * 1000, reduced);

        const d = drawn.current;
        const year = useStore.getState().year;
        const { map, yearMix } = worldView;
        const mult = layerOf(stage ? stage.key : WORLD_LAYER).mult;
        // A school picked before Paths mode rises back while the stage is up.
        const sink = surface?.bake.sink ?? 0;
        const newLines = d.placed !== placed;
        if (newLines) {
            d.placed = placed;
            d.arcs = placed.targets.slice(0, MAX_DOTS).map((t) => ({
                key: t.key,
                rank: t.rank,
                color: t.color,
                x: t.x,
                z: t.z,
                entry: scene.peakByKey.get(t.key)!.entry,
                a: [0, 0, 0],
                b: [0, 0, 0],
                points: new Float32Array((ARC_SEGMENTS + 1) * 3),
                screen: new Float32Array((ARC_SEGMENTS + 1) * 2),
                pin: null,
                leader: null,
                pinX: NaN,
                pinY: NaN,
                leaderOn: false,
                lit: null,
            }));
            d.pins = createPinLayout(d.arcs.length);
            const colors = points.geometry.getAttribute('color') as BufferAttribute;
            d.arcs.forEach((arc, i) => {
                tint.set(arc.color);
                colors.setXYZ(i, tint.r, tint.g, tint.b);
            });
            colors.needsUpdate = true;
            pathsScreen.arcs.clear();
        }
        // One numbered pin (1, 2, 3... in O*NET order) and one leader per line, made again only when the lines or their layer change.
        if (newLines || layer !== d.layer) {
            d.layer = layer;
            const dashed = new Set(selection.shown.filter((t) => t.group === 'none').map((t) => t.key));
            d.arcs.forEach((arc) => {
                arc.leader = makeLeader(arc);
                arc.pinX = NaN;
                arc.pinY = NaN;
                arc.leaderOn = false;
                arc.lit = null;
            });
            // Leaders first, so a pin is always drawn over them.
            layer.replaceChildren(
                ...d.arcs.map((arc) => arc.leader!),
                ...d.arcs.map((arc, i) => (arc.pin = makePin(arc, pinNumber(i), dashed.has(arc.key)))),
            );
        }

        if (
            newLines || year !== d.year || yearMix !== d.yearMix || stage !== d.stage || mult !== d.mult || sink !== d.sink
            || map.sx !== d.sx || map.sz !== d.sz || map.tx !== d.tx || map.tz !== d.tz
        ) {
            d.version++;
            d.year = year;
            d.yearMix = yearMix;
            d.stage = stage;
            d.mult = mult;
            d.sink = sink;
            d.sx = map.sx;
            d.sz = map.sz;
            d.tx = map.tx;
            d.tz = map.tz;
            const worldLift = layerOf(WORLD_LAYER).mult;
            // The peak top: on the drawn stage's surface, else the world peak (no school sinking in Paths mode).
            const top = (key: string, x: number, z: number, entry: RoleEntry) =>
                GROUND_Y + (surface && stage?.byKey.has(key) ? stageSurfaceAt(surface, x, z) : peakHeightAt(entry, year) * worldLift);
            const from = placed.origin;
            originRing.visible = !!from;
            if (from) {
                const fromY = top(from.key, from.x, from.z, scene.peakByKey.get(from.key)!.entry);
                originRing.position.set(toDisplayX(from.x), fromY, toDisplayZ(from.z));
                for (const arc of d.arcs) {
                    arc.a[0] = originRing.position.x;
                    arc.a[1] = fromY;
                    arc.a[2] = originRing.position.z;
                    arc.b[0] = toDisplayX(arc.x);
                    arc.b[1] = top(arc.key, arc.x, arc.z, arc.entry);
                    arc.b[2] = toDisplayZ(arc.z);
                    arcPoints(arc.a, arc.b, arc.points);
                }
            }
        }

        root.visible = !!placed.origin;
        (originRing.material as MeshBasicMaterial).opacity = ORIGIN_RING_OPACITY * fade;

        const { camera, size } = state;
        // This frame's camera, not the last render's, so the page dots do not trail an orbit.
        camera.updateMatrixWorld();
        layer.style.visibility = placed.origin ? 'visible' : 'hidden';
        layer.style.opacity = fade < 1 ? String(fade) : '1';
        // The lit target: a hovered row or pin, else the open card's.
        const litKey = world.pathsHover ?? cardKey;
        const carded = litKey !== null && d.arcs.some((arc) => arc.key === litKey);
        const position = points.geometry.getAttribute('position') as BufferAttribute;
        let moving = 0;
        for (const arc of d.arcs) {
            const isCard = carded && arc.key === litKey;
            const rest = carded && !isCard ? CARD_REST : 1;
            const glow = glows.current.get(arc.key);
            const core = cores.current.get(arc.key);
            for (const line of [glow, core]) {
                if (!line || line.userData.version === d.version) continue;
                line.geometry.setPositions(arc.points);
                if (line.material.dashed) line.computeLineDistances();
                line.userData.version = d.version;
            }
            if (glow) glow.material.opacity = GLOW_OPACITY * rest * fade;
            if (core) {
                core.material.linewidth = isCard ? CARD_WIDTH : CORE_WIDTH;
                core.material.opacity = (isCard ? 1 : CORE_OPACITY * rest) * fade;
            }

            const t = dotT(now, arc.rank, reduced);
            if (t !== null) {
                arcPointAt(arc.a, arc.b, t, dot);
                position.setXYZ(moving++, dot[0], dot[1], dot[2]);
            }

            for (let i = 0; i <= ARC_SEGMENTS; i++) {
                projected.set(arc.points[i * 3], arc.points[i * 3 + 1], arc.points[i * 3 + 2]).project(camera);
                const inFront = projected.z >= -1 && projected.z <= 1;
                arc.screen[i * 2] = inFront ? (projected.x * size.width) / 2 + size.width / 2 : NaN;
                arc.screen[i * 2 + 1] = inFront ? -((projected.y * size.height) / 2) + size.height / 2 : NaN;
            }
            pathsScreen.arcs.set(arc.key, arc.screen);

            // The line's last point is the target's peak top: its pin goes there.
            if (d.pins) {
                const i = d.arcs.indexOf(arc);
                d.pins.endX[i] = arc.screen[ARC_SEGMENTS * 2];
                d.pins.endY[i] = arc.screen[ARC_SEGMENTS * 2 + 1];
            }
        }
        // Pins that would overlap spread apart, each keeping a leader line to its end.
        if (d.pins) {
            const pins = d.pins;
            layoutPins(pins);
            d.arcs.forEach((arc, i) => {
                const x = pins.x[i];
                const y = pins.y[i];
                const lit = !carded || arc.key === litKey;
                if (arc.pin && (arc.lit !== lit || !(Math.abs(x - arc.pinX) < 0.1 && Math.abs(y - arc.pinY) < 0.1) || (Number.isNaN(x) !== Number.isNaN(arc.pinX)))) {
                    const hit = carded && arc.key === litKey;
                    arc.lit = lit;
                    arc.pinX = x;
                    arc.pinY = y;
                    arc.pin.style.display = Number.isNaN(x) ? 'none' : 'block';
                    arc.pin.style.transform = `translate3d(${x - PIN_SIZE / 2}px,${y - PIN_SIZE / 2}px,0)${hit ? ' scale(1.18)' : ''}`;
                    arc.pin.style.opacity = lit ? '1' : String(PIN_REST);
                    arc.pin.style.boxShadow = hit ? '0 0 0 2px #fff, 0 0 8px 2px rgba(255,255,255,0.45)' : 'none';
                    arc.pin.style.zIndex = hit ? '2' : '1';
                    if (arc.leader) arc.leader.style.opacity = lit ? '1' : String(PIN_REST);
                }
                if (arc.leader) {
                    const on = pins.leader[i] === 1 && !Number.isNaN(x);
                    if (on) {
                        const dx = pins.endX[i] - x;
                        const dy = pins.endY[i] - y;
                        arc.leader.style.width = `${Math.hypot(dx, dy).toFixed(1)}px`;
                        arc.leader.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`;
                    }
                    if (on !== arc.leaderOn) {
                        arc.leaderOn = on;
                        arc.leader.style.display = on ? 'block' : 'none';
                    }
                }
                // The pin is the target's hit spot for the pointer (WorldMarkers).
                const spot = pathsScreen.pins.get(arc.key);
                if (Number.isNaN(x)) pathsScreen.pins.delete(arc.key);
                else if (spot) { spot.x = x; spot.y = y; }
                else pathsScreen.pins.set(arc.key, { x, y });
            });
        }
        points.geometry.setDrawRange(0, moving);
        position.needsUpdate = true;
        (points.material as PointsMaterial).opacity = fade;
        pathsScreen.visible = fade >= 1;
    });

    return (
        <group ref={group} visible={false}>
            {placed.targets.slice(0, MAX_DOTS).map((t) => (
                <React.Fragment key={t.key}>
                    <Line
                        ref={(line) => { if (line) glows.current.set(t.key, line as Line2); else glows.current.delete(t.key); }}
                        points={FLAT_ARC}
                        color={t.color}
                        lineWidth={GLOW_WIDTH}
                        transparent
                        opacity={0}
                        depthWrite={false}
                        toneMapped={false}
                        renderOrder={ORDER.glow}
                        frustumCulled={false}
                    />
                    <Line
                        ref={(line) => { if (line) cores.current.set(t.key, line as Line2); else cores.current.delete(t.key); }}
                        points={FLAT_ARC}
                        color={t.color}
                        lineWidth={CORE_WIDTH}
                        dashed={t.group === 'none'}
                        dashSize={0.6}
                        gapSize={0.4}
                        transparent
                        opacity={0}
                        depthWrite={false}
                        toneMapped={false}
                        renderOrder={ORDER.core}
                        frustumCulled={false}
                    />
                </React.Fragment>
            ))}
            <points ref={dots} geometry={dotGeometry} frustumCulled={false} renderOrder={ORDER.top}>
                <pointsMaterial
                    size={MOVING_DOT_PX}
                    sizeAttenuation={false}
                    vertexColors
                    map={dotTexture}
                    alphaTest={0.01}
                    transparent
                    depthWrite={false}
                    toneMapped={false}
                    fog={false}
                />
            </points>
            <mesh ref={ring} geometry={ringGeometry} rotation={[-Math.PI / 2, 0, 0]} frustumCulled={false} renderOrder={ORDER.top}>
                <meshBasicMaterial color="#ffffff" transparent opacity={ORIGIN_RING_OPACITY} side={DoubleSide} />
            </mesh>
        </group>
    );
};

/**
 * Paths mode's lines (docs/plans/map-paths.md): nothing unless a selection is up
 * on the 3D view. The default export, because Landscape loads this file lazily.
 */
const PathArcs: React.FC<{ scene: WorldScene; onReady?: () => void }> = ({ scene, onReady }) => {
    const selection = useWorldStore((s) => s.pathsSelection);
    const cardKey = useWorldStore((s) => s.pathsCard?.key ?? null);
    const mapView = useStore((s) => s.mapView);
    useEffect(() => { onReady?.(); }, [onReady]);
    if (!selection || mapView !== 'globe') return null;
    return <Arcs scene={scene} selection={selection} cardKey={cardKey} />;
};

export default PathArcs;
