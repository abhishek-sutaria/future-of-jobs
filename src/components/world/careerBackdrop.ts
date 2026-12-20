import { useSyncExternalStore } from 'react';

/**
 * The Career Paths page's background: one still picture of the landscape in
 * the landing's lines-only look (sceneLook uLook = 0), taken by
 * CareerBackdropCapture inside the Canvas when the page opens. The 3D loop
 * stays paused under the page (Landscape's pauseLoop); this is a plain image.
 * null = no picture (no Canvas on screen, or WebGL refused): the page's own
 * dark ground shows.
 */
let current: string | null = null;
const listeners = new Set<() => void>();

export function setCareerBackdrop(url: string | null): void {
    if (url === current) return;
    if (current && current.startsWith('blob:') && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(current);
    current = url;
    for (const l of listeners) l();
}

export function getCareerBackdrop(): string | null {
    return current;
}

function subscribe(l: () => void): () => void {
    listeners.add(l);
    return () => listeners.delete(l);
}

export function useCareerBackdrop(): string | null {
    return useSyncExternalStore(subscribe, getCareerBackdrop, () => null);
}
