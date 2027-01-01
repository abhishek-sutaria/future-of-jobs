import React, { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { takeCareerPathsOpener, useWorldStore } from '../../worldStore';
import { Z } from '../../config/layers';
import { ErrorBoundary } from '../ErrorBoundary';
import { useLandingStore } from '../landing/landingStore';
import { CloseButton } from '../ui/CloseButton';
import { getCareerPathsView, loadCareerPathsView, prefetchCareerPathsWhenIdle } from './careerPathsChunk';

/**
 * The loaded view, drawn at once; `loading` only while its files are on their
 * way. Not React.lazy with Suspense: that shows the fallback for a frame even
 * when the files are here, and React then holds it for 300 ms.
 */
const CareerPathsPage: React.FC<{ loading: React.ReactNode }> = ({ loading }) => {
    const [View, setView] = useState(getCareerPathsView);
    const [failure, setFailure] = useState<{ error: unknown } | null>(null);
    useEffect(() => {
        if (View) return;
        let live = true;
        loadCareerPathsView().then(
            (loaded) => { if (live) setView(() => loaded); },
            (error: unknown) => { if (live) setFailure({ error }); },
        );
        return () => { live = false; };
    }, [View]);
    // To the ErrorBoundary around it.
    if (failure) throw failure.error;
    return View ? <View /> : loading;
};

/**
 * Mounts the Career Paths view (a full-screen page, separate from the 3D
 * landscape) while worldStore.careerPathsOpen. The view, its data and
 * utils/careerPaths are a lazy chunk (careerPathsChunk), so the main bundle
 * carries only this host and the buttons that open it. The chunk is fetched
 * once the landscape is showing and the browser is idle.
 *
 * It is portalled to document.body and the app root is made inert while it is
 * open, so clicks, Tab and screen readers stay in the view (the header's
 * pointer-events gotcha does not apply). On close, focus goes back to the
 * control that opened it.
 */
export const CareerPathsHost: React.FC = () => {
    const open = useWorldStore((s) => s.careerPathsOpen);
    const close = useWorldStore((s) => s.closeCareerPaths);

    const landscapeShowing = useLandingStore((s) => s.phase === 'off');
    useEffect(() => (landscapeShowing ? prefetchCareerPathsWhenIdle() : undefined), [landscapeShowing]);

    useLayoutEffect(() => {
        if (!open) return;
        const root = document.getElementById('root');
        root?.setAttribute('inert', '');
        return () => {
            root?.removeAttribute('inert');
            const opener = takeCareerPathsOpener();
            if (opener?.isConnected) opener.focus();
        };
    }, [open]);

    if (!open) return null;
    const shell = (body: React.ReactNode) => (
        <div role="dialog" aria-modal="true" aria-label="Career Paths" className="fixed inset-0 bg-ground text-gray-300 flex items-center justify-center" style={{ zIndex: Z.page }}>
            <div className="absolute top-[calc(0.75rem+var(--safe-top))] right-[calc(0.75rem+var(--safe-right))]">
                <CloseButton onClick={() => close()} label="Close Career Paths" />
            </div>
            {body}
        </div>
    );
    return createPortal(
        <ErrorBoundary fallback={shell(<p className="text-sm">Career Paths could not open. Close it and try again.</p>)}>
            <CareerPathsPage loading={shell(<p className="text-sm text-gray-400" role="status">Loading Career Paths…</p>)} />
        </ErrorBoundary>,
        document.body,
    );
};
