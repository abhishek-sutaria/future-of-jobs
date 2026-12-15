import React from 'react';
import { useWorldStore } from '../../worldStore';
import { PATHS_TEXT } from '../../utils/mapPaths';
import { IconMap } from '../ui/Icons';

/**
 * The role panel's way into Paths mode, beside its "Career paths" button: the
 * panel closes and the 3D map draws lines to the related jobs. Stored O*NET
 * data only, so it never starts a Claude call. The ::after box makes the tap
 * area 44px tall without making the row taller.
 */
export const ShowPathsOnMapButton: React.FC<{ soc: string; roleKey?: string }> = ({ soc, roleKey }) => {
    const enter = useWorldStore((s) => s.enterPaths);
    return (
        <button
            type="button"
            onClick={() => enter(soc, roleKey ?? null)}
            data-testid="panel-paths-on-map"
            title="Show paths on the 3D map: similar jobs you could move to (O*NET)"
            className="relative inline-flex items-center gap-1.5 px-2 py-0.5 min-h-[24px] rounded text-[10px] font-semibold uppercase tracking-wider text-cyan-200 bg-cyan-500/10 border border-cyan-400/20 hover:bg-cyan-500/20 hover:text-white transition-colors after:absolute after:inset-x-0 after:-inset-y-2.5 after:content-['']"
        >
            <IconMap size={12} aria-hidden="true" />
            {PATHS_TEXT.button}
        </button>
    );
};
