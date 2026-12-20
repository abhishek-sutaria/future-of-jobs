import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, type PerspectiveCamera } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { landingFrame, useLandingStore } from '../landing/landingStore';
import { landingFocus, lookUniforms, SCAN_OFF } from './sceneLook';
import { prefersReducedMotion } from './worldCamera';
import type { Framing } from './framing';
import { rectDepth, rectWidth, WORLD_BOUNDS } from '../../utils/worldLayout';
import { GROUND_Y } from './worldScene';

/** Frames the scene must draw before the landing calls it ready. */
const READY_FRAMES = 3;
/** How fast a newly shown job's rings come up, per second. */
const FOCUS_RATE = 3;

/**
 * Straight down over the whole map, far enough that every field fits, the
 * landing's view (the look test's `landingPose`). A hair south of overhead so
 * north stays up on screen.
 */
export function topDownFraming(fovDeg: number, aspect: number): Framing {
    const vHalf = ((fovDeg * Math.PI) / 180) / 2;
    const hHalf = Math.atan(Math.tan(vHalf) * aspect);
    const margin = 1.12;
    const dist = Math.max(
        ((rectDepth(WORLD_BOUNDS) / 2) * margin) / Math.tan(vHalf),
        ((rectWidth(WORLD_BOUNDS) / 2) * margin) / Math.tan(hHalf),
    );
    const cx = (WORLD_BOUNDS.x0 + WORLD_BOUNDS.x1) / 2;
    const cz = (WORLD_BOUNDS.z0 + WORLD_BOUNDS.z1) / 2;
    return { target: [cx, GROUND_Y, cz], position: [cx, GROUND_Y + dist, cz + 0.01] };
}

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
}> = ({ controlsRef, home }) => {
    const camera = useThree((s) => s.camera) as PerspectiveCamera;
    const size = useThree((s) => s.size);
    const frames = useRef(0);
    const elapsed = useRef(0);
    const lastKey = useRef<string | null>(null);
    const from = useRef({ p: new Vector3(), t: new Vector3() });
    const toP = useRef(new Vector3());
    const toT = useRef(new Vector3());
    const leaving = useRef(false);

    useFrame((state, delta) => {
        const landing = useLandingStore.getState();
        if (landing.phase === 'off') return;
        const controls = controlsRef.current;
        if (!controls) return;
        frames.current += 1;
        if (!landing.ready && frames.current >= READY_FRAMES) landing.setReady();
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
            const top = topDownFraming(camera.fov, size.width / Math.max(1, size.height));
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
            from.current.p.copy(camera.position);
            from.current.t.copy(controls.target);
            toP.current.set(...home.position);
            toT.current.set(...home.target);
        }
        elapsed.current += delta;
        // A picked job and Esc go straight to the end: the job's own flight is the move there.
        const instant = reduced || landing.exit !== 'explore';
        const f = landingFrame(elapsed.current, WORLD_BOUNDS.z0, WORLD_BOUNDS.z1, instant);
        controls.target.lerpVectors(from.current.t, toT.current, f.camera);
        camera.position.lerpVectors(from.current.p, toP.current, f.camera);
        camera.lookAt(controls.target);
        lookUniforms.uLook.value = f.look;
        lookUniforms.uScan.value.set(f.scanZ, f.scanAmt);
        if (f.done) {
            controls.enabled = true;
            controls.update();
            landing.finish();
        }
    });

    return null;
};
