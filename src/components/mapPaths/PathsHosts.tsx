import React, { Suspense } from 'react';
import { useWorldStore } from '../../worldStore';
import { PATHS_TEXT } from '../../utils/mapPaths';
import { ErrorBoundary } from '../ErrorBoundary';

/**
 * Where the paths bar and card mount. Both live in PathsUi, which loads with the
 * first use of Paths mode, so the main bundle carries only these wrappers.
 */
const PathsBar = React.lazy(() => import('./PathsUi').then((m) => ({ default: m.PathsBar })));
const PathsCard = React.lazy(() => import('./PathsUi').then((m) => ({ default: m.PathsCard })));

export const PathsBarHost: React.FC = () => (
    // A bar that cannot load still leaves a way out.
    <ErrorBoundary
        fallback={(
            <button
                type="button"
                onClick={() => useWorldStore.getState().exitPaths()}
                className="pointer-events-auto w-fit min-h-[44px] px-4 rounded-lg border border-white/[0.1] bg-gray-900/80 text-xs font-semibold text-gray-100"
            >
                {PATHS_TEXT.exit}
            </button>
        )}
    >
        <Suspense fallback={null}>
            <PathsBar />
        </Suspense>
    </ErrorBoundary>
);

export const PathsCardHost: React.FC = () => {
    // Mounted for all of Paths mode: an unpinned card stays a moment after the store lets it go.
    const on = useWorldStore((s) => s.pathsFrom != null);
    if (!on) return null;
    return (
        <ErrorBoundary fallback={<></>}>
            <Suspense fallback={null}>
                <PathsCard />
            </Suspense>
        </ErrorBoundary>
    );
};
