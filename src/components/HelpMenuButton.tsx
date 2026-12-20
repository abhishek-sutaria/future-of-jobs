import React, { lazy, Suspense, useState } from 'react';
import { HELP_BUTTON, HelpButtonFace } from './helpButton';
import type { HelpMenuProps } from './HelpMenu';
import { ErrorBoundary } from './ErrorBoundary';

const loadHelpMenu = () => import('./HelpMenu');
const HelpMenu = lazy(() => loadHelpMenu().then((m) => ({ default: m.HelpMenu })));

/**
 * The header's Help button, light: the menu (coss ui on Base UI and Floating UI)
 * is a chunk of its own, loaded the first time the button is pressed and fetched
 * early when a pointer or the keyboard reaches it. Until then this draws the same
 * button; on the first press the menu mounts already open, in its place.
 */
export const HelpMenuButton: React.FC<Omit<HelpMenuProps, 'defaultOpen'>> = (props) => {
    const [wanted, setWanted] = useState(false);
    const prefetch = () => { void loadHelpMenu(); };

    const stub = (
        <button
            type="button"
            {...HELP_BUTTON.attrs}
            aria-haspopup="menu"
            aria-expanded={false}
            aria-busy={wanted || undefined}
            className={props.buttonClassName}
            onPointerEnter={prefetch}
            onFocus={prefetch}
            onClick={() => setWanted(true)}
            onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    setWanted(true);
                }
            }}
        >
            <HelpButtonFace />
        </button>
    );

    if (!wanted) return stub;
    // A chunk that does not download leaves the button as it was (the app's
    // vite:preloadError handler reloads the page for a new build).
    return (
        <ErrorBoundary fallback={stub}>
            <Suspense fallback={stub}>
                <HelpMenu {...props} defaultOpen />
            </Suspense>
        </ErrorBoundary>
    );
};
