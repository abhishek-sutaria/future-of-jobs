import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { Html } from '@react-three/drei';
import { useStore } from '../../store';
import { highlightKey, highlightOn, isHighlighted } from '../../utils/iuSchools';
import { labelExpanded, PATH_COLORS, type PathGroup } from '../../utils/mapPaths';
import { arcEnds, hitPathTarget, PATH_HIT, PIN_HIT } from '../../utils/mapPathsPointer';
import { useWorldStore } from '../../worldStore';
import { YEAR_MIN, YEAR_MAX } from '../../config/constants';
import { CONTINENT_DISPLAY_NAMES } from '../../config/continents';
import { INDEX_CONTINENT_BY_CODE } from '../../utils/occupationIndex';
import { familyOf } from '../../config/socFamilies';
import { regionAt } from '../../utils/worldLayout';
import { clickAction, isOnStage, levelKind, type StageHit, type WorldLevel } from '../../utils/worldLevel';
import { rayToSurface, stageJobHeight, stageMaxEmployment } from '../../utils/stageBake';
import { stageKey, type Stage, type StageJob } from '../../utils/stageLayout';
import { mapX, mapZ } from '../../utils/stageMap';
import { formatGrowth, formatWorkersShort, growthColor } from '../../utils/roleFormat';
import { socPartnerTitles } from '../../utils/onet';
import { HIDDEN_LABEL_POSITION, isHiddenLabelPosition, layoutLabelsByWeight, type LabelBand, type LabelCandidate } from '../../utils/labelLayout';
import type { FamilyLayout, MinorGroupLayout } from '../../utils/worldLayout';
import { GROUND_Y, peakEmploymentAt, peakHeightAt, type ScenePeak, type WorldScene } from './worldScene';
import { LABEL_FADE_MS, type LabelDecision } from '../../utils/labelLevel';
import { buildLabelCandidates, familyMarker, groupMarker, labelWeights, markerOnStage, peakMarker, regionMarker, sortMarkers, stageMarkerHeights, stagePeakMarker, type GroundMap, type MarkerItem } from './labelCandidates';
import { prefersReducedMotion } from './worldCamera';
import { worldPointer } from './worldPointer';
import { pathsScreen } from './pathsScreen';
import { displayToWorld, layerOf, stageSurfaceAt, toDisplayX, toDisplayZ, worldView } from './worldView';
import { WORLD_LAYER } from '../../utils/stageTransition';
import { UNSCORED_LABEL } from '../../utils/blsScores';
import { pickLabel, type LabelHitBox } from './labelHit';
import { createLabelPress } from './labelPress';

/** Labels follow the view's map from the world's ground to the screen's. */
const toScreenGround: GroundMap = (x, z) => ({ x: toDisplayX(x), z: toDisplayZ(z) });

/**
 * Job labels offered to the declutter in an open field: the largest by EP 2025
 * employment, up to the 50 the live view offers, on every device. The declutter
 * then decides what fits, as it does there. Pins mark every job; any other label
 * comes on hover.
 */
export const STAGE_LABEL_CAP = 50;
const PEAK_HIT_RADIUS_PX = 28;
/**
 * A pointer on a hill's flank points at that job when its own hill still
 * stands at least this share of its full height there (Iteration 2, Step 4e).
 */
const HILL_HIT_SHARE = 0.25;

const projected = new Vector3();
const leaderEnd = new Vector3();
/** The hovered job card's scale-105, so its line still meets its lower edge. */
const FRONT_CARD_SCALE = 1.05;
/** A line meets a label's lower edge at least this far in from its corners (rounded-md). */
const LEADER_EDGE_INSET_PX = 6;
/**
 * With a mouse, job labels rest faded (index.css .foj-job-label--resting), so
 * their lines rest dimmer too; the hovered label's line is drawn bright. Touch
 * screens keep their labels lit and their lines as before.
 */
const LEADER_OPACITY = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches ? 0.35 : 0.55;
const ndc = new Vector2();
const raycaster = new Raycaster();
const groundPlane = new Plane(new Vector3(0, 1, 0), -GROUND_Y);
const groundHit = new Vector3();

/**
 * Every label on the world and all of its pointer input.
 *
 * Which set shows depends on the level, and at the world on the zoom (labelsAt,
 * utils/labelLevel). World, broad: the five BLS job families only, as buttons
 * that open the family. World, zoomed in: the 22 field names (short names; the
 * full BLS title is in the hover card). A family: its field names on their
 * tiles and nothing else, with or without the Kelley filter, so a click can only
 * mean a field. A field: labels for its largest
 * occupations, capped at STAGE_LABEL_CAP, in the live view's style; any other
 * job gets its label on hover, or on a first tap on touch screens; and its
 * minor groups' names, faintly, wherever the job labels leave room. A hover
 * anywhere on a job's hill, or a first tap on it, lights that job's label
 * (Iteration 2, Step 4e); a click on the hill, or a second tap, opens it. With the
 * Kelley filter on, the job labels are the Kelley roles on stage, as the map has
 * always shown them.
 *
 * In Paths mode (docs/plans/map-paths.md) the only labels, hovers and hits are
 * the origin's and its targets', at any level. A click or hover on a target (its
 * end dot, label, peak or line) opens its card; a click never changes level.
 * Target labels are buttons for keyboards, in the order the lines are listed.
 * While a card is open a target's label stays a plain chip, hovered or not.
 *
 * Every label keeps its world map position at every level and is drawn through
 * the view's map, so it rides along with its job or tile through a flight. A
 * stage's labels stand on its baked surface and belong to the stage that is
 * fully drawn, which trails the level by the moment a flight takes to hand over.
 * Nothing off stage is ever labelled, hovered or hit: the rules for what a click
 * does are in clickAction (utils/worldLevel).
 *
 * As in the old JobMarkers, labels are pointer-events:none and the canvas owns
 * every gesture, so orbiting never fights a label. Taps and hovers are hit-
 * tested here against the same placements the declutter pass wrote. That holds
 * for the family buttons too: pointers reach them through the canvas (so a
 * pinch or scroll that lands on one still zooms), keyboards and screen readers
 * through the button itself.
 */
/**
 * The labels on screen, following the ones the zoom calls for: `fading` while
 * the old set fades out, then the new set mounts (and fades in by itself).
 */
function useLabelCrossfade<T>(target: T): { shown: T; fading: boolean } {
    const [shown, setShown] = useState(target);
    useEffect(() => {
        if (shown === target) return;
        const t = setTimeout(() => setShown(target), prefersReducedMotion() ? 0 : LABEL_FADE_MS);
        return () => clearTimeout(t);
    }, [shown, target]);
    return { shown, fading: shown !== target };
}

export const WorldMarkers: React.FC<{ scene: WorldScene }> = ({ scene }) => {
    const year = useStore((s) => s.year);
    const mapView = useStore((s) => s.mapView);
    const isOrbiting = useStore((s) => s.isOrbiting);
    const focusedContinent = useWorldStore((s) => s.focusedContinent);
    const focusedFamily = useWorldStore((s) => s.focusedFamily);
    const kelleyOnly = useWorldStore((s) => s.kelleyOnly);
    const school = useWorldStore((s) => s.school);
    const pathsSelection = useWorldStore((s) => s.pathsSelection);
    const pathsCardOpen = useWorldStore((s) => s.pathsCard != null);
    const pathsSelectionRef = useRef(pathsSelection);
    // Paths mode dims and labels by its lit jobs only, with both filters paused.
    const highlight = useMemo(() => {
        const paths = pathsSelection?.litSocs ?? null;
        return paths ? { kelleyOnly: false, school: null, paths } : { kelleyOnly, school };
    }, [pathsSelection, kelleyOnly, school]);
    const filterOn = highlightOn(highlight);
    const labels = useWorldStore((s) => s.labels);
    const drawnStage = useWorldStore((s) => s.drawnStage);
    // The level the labels on screen belong to: it changes with them, so the
    // old set fades out whole rather than losing its off-stage names at once.
    const target = useMemo<{ labels: LabelDecision; drawnStage: Stage | null } & WorldLevel>(
        () => ({ labels, drawnStage, focusedFamily, focusedContinent }),
        [labels, drawnStage, focusedFamily, focusedContinent],
    );
    const { shown, fading } = useLabelCrossfade(target);
    const focused = shown.focusedContinent;
    const family = shown.focusedFamily;
    // The level's stage once it is on the mesh. Until then, nothing to label.
    const stage = shown.drawnStage?.key === stageKey(shown) ? shown.drawnStage : null;

    // Hover and tap belong to the view they happened in: zooming, changing
    // level, changing the Kelley or school filter or the path lines drops them, and orbiting
    // hides the hover card. Derived during render rather than reset from an effect.
    const pathsKey = pathsSelection ? [...pathsSelection.litKeys].join(',') : '';
    const viewKey = `${focused ?? ''}|${family ?? ''}|${highlightKey(highlight)}|${shown.labels.level}|${pathsKey}`;
    const viewKeyRef = useRef(viewKey);
    const [hover, setHover] = useState<{ id: string; view: string } | null>(null);
    const [tap, setTap] = useState<{ key: string; view: string } | null>(null);
    const hoveredId = !isOrbiting && hover?.view === viewKey ? hover.id : null;
    const tappedKey = tap?.view === viewKey ? tap.key : null;
    const setHoveredId = (id: string | null) =>
        setHover((prev) => (prev?.id === id && prev?.view === viewKeyRef.current ? prev : id ? { id, view: viewKeyRef.current } : null));
    const setTappedKey = (key: string | null) => setTap(key ? { key, view: viewKeyRef.current } : null);

    const gl = useThree((s) => s.gl);
    const getThree = useThree((s) => s.get);

    const labelHalfSize = useRef<Map<string, { x: number; y: number }>>(new Map());
    const safeBand = useRef<LabelBand>({ top: 4, bottom: 4 });
    const placements = useRef<Map<string, [number, number]>>(new Map());
    const labelOffsets = useRef<Map<string, [number, number]>>(new Map());
    const candidates = useRef<LabelCandidate[]>([]);
    // World height each peak's leader line ends at this frame (lowered under tall chrome).
    const tipHeights = useRef<Map<string, number>>(new Map());
    const itemsRef = useRef<MarkerItem[]>([]);
    const stageRef = useRef<Stage | null>(null);
    // Screen-space peak tips for every tappable peak, labelled or not.
    const peakAnchors = useRef<Map<string, { x: number; y: number }>>(new Map());
    const tappablePeaksRef = useRef<ScenePeak[]>([]);
    // Read by the canvas listeners, which must not rebind mid-gesture.
    const tappedKeyRef = useRef<string | null>(null);
    // The hovered or tapped label, whose line is drawn bright (Iteration 2, Step 4d).
    const frontIdRef = useRef<string | null>(null);
    const familyNodes = useRef<Map<string, HTMLElement>>(new Map());

    // The family buttons are about to go: a keyboard user on one carries on
    // from Back, or the field picker if it stayed at the world, not from the
    // top of the page. Back mounts in another React root, so give it a frame.
    useEffect(() => {
        if (labels.families) return;
        if (!document.activeElement?.closest('[data-family-label]')) return;
        const raf = requestAnimationFrame(() => {
            (document.querySelector<HTMLElement>('[data-world-back]') ?? document.querySelector<HTMLElement>('[data-field-picker]'))?.focus();
        });
        return () => cancelAnimationFrame(raf);
    }, [labels.families]);

    useEffect(() => {
        const measure = () => {
            const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
            const header = box('header');
            const search = box('[data-tour="tour-search"]');
            const bar = box('[data-world-bar]');
            const slider = box('[data-tour="tour-slider"]');
            // The header and search run the width of the screen; the fields
            // bar (picker and trail, info line under them) only covers its left side.
            const top = Math.max(header?.bottom ?? 0, search?.bottom ?? 0, 4);
            const bottom = slider ? Math.max(window.innerHeight - slider.top, 4) : 4;
            const blocks = bar && bar.bottom > top ? [{ left: bar.left - 6, right: bar.right + 6, bottom: bar.bottom + 6 }] : [];
            safeBand.current = { top: top + 6, bottom: bottom + 6, blocks };
        };
        measure();
        // The chrome mounts after the canvas and re-wraps as buttons come and
        // go, so watch it rather than only the window.
        const t = setTimeout(measure, 1200);
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        for (const sel of ['header', '[data-world-bar]', '[data-tour="tour-slider"]']) {
            const el = document.querySelector(sel);
            if (el && observer) observer.observe(el);
        }
        window.addEventListener('resize', measure);
        window.addEventListener('orientationchange', measure);
        return () => {
            clearTimeout(t);
            observer?.disconnect();
            window.removeEventListener('resize', measure);
            window.removeEventListener('orientationchange', measure);
        };
    }, [focused, family, kelleyOnly, school]);

    // Nothing stays lit from the level before.
    useEffect(() => {
        worldPointer.hoverRegion = null;
        worldPointer.hoverFamily = null;
        worldPointer.hoverPeakContinent = null;
        worldPointer.hoverPeakIndex = -1;
    }, [focusedFamily, focusedContinent]);

    useEffect(() => {
        const clear = () => {
            setHoveredId(null);
            worldPointer.hoverRegion = null;
            worldPointer.hoverFamily = null;
            worldPointer.hoverPeakContinent = null;
            worldPointer.hoverPeakIndex = -1;
        };
        window.addEventListener('blur', clear);
        document.addEventListener('visibilitychange', clear);
        return () => {
            window.removeEventListener('blur', clear);
            document.removeEventListener('visibilitychange', clear);
        };
    }, []);

    // Peaks that can be hovered or tapped right now. A family has none: it offers
    // its fields, and job roles only appear once one is open. A school shows
    // only its jobs, so the rest of a field cannot be opened while one is picked.
    const tappablePeaks = useMemo<ScenePeak[]>(() => {
        // Paths mode: the origin and its targets, at any level.
        if (pathsSelection) {
            // Above the world, wait for the stage to be drawn.
            if (!stage && (levelKind(shown) !== 'world' || shown.drawnStage)) return [];
            // Only the origin is labelled: the targets are numbered pins, listed in the bar.
            return [pathsSelection.originKey]
                .map((key) => scene.peakByKey.get(key))
                .filter((p): p is ScenePeak => !!p && isOnStage(shown, p.entry.continent) && (!stage || stage.byKey.has(p.entry.key)));
        }
        if (stage) {
            if (stage.kind !== 'field') return [];
            const peaks = stage.jobs.map((j) => scene.peakByKey.get(j.key)!);
            return school ? peaks.filter((p) => isHighlighted(highlight, p.entry)) : peaks;
        }
        if (levelKind(shown) === 'world' && shown.labels.jobs && filterOn) return scene.peaks.filter((p) => isHighlighted(highlight, p.entry));
        return [];
    }, [scene, stage, shown, highlight, school, filterOn, pathsSelection]);

    // Which peaks carry a label without being hovered: the largest jobs, or with
    // a filter on, the jobs it keeps (a school's largest first, as many as fit).
    const labelledPeakKeys = useMemo<Set<string>>(() => {
        const largest = (peaks: ScenePeak[]) => new Set(
            [...peaks]
                .sort((a, b) => (b.entry.ep2025 ?? 0) - (a.entry.ep2025 ?? 0))
                .slice(0, STAGE_LABEL_CAP)
                .map((p) => p.entry.key),
        );
        if (pathsSelection) return new Set([pathsSelection.originKey]);
        if (stage?.kind === 'field' && !filterOn) return largest(tappablePeaks);
        if (school) return largest(tappablePeaks.filter((p) => isHighlighted(highlight, p.entry)));
        if (kelleyOnly) return new Set(tappablePeaks.filter((p) => p.entry.kind === 'kelley').map((p) => p.entry.key));
        return new Set();
    }, [stage, kelleyOnly, school, highlight, filterOn, tappablePeaks, pathsSelection]);

    const items = useMemo<MarkerItem[]>(() => {
        if (mapView !== 'globe') return [];
        const out: MarkerItem[] = [];
        const extra = new Set<string>();
        // Paths mode has no hover popups or tap reveals: the origin's label is the only one.
        if (hoveredId && !hoveredId.startsWith('region:') && !pathsSelection) extra.add(hoveredId);
        if (tappedKey && !pathsSelection) extra.add(tappedKey);
        for (const p of tappablePeaks) {
            const key = p.entry.key;
            if (!labelledPeakKeys.has(key) && !extra.has(key)) continue;
            out.push(stage ? stagePeakMarker(p) : peakMarker(p, year));
        }
        // Paths mode names no region, group or family.
        if (!pathsSelection && stage) {
            // A family's field names on their tiles; a field's minor groups, which take what room is left.
            if (stage.kind === 'family') {
                for (const tile of stage.tiles) {
                    const r = scene.layout.regionByCode.get(tile.code)!;
                    out.push(regionMarker(r.code, r.cx, r.cz));
                }
            }
            else for (const g of scene.layout.minorGroupsByContinent.get(stage.jobs[0]?.code ?? '') ?? []) out.push(groupMarker(g));
        }
        // The world's own labels wait until the stage has fully gone.
        else if (!pathsSelection && levelKind(shown) === 'world' && !shown.drawnStage) {
            if (shown.labels.fields) for (const r of scene.layout.regions) out.push(regionMarker(r.code, r.cx, r.cz));
            if (shown.labels.families) for (const f of scene.layout.families) out.push(familyMarker(f));
        }
        // Earlier items win collisions. Paths mode's origin always counts as front.
        return sortMarkers(out, (m) => m.id === hoveredId || m.id === tappedKey || m.id === pathsSelection?.originKey, filterOn);
    }, [mapView, tappablePeaks, labelledPeakKeys, hoveredId, tappedKey, shown, stage, scene, year, filterOn, pathsSelection]);

    const regionWeights = useRef<Map<string, number>>(new Map());

    useLayoutEffect(() => {
        regionWeights.current = labelWeights(items, hoveredId);
        viewKeyRef.current = viewKey;
        itemsRef.current = items;
        tappablePeaksRef.current = tappablePeaks;
        tappedKeyRef.current = tappedKey;
        frontIdRef.current = hoveredId ?? tappedKey;
        stageRef.current = stage;
        pathsSelectionRef.current = pathsSelection;
    }, [items, tappablePeaks, tappedKey, labelledPeakKeys, viewKey, hoveredId, stage, pathsSelection]);

    // Canvas-level input: hover, tap and click.
    useEffect(() => {
        const el = gl.domElement;
        const press = createLabelPress<MarkerItem>();

        const local = (clientX: number, clientY: number) => {
            const rect = el.getBoundingClientRect();
            return { x: clientX - rect.left, y: clientY - rect.top, w: rect.width, h: rect.height };
        };

        // Family and field names take a pointer a little above and below their box (labelHit).
        const hitLabel = (x: number, y: number, touch = false): MarkerItem | null => {
            const level = useWorldStore.getState();
            function* boxes(): Generator<[MarkerItem, LabelHitBox]> {
                for (const item of itemsRef.current) {
                    // Minor-group names only name their block: a click goes through to the jobs.
                    if (item.kind === 'group' || !markerOnStage(item, level)) continue;
                    const pos = placements.current.get(item.id);
                    const half = labelHalfSize.current.get(item.id);
                    if (!pos || isHiddenLabelPosition(pos) || !half) continue;
                    yield [item, { kind: item.kind, x: pos[0], y: pos[1], halfX: half.x, halfY: half.y }];
                }
            }
            return pickLabel(boxes(), x, y, touch);
        };

        // A peak's top, within PEAK_HIT_RADIUS_PX, or anywhere on its hill in a field.
        const hitPeak = (x: number, y: number, w: number, h: number): ScenePeak | null => {
            const level = useWorldStore.getState();
            let best: ScenePeak | null = null;
            let bestDist = PEAK_HIT_RADIUS_PX;
            for (const p of tappablePeaksRef.current) {
                if (!isOnStage(level, p.entry.continent)) continue;
                const a = peakAnchors.current.get(p.entry.key);
                if (!a) continue;
                const d = Math.hypot(x - a.x, y - a.y);
                if (d < bestDist) {
                    bestDist = d;
                    best = p;
                }
            }
            return best ?? hitHill(x, y, w, h);
        };

        // Where the pointer meets a stage's drawn surface, as a world point.
        const surfacePoint = (x: number, y: number, w: number, h: number, stage: Stage): { x: number; z: number } | null => {
            const surface = worldView.surfaces.get(stage.key);
            if (!surface) return null;
            ndc.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
            raycaster.setFromCamera(ndc, getThree().camera);
            const { origin, direction } = raycaster.ray;
            const hit = rayToSurface(
                [origin.x, origin.y, origin.z],
                [direction.x, direction.y, direction.z],
                GROUND_Y,
                (px, pz) => {
                    const p = displayToWorld(px, pz);
                    return stageSurfaceAt(surface, p.x, p.z);
                },
            );
            return hit ? displayToWorld(hit.x, hit.z) : null;
        };

        // In a field, the hill under the pointer: the job whose own hill stands
        // tallest where the pointer meets the surface, if it stands there at all
        // (HILL_HIT_SHARE). Only a job that can be hovered or tapped counts, so a
        // hill sunk by a school filter names nothing (Iteration 2, Step 4e).
        const hitHill = (x: number, y: number, w: number, h: number): ScenePeak | null => {
            const stage = stageRef.current;
            if (stage?.kind !== 'field') return null;
            const p = surfacePoint(x, y, w, h, stage);
            if (!p) return null;
            const sx = mapX(stage.map, p.x);
            const sz = mapZ(stage.map, p.z);
            const scale = stageMaxEmployment(stage.jobs);
            let best: StageJob | null = null;
            let bestHeight = 0;
            for (const job of stage.jobs) {
                const share = Math.exp(-((job.x - sx) ** 2 + (job.z - sz) ** 2) / (2 * job.sigma * job.sigma));
                if (share < HILL_HIT_SHARE) continue;
                const height = stageJobHeight(job, worldView.yearMix, scale) * share;
                if (height > bestHeight) {
                    bestHeight = height;
                    best = job;
                }
            }
            return best ? (tappablePeaksRef.current.find((tp) => tp.entry.key === best.key) ?? null) : null;
        };

        // Where the pointer meets the ground plane, on screen (for the cursor glow).
        const hitScreenGround = (x: number, y: number, w: number, h: number): { x: number; z: number } | null => {
            ndc.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
            raycaster.setFromCamera(ndc, getThree().camera);
            return raycaster.ray.intersectPlane(groundPlane, groundHit) ? { x: groundHit.x, z: groundHit.z } : null;
        };
        // The same point on the world map's ground.
        const hitGround = (x: number, y: number, w: number, h: number): { x: number; z: number } | null => {
            const g = hitScreenGround(x, y, w, h);
            return g ? displayToWorld(g.x, g.z) : null;
        };

        // On a stage the point under the pointer is on the hills, not the plane
        // behind them: a tall hill stands well in front of its own foot. A
        // family's tiles are its world fields, magnified, so the field under the
        // point is the world region there.
        const hitStage = (x: number, y: number, w: number, h: number, stage: Stage): string | null => {
            const p = surfacePoint(x, y, w, h, stage);
            if (!p) return null;
            const code = regionAt(scene.layout.regions, p.x, p.z)?.code ?? null;
            return code && stage.tiles.some((t) => t.code === code) ? code : null;
        };

        // Paths mode: the target under the pointer. Its numbered pin is drawn over
        // everything, so it wins; then its line's end or the line itself.
        const hitTarget = (x: number, y: number, touch: boolean): string | null => {
            const selection = useWorldStore.getState().pathsSelection;
            if (!selection || !pathsScreen.visible) return null;
            const targets = new Set(selection.shown.map((t) => t.key));
            const pin = hitPathTarget(x, y, pathsScreen.pins, new Map(), targets, touch ? PIN_HIT.touch : PIN_HIT.mouse);
            if (pin) return pin;
            const radius = touch ? PATH_HIT.touch : PATH_HIT.mouse;
            return hitPathTarget(x, y, arcEnds(pathsScreen.arcs), pathsScreen.arcs, targets, radius.peak, radius.line);
        };
        const openCard = (key: string, clientX: number, clientY: number, pinned: boolean) => {
            const world = useWorldStore.getState();
            const target = world.pathsSelection?.shown.find((t) => t.key === key);
            if (!target) return;
            pathsScreen.opener = null;
            world.setPathsCard({ key, soc: target.soc, x: clientX, y: clientY, pinned });
        };
        // The pointer left a hovered card's target: the card lingers, so it can be reached.
        const hoverOutCard = () => {
            const world = useWorldStore.getState();
            if (!world.pathsCard || world.pathsCard.pinned) return;
            pathsScreen.hoverOut = true;
            world.setPathsCard(null);
        };

        // A tap opens a job on pointerup, and the browser sends the same tap's mouse events and click
        // after it, to whatever is under the finger by then: a button of the panel that has just opened
        // ("View methodology"). Cancelling the tap's touchend is how a page says it has used the tap,
        // so no click follows (docs/final-phone-check/NOTES.md). A mouse has no touchend.
        let tapOpenedJob = false;
        const onTouchEnd = (e: TouchEvent) => {
            if (tapOpenedJob && e.cancelable) e.preventDefault();
            tapOpenedJob = false;
        };

        const onDown = (e: PointerEvent) => {
            tapOpenedJob = false;
            if (e.button !== 0) return;
            const { x, y } = local(e.clientX, e.clientY);
            press.down(e.clientX, e.clientY, performance.now(), hitLabel(x, y, e.pointerType === 'touch'));
        };

        const onUp = (e: PointerEvent) => {
            if (e.button !== 0) return;
            const pressed = press.up(e.clientX, e.clientY, performance.now());
            if (!pressed) return;
            const { x, y, w, h } = local(e.clientX, e.clientY);
            const world = useWorldStore.getState();
            // Paths mode: a click opens a target's card or, on empty map, closes it. Never the level.
            if (world.pathsFrom) {
                if (!pathsScreen.visible) return;
                const key = hitTarget(x, y, e.pointerType === 'touch');
                if (key) openCard(key, e.clientX, e.clientY, true);
                else world.setPathsCard(null);
                return;
            }
            // With a mouse, the label the press began on: the press ends the hover, so a
            // hovered card has shrunk by now. Touch has no hover: as drawn on release.
            const label = e.pointerType === 'touch' ? hitLabel(x, y, true) : pressed.label;
            const peak = label ? null : hitPeak(x, y, w, h);
            const stage = stageRef.current;
            const g = label || peak || stage ? null : hitGround(x, y, w, h);
            const hit: StageHit = {
                label: label?.kind === 'family'
                    ? { kind: 'family', id: label.family.family.id }
                    : label?.kind === 'region'
                        ? { kind: 'field', code: label.code }
                        : label?.kind === 'peak'
                            ? { kind: 'peak', key: label.peak.entry.key, code: label.peak.entry.continent }
                            : null,
                peak: peak && { key: peak.entry.key, code: peak.entry.continent },
                ground: stage && !label && !peak ? hitStage(x, y, w, h, stage) : g ? regionAt(scene.layout.regions, g.x, g.z)?.code ?? null : null,
            };
            const action = clickAction(world, hit, {
                fieldNames: world.labels.fields,
                touch: e.pointerType === 'touch',
                tappedKey: tappedKeyRef.current,
            });
            if (action?.kind === 'reveal') {
                setTappedKey(action.key);
                return;
            }
            setTappedKey(null);
            if (action?.kind === 'family') world.focusFamily(action.id);
            if (action?.kind === 'field') world.focusContinent(action.code);
            if (action?.kind === 'role') {
                tapOpenedJob = e.pointerType === 'touch';
                world.openRole(scene.peakByKey.get(action.key)!.entry);
            }
        };

        const onMove = (e: PointerEvent) => {
            const { x, y, w, h } = local(e.clientX, e.clientY);
            const screen = hitScreenGround(x, y, w, h);
            const g = screen ? displayToWorld(screen.x, screen.z) : null;
            worldPointer.mouseX = screen?.x ?? 1e6;
            worldPointer.mouseZ = screen?.z ?? 1e6;
            if (e.pointerType === 'touch' || useStore.getState().isOrbiting) {
                el.style.cursor = '';
                return;
            }
            const label = hitLabel(x, y);
            const peak = label ? null : hitPeak(x, y, w, h);
            const hoverPeak = label?.kind === 'peak' ? label.peak : peak;
            const world = useWorldStore.getState();
            if (world.pathsFrom) {
                worldPointer.hoverRegion = null;
                worldPointer.hoverFamily = null;
                worldPointer.hoverPeakContinent = null;
                worldPointer.hoverPeakIndex = -1;
                const key = hitTarget(x, y, false);
                setHoveredId(null);
                world.setPathsHover(key);
                el.style.cursor = key ? 'pointer' : '';
                if (world.pathsCard?.pinned) return;
                if (!key) hoverOutCard();
                else if (world.pathsCard?.key !== key) openCard(key, e.clientX, e.clientY, false);
                return;
            }
            const focusedNow = world.focusedContinent;
            const stage = stageRef.current;
            const under = stage ? hitStage(x, y, w, h, stage) : levelKind(world) === 'world' && g ? regionAt(scene.layout.regions, g.x, g.z)?.code ?? null : null;
            const onStage = under && isOnStage(world, under) ? under : null;
            // At the broad view a click opens the whole family, so the whole family lights.
            const hoverFamily = label?.kind === 'family'
                ? label.family.family.id
                : !label && !hoverPeak && world.labels.families && onStage
                    ? familyOf(onStage).id
                    : null;
            const region = !hoverPeak && hoverFamily == null
                ? label?.kind === 'region'
                    ? label.code
                    : onStage
                : null;
            const id = hoverFamily != null ? `family:${hoverFamily}` : hoverPeak ? hoverPeak.entry.key : region && !focusedNow ? `region:${region}` : null;
            setHoveredId(id);
            // The glow on a treemap peak has nothing to light on a stage.
            worldPointer.hoverPeakContinent = hoverPeak && !stage ? hoverPeak.entry.continent : null;
            worldPointer.hoverPeakIndex = hoverPeak && !stage ? hoverPeak.index : -1;
            worldPointer.hoverRegion = region && region !== focusedNow && !stage ? region : null;
            worldPointer.hoverFamily = label?.kind === 'family' ? null : hoverFamily;
            el.style.cursor = hoverFamily != null || hoverPeak || (region && region !== focusedNow) ? 'pointer' : '';
        };

        const onLeave = (e: PointerEvent) => {
            // Onto the card itself is not leaving it. React has already told the
            // card the pointer arrived by the time this native event fires.
            if (!(e.relatedTarget as Element | null)?.closest?.('[data-paths-card]')) hoverOutCard();
            useWorldStore.getState().setPathsHover(null);
            setHoveredId(null);
            worldPointer.hoverRegion = null;
            worldPointer.hoverFamily = null;
            worldPointer.hoverPeakContinent = null;
            worldPointer.hoverPeakIndex = -1;
            worldPointer.mouseX = 1e6;
            el.style.cursor = '';
        };

        // A press belongs to the level it began at.
        const unsubscribe = useWorldStore.subscribe((s, was) => {
            if (s.focusedFamily !== was.focusedFamily || s.focusedContinent !== was.focusedContinent) press.drop();
        });

        // Capture: before OrbitControls' own pointerdown, which ends the hover.
        el.addEventListener('pointerdown', onDown, true);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', press.drop);
        el.addEventListener('touchend', onTouchEnd, { passive: false });
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerleave', onLeave);
        return () => {
            unsubscribe();
            el.removeEventListener('pointerdown', onDown, true);
            el.removeEventListener('pointerup', onUp);
            el.removeEventListener('pointercancel', press.drop);
            el.removeEventListener('touchend', onTouchEnd);
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerleave', onLeave);
            el.style.cursor = '';
        };
    }, [gl, getThree, scene]);

    // A hovered card belongs to a still map: orbiting or zooming closes it.
    useEffect(() => {
        if (!isOrbiting) return;
        const world = useWorldStore.getState();
        if (world.pathsCard && !world.pathsCard.pinned) world.setPathsCard(null);
    }, [isOrbiting]);

    // Leader lines for every peak label in one draw call, and the hovered one's again, bright.
    const leaderGeometry = useMemo(() => {
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(new Float32Array(Math.max(1, items.length) * 6), 3));
        return g;
    }, [items.length]);
    useEffect(() => () => leaderGeometry.dispose(), [leaderGeometry]);
    const frontLeaderGeometry = useMemo(() => {
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
        return g;
    }, []);
    useEffect(() => () => frontLeaderGeometry.dispose(), [frontLeaderGeometry]);

    // One declutter pass per frame, plus the screen-space tips used for hover/tap.
    useFrame((state) => {
        const { camera, size } = state;
        const list = candidates.current;
        list.length = 0;
        const yearNow = useStore.getState().year;
        const stageNow = stageRef.current;
        const drawn = stageNow ? worldView.surfaces.get(stageNow.key) : undefined;
        // What a pin stands on right now, at a world point: the baked surface as far as the flight has grown it.
        const surface = (x: number, z: number) => (drawn ? stageSurfaceAt(drawn, x, z) : 0);
        const worldLift = layerOf(WORLD_LAYER).mult;
        if (stageNow) stageMarkerHeights(itemsRef.current, surface);
        for (const p of tappablePeaksRef.current) {
            const onStage = !!stageNow?.byKey.get(p.entry.key);
            const top = onStage ? surface(p.x, p.z) : peakHeightAt(p.entry, yearNow) * worldLift * (worldView.peakSink.get(p.entry.key) ?? 1);
            projected.set(toDisplayX(p.x), GROUND_Y + top, toDisplayZ(p.z));
            projected.project(camera);
            if (projected.z < -1 || projected.z > 1) {
                peakAnchors.current.delete(p.entry.key);
                continue;
            }
            peakAnchors.current.set(p.entry.key, {
                x: (projected.x * size.width) / 2 + size.width / 2,
                y: -((projected.y * size.height) / 2) + size.height / 2,
            });
        }
        // Paths mode's origin label stays on its own peak: a nudge it took while the picture was still sliding must not stick.
        if (pathsSelectionRef.current) labelOffsets.current.delete(pathsSelectionRef.current.originKey);
        buildLabelCandidates(itemsRef.current, camera, size, safeBand.current, labelHalfSize.current, list, tipHeights.current, toScreenGround);
        // Region labels compete by size: when two collide, the field with fewer
        // workers (EP 2025) is the one hidden. Hovered/tapped labels never yield.
        // Job labels go through the live declutter, largest first.
        layoutLabelsByWeight(list, regionWeights.current, size.width, size.height, safeBand.current, placements.current, labelOffsets.current, 2, 4);

        // A family name panned off screen is parked, and must not take focus there.
        for (const [id, node] of familyNodes.current) {
            const pos = placements.current.get(id);
            node.style.visibility = !pos || isHiddenLabelPosition(pos) ? 'hidden' : '';
        }

        // Each line rises from its peak and stops where it meets its label's lower
        // edge, where the declutter actually put the label, so no line runs on
        // through a label's text (Iteration 2, Step 4d). The declutter keeps the
        // stalk's tip inside the label, so the stalk always reaches that edge.
        // The end is that screen point taken back into the scene at the tip's depth.
        const pos = leaderGeometry.getAttribute('position') as BufferAttribute;
        const arr = pos.array as Float32Array;
        const frontPos = frontLeaderGeometry.getAttribute('position') as BufferAttribute;
        let n = 0;
        let front = 0;
        for (const item of itemsRef.current) {
            if (item.kind !== 'peak') continue;
            const placed = placements.current.get(item.id);
            const half = labelHalfSize.current.get(item.id);
            if (!placed || isHiddenLabelPosition(placed) || !half) continue;
            // A label lowered onto the peak itself has no stalk left to draw.
            const tip = tipHeights.current.get(item.id) ?? item.tipY;
            if (tip <= item.baseY) continue;
            const x = toDisplayX(item.x);
            const z = toDisplayZ(item.z);
            const isFront = item.id === frontIdRef.current;
            const grow = isFront ? FRONT_CARD_SCALE : 1;
            const endY = placed[1] + half.y * grow;
            projected.set(x, item.baseY, z).project(camera);
            // The label covers its own peak: no line to show.
            if (endY >= -((projected.y * size.height) / 2) + size.height / 2 - 1) continue;
            leaderEnd.set(x, tip, z).project(camera);
            const depth = leaderEnd.z;
            const inset = Math.min(LEADER_EDGE_INSET_PX, half.x * grow);
            const tipX = (leaderEnd.x * size.width) / 2 + size.width / 2;
            const endX = Math.min(Math.max(tipX, placed[0] - half.x * grow + inset), placed[0] + half.x * grow - inset);
            leaderEnd.set((endX / size.width) * 2 - 1, -(endY / size.height) * 2 + 1, depth).unproject(camera);
            const segment = [x, item.baseY, z, leaderEnd.x, leaderEnd.y, leaderEnd.z];
            if (isFront) {
                (frontPos.array as Float32Array).set(segment);
                front = 1;
                continue;
            }
            arr.set(segment, n * 6);
            n++;
        }
        leaderGeometry.setDrawRange(0, n * 2);
        pos.needsUpdate = true;
        frontLeaderGeometry.setDrawRange(0, front * 2);
        frontPos.needsUpdate = true;
    });

    if (mapView !== 'globe') return null;

    // A hovered region has no label of its own at the broad view, and must not dim the family names.
    const anyHover = items.some((item) => item.id === hoveredId);
    // Paths mode mounts its labels in the lines' order (origin, then O*NET order),
    // and again when the lit set changes, so Tab walks them in that order.
    const lit = pathsSelection ? [...pathsSelection.litKeys] : null;
    const mounted = lit ? [...items].sort((a, b) => lit.indexOf(a.id) - lit.indexOf(b.id)) : items;
    return (
        <group>
            <lineSegments geometry={leaderGeometry} frustumCulled={false}>
                <lineBasicMaterial color="#ffffff" transparent opacity={LEADER_OPACITY} />
            </lineSegments>
            <lineSegments geometry={frontLeaderGeometry} frustumCulled={false}>
                <lineBasicMaterial color="#ffffff" transparent opacity={0.95} />
            </lineSegments>
            {mounted.map((item) => {
                const isHovered = item.id === hoveredId || item.id === tappedKey;
                const pathMark = pathsSelection && item.kind === 'peak' && item.id === pathsSelection.originKey ? 'origin' : undefined;
                const expanded = labelExpanded(isHovered, pathMark, pathsCardOpen);
                // With a mouse, job labels rest faded and only the hovered one lights
                // up (Iteration 2, Step 4d; index.css). Paths mode's lone origin label stays lit.
                const resting = item.kind === 'peak' && !pathsSelection;
                return (
                    <Html
                        key={lit ? `${pathsKey}|${item.id}` : item.id}
                        position={[item.x, item.tipY, item.z]}
                        center
                        calculatePosition={() => placements.current.get(item.id) ?? HIDDEN_LABEL_POSITION}
                        wrapperClass={
                            isHovered
                                ? 'foj-job-label foj-job-label--front'
                                : anyHover
                                  ? 'foj-job-label foj-job-label--recessed'
                                  : resting
                                    ? 'foj-job-label foj-job-label--resting'
                                    : 'foj-job-label'
                        }
                        zIndexRange={isHovered ? [16777271, 16777000] : [100, 0]}
                    >
                        <div
                            className={fading ? 'foj-label-fade foj-label-fade--out' : 'foj-label-fade'}
                            ref={(el) => {
                                if (el) labelHalfSize.current.set(item.id, { x: el.offsetWidth / 2, y: el.offsetHeight / 2 });
                                if (item.kind !== 'family') return;
                                if (el) familyNodes.current.set(item.id, el);
                                else familyNodes.current.delete(item.id);
                            }}
                        >
                            {item.kind === 'region' ? (
                                <RegionLabel code={item.code} expanded={isHovered} />
                            ) : item.kind === 'group' ? (
                                <GroupLabel group={item.group} />
                            ) : item.kind === 'family' ? (
                                <FamilyLabel family={item.family} highlighted={isHovered} leaving={fading} />
                            ) : (
                                <PeakLabel peak={item.peak} expanded={expanded} year={year} pathMark={pathMark} />
                            )}
                        </div>
                    </Html>
                );
            })}
        </group>
    );
};

/**
 * Revamp Step 2: a resting label is a glass chip (the glass tokens, a hairline
 * edge, a light blur); the hover card takes React Bits Warm Tooltip's surface
 * (raised fill, its radius and its layered shadow). Content is unchanged.
 * On phones the chip is the ground navy at 88% (Iteration 2, Step 4d).
 */
const GLASS_CHIP = 'bg-glass-fill max-md:bg-ground/88 md:backdrop-blur-[6px] border-glass-edge shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]';
const WARM_CARD = 'bg-surface-raised border-transparent rounded-[10px] shadow-[inset_0_1px_0_#ffffff20,0_2px_3px_#00000014,0_6px_16px_-4px_#00000036]';

const RegionLabel: React.FC<{ code: string; expanded: boolean }> = ({ code, expanded }) => {
    const c = INDEX_CONTINENT_BY_CODE.get(code)!;
    return (
        <div
            className={`flex flex-col w-max max-w-[min(15rem,calc(100vw-2rem))] rounded-md border select-none transition-all motion-reduce:transition-none duration-200 ${
                expanded
                    ? WARM_CARD
                    // Phones: a compact two-line chip so all 22 names fit at 390px.
                    : `${GLASS_CHIP} border-glass-edge-accent max-md:max-w-[3.9rem] max-md:rounded`
            }`}
        >
            <span className="px-2 py-1 max-md:px-1 max-md:py-px text-[11px] max-md:text-[11px] max-md:leading-[1.1] font-semibold tracking-wide max-md:tracking-normal text-cyan-50 whitespace-nowrap max-md:whitespace-normal max-md:text-center">
                {CONTINENT_DISPLAY_NAMES[code]}
            </span>
            {expanded && (
                <div className="px-2 pb-1.5 border-t border-slate-700/40 pt-1 space-y-0.5">
                    <p className="text-[11px] text-slate-400 leading-snug">{c.title}</p>
                    <p className="text-[11px] text-slate-200 font-mono">{formatWorkersShort(c.ep.employment2025)} workers in {YEAR_MIN}</p>
                    <p className="text-[11px] font-mono" style={{ color: growthColor(c.ep.percentChange) }}>
                        {formatGrowth(c.ep.percentChange)} by {YEAR_MAX}
                    </p>
                    <p className="text-[11px] text-slate-400">{c.occupationCount} occupations · click to explore</p>
                </div>
            )}
        </div>
    );
};

/** A SOC minor group's name on its block in an open field: faint, so the job labels lead. */
const GroupLabel: React.FC<{ group: MinorGroupLayout }> = ({ group }) => (
    <div
        title={group.title}
        className="w-max max-w-[11rem] max-md:max-w-[7.5rem] px-1 select-none text-[11px] max-md:text-[11px] leading-tight font-medium uppercase tracking-wider text-cyan-100/60 text-center"
    >
        {group.title}
    </div>
);

/** A BLS job family: its name, and the way in from the broad view. */
export const FamilyLabel: React.FC<{ family: FamilyLayout; highlighted: boolean; leaving: boolean }> = ({ family, highlighted, leaving }) => (
    <button
        type="button"
        data-family-label
        tabIndex={leaving ? -1 : 0}
        aria-label={`${family.family.shortName}: open this family`}
        title={family.family.title}
        onClick={() => useWorldStore.getState().focusFamily(family.family.id)}
        className={`block w-max max-w-[13rem] max-md:max-w-[9.5rem] px-1.5 py-0.5 rounded-sm bg-[#0F172A]/60 select-none text-[11px] max-md:text-[11px] leading-tight font-semibold uppercase tracking-[0.12em] max-md:tracking-wider focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
            highlighted ? 'text-cyan-100' : 'text-cyan-200/80'
        }`}
    >
        {family.family.shortName}
    </button>
);

/** A job's chip. `pathMark` (Paths mode) marks the origin, or a target in its step's colour. */
export const PeakLabel: React.FC<{ peak: ScenePeak; expanded: boolean; year: number; pathMark?: 'origin' | PathGroup }> = ({ peak, expanded, year, pathMark }) => {
    const { entry } = peak;
    const partners = entry.kind === 'kelley' ? socPartnerTitles(entry.title) : [];
    // The whole title, in at most two lines (three on phones): a long title
    // widens its chip past the usual cap rather than being cut off.
    const fit = (lines: number) => `${Math.ceil(entry.title.length / lines) + 6}ch`;
    return (
        <div
            data-path-origin-label={pathMark === 'origin' ? entry.key : undefined}
            style={{
                '--fit-2': fit(2),
                '--fit-3': fit(3),
                ...(pathMark && pathMark !== 'origin' ? { boxShadow: `inset 3px 0 0 ${PATH_COLORS[pathMark]}` } : {}),
            } as React.CSSProperties}
            // Title font on the chip itself, so the ch widths above are the title's.
            className={`flex flex-col w-max text-[11px] max-md:text-[11px] max-w-[min(max(13rem,var(--fit-2)),calc(100vw-2rem))] max-md:max-w-[min(max(9.5rem,var(--fit-3)),calc(100vw-2rem))] overflow-hidden rounded-md border select-none transition-all motion-reduce:transition-none duration-200 ${
                expanded ? `${WARM_CARD} scale-105` : GLASS_CHIP
            }${pathMark === 'origin' ? ' ring-2 ring-white/80' : ''}`}
        >
            <div className="flex items-start gap-1.5 px-1.5 py-0.5 max-md:gap-1 max-md:px-1 min-w-0">
                <div
                    className="w-1.5 h-1.5 mt-[3px] max-md:mt-[2.5px] rounded-full flex-shrink-0 ring-1 ring-black/30"
                    style={{ backgroundColor: peak.pipColor, boxShadow: entry.scored ? `0 0 4px ${peak.pipColor}` : undefined }}
                />
                <span className="text-white text-[11px] max-md:text-[11px] font-medium leading-tight tracking-wide font-sans min-w-0 break-words">
                    {pathMark === 'origin' && <span className="mr-1 rounded-sm bg-white/20 px-1 text-xs font-semibold">From</span>}
                    {entry.title}
                </span>
            </div>
            {expanded && (
                <div className="px-2 pb-1 pt-0 border-t border-slate-700/40 flex flex-col gap-y-0.5 min-w-0">
                    <div className="flex items-baseline justify-between gap-2 min-w-0">
                        <span className="text-xs text-slate-400 leading-none whitespace-nowrap">{Math.round(year)} jobs</span>
                        <span className="text-[11px] text-slate-200 font-mono font-medium leading-none whitespace-nowrap">
                            {formatWorkersShort(peakEmploymentAt(entry, year))}
                        </span>
                    </div>
                    {partners.length > 0 && (
                        <div className="text-[11px] text-slate-400 leading-none" title="BLS employment for this code is split equally across the titles that share it on the 3D map">
                            Split w/{partners.join(', ')}
                        </div>
                    )}
                    {entry.epPercentChange != null && (
                        <div className="flex items-baseline justify-between gap-2 min-w-0">
                            <span className="text-xs text-slate-400 leading-none whitespace-nowrap">{YEAR_MIN}–{String(YEAR_MAX).slice(2)} growth</span>
                            <span className="text-[11px] font-mono font-medium leading-none whitespace-nowrap" style={{ color: growthColor(entry.epPercentChange) }}>
                                {formatGrowth(entry.epPercentChange)}
                            </span>
                        </div>
                    )}
                    {!entry.scored && <div className="text-[11px] text-slate-400 leading-none">{UNSCORED_LABEL.title} · {UNSCORED_LABEL.detail}</div>}
                </div>
            )}
        </div>
    );
};
