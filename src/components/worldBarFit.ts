/** Helpers the fields bar (WorldBar) and its breadcrumb (WorldBreadcrumb) share. */

/**
 * The right edge the bar may run to across a band of rows: the frame's own,
 * or 8px short of anything marked `data-bar-obstacle` that sits beside those
 * rows (the legend reaches up there on a short landscape phone).
 */
export function barRight(frameRight: number, left: number, top: number, bottom: number): number {
    let right = frameRight;
    for (const el of document.querySelectorAll('[data-bar-obstacle]')) {
        const box = el.getBoundingClientRect();
        if (box.width > 0 && box.left > left && box.top < bottom && box.bottom > top) right = Math.min(right, box.left - 8);
    }
    return right;
}

/** The look of the bar's own buttons (Back). */
export const CHROME_BUTTON = 'h-9 [@media(pointer:coarse)]:h-11 rounded-lg border bg-glass-fill backdrop-blur-sm text-xs font-semibold transition-colors motion-reduce:transition-none';
