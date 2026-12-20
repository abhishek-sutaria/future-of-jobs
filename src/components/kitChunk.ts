import { useEffect, useSyncExternalStore } from 'react';

/**
 * Loader for the lazy kit chunk (kit/lazyKit.ts): the Center Morph windows, the
 * phone Drawer, Fade Content, Citations, Timeline, Streaming Response and
 * Count Up. They pull in motion, gsap and Base UI's drawer, which the main
 * bundle does not carry, so the panel and the windows render plain markup with
 * the same text until the chunk arrives (and in tests, which never prefetch).
 */
export type KitModule = typeof import('./kit/lazyKit');

let kit: KitModule | null = null;
let pending: Promise<KitModule> | null = null;
const listeners = new Set<() => void>();

export function loadKit(): Promise<KitModule> {
    if (kit) return Promise.resolve(kit);
    pending ??= import('./kit/lazyKit').then((m) => {
        kit = m;
        listeners.forEach((l) => l());
        return m;
    }, (err) => {
        // A failed fetch (offline, a stale deploy) leaves the plain markup in
        // place; the next prefetch tries again.
        pending = null;
        throw err;
    });
    return pending;
}

/** The loaded chunk, or null until it arrives. */
export function getKit(): KitModule | null {
    return kit;
}

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => { listeners.delete(l); };
};

/** The loaded chunk (re-renders once when it arrives), or null. */
export function useKit(): KitModule | null {
    return useSyncExternalStore(subscribe, getKit, () => null);
}

const PREFETCH = import.meta.env.MODE !== 'test';

/** Starts loading the chunk now (a panel or a window is on screen). Not in tests. */
export function prefetchKit(): void {
    if (PREFETCH && !kit) loadKit().catch(() => {});
}

/** Starts loading the chunk once the browser is idle after boot. Not in tests. */
export function prefetchKitWhenIdle(): void {
    if (!PREFETCH || kit || typeof window === 'undefined') return;
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(prefetchKit, { timeout: 4000 });
    else window.setTimeout(prefetchKit, 2000);
}

/** Prefetches on mount: for the panel and the windows. */
export function usePrefetchKit(): void {
    useEffect(prefetchKit, []);
}
