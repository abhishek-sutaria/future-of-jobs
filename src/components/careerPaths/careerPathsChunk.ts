import type { ComponentType } from 'react';
import { fetchQuietly } from '../../utils/staleBuild';

/**
 * Loader for the lazy Career Paths view (CareerPathsView, utils/careerPaths and
 * utils/careerPathsView: one import, three files). It is fetched ahead of the
 * first click, once the browser is idle after the landscape is showing
 * (CareerPathsHost) or when a pointer or the keyboard reaches a Career Paths
 * button. The per-field data files are not fetched here.
 */
type View = ComponentType;

let view: View | null = null;
let pending: Promise<View> | null = null;
let early: Promise<void> | null = null;

function request(): Promise<View> {
    pending ??= import('./CareerPathsView').then((m) => (view = m.default)).finally(() => { pending = null; });
    return pending;
}

/** The loaded view, or null until it arrives. */
export function getCareerPathsView(): View | null {
    return view;
}

/** For an open view: joins an early fetch still on its way, and asks again if that one failed. */
export async function loadCareerPathsView(): Promise<View> {
    if (early) await early;
    return view ?? request();
}

/** Fetches the view ahead of a click. A failure is silent; the click asks again. */
export function prefetchCareerPaths(): void {
    if (view || pending || early) return;
    early = fetchQuietly('CareerPathsView', request).finally(() => { early = null; });
}

/** Fetches it once the browser is idle. Returns the cancel. */
export function prefetchCareerPathsWhenIdle(): () => void {
    if (typeof window.requestIdleCallback === 'function') {
        const id = window.requestIdleCallback(prefetchCareerPaths, { timeout: 4000 });
        return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(prefetchCareerPaths, 2000);
    return () => window.clearTimeout(id);
}
