import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments, Vector3, type PerspectiveCamera } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { exploreTimeScale, landingFrame, useLandingStore } from '../landing/landingStore';
import { landingFocus, lookUniforms, SCAN_OFF } from './sceneLook';
import { prefersReducedMotion } from './worldCamera';
import type { Framing } from './framing';
import { WORLD_BOUNDS } from '../../utils/worldLayout';
import { topDownFraming } from './landingFraming';
import { peakHeightAt, type WorldScene } from './worldScene';
import { useStore } from '../../store';

/**
 * A stand-in for WorldMarkers' label leader lines, which mount only when the landing
 * ends (the landing is lines only): the same material, so compiling it while the landing
 * waits leaves that shader program ready. Never disposed, so three keeps the program
 * (a program is freed when its last material goes); one tiny line, never drawn.
 */
let leaderStandIn: LineSegments | null = null;
function leaderLines(): LineSegments {
    if (!leaderStandIn) {
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3));
        leaderStandIn = new LineSegments(geometry, new LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }));
        leaderStandIn.frustumCulled = false;
    }
    return leaderStandIn;
}

/** Frames the scene must draw before the landing calls it ready. */
const READY_FRAMES = 3;
/** How fast a newly shown job's rings come up, per second. */
const FOCUS_RATE = 3;
/** Recent landing frame times kept for the slow-device check. */
const FRAME_SAMPLES = 60;

/**
 * Drives the scene while the landing is up: holds the camera top-down in the
 * lines-only look, brightens the job the hero shows, then plays the Explore
 * move: one continuous glide to the home framing while the scan band crosses
 * the map and the colours come in. OrbitControls stay off until it ends. It
 * never touches CameraRig's flights or the selection: a job picked on the
 * landing goes through worldStore.openRole once the landing is gone.
 */
export const LandingDirector: React.FC<{
    controlsRef: React.RefObject<OrbitControlsImpl | null>;
    home: Framing;
    scene: WorldScene;
}> = ({ controlsRef, home, scene }) => {
    const camera = useThree((s) => s.camera) as PerspectiveCamera;
    const size = useThree((s) => s.size);
    const gl = useThree((s) => s.gl);
    const threeScene = useThree((s) => s.scene);
    // Shaders warmed once, while the landing waits (see below).
    const warmed = useRef(false);
    const year = useStore((s) => s.year);
    // Every peak's place and height at the slider's year, for the top-down fit.
    const peaks = useMemo(
        () => scene.peaks.map((p) => ({ x: p.x, z: p.z, radius: p.radius, h: peakHeightAt(p.entry, year) })),
        [scene, year],
    );
    const top = useMemo(() => topDownFraming(camera.fov, size.width, size.height, peaks), [camera.fov, size.width, size.height, peaks]);
    const frames = useRef(0);
    const elapsed = useRef(0);
    const lastKey = useRef<string | null>(null);
    const from = useRef({ p: new Vector3(), t: new Vector3() });
    const toP = useRef(new Vector3());
    const toT = useRef(new Vector3());
    const leaving = useRef(false);
    // Frame times (ms) while the landing waits, and the move's speed picked from them.
    const frameMs = useRef<number[]>([]);
    const timeScale = useRef(1);

    useFrame((state, delta) => {
        const landing = useLandingStore.getState();
        if (landing.phase === 'off') return;
        const controls = controlsRef.current;
        if (!controls) return;
        frames.current += 1;
        if (!landing.ready && frames.current >= READY_FRAMES) landing.setReady();
        // The landing looks straight down, so whatever lies outside that view is first
        // drawn as the Explore move swings the camera round, and three compiled its
        // shaders on that frame (a 35 ms task, 86 ms at 4x CPU slowdown, right after
        // Explore). Compile every material in the scene now instead, once the landing has
        // drawn (so its first paint never waits), with the browser's parallel compile where
        // it has one (KHR_parallel_shader_compile), so the landing does not stall either.
        if (!warmed.current && frames.current >= READY_FRAMES && landing.phase === 'intro') {
            warmed.current = true;
            const later = () => { /* the first draw compiles them, as before */ };
            gl.compileAsync(threeScene, camera).catch(later);
            // The leader lines, compiled against the scene (its fog) without being added to it.
            gl.compileAsync(leaderLines(), camera, threeScene).catch(later);
        }
        const reduced = prefersReducedMotion();
        lookUniforms.uTime.value = reduced ? 0 : state.clock.elapsedTime;

        // The hero's job: its rings come up, the last one's go.
        if (landingFocus.key !== lastKey.current) {
            lastKey.current = landingFocus.key;
            landingFocus.amount = 0;
        }
        const focusTo = landing.phase === 'intro' && landingFocus.key ? 1 : 0;
        landingFocus.amount += (focusTo - landingFocus.amount) * (reduced ? 1 : Math.min(1, delta * FOCUS_RATE));

        if (landing.phase === 'intro') {
            leaving.current = false;
            // Skip the first frames (shader warm-up), then keep a rolling window.
            if (frames.current > READY_FRAMES + 5) {
                frameMs.current.push(delta * 1000);
                if (frameMs.current.length > FRAME_SAMPLES) frameMs.current.shift();
            }
            controls.enabled = false;
            controls.target.set(...top.target);
            camera.position.set(...top.position);
            camera.lookAt(controls.target);
            lookUniforms.uLook.value = 0;
            lookUniforms.uScan.value.set(SCAN_OFF, 0);
            if (landing.auto && landing.ready) landing.explore();
            return;
        }

        // Leaving: one continuous move from wherever the landing held the camera.
        if (!leaving.current) {
            leaving.current = true;
            elapsed.current = 0;
            timeScale.current = exploreTimeScale(frameMs.current);
            from.current.p.copy(camera.position);
            from.current.t.copy(controls.target);
            toP.current.set(...home.position);
            toT.current.set(...home.target);
        }
        // A slow device plays the same move faster (see exploreTimeScale).
        elapsed.current += delta / timeScale.current;
        // A picked job and Esc go straight to the end: the job's own flight is the move there.
        const instant = reduced || landing.exit !== 'explore';
        const f = landingFrame(elapsed.current, WORLD_BOUNDS.z0, WORLD_BOUNDS.z1, instant);
        controls.target.lerpVectors(from.current.t, toT.current, f.camera);
        camera.position.lerpVectors(from.current.p, toP.current, f.camera);
        camera.lookAt(controls.target);
        lookUniforms.uLook.value = f.look;
        lookUniforms.uScan.value.set(f.scanZ, f.scanAmt);
        if (f.done) {
            frameMs.current = [];
            controls.enabled = true;
            controls.update();
            landing.finish();
        }
    });

    return null;
};
