import React, { useRef, useCallback, useEffect, useState } from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { MOUSE, TOUCH } from 'three';
import { WorldTerrain } from './world/WorldTerrain';
import { WorldMarkers } from './world/WorldMarkers';
import { StagePins } from './world/StagePins';
import { SchoolRings } from './world/SchoolRings';
import { StageTerrain } from './world/StageTerrain';
import { LinesBoundary } from './world/LinesBoundary';
import { CameraRig } from './world/CameraRig';
import { LandingDirector } from './world/LandingDirector';
import { CareerBackdropCapture } from './world/CareerBackdropCapture';
import { useLandingStore } from './landing/landingStore';
import { useWorldScene } from './world/worldScene';
import { stopInertia, worldCamera } from './world/worldCamera';
import { resetWorldView } from './world/worldView';
import { WebGLFallback } from './WebGLFallback';
import { SCENE } from '../config/constants';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { WORLD_BOUNDS } from '../utils/worldLayout';
import { framingDistance, worldFraming } from './world/framing';

/** Paths mode's lines, in their own chunk: drei's Line stays out of the main bundle until Paths mode starts. */
const PathArcs = React.lazy(() => import('./world/PathArcs'));

/** Matches MapView's own `isDefault = position.zoom === 1` — a single simple
 * check, not a multi-axis comparison. Pan target drifting from the origin is
 * the one thing that actually strands a user (see clampPanTarget below), so
 * that alone decides whether "Reset view" offers itself. */
const DEFAULT_VIEW_EPSILON = 0.5;

/** How many times to silently remount the canvas on WebGL context loss
 * before giving up and showing WebGLFallback instead. Reported directly, on
 * a real iPhone: terrain gone, camera target confirmed still at origin (no
 * "Reset view" — ruling out the pan bug above), reproducible neither by pure
 * zoom nor by a grazing-angle+zoom combination in headless testing. iOS
 * WebKit reclaims WebGL contexts under memory pressure more aggressively
 * than desktop Chromium, which this app never listened for at all — a lost
 * context leaves the canvas blank while every DOM element (labels, header,
 * UI) keeps rendering normally, which is exactly what was reported. A bound
 * here isn't optional: without one, a device that keeps losing context
 * (e.g. a deeper memory problem) would remount in a tight, battery-draining
 * loop forever instead of ever settling on the fallback. */
const MAX_CONTEXT_LOSS_RETRIES = 2;
/** How long a paused map draws again after its size changes: the canvas resizes and the names find their places. */
const RESIZE_REDRAW_MS = 1000;

export const Landscape: React.FC = () => {
    const setIsOrbiting = useStore((s) => s.setIsOrbiting);
    const route = useStore((s) => s.route);
    const mapView = useStore((s) => s.mapView);
    const selectedJob = useStore((s) => s.selectedJob);
    const selectedOccupationSoc = useWorldStore((s) => s.selectedOccupationSoc);
    const careerPathsOpen = useWorldStore((s) => s.careerPathsOpen);
    const focusedContinent = useWorldStore((s) => s.focusedContinent);
    const focusedFamily = useWorldStore((s) => s.focusedFamily);
    const drawnStage = useWorldStore((s) => s.drawnStage);
    const kelleyOnly = useWorldStore((s) => s.kelleyOnly);
    const school = useWorldStore((s) => s.school);
    const focusRequestId = useWorldStore((s) => s.focusRequestId);
    const pathsSelection = useWorldStore((s) => s.pathsSelection);
    // The open card picks out its line, and may close from the page, not the canvas.
    const pathsCardKey = useWorldStore((s) => s.pathsCard?.key ?? null);
    const scene = useWorldScene();
    // The landing holds the scene top-down in lines only, then glides it home (LandingDirector).
    const landingOn = useLandingStore((s) => s.phase !== 'off');
    const setIsDefaultView = useStore((s) => s.setIsDefaultView);
    const resetViewRequestId = useStore((s) => s.resetViewRequestId);
    const controlsRef = useRef<OrbitControlsImpl>(null);
    // Read once: R3F applies the `camera` prop at mount only. Portrait phones
    // need a wider, further framing to fit the terrain (see SCENE constants).
    const [isPortrait] = useState(
        () => typeof window !== 'undefined' && window.innerWidth / window.innerHeight < 1,
    );
    // Read once at mount — matching isPortrait. Phones pay for every pixel in
    // the backing store; R3F's default dpr cap is 2, which on a Fold at
    // devicePixelRatio 3 still means a 720×1680 buffer. Capping mobile at 1.5
    // cut that to 540×1260 (0.68MP from 1.21MP) and raised software-rendered
    // fps from 15.6 to 25.7 in the same Chromium harness. Antialias off on
    // phones is the same trade: MSAA roughly doubles fill cost for a visual
    // difference the terrain's heatmap barely shows.
    const [isMobile] = useState(
        () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches,
    );
    const [antialias] = useState(() => !isMobile);
    // Whole-world framing for this viewport, read once like isPortrait: the
    // "default view" (and Reset view) is this framing.
    const [initialFraming] = useState(() => worldFraming(
        isPortrait ? SCENE.CAMERA_PORTRAIT_FOV : SCENE.CAMERA_FOV,
        typeof window !== 'undefined' ? window.innerWidth / Math.max(1, window.innerHeight) : 16 / 9,
    ));
    const isDefaultViewRef = useRef(true);
    const [canvasKey, setCanvasKey] = useState(0);
    const [contextLossGivenUp, setContextLossGivenUp] = useState(false);
    const contextLossCountRef = useRef(0);
    // Pause the GL loop when the tab is backgrounded, and (on phones) when the
    // user has stopped interacting — sustained rAF + the 50-peak shader was the
    // load path behind Ray's "locks up after a bit" report on Chrome/Android.
    const [tabHidden, setTabHidden] = useState(
        () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
    );
    const [mobileIdle, setMobileIdle] = useState(false);
    const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const bumpInteraction = useCallback(() => {
        if (!isMobile) return;
        setMobileIdle(false);
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        // 2.5s of no orbit/zoom → pause the loop; any new gesture resumes it.
        idleTimerRef.current = setTimeout(() => setMobileIdle(true), 2500);
    }, [isMobile]);

    useEffect(() => {
        const onVisibility = () => {
            const hidden = document.visibilityState === 'hidden';
            setTabHidden(hidden);
            // Returning to the tab must re-arm the idle timer — otherwise a phone
            // that went idle, then backgrounded, comes back with mobileIdle still
            // true and stays frozen until the next orbit/year/job gesture.
            if (!hidden) bumpInteraction();
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => document.removeEventListener('visibilitychange', onVisibility);
    }, [bumpInteraction]);

    const year = useStore((s) => s.year);

    // Arm the idle timer on mount, and wake the loop whenever the year scrub,
    // map view, selected job, route, or canvas remount changes — those live
    // outside OrbitControls. Without route/canvasKey, a phone that idled then
    // opened Dashboard (or recovered from context loss) can return to a Canvas
    // still stuck on frameloop:'never'. A level change or the Kelley or school
    // filter must wake it too, or the camera and the fades would freeze partway. A
    // repeat request for the same level changes neither, so the request id
    // wakes it. A stage going up or down is its own moment: the hills start
    // rising only once the world has gone. Closing Career Paths wakes it too, and
    // so does a new set of path lines.
    useEffect(() => {
        bumpInteraction();
        return () => {
            if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        };
    }, [bumpInteraction, year, mapView, selectedJob, route, canvasKey, selectedOccupationSoc, focusedContinent, focusedFamily, drawnStage, kelleyOnly, school, focusRequestId, careerPathsOpen, pathsSelection, pathsCardKey]);

    // A new size wipes the canvas. A paused map (an idle phone turned on its side, a role panel
    // over it) would stay blank until the next touch, so it draws for a moment and pauses again.
    const [resized, setResized] = useState(false);
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const onResize = () => {
            setResized(true);
            clearTimeout(timer);
            timer = setTimeout(() => setResized(false), RESIZE_REDRAW_MS);
        };
        window.addEventListener('resize', onResize);
        return () => {
            window.removeEventListener('resize', onResize);
            clearTimeout(timer);
        };
    }, []);

    // The landscape arriving after the landing is a moment too: labels mount and settle.
    useEffect(() => useLandingStore.subscribe((s, prev) => {
        if (prev.phase !== 'off' && s.phase === 'off') bumpInteraction();
    }), [bumpInteraction]);

    const handleContextLost = useCallback((event: Event) => {
        // Without this, the browser assumes the page doesn't want to recover
        // and may never fire 'webglcontextrestored' at all.
        event.preventDefault();
        contextLossCountRef.current += 1;
        console.warn(`[Landscape] WebGL context lost (attempt ${contextLossCountRef.current}/${MAX_CONTEXT_LOSS_RETRIES}).`);
        if (contextLossCountRef.current > MAX_CONTEXT_LOSS_RETRIES) {
            setContextLossGivenUp(true);
            return;
        }
        // Remounting (not attempting in-place restoration) is deliberate:
        // three.js/R3F have no official "rebuild every buffer, texture and
        // compiled shader program" API, so a fresh Canvas is the only fully
        // reliable recovery. Camera position resets to the initial framing
        // as a result — acceptable, since the alternative is a permanently
        // blank 3D view. The fresh OrbitControls instance starts at that
        // default framing too, so the "Reset view" button's own state needs
        // to follow — otherwise it would keep offering to reset a view
        // that's already back at default. Clear idle so the remounted Canvas
        // does not boot with frameloop:'never'.
        isDefaultViewRef.current = true;
        setIsDefaultView(true);
        setMobileIdle(false);
        setCanvasKey((k) => k + 1);
    }, [setIsDefaultView]);

    const handleCreated = useCallback((state: RootState) => {
        state.gl.domElement.addEventListener('webglcontextlost', handleContextLost);
        // three checks each shader program's compile and link logs the first time it draws
        // with it, and every such query waits for the GPU to finish all its queued work:
        // 15-30 ms on the frame the landscape takes over after Explore (more at 4x CPU
        // slowdown). The shaders are fixed and covered by tests; keep the check in dev only.
        if (import.meta.env.PROD) state.gl.debug.checkShaderErrors = false;
    }, [handleContextLost]);

    // Pan has no built-in bound, and a two-finger touch gesture easily imparts
    // an unintended pan alongside the intended zoom (TOUCH.DOLLY_PAN handles
    // both from one gesture). The terrain is a *finite* plane, so an
    // unconstrained pan can push the target — and the whole terrain — off
    // screen entirely, leaving only floating labels behind (drei's Html
    // isn't frustum-culled the same way a mesh is). Confirmed live: panning
    // the target 80 units from origin makes the terrain fully vanish.
    // Clamp the target every change to the level's rectangle on screen: the
    // regions' at the world, the stage's on a family or field. A flight owns
    // the target while it runs, so the clamp waits for it. Mutating target + camera
    // position directly (not via a method that re-dispatches 'change' in a way
    // that could loop) and only when actually out of bounds, so this is a no-op
    // on every normal in-bounds interaction.
    const clampPanTarget = useCallback(() => {
        const controls = controlsRef.current;
        if (!controls) return;
        const target = controls.target;
        const bounds = worldCamera.panBounds;
        let cx = target.x;
        let cz = target.z;
        if (bounds) {
            cx = Math.min(bounds.x1, Math.max(bounds.x0, cx));
            cz = Math.min(bounds.z1, Math.max(bounds.z0, cz));
        }
        if (cx !== target.x || cz !== target.z) {
            const dx = target.x - cx;
            const dz = target.z - cz;
            target.x = cx;
            target.z = cz;
            controls.object.position.x -= dx;
            controls.object.position.z -= dz;
        }

        // Drives the header's "Reset view" button (mirrors MapView's own).
        // Compared via a plain ref, not the store value, so a drag that
        // never actually crosses the threshold never touches Zustand.
        const isDefault = Math.hypot(
            controls.target.x - initialFraming.target[0],
            controls.target.z - initialFraming.target[2],
        ) <= DEFAULT_VIEW_EPSILON;
        if (isDefault !== isDefaultViewRef.current) {
            isDefaultViewRef.current = isDefault;
            setIsDefaultView(isDefault);
        }
    }, [setIsDefaultView, initialFraming]);

    // "Reset view" was clicked (resetViewRequestId incremented) — restore the
    // initial framing exactly, the same way returning from the dashboard
    // does (frameloop:'never' otherwise preserves whatever orbit state the
    // user left it in, by design, so this only fires on an explicit request).
    useEffect(() => {
        if (resetViewRequestId === 0) return; // skip the initial mount value
        const controls = controlsRef.current;
        if (!controls) return;
        worldCamera.cancel(true);
        // Back to the whole world, from any level, with no flight.
        useWorldStore.getState().resetLevel();
        resetWorldView();
        worldCamera.panBounds = WORLD_BOUNDS;
        stopInertia(controls);
        controls.target.set(...initialFraming.target);
        controls.object.position.set(...initialFraming.position);
        controls.update();
        isDefaultViewRef.current = true;
        setIsDefaultView(true);
    }, [resetViewRequestId, setIsDefaultView, initialFraming]);

    // Safe to bail out here (and only here): every hook above has already run
    // unconditionally on this render, so this doesn't change hook order/count
    // between renders the way an earlier return would.
    if (contextLossGivenUp) {
        return <WebGLFallback />;
    }

    // Pause the loop whenever the 3D view is covered. An opaque DOM overlay
    // does NOT stop requestAnimationFrame (browsers only throttle rAF for
    // hidden tabs, not occluded canvases), and the terrain (then a ~37k-vertex
    // shader looping over up to 50 peaks; now world/WorldTerrain's instanced
    // peaks) redraws every frame. Measured
    // on production before this change: globe 12,161 draws/sec, task view
    // 12,060/sec (NOT paused), US map 60/sec. After: globe ~12,060/sec, task
    // view 0, US map 0, and the loop resumes on return to the globe. 'never'
    // preserves the GL context, compiled shaders, geometry and the
    // OrbitControls camera position, so returning is instant and the user's
    // orbit is exactly where they left it.
    //
    // Load reductions aimed at Ray's "locks up after a bit" report (Samsung
    // foldable, Chrome): pause under overlays (incl. the role panel), when the
    // tab is hidden, and on phones after a short idle. Context + shaders stay
    // warm so resume is instant. Leaving the 50-peak shader + 50 Html labels
    // spinning under a full-screen role panel was the biggest remaining burn.
    const pauseLoop = route === 'dashboard'
        || mapView !== 'globe'
        || (selectedJob != null && !resized)
        || (selectedOccupationSoc != null && !resized)
        // The Career Paths page covers the whole screen.
        || careerPathsOpen
        || tabHidden
        // The landing's rings drift and its move must finish, so a phone's idle waits for it.
        || (isMobile && mobileIdle && !landingOn && !resized);

    return (
        <Canvas
            // key: forces a full remount (fresh GL context, shaders, buffers)
            // on WebGL context loss — see MAX_CONTEXT_LOSS_RETRIES above.
            key={canvasKey}
            onCreated={handleCreated}
            frameloop={pauseLoop ? 'never' : 'always'}
            // Cap dpr at 1 on phones — Fold@3 was still a heavy backing store at 1.5.
            dpr={isMobile ? [1, 1] : [1, 2]}
            gl={{
                antialias,
                // Prefer the efficient GPU path on phones; default power can
                // keep a discrete/high clock that overheats Chrome's GL process.
                powerPreference: isMobile ? 'low-power' : 'default',
            }}
            camera={{
                position: [...initialFraming.position],
                fov: isPortrait ? SCENE.CAMERA_PORTRAIT_FOV : SCENE.CAMERA_FOV,
            }}
        >
            <fog attach="fog" args={[SCENE.FOG_COLOR, SCENE.FOG_NEAR, isPortrait ? SCENE.FOG_FAR_PORTRAIT : SCENE.FOG_FAR]} />

            <ambientLight intensity={isMobile ? 0.65 : 0.5} />
            <pointLight position={[10, 10, 10]} intensity={1} />
            {/* No blue side light: the terrain's key light and accent rim are in its shaders (worldShaders LOOK). */}

            {/* First, so everything after it draws this frame's camera and view. */}
            <CameraRig controlsRef={controlsRef} homeDistance={framingDistance(initialFraming)} scene={scene} />
            {landingOn && <LandingDirector controlsRef={controlsRef} home={initialFraming} scene={scene} />}
            <WorldTerrain scene={scene} isMobile={isMobile} />
            <StageTerrain scene={scene} isMobile={isMobile} />
            {/* Peak labels and pins wait for the landscape: the landing's map is lines only. */}
            {!landingOn && <StagePins />}
            <SchoolRings scene={scene} />
            {/* One still lines-only frame for the Career Paths page's background (no loop). */}
            <CareerBackdropCapture />
            {!landingOn && <WorldMarkers scene={scene} />}
            <LinesBoundary>
                {pathsSelection && (
                    <React.Suspense fallback={null}>
                        {/* onReady: a chunk that arrives after a phone went idle still gets drawn. */}
                        <PathArcs scene={scene} onReady={bumpInteraction} />
                    </React.Suspense>
                )}
            </LinesBoundary>

            <OrbitControls
                ref={controlsRef}
                target={initialFraming.target}
                enablePan={true}
                enableZoom={true}
                screenSpacePanning={false}
                mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
                touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }}
                maxPolarAngle={SCENE.MAX_POLAR_ANGLE}
                minDistance={SCENE.MIN_CAMERA_DISTANCE}
                maxDistance={SCENE.MAX_CAMERA_DISTANCE}
                onChange={() => {
                    clampPanTarget();
                    bumpInteraction();
                }}
                onStart={() => {
                    worldCamera.cancel();
                    setIsOrbiting(true);
                    bumpInteraction();
                }}
                onEnd={() => {
                    setIsOrbiting(false);
                    bumpInteraction();
                }}
            />
        </Canvas>
    );
};
