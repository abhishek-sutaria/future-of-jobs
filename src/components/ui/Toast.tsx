import React, { Suspense, useEffect, useState } from 'react';
import { UI } from '../../config/constants';
import { useIsMobile } from '../../hooks/useIsMobile';
import { toast as stackToast } from '../kit/support/beui/animated-toast-stack/toast-store';

/**
 * The app's toasts (revamp Step 5): the same `toast.info/success/error/warning(message)` calls, the same
 * messages at the same moments, shown by the kit's beUI Animated Toast Stack (`kit/AnimatedToastStack`).
 * Each toast has a close button ("Dismiss" to a screen reader, as before) and closes after
 * UI.TOAST_DURATION_MS. The stack's polite live region reads every new toast out. Bottom right, clear of
 * the safe areas of the installed phone app.
 *
 * The calls go to the stack's own store (plain TypeScript, in the main bundle). The stack itself uses
 * motion, which the main bundle does not carry (kitChunk.ts), so it loads as its own chunk as soon as the
 * app mounts, before any toast can fire in practice; a toast fired before it arrives waits in the store and
 * shows (and is read out) when it does.
 */
type Kind = 'info' | 'success' | 'error' | 'warning';

const show = (kind: Kind) => (message: string): void => {
    stackToast[kind](message);
};

export const toast = {
    info: show('info'),
    success: show('success'),
    error: show('error'),
    warning: show('warning'),
};

/** Same edge gap as before (1.5rem) plus the safe areas; on a phone the stack spans the width less 1rem a side, and sits under the dock. */
const OFFSET = { bottom: 'calc(1.5rem + var(--safe-bottom))', right: 'calc(1.5rem + var(--safe-right))', left: 'calc(1rem + var(--safe-left))', top: 'calc(1rem + var(--safe-top))' };
const PHONE_OFFSET = { bottom: 'calc(1.5rem + var(--safe-bottom))', right: 'calc(1rem + var(--safe-right))', left: 'calc(1rem + var(--safe-left))', top: 'calc(4.5rem + var(--safe-top))' };

const Toaster = React.lazy(() => import('../kit/AnimatedToastStack').then((m) => ({ default: m.Toaster })));

export function ToastContainer() {
    // On a phone the stack sits at the top (Iteration 2, Step 4, layout only): at the bottom it
    // covered the job drawer's Roadmap / Scenario row for the whole toast.
    const isMobile = useIsMobile();
    // Mount (and so fetch) the stack right after the app's first paint.
    const [on, setOn] = useState(false);
    useEffect(() => {
        const id = window.setTimeout(() => setOn(true), 0);
        return () => window.clearTimeout(id);
    }, []);
    if (!on) return null;
    return (
        <Suspense fallback={null}>
            <Toaster
                position={isMobile ? 'top-center' : 'bottom-right'}
                offset={OFFSET}
                mobileOffset={PHONE_OFFSET}
                duration={UI.TOAST_DURATION_MS}
                closeButton
                richColors
                hotkey={[]}
                labels={{ dismiss: 'Dismiss' }}
            />
        </Suspense>
    );
}
