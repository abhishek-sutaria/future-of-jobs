import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { RoleEntry } from '../utils/roles';
import { useLandingStore } from './landing/landingStore';
import { ErrorBoundary } from './ErrorBoundary';
import { RiSearchLine } from './kit/support/icons';
import { onJobPaletteRequest } from '../utils/jobPalette';

const JobCommandPalette = lazy(() => import('./JobCommandPalette').then((m) => ({ default: m.JobCommandPalette })));

/** The palette's own trigger is for screen readers and the keyboard only: it shows while it has focus. */
export const PALETTE_TRIGGER_CLASS = '[&>button]:sr-only [&>button:focus-visible]:not-sr-only [&>button:focus-visible]:fixed [&>button:focus-visible]:top-2 [&>button:focus-visible]:left-1/2 [&>button:focus-visible]:z-[250]';

/**
 * Cmd/Ctrl+K, light: the job palette (21st command palette, with motion) is a
 * chunk of its own, loaded on the first Cmd/Ctrl+K or the first press of its
 * screen-reader trigger, and it mounts already open. Until then this listens for
 * the keys and draws the same trigger. The landing is a first screen of its own:
 * the keys wait for the landscape, as the palette's do. The dock's Search
 * button asks for it through utils/jobPalette (it loads it the first time, and
 * opens the loaded one after that).
 */
export const JobPaletteLauncher: React.FC<{ onSelectRole: (role: RoleEntry) => void }> = ({ onSelectRole }) => {
    const enabled = useLandingStore((s) => s.phase === 'off');
    const [wanted, setWanted] = useState(false);
    // Each dock Search press after the palette has loaded opens it again.
    const [openRequest, setOpenRequest] = useState(0);

    const wantedRef = useRef(false);
    useEffect(() => { wantedRef.current = wanted; }, [wanted]);
    useEffect(() => onJobPaletteRequest(() => {
        if (wantedRef.current) setOpenRequest((n) => n + 1);
        else setWanted(true);
    }), []);

    useEffect(() => {
        if (wanted || !enabled) return;
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setWanted(true);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [wanted, enabled]);

    const trigger = (
        <div className={PALETTE_TRIGGER_CLASS}>
            <button
                type="button"
                onClick={() => setWanted(true)}
                aria-haspopup="dialog"
                aria-expanded={false}
                className="group inline-flex min-h-11 items-center gap-3 rounded-xl border border-glass-edge bg-surface-raised px-3.5 text-sm text-ink-muted shadow-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
            >
                <RiSearchLine className="size-4" aria-hidden /> Search jobs
            </button>
        </div>
    );

    if (!wanted) return trigger;
    return (
        <ErrorBoundary fallback={null}>
            <Suspense fallback={trigger}>
                <JobCommandPalette onSelectRole={onSelectRole} defaultOpen openRequest={openRequest} />
            </Suspense>
        </ErrorBoundary>
    );
};
