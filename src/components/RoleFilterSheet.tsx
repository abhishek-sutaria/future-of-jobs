import React, { useState } from 'react';
import { Modal } from './ui/Modal';
import { RoleFilterChrome, RoleFilterEmpty, RoleFilterRow } from './RoleSelectorBody';
import { useStore } from '../store';
import { useFilterRoles } from '../hooks/useFilterRoles';
import { ROLE_LIST_DOT_COLOR } from '../config/theme';
import { useKit, usePrefetchKit } from './kitChunk';

interface RoleFilterSheetProps {
    isOpen: boolean;
    onClose: () => void;
}

/**
 * Mobile-only stand-in for the desktop RoleSelector sidebar (a fixed 320px
 * overlay that covers 82% of a phone screen and traps the user — see
 * RoleFilterButton and UI.tsx for how this is mounted).
 *
 * Search / Select All / count sit outside the scroller (Modal's `chrome` slot,
 * or above the Drawer's list). Only the role rows scroll. The old
 * sticky-inside-scroller approach let a selected row (blue border + glow)
 * paint over the search field when the list was scrolled — the "bleeding" on
 * phones.
 *
 * Revamp Step 4: the sheet is coss's Drawer (kit, from the lazy kit chunk),
 * swiped down or closed with its button, Escape or a tap outside. Until the
 * chunk has loaded (and in tests, which never prefetch) it is the Modal sheet
 * it always was, with the same title, controls and rows.
 */
export const RoleFilterSheet: React.FC<RoleFilterSheetProps> = ({ isOpen, onClose }) => {
    usePrefetchKit();
    const kit = useKit();
    const jobs = useFilterRoles();
    const selectedRoleIds = useStore((state) => state.selectedRoleIds);
    const toggleRoleOnMap = useStore((state) => state.toggleRoleOnMap);
    const selectAllRoles = useStore((state) => state.selectAllRoles);
    const clearAllRoles = useStore((state) => state.clearAllRoles);
    const [searchQuery, setSearchQuery] = useState('');

    const filteredJobs = jobs.filter(job =>
        job.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const chrome = (
        <RoleFilterChrome
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCount={selectedRoleIds.size}
            totalCount={jobs.length}
            onSelectAll={() => selectAllRoles(jobs.map((j) => j.id))}
            onClearAll={clearAllRoles}
        />
    );
    const rows = (
        <div className="p-4 space-y-2">
            {filteredJobs.map((job) => (
                <RoleFilterRow
                    key={job.id}
                    title={job.title}
                    selected={selectedRoleIds.has(job.id)}
                    color={ROLE_LIST_DOT_COLOR}
                    onToggle={() => toggleRoleOnMap(job.id)}
                />
            ))}
            <RoleFilterEmpty show={searchQuery !== '' && filteredJobs.length === 0} />
        </div>
    );

    if (kit) {
        const { Drawer, DrawerPopup, DrawerTitle } = kit;
        return (
            <Drawer open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
                <DrawerPopup
                    showBar
                    showCloseButton
                    data-testid="role-filter-drawer"
                    className="h-[calc(88dvh-var(--safe-top))] bg-ground bg-[linear-gradient(var(--color-surface-panel),var(--color-surface-panel))] border-glass-edge-strong"
                >
                    <div className="flex-none px-4 pt-2 pb-1 pr-14">
                        <DrawerTitle className="text-lg font-semibold text-white tracking-wide">Filter roles</DrawerTitle>
                    </div>
                    <div className="flex-none">{chrome}</div>
                    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar">{rows}</div>
                </DrawerPopup>
            </Drawer>
        );
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Filter roles"
            size="sm"
            layer="overlay"
            chrome={chrome}
        >
            {rows}
        </Modal>
    );
};
