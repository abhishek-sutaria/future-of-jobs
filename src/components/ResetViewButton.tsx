import React from 'react';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { useIsCompact } from '../hooks/useIsMobile';
import { resetViewVisible } from '../utils/resetView';
import { IconRotateCcw } from './ui/Icons';

/**
 * Reset view, as an icon in one fixed slot: the dock on a desktop, beside the
 * field picker on a phone (WorldBar). It never appears and disappears, so
 * nothing beside it moves: when the view is already at its start (or in the 2D
 * map, which has its own Reset view) it is greyed out. The one phone exception
 * of utils/resetView stays: inside a family or field a phone has Back and the
 * trail there instead, so the button is not drawn.
 */
export const ResetViewButton: React.FC<{ className: string; placement?: 'dock' | 'fields' }> = ({ className, placement = 'dock' }) => {
    const mapView = useStore((state) => state.mapView);
    const isDefaultView = useStore((state) => state.isDefaultView);
    const triggerResetView = useStore((state) => state.triggerResetView);
    const zoomedToFields = useWorldStore((state) => state.labels.fields);
    const onStage = useWorldStore((state) => state.focusedFamily != null);
    const compact = useIsCompact();

    if (placement === 'fields' && mapView === 'globe' && onStage) return null;
    const enabled = resetViewVisible({ mapView, isDefaultView, zoomedToFields, onStage, isMobile: compact });

    return (
        <button
            type="button"
            onClick={triggerResetView}
            disabled={!enabled}
            title="Return the 3D view to its starting position"
            aria-label="Reset view"
            data-testid="reset-view"
            className={className}
        >
            <IconRotateCcw size={16} aria-hidden="true" />
        </button>
    );
};
