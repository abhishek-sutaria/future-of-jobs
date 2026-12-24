import { lazy, Suspense, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Z } from '../../config/layers';
import { useIsMobile } from '../../hooks/useIsMobile';
import GradualBlur from '../kit/GradualBlur';
import { getKit, usePrefetchKit } from '../kitChunk';
import { windowOpen } from '../ui/windowOpen';
import { usePanelFocus } from './usePanelFocus';

const GlassSurface = lazy(() => import('../kit/GlassSurface'));

/** Phone drawer stops: about half the screen, and the whole screen (where it opens). */
export const DRAWER_SNAP_POINTS = [0.55, 1] as const;

interface PanelShellProps {
    onClose: () => void;
    /** Classes of the centring layer (padding round the panel). */
    padClass: string;
    /** Classes of the panel (width, max height). */
    panelClass: string;
    /** The dialog's accessible name. */
    label: string;
    /**
     * True while a window opened from the panel is on top (Roadmap, Scenario,
     * Defend / Build): taps and Escape in it must not close the drawer under it.
     */
    nestedOpen?: boolean;
    children: ReactNode;
}

/**
 * The role panel's frame (revamp Step 3). Desktop and tablet: the glass panel
 * (React Bits Glass Surface behind the content, as the header's glass bar) over
 * a dimmed map. Phone: coss's Drawer from the lazy kit chunk, with two snap
 * points; it is chosen when the panel opens, so a panel opened before the chunk
 * has loaded (and every panel in tests) keeps the full-screen glass panel.
 * Content, controls and Escape are the caller's in every case; the glass panel
 * keeps keyboard focus inside itself (usePanelFocus), the drawer has its own.
 */
export function PanelShell({ onClose, padClass, panelClass, label, nestedOpen = false, children }: PanelShellProps) {
    usePrefetchKit();
    const isMobile = useIsMobile();
    const [drawerKit] = useState(() => (isMobile ? getKit() : null));
    const nestedRef = useRef(nestedOpen);
    useLayoutEffect(() => { nestedRef.current = nestedOpen; }, [nestedOpen]);

    if (drawerKit && isMobile) {
        const { Drawer, DrawerPopup } = drawerKit;
        return (
            <Drawer
                open
                modal={false}
                snapPoints={[...DRAWER_SNAP_POINTS]}
                // Base UI takes the snap point's value, not its index: opens at 0.55 of the screen.
                defaultSnapPoint={DRAWER_SNAP_POINTS[0]}
                onOpenChange={(open, details) => {
                    if (open) return;
                    // A window on top (Roadmap, Scenario, Defend / Build,
                    // Methodology…) sits outside the drawer: its taps and its
                    // Escape are not the drawer's. Cancel, and let the key
                    // reach the window, which closes itself.
                    if (nestedRef.current || windowOpen()) {
                        details.cancel();
                        details.allowPropagation();
                        return;
                    }
                    onClose();
                }}
            >
                <DrawerPopup
                    showBar
                    aria-label={label}
                    data-testid="panel-drawer"
                    // Frosted (Iteration 2, Step 4): the panel glass over a 24px blur, so the map behind
                    // reads as colour only, never as text (it was a solid fill since 826776b).
                    className="h-[calc(100dvh-var(--safe-top)-1rem)] bg-surface-panel backdrop-blur-xl border-glass-edge-strong"
                >
                    <div className="flex min-h-0 flex-1 flex-col pt-3">{children}</div>
                </DrawerPopup>
            </Drawer>
        );
    }

    return <GlassPanel onClose={onClose} padClass={padClass} panelClass={panelClass} label={label}>{children}</GlassPanel>;
}

function GlassPanel({ onClose, padClass, panelClass, label, children }: Omit<PanelShellProps, 'nestedOpen'>) {
    const ref = useRef<HTMLDivElement>(null);
    usePanelFocus(ref, label);
    return (
        <div className={`absolute inset-0 flex items-center justify-center pointer-events-none ${padClass}`} style={{ zIndex: Z.detailPanel }}>
            {/* Backdrop — dims and blurs the terrain/header/legend behind the
                panel so focus stays on the report, matching ui/Modal's own
                backdrop convention. Click-through closes, same as every
                other modal in the app. */}
            <div className="absolute inset-0 bg-ground/70 backdrop-blur-sm pointer-events-auto" onClick={onClose} aria-hidden="true" />
            <div
                ref={ref}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                tabIndex={-1}
                className={`relative isolate outline-none rounded-panel border border-glass-edge-strong shadow-glass w-full h-auto flex flex-col pointer-events-auto overflow-hidden ${panelClass}`}
            >
                <Suspense fallback={<div className="absolute inset-0 -z-10 bg-surface-panel" aria-hidden="true" />}>
                    <GlassSurface
                        width="auto"
                        height="auto"
                        borderRadius={16}
                        backgroundOpacity={0.62}
                        blur={14}
                        className="pointer-events-none"
                        style={{ position: 'absolute', inset: 0, zIndex: -1 }}
                    />
                </Suspense>
                {children}
            </div>
        </div>
    );
}

/**
 * The panel's one scroll area, with React Bits Gradual Blur over its bottom
 * edge while there is more to scroll (it hides at the end).
 */
export function PanelScroll({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    return (
        <div className="relative flex-1 min-h-0 flex flex-col">
            <div ref={ref} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
                {children}
            </div>
            <GradualBlur position="bottom" target="parent" height="2.5rem" strength={1.5} container={ref} autoHide zIndex={1} />
        </div>
    );
}
