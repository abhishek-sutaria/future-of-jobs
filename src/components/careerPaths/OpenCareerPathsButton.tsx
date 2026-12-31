import React from 'react';
import { useWorldStore } from '../../worldStore';
import { IconCareerPaths } from '../ui/Icons';
import { prefetchCareerPaths } from './careerPathsChunk';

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
            onPointerEnter={prefetchCareerPaths}
            onFocus={prefetchCareerPaths}
            data-testid="panel-career-paths"
            title="Career Paths: similar jobs you could move to (O*NET)"
            className="glass-control inline-flex items-center justify-center gap-2 px-3.5"
        >
            <IconCareerPaths size={14} aria-hidden="true" />
            Career paths
        </button>
    );
};
