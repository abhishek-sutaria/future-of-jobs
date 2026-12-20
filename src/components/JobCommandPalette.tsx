import React, { useMemo } from 'react';
import { useStore } from '../store';
import { getRoleEntries, type RoleEntry } from '../utils/roles';
import { CONTINENT_DISPLAY_NAMES } from '../config/continents';
import { CommandPalette, type CommandItem } from './kit/CommandPalette';
import { useWorldScene } from './world/worldScene';
import { useLandingStore } from './landing/landingStore';

/** Rows the palette shows at once: the best matches, or the largest jobs before anything is typed. */
const PALETTE_ROWS = 40;

/**
 * Cmd/Ctrl+K: the header's job search in the 21st command palette. Same roles,
 * same selection (worldStore.openRole) and the header search's own copy. Its
 * trigger is for screen readers only: the visible way in is the header search.
 * Cmd/Ctrl+S is untouched (the IU school filter, hooks/useSchoolShortcut).
 */
export const JobCommandPalette: React.FC<{ onSelectRole: (role: RoleEntry) => void }> = ({ onSelectRole }) => {
    const jobs = useStore((s) => s.jobs);
    const scene = useWorldScene();
    // The landing is a first screen of its own: Cmd/Ctrl+K waits for the landscape.
    const enabled = useLandingStore((s) => s.phase === 'off');

    const items = useMemo<CommandItem[]>(() => {
        const entries = [...getRoleEntries(jobs)].sort((a, b) => (b.ep2025 ?? 0) - (a.ep2025 ?? 0));
        return entries.map((r) => ({
            id: r.key,
            // One group, named as the header's list of matches is.
            group: 'Matching jobs',
            title: r.title,
            subtitle: CONTINENT_DISPLAY_NAMES[r.continent],
            keywords: r.blsTitle !== r.title ? r.blsTitle : undefined,
            // The job's AI Exposure colour, as its peak shows it.
            icon: <span aria-hidden="true" className="block size-2.5 rounded-full" style={{ background: scene.peakByKey.get(r.key)?.pipColor }} />,
            onSelect: () => onSelectRole(r),
        }));
    }, [jobs, scene, onSelectRole]);

    return (
        <CommandPalette
            items={items}
            placeholder="Search 830 jobs..."
            triggerLabel="Search jobs"
            inputLabel="Search jobs"
            emptyText="No jobs found"
            limit={PALETTE_ROWS}
            hints={false}
            enabled={enabled}
            className="[&>button]:sr-only [&>button:focus-visible]:not-sr-only [&>button:focus-visible]:fixed [&>button:focus-visible]:top-2 [&>button:focus-visible]:left-1/2 [&>button:focus-visible]:z-[250]"
        />
    );
};
