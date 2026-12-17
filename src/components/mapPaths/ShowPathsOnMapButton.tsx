import React from 'react';
import { useWorldStore } from '../../worldStore';
import { PATHS_TEXT } from '../../utils/mapPaths';
import { IconMap } from '../ui/Icons';

/**
 * The role panel's way into Paths mode, beside its "Career paths" button: the
 * panel closes and the 3D map draws lines to the related jobs. Stored O*NET
 * data only, so it never starts a Claude call. The ::after box makes the tap
 * area is 44px tall on touch.
 */
export const ShowPathsOnMapButton: React.FC<{ soc: string; roleKey?: string }> = ({ soc, roleKey }) => {
    const enter = useWorldStore((s) => s.enterPaths);
    return (
        <button
            type="button"
            onClick={() => enter(soc, roleKey ?? null)}
            data-testid="panel-paths-on-map"
            title="Show paths on the 3D map: similar jobs you could move to (O*NET)"
            className="inline-flex items-center justify-center gap-1.5 px-3 min-h-8 [@media(pointer:coarse)]:min-h-[44px] rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-gray-300 hover:text-white text-[11px] font-semibold uppercase tracking-wider transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
            <IconMap size={12} className="text-cyan-300" aria-hidden="true" />
            {PATHS_TEXT.button}
        </button>
    );
};
