import { useState } from 'react';
import { useStore } from '../store';
import { useFilterRoles } from '../hooks/useFilterRoles';
import { ROLE_LIST_DOT_COLOR } from '../config/theme';
import { SearchField } from './kit/SearchField';
import { Checkbox } from './kit/Checkbox';

/**
 * Desktop sidebar body: search/actions/count + a flex-1 scrolling list.
 * Mobile Filter roles sheet uses RoleFilterSheet, which keeps the chrome
 * outside Modal's scroller so selected rows cannot bleed over search.
 */
export default function RoleSelectorBody() {
    const jobs = useFilterRoles();
    const selectedRoleIds = useStore((state) => state.selectedRoleIds);
    const toggleRoleOnMap = useStore((state) => state.toggleRoleOnMap);
    const selectAllRoles = useStore((state) => state.selectAllRoles);
    const clearAllRoles = useStore((state) => state.clearAllRoles);

    const [searchQuery, setSearchQuery] = useState('');

    const filteredJobs = jobs.filter(job =>
        job.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <>
            <RoleFilterChrome
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedCount={selectedRoleIds.size}
                totalCount={jobs.length}
                onSelectAll={() => selectAllRoles(jobs.map((j) => j.id))}
                onClearAll={clearAllRoles}
            />

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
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
        </>
    );
}

export function RoleFilterChrome({
    searchQuery,
    onSearchChange,
    selectedCount,
    totalCount,
    onSelectAll,
    onClearAll,
}: {
    searchQuery: string;
    onSearchChange: (q: string) => void;
    selectedCount: number;
    totalCount: number;
    onSelectAll: () => void;
    onClearAll: () => void;
}) {
    return (
        <>
            <div className="p-4 border-b border-gray-700/50">
                {/* BoardUI Search Field (kit): the same filter, placeholder and name as the plain input it replaces. */}
                <SearchField
                    placeholder="Search roles..."
                    aria-label="Search roles"
                    value={searchQuery}
                    onChange={onSearchChange}
                    shape="rounded"
                />
            </div>

            <div className="p-4 border-b border-gray-700/50 flex gap-2">
                <button
                    onClick={onSelectAll}
                    className="glass-control flex-1 inline-flex items-center justify-center px-3"
                >
                    Select all
                </button>
                <button
                    onClick={onClearAll}
                    className="glass-control flex-1 inline-flex items-center justify-center px-3"
                >
                    Clear all
                </button>
            </div>

            {/* Selected Count. Zero selected does not mean nothing is shown —
                MapView.tsx renders every role when the set is empty — so the
                zero-state copy says that explicitly rather than reading like
                the map is blank. */}
            <div className="px-4 py-2 bg-gray-800/50">
                <p className="text-gray-400 text-xs">
                    {selectedCount === 0 ? (
                        <>Showing <span className="text-blue-400 font-bold">all {totalCount}</span> roles</>
                    ) : (
                        <><span className="text-blue-400 font-bold">{selectedCount}</span> of {totalCount} roles selected</>
                    )}
                </p>
            </div>
        </>
    );
}

/**
 * A search that matches no role says so, in the words the app's other job searches use
 * (JobCommandPalette, Landing). The status region is always in the list, empty, so a screen
 * reader hears the line when it appears; last, and giving back the 8px the row above it then leaves, it moves nothing.
 */
export function RoleFilterEmpty({ show }: { show: boolean }) {
    return (
        <div role="status" className="not-first:-mt-2 text-center text-sm text-ink-muted">
            {show && <p className="py-4">No jobs found</p>}
        </div>
    );
}

export function RoleFilterRow({
    title,
    selected,
    color,
    onToggle,
}: {
    title: string;
    selected: boolean;
    color: string;
    onToggle: () => void;
}) {
    // BoardUI Checkbox (kit): the whole row is its label, as the row button was.
    return (
        <Checkbox
            isSelected={selected}
            onChange={onToggle}
            data-role-filter-row=""
            className={`
                w-full flex text-left
                p-3 rounded-lg border transition-all motion-reduce:transition-none
                ${selected
                    ? 'bg-blue-500/10 border-blue-500/50 shadow-lg shadow-blue-500/20'
                    : 'bg-gray-800/50 border-gray-700/30 hover:border-gray-600'
                }
            `}
        >
            <span className="flex items-center gap-3 min-w-0">
                <span
                    aria-hidden="true"
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: color }}
                />
                <span className={`text-sm font-medium ${selected ? 'text-white' : 'text-gray-300'}`}>
                    {title}
                </span>
            </span>
        </Checkbox>
    );
}
