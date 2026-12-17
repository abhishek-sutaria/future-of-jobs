import React from 'react';
import { useWorldStore } from '../../worldStore';
import { IconCareerPaths } from '../ui/Icons';

/**
 * The small "Career paths" button on the role panels (JobDetailPanel,
 * OccupationPanel): opens the Career Paths view centred on this job. It only
 * opens a view of stored O*NET data, so it never starts a Claude call. The
 * button is quiet glass like the header's tool buttons, and 44px tall on touch.
 */
export const OpenCareerPathsButton: React.FC<{ soc: string; roleKey?: string }> = ({ soc, roleKey }) => {
    const open = useWorldStore((s) => s.openCareerPaths);
    return (
        <button
            type="button"
            onClick={() => open(soc, roleKey ?? null)}
            data-testid="panel-career-paths"
            title="Career Paths: similar jobs you could move to (O*NET)"
            className="inline-flex items-center justify-center gap-1.5 px-3 min-h-8 [@media(pointer:coarse)]:min-h-[44px] rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-gray-300 hover:text-white text-[11px] font-semibold uppercase tracking-wider transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
            <IconCareerPaths size={12} className="text-cyan-300" aria-hidden="true" />
            Career paths
        </button>
    );
};
