/**
 * One press on the 3D map, from pointerdown to pointerup (WorldMarkers).
 *
 * The label under the pointer is remembered on pointerdown, because the press
 * itself changes the labels: it starts OrbitControls, which ends the hover, and
 * a hovered name's card shrinks back to a chip. Hit-testing on pointerup found
 * nothing there, or a neighbour's name (docs/click-fixes/NOTES.md).
 */

/** A press that moved this far, in pixels, is a drag. */
export const PRESS_SLOP_PX = 10;
/** A press held this long is not a click. */
export const PRESS_MAX_MS = 500;

export interface LabelPress<T> {
    /** pointerdown at (x, y), with the label under it, if any. */
    down(x: number, y: number, time: number, label: T | null): void;
    /** pointerup: the label the press began on, or null when it was a drag, a long press or already dropped. */
    up(x: number, y: number, time: number): { label: T | null } | null;
    /** Forgets the press: the pointer was cancelled, or the level changed under it. */
    drop(): void;
}

export function createLabelPress<T>(): LabelPress<T> {
    let press: { x: number; y: number; time: number; label: T | null } | null = null;
    return {
        down(x, y, time, label) {
            press = { x, y, time, label };
        },
        up(x, y, time) {
            const p = press;
            press = null;
            if (!p || Math.hypot(x - p.x, y - p.y) >= PRESS_SLOP_PX || time - p.time >= PRESS_MAX_MS) return null;
            return { label: p.label };
        },
        drop() {
            press = null;
        },
    };
}
