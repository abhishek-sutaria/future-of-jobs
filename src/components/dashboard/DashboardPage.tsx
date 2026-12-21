import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useStore } from '../../store';
import { useUserStore } from '../../userStore';
import { Z } from '../../config/layers';
import { toast } from '../ui/Toast';
import { Section, Empty } from '../ui/EmptyState';
import { CloseButton } from '../ui/CloseButton';
import { StatTiles } from './StatTiles';
import { FilterBar } from './FilterBar';
import { ActivityTable } from './ActivityTable';
import { TrainingLog } from './TrainingLog';
import { SavedReports } from './SavedReports';
import { AccountSection } from './AccountSection';
import { Tab as KitTab, TabList, TabPanel, Tabs } from '../kit/Tabs';
import { useWorldStore } from '../../worldStore';
import { roleScaleFor } from '../../utils/allRoleScale';
import { blsSummaryJob, socOfBlsRoleId } from '../../utils/blsRoleJob';
import type { Job } from '../../types';
import { NotFoundStacked } from '../kit/NotFound';
import {
    buildJobIndex, enrichSavedRoles, enrichViewedRoles, filterRows, sortRows,
    computePortfolioStats, groupTrainingByRole,
    EMPTY_FILTERS, type DashboardFilters, type SortKey, type SortDirection,
} from '../../utils/dashboardSelectors';

type Tab = 'saved' | 'explored' | 'training' | 'reports' | 'account';

const TABS: { id: Tab; label: string }[] = [
    { id: 'saved', label: 'Saved Roles' },
    { id: 'explored', label: 'Explored' },
    { id: 'training', label: 'Training' },
    { id: 'reports', label: 'Reports' },
    { id: 'account', label: 'Account' },
];

interface SortState { key: SortKey; dir: SortDirection }
const DEFAULT_SORT: SortState = { key: 'date', dir: 'desc' };

export const DashboardPage: React.FC = () => {
    const jobs = useStore((s) => s.jobs);
    const setSelectedJob = useStore((s) => s.setSelectedJob);
    const navigate = useStore((s) => s.navigate);

    const activity = useUserStore((s) => s.activity);
    const isLoadingActivity = useUserStore((s) => s.isLoadingActivity);
    const authStatus = useUserStore((s) => s.authStatus);
    const toggleSavedRole = useUserStore((s) => s.toggleSavedRole);

    const [tab, setTab] = useState<Tab>('saved');
    const [savedFilters, setSavedFilters] = useState<DashboardFilters>(EMPTY_FILTERS);
    const [savedSort, setSavedSort] = useState<SortState>(DEFAULT_SORT);
    const [viewedFilters, setViewedFilters] = useState<DashboardFilters>(EMPTY_FILTERS);
    const [viewedSort, setViewedSort] = useState<SortState>({ key: 'views', dir: 'desc' });

    // Kelley roles from the store, plus any other scored occupation the user
    // saved, viewed or trained on ("soc:<SOC>" ids), from the bundled scores.
    const roleScale = roleScaleFor(jobs);
    const jobIndex = useMemo(() => {
        const ids = new Set([
            ...activity.savedRoles.map((r) => r.jobId),
            ...activity.recentViews.map((v) => v.jobId),
            ...activity.upskillCompletions.map((u) => u.jobId),
        ]);
        const extra: Job[] = [];
        for (const id of ids) {
            const soc = socOfBlsRoleId(id);
            const job = soc ? blsSummaryJob(soc, roleScale) : null;
            if (job) extra.push(job);
        }
        return buildJobIndex([...jobs, ...extra]);
    }, [jobs, activity.savedRoles, activity.recentViews, activity.upskillCompletions, roleScale]);
    // The one colour scale across every scored role (utils/roleScale), never a
    // filtered subset, so a role's colour never shifts as filters change.
    const riskScale = roleScale.risk;

    const stats = useMemo(
        () => computePortfolioStats(activity.savedRoles, activity.recentViews, activity.upskillCompletions, jobIndex),
        [activity.savedRoles, activity.recentViews, activity.upskillCompletions, jobIndex]
    );

    const savedRows = useMemo(() => enrichSavedRoles(activity.savedRoles, jobIndex, riskScale), [activity.savedRoles, jobIndex, riskScale]);
    const filteredSaved = useMemo(
        () => sortRows(filterRows(savedRows, savedFilters), savedSort.key, savedSort.dir),
        [savedRows, savedFilters, savedSort]
    );

    const viewedRows = useMemo(() => enrichViewedRoles(activity.recentViews, jobIndex, riskScale), [activity.recentViews, jobIndex, riskScale]);
    const filteredViewed = useMemo(
        () => sortRows(filterRows(viewedRows, viewedFilters), viewedSort.key, viewedSort.dir),
        [viewedRows, viewedFilters, viewedSort]
    );

    const trainingGroups = useMemo(() => groupTrainingByRole(activity.upskillCompletions, jobIndex), [activity.upskillCompletions, jobIndex]);

    // Callers (ActivityTable/TrainingLog/SavedReports) all call this as
    // onOpenJob(jobId, jobTitle) — TS structurally allows an implementation
    // with fewer parameters than the declared callback type, so the unused
    // title is simply dropped here rather than named-and-ignored.
    const handleOpenJob = useCallback((jobId: string) => {
        const job = jobIndex.get(jobId);
        if (!job) {
            toast.warning('That role is no longer in the dataset.');
            return;
        }
        const soc = socOfBlsRoleId(jobId);
        if (soc) useWorldStore.getState().openOccupation(soc);
        else setSelectedJob(job);
        navigate('map');
    }, [jobIndex, setSelectedJob, navigate]);

    const handleRemoveSaved = useCallback((jobId: string, jobTitle: string) => {
        void toggleSavedRole(jobId, jobTitle);
    }, [toggleSavedRole]);

    const close = useCallback(() => navigate('map'), [navigate]);

    // Escape closes the page like every other panel — unless one of the page's
    // own dialogs (e.g. a saved report) is open; that dialog handles Escape itself.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (document.querySelector('[aria-modal="true"]')) return;
            close();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [close]);

    return (
        <div className="absolute inset-0 bg-gray-900 flex flex-col pointer-events-auto pt-[var(--safe-top)] pb-[var(--safe-bottom)] pl-[var(--safe-left)] pr-[var(--safe-right)]" style={{ zIndex: Z.page }}>
            {/* Header */}
            <div className="flex-none flex items-center justify-between gap-3 pl-5 md:pl-8 pr-3 md:pr-6 py-3 border-b border-white/[0.06]">
                <h1 className="text-lg font-semibold text-white tracking-wide">Your Dashboard</h1>
                <CloseButton onClick={close} />
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar px-5 md:px-8 py-6">
                <div className="max-w-5xl mx-auto space-y-6">
                    {authStatus === 'disabled' ? (
                        // The kit's beUI Not Found block (revamp Step 5): same two lines, no action, as before.
                        <NotFoundStacked
                            className="py-10"
                            headingLevel={2}
                            title="Accounts aren’t set up for this build"
                            description="There’s nothing to show here yet — see README “Individual user activity” to enable saving."
                        />
                    ) : (
                        <>
                            <StatTiles stats={stats} riskScale={riskScale} />

                            {/* The sections in the kit Tabs (BoardUI, react-aria): same five, same order and labels. */}
                            <Tabs selectedKey={tab} onSelectionChange={(k) => setTab(k as Tab)} className="gap-6">
                            <TabList className="gap-1 overflow-x-auto border-white/[0.06]">
                                {TABS.map((t) => (
                                    <KitTab key={t.id} id={t.id} className="px-4 py-2.5 [&>span]:text-xs [&>span]:font-semibold [&>span]:uppercase [&>span]:tracking-wider" data-dashboard-tab={t.id}>
                                        {t.label}
                                    </KitTab>
                                ))}
                            </TabList>

                            {isLoadingActivity && <Empty>Loading your activity…</Empty>}

                            <TabPanel id="saved">
                            {!isLoadingActivity && tab === 'saved' && (
                                <Section title="Saved roles" count={activity.savedRoles.length}>
                                    {activity.savedRoles.length === 0 ? (
                                        <Empty>No saved roles yet — open a role and choose Save.</Empty>
                                    ) : (
                                        <>
                                            <FilterBar
                                                filters={savedFilters}
                                                onFiltersChange={setSavedFilters}
                                                sortKey={savedSort.key}
                                                sortDir={savedSort.dir}
                                                onSortChange={(key, dir) => setSavedSort({ key, dir })}
                                                visibleCount={filteredSaved.length}
                                                totalCount={savedRows.length}
                                            />
                                            <ActivityTable
                                                rows={filteredSaved}
                                                variant="saved"
                                                onOpenJob={handleOpenJob}
                                                onRemove={handleRemoveSaved}
                                                emptyMessage="No roles match these filters."
                                            />
                                        </>
                                    )}
                                </Section>
                            )}

                            </TabPanel>
                            <TabPanel id="explored">
                            {!isLoadingActivity && tab === 'explored' && (
                                <Section title="Recently viewed" count={activity.recentViews.length}>
                                    {activity.recentViews.length === 0 ? (
                                        <Empty>Roles you open will show up here.</Empty>
                                    ) : (
                                        <>
                                            <FilterBar
                                                filters={viewedFilters}
                                                onFiltersChange={setViewedFilters}
                                                sortKey={viewedSort.key}
                                                sortDir={viewedSort.dir}
                                                onSortChange={(key, dir) => setViewedSort({ key, dir })}
                                                extraSortOptions={[{ value: 'views', label: 'Times viewed' }]}
                                                visibleCount={filteredViewed.length}
                                                totalCount={viewedRows.length}
                                            />
                                            <ActivityTable
                                                rows={filteredViewed}
                                                variant="viewed"
                                                onOpenJob={handleOpenJob}
                                                emptyMessage="No roles match these filters."
                                            />
                                        </>
                                    )}
                                </Section>
                            )}

                            </TabPanel>
                            <TabPanel id="training">
                            {!isLoadingActivity && tab === 'training' && (
                                <Section title="Training completed" count={activity.upskillCompletions.length}>
                                    <TrainingLog groups={trainingGroups} onOpenJob={handleOpenJob} />
                                </Section>
                            )}

                            </TabPanel>
                            <TabPanel id="reports">
                            {!isLoadingActivity && tab === 'reports' && (
                                <Section title="Saved reports" count={activity.artifacts.length}>
                                    <SavedReports artifacts={activity.artifacts} onOpenJob={handleOpenJob} />
                                </Section>
                            )}

                            </TabPanel>
                            <TabPanel id="account">
                            {tab === 'account' && (
                                <Section title="Account">
                                    <AccountSection />
                                </Section>
                            )}
                            </TabPanel>
                            </Tabs>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
