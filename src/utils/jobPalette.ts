/**
 * The dock's Search button opens the Cmd/Ctrl+K job palette (JobPaletteLauncher,
 * kit CommandPalette). The palette is a lazy chunk with its own open state, so
 * the button asks through here, and focus goes back to the button that asked
 * when the palette closes.
 */
type Listener = () => void;

const listeners = new Set<Listener>();
let opener: HTMLElement | null = null;

/** Open the job palette; `from` gets focus back when it closes. */
export function requestJobPalette(from?: HTMLElement | null): void {
    opener = from ?? null;
    listeners.forEach((l) => l());
}

/** Called by the launcher; returns an unsubscribe. */
export function onJobPaletteRequest(listener: Listener): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

/** The element that asked last, once (the palette's close hands focus to it). */
export function takeJobPaletteOpener(): HTMLElement | null {
    const el = opener;
    opener = null;
    return el && el.isConnected ? el : null;
}
