/**
 * Marks a window (ui/Modal) while it is open, so a role panel under it can
 * leave Escape to the window: Escape closes the window and keeps the panel,
 * as it did before the windows moved to the kit's Center Morph Modal (whose
 * own Escape listener is added after the panel's).
 */
export const WINDOW_ATTR = 'data-foj-window';

/** A window is open on top of the page. */
export const windowOpen = () => typeof document !== 'undefined' && document.querySelector(`[${WINDOW_ATTR}]`) !== null;
