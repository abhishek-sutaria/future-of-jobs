import React, { useMemo } from 'react';
import { useStore } from '../store';
import { getRoleEntries, type RoleEntry } from '../utils/roles';
import { CONTINENT_DISPLAY_NAMES } from '../config/continents';
import { CommandPalette, type CommandItem } from './kit/CommandPalette';
import { useWorldScene } from './world/worldScene';
import { useLandingStore } from './landing/landingStore';
import { PALETTE_TRIGGER_CLASS } from './JobPaletteLauncher';
import { takeJobPaletteOpener } from '../utils/jobPalette';

/** Rows the palette shows at once: the best matches, or the largest jobs before anything is typed. */
const PALETTE_ROWS = 40;

/** Focus on close: the button that opened it, else (after Cmd/Ctrl+K) the dock's Search button, as the palette's own trigger is hidden. */
const returnFocus = (): HTMLElement | null => takeJobPaletteOpener() ?? document.querySelector<HTMLElement>('[data-testid="dock-search"]');

/**
 * Cmd/Ctrl+K: the job search in the 21st command palette. Same roles, same
 * selection (worldStore.openRole) and the old header search's own copy. Its
 * own trigger is hidden and out of the tab order: the way in is the dock's Search
 * button (utils/jobPalette) or Cmd/Ctrl+K, and the dock's Search button gets
 * focus back when it closes.
 * Cmd/Ctrl+S is untouched (the IU school filter, hooks/useSchoolShortcut).
 * Loaded on first use by JobPaletteLauncher, which mounts it open.
 */
export const JobCommandPalette: React.FC<{ onSelectRole: (role: RoleEntry) => void; defaultOpen?: boolean; openRequest?: number }> = ({ onSelectRole, defaultOpen = false, openRequest }) => {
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
            defaultOpen={defaultOpen}
            openRequest={openRequest}
            returnFocus={returnFocus}
            className={PALETTE_TRIGGER_CLASS}
        />
    );
};
