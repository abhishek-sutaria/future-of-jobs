/**
 * What a window gives focus back to when it closes: the control that opened it.
 *
 * That is the focused element, except in Safari, which does not focus a button
 * when it is clicked or tapped: focus is on the page body there, so the button
 * just pressed stands in for it. Used by the windows (ui/Modal and the kit's
 * use-focus-trap) and by Career Paths (worldStore).
 */
import { FOCUSABLE_SELECTOR } from '../components/kit/support/beui/focusable';

/** A press opens its window in the same moment; a later one was opened by something else. */
export const JUST_PRESSED_MS = 1000;

let pressed: { el: HTMLElement; at: number } | null = null;

if (typeof document !== 'undefined') {
    // Capture: before the button's own click handler opens the window. A press on anything else forgets the last one.
    document.addEventListener('click', (e) => {
        const el = e.target instanceof Element ? e.target.closest<HTMLElement>(FOCUSABLE_SELECTOR) : null;
        pressed = el && { el, at: performance.now() };
    }, true);
}

/**
 * The control that is opening a window now, or null. Ask when the window opens.
 * If it is gone or hidden by the time the window closes, focus() does nothing.
 */
export function windowOpener(): HTMLElement | null {
    if (typeof document === 'undefined') return null;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) return active;
    return pressed && performance.now() - pressed.at < JUST_PRESSED_MS ? pressed.el : null;
}
