import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useWorldStore } from '../../worldStore';
import { lookUniforms } from './sceneLook';
import { setCareerBackdrop } from './careerBackdrop';

/** The picture is never wider than this (it is dimmed and sits behind cards). */
const MAX_W = 1280;

/**
 * Inside the Canvas. When the Career Paths page opens, draws ONE frame with
 * the landing's lines-only look (uLook 0, no scan band), copies it into a small
 * image for the page's background, then draws one more frame in the look it
 * had, so the canvas left under the page (and seen for a moment when the page
 * closes) is unchanged. No loop runs: Landscape's pauseLoop holds the frame
 * loop at 'never' while the page is open; these are two direct renders.
 */
export function CareerBackdropCapture() {
    const open = useWorldStore((s) => s.careerPathsOpen);
    const gl = useThree((s) => s.gl);
    const scene = useThree((s) => s.scene);
    const camera = useThree((s) => s.camera);

    useEffect(() => {
        if (!open) return;
        setCareerBackdrop(null);
        let live = true;
        // After the page has mounted and the loop has stopped.
        const raf = requestAnimationFrame(() => {
            if (!live) return;
            const canvas = gl.domElement;
            if (!canvas.width || !canvas.height) return;
            const look = lookUniforms.uLook.value;
            const scanX = lookUniforms.uScan.value.x;
            const scanY = lookUniforms.uScan.value.y;
            try {
                lookUniforms.uLook.value = 0;
                lookUniforms.uScan.value.set(scanX, 0);
                gl.render(scene, camera);
                const w = Math.min(MAX_W, canvas.width);
                const h = Math.round((canvas.height * w) / canvas.width);
                const out = document.createElement('canvas');
                out.width = w;
                out.height = h;
                const ctx = out.getContext('2d');
                if (ctx) {
                    ctx.drawImage(canvas, 0, 0, w, h);
                    out.toBlob((blob) => {
                        if (live && blob && useWorldStore.getState().careerPathsOpen) setCareerBackdrop(URL.createObjectURL(blob));
                    }, 'image/webp', 0.8);
                }
            } catch (err) {
                console.warn('[Career paths] no backdrop', err);
            } finally {
                lookUniforms.uLook.value = look;
                lookUniforms.uScan.value.set(scanX, scanY);
                gl.render(scene, camera);
            }
        });
        return () => {
            live = false;
            cancelAnimationFrame(raf);
        };
    }, [open, gl, scene, camera]);

    return null;
}
