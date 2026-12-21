import React from 'react';
import { useStore } from '../store';
import { Z } from '../config/layers';
import { IconLayers } from './ui/Icons';

interface RoleFilterButtonProps {
    onClick: () => void;
}

/**
 * Mobile-only trigger for RoleFilterSheet, replacing the desktop sidebar in
 * 2D map view. Badges the selection count — essential, since 0 selected
 * means "showing every role in scope" (MapView.tsx), not "showing nothing", so the
 * badge is the only signal a filter is actually applied.
 *
 * Placement: the entire bottom band on a 390px phone is already occupied —
 * MapView's own legend and its "Sources: Methodology & Data" button (both
 * bottom-left) already overlap EACH OTHER there, a pre-existing bug that was
 * simply invisible until removing the sidebar overlay exposed it. Rather
 * than fight for a few remaining pixels in an already-broken corner, this
 * anchors top-right just under the dock (iteration 2: one glass button, the
 * shared .glass-control style, cyan while a filter is applied), above the map's
 * frame (MapView). On a short screen (a phone on its side) it sits in the
 * bottom-right corner.
 */
export const RoleFilterButton: React.FC<RoleFilterButtonProps> = ({ onClick }) => {
    const count = useStore((state) => state.selectedRoleIds.size);

    return (
        <button
            type="button"
            onClick={onClick}
            aria-label="Filter roles"
            data-active={count > 0 ? 'true' : undefined}
            className="glass-control absolute top-[calc(var(--header-h,4rem)+1rem)] [@media(max-height:480px)]:!top-auto [@media(max-height:480px)]:!bottom-[calc(0.75rem+var(--safe-bottom))] right-[calc(1rem+var(--safe-right))] inline-flex items-center gap-2 px-4"
            style={{ zIndex: Z.sidebar }}
        >
            <IconLayers size={16} aria-hidden />
            {count > 0 ? `Roles · ${count}` : 'Roles'}
        </button>
    );
};
