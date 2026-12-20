import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { useScoredRolesInScope } from '../hooks/useScoredRoles';
import { socOfBlsRoleId } from '../utils/blsRoleJob';
import type { Job } from '../types';
import { useIsCompact } from '../hooks/useIsMobile';
import { RISK_THRESHOLDS, MAP_SIDEBAR } from '../config/constants';
import { RISK_BAND_COLORS } from '../config/theme';
import { IconLayers } from './ui/Icons';
import {
    averageRiskPct,
    findContrastPair,
    orderRolesByRisk,
    publishedRisk,
    totalWorkers,
} from '../utils/taskSplitMath';
import { percentOf } from '../utils/scoreRounding';
import { WORKERS_NOTE } from '../utils/roleFormat';
import { ContextMeter } from './kit/ContextMeter';
import { DataTable, type DataTableColumn } from './kit/DataTable';
import { RankBar, RankBarsMotion, useRankBarsEntered } from './kit/RankBars';

/**
 * Task split view — the third view alongside the 3D terrain and the 2D map.
 *
 * The terrain answers "how exposed is this role"; this answers "which parts of
 * the role". Every role is a bundle of its O*NET tasks, and each task carries
 * its own published AI rating, so the same numbers that drive the terrain also
 * draw these bars — nothing here is a separate dataset.
 *
 * Colour follows the app's existing meaning rather than inventing a second
 * language: red is the automation side (RISK_BAND_COLORS.high), green is the
 * side that still needs a person (RISK_BAND_COLORS.safe).
 */

const AI = RISK_BAND_COLORS.high;
const HUMAN = RISK_BAND_COLORS.safe;

export const TaskSplitView: React.FC = () => {
    // Every scored role on stage (field, family or whole map), Kelley or not.
    const { roles, loading, scopeLabel } = useScoredRolesInScope();
    const selectedRoleIds = useStore((s) => s.selectedRoleIds);
    const setSelectedJob = useStore((s) => s.setSelectedJob);
    const openOccupation = useWorldStore((s) => s.openOccupation);
    // Phone chrome (a narrow or a short screen) has no sidebar to clear.
    const isMobile = useIsCompact();
    // A Kelley role opens through the store, any other role through its SOC;
    // both reach the same role panel.
    const openRole = (job: Job) => {
        const soc = socOfBlsRoleId(job.id);
        if (soc) openOccupation(soc);
        else setSelectedJob(job);
    };

    // The app header is a transparent overlay, so a scroll container running the
    // full height sends rows sliding under the AI Scores badge and the
    // unemployment pill. Start the scroll area below the header instead, measured
    // rather than hard-coded: the header wraps to different heights by width.
    const [topInset, setTopInset] = useState(150);
    useEffect(() => {
        const measure = () => {
            const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
            setTopInset(Math.max(64, Math.round(header) + 14));
        };
        measure();
        const settle = setTimeout(measure, 400);
        window.addEventListener('resize', measure);
        window.addEventListener('orientationchange', measure);
        return () => {
            clearTimeout(settle);
            window.removeEventListener('resize', measure);
            window.removeEventListener('orientationchange', measure);
        };
    }, []);

    // Same filter contract as MapView and the terrain: an empty set means "all".
    const scored = useMemo(() => {
        const inView = roles.filter((j) => selectedRoleIds.has(j.id));
        // A selection made for other roles (e.g. on the state map) does not empty this view.
        return selectedRoleIds.size === 0 || inView.length === 0 ? roles : inView;
    }, [roles, selectedRoleIds]);

    const ordered = useMemo(() => orderRolesByRisk(scored), [scored]);

    const totals = useMemo(() => ({ workers: totalWorkers(scored), aiPct: averageRiskPct(scored) }), [scored]);

    const contrast = useMemo(() => findContrastPair(scored), [scored]);

    const pct = (n: number) => Math.round(n);

    return (
        // Opaque ground, the same way MapView paints its own: without it the 3D
        // terrain and its labels show straight through the text.
        <div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(circle at 50% 0%, #111b2b 0%, #0a0e17 70%)' }}
        >
          <div
            className="absolute inset-x-0 bottom-0 overflow-y-auto custom-scrollbar"
            style={{
                top: topInset,
                paddingLeft: isMobile ? undefined : MAP_SIDEBAR.CLEARANCE_PX,
                // Keeps the rows clear of the floating Sources pill, which sits
                // bottom-right in this view and would otherwise cover a role name.
                paddingRight: isMobile ? undefined : 230,
            }}
          >
            <div className="mx-auto w-full max-w-4xl px-5 md:px-8 pt-1 pb-28">

                <div className="flex flex-wrap items-center gap-2.5 mb-2">
                    <IconLayers size={16} className="text-cyan-400" />
                    <p className="text-[11px] uppercase tracking-widest text-cyan-400/90 font-semibold">
                        Task view
                    </p>
                </div>
                <h2 className="text-2xl md:text-3xl font-semibold text-white tracking-tight">
                    Inside each job
                </h2>
                <p className="text-sm text-gray-400 mt-2" data-testid="task-view-scope">
                    Every scored role in {scopeLabel}, ordered by GenAI capability today — not guaranteed adoption.
                    {loading && <span className="text-gray-400"> Loading more roles…</span>}
                </p>

                <div className="mt-5 bg-gray-900/60 backdrop-blur-xl border border-cyan-400/25 rounded-2xl p-5 md:p-6 shadow-lg shadow-cyan-500/5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-[11px] uppercase tracking-widest text-gray-400 font-semibold">
                            Average of the {scored.length} role{scored.length === 1 ? '' : 's'} below &middot;{' '}
                            <span title={WORKERS_NOTE} data-testid="task-view-workers">{totals.workers.toLocaleString('en-US')} workers</span>
                        </p>
                    </div>

                    {/* Bencho Context Meter: the same split as the bar it replaces (AI-capable
                        share vs the rest), its chips the same two labels as the old legend. */}
                    <ContextMeter
                        className="mt-4"
                        kinds={[
                            { id: 'ai', name: 'AI-capable', k: totals.aiPct, color: AI },
                            { id: 'human', name: 'Needs a person', k: 100 - totals.aiPct, color: HUMAN },
                        ]}
                    />
                    <div className="flex justify-between mt-3">
                        <div>
                            <div className="text-2xl font-bold tabular-nums" style={{ color: AI }}>{pct(totals.aiPct)}%</div>
                            <div className="text-[11px] text-gray-400">AI-capable share</div>
                        </div>
                        <div className="text-right">
                            <div className="text-2xl font-bold tabular-nums" style={{ color: HUMAN }}>{pct(100 - totals.aiPct)}%</div>
                            <div className="text-[11px] text-gray-400">still needs a person</div>
                        </div>
                    </div>
                </div>

                <div className="mt-8">
                    <div className="flex items-baseline justify-between gap-3">
                        <h3 className="text-sm font-semibold text-white uppercase tracking-wider">Role by role</h3>
                        <p className="text-[11px] uppercase tracking-widest text-gray-400 text-right leading-tight">
                            AI-capable
                        </p>
                    </div>

                    <RoleTable roles={ordered} onOpen={openRole} />
                </div>

                {contrast && (
                    <div className="mt-10">
                        <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
                            Same score, different jobs
                        </h3>
                        <p className="text-sm text-gray-400 leading-relaxed mt-2 max-w-2xl">
                            Both {percentOf(publishedRisk(contrast[0]))}% overall — the tasks underneath are not.
                        </p>
                        <div className="grid md:grid-cols-2 gap-5 mt-5">
                            {contrast.map((job) => (
                                <div key={job.id} className="bg-white/[0.03] border border-white/[0.07] rounded-xl p-4">
                                    <button
                                        type="button"
                                        onClick={() => openRole(job)}
                                        className="text-left w-full flex items-center [@media(pointer:coarse)]:min-h-[44px]"
                                    >
                                        <p className="text-white font-semibold text-sm hover:text-cyan-300 transition-colors">
                                            {job.title}
                                        </p>
                                    </button>
                                    <p className="text-[11px] text-gray-400 mb-3 tabular-nums">
                                        {(job.epEmployment2025 ?? 0).toLocaleString('en-US')} workers &middot; tasks spanning{' '}
                                        {percentOf(Math.min(...job.tasks.map((t) => t.aiCapabilityScore)))}% to{' '}
                                        {percentOf(Math.max(...job.tasks.map((t) => t.aiCapabilityScore)))}%
                                    </p>
                                    <ul className="space-y-2.5">
                                        {[...job.tasks]
                                            .sort((a, b) => a.aiCapabilityScore - b.aiCapabilityScore)
                                            .map((task) => (
                                                <li key={task.name}>
                                                    <div className="flex items-baseline gap-2">
                                                        <span
                                                            className="text-[11px] font-mono tabular-nums shrink-0 w-9"
                                                            style={{ color: task.aiCapabilityScore >= RISK_THRESHOLDS.AUTOMATABLE_AI_SCORE ? AI : HUMAN }}
                                                        >
                                                            {percentOf(task.aiCapabilityScore)}%
                                                        </span>
                                                        <span className="text-[11.5px] text-gray-400 leading-snug">{task.name}</span>
                                                    </div>
                                                    <div className="h-1 rounded-full mt-1.5 ml-11" style={{
                                                        width: `${percentOf(task.aiCapabilityScore)}%`,
                                                        background: task.aiCapabilityScore >= RISK_THRESHOLDS.AUTOMATABLE_AI_SCORE ? AI : HUMAN,
                                                    }} />
                                                </li>
                                            ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <p className="mt-10 text-[11px] text-gray-400 leading-relaxed max-w-2xl">
                    Same published scores as the map and role pages — O*NET tasks, BLS employment, Claude ratings.
                </p>
            </div>
          </div>
        </div>
    );
};

/** One row of the role table: the same three values as before (title, split bar, AI-capable %). */
type RoleRow = { job: Job; aiPct: number; exposed: number };

/**
 * Role by role: BoardUI Data Table rows in the order given (orderRolesByRisk),
 * each with a Rank Bars bar: the AI-capable share in red over a green track, the
 * same split the two-piece bar drew. A row opens the role, as its button did.
 */
const RoleTable: React.FC<{ roles: Job[]; onOpen: (job: Job) => void }> = ({ roles, onOpen }) => {
    const ref = useRef<HTMLDivElement>(null);
    const entered = useRankBarsEntered(ref);
    const rows = useMemo<RoleRow[]>(
        () => roles.map((job) => ({
            job,
            aiPct: percentOf(publishedRisk(job)),
            exposed: job.tasks.filter((t) => t.aiCapabilityScore >= RISK_THRESHOLDS.AUTOMATABLE_AI_SCORE).length,
        })),
        [roles],
    );
    const index = useMemo(() => new Map(rows.map((r, i) => [r.job.id, i])), [rows]);
    const columns: DataTableColumn<RoleRow>[] = [
        {
            id: 'role',
            header: 'Role',
            isRowHeader: true,
            className: 'w-[48%] md:w-[200px]',
            // Two lines on a phone (the old list gave the title the full row there), one line from md as before.
            cell: (r) => <span className="text-[13px] leading-4 text-gray-200 line-clamp-2 break-words md:line-clamp-1">{r.job.title}</span>,
        },
        {
            id: 'split',
            header: 'AI-capable vs needs a person',
            cell: (r) => <RankBar value={r.aiPct} max={100} index={index.get(r.job.id) ?? 0} color={AI} trackColor={HUMAN} className="h-3.5 rounded overflow-hidden" />,
        },
        {
            id: 'ai',
            header: 'AI-capable',
            className: 'w-[64px] text-right',
            cell: (r) => (
                <span
                    className="vrb-val block text-[11px] text-right tabular-nums"
                    title={`${r.exposed} of ${r.job.tasks.length} tasks are rated at or above ${RISK_THRESHOLDS.AUTOMATABLE_AI_SCORE * 100}%`}
                    style={{ color: AI, '--i': Math.min(index.get(r.job.id) ?? 0, 20) } as React.CSSProperties}
                >
                    {r.aiPct}%
                </span>
            ),
        },
    ];
    return (
        <div ref={ref} className={`mt-3 ${entered ? 'vrb-in' : ''}`} data-testid="task-role-table">
            <DataTable
                aria-label="Role by role"
                size="sm"
                headerHidden
                columns={columns}
                rows={rows}
                rowKey={(r) => r.job.id}
                onRowAction={(r) => onOpen(r.job)}
                rowProps={(r) => ({
                    'data-role-row': r.job.id,
                    title: `${r.job.title}: ${(r.job.epEmployment2025 ?? 0).toLocaleString('en-US')} workers in 2025. Open the role.`,
                })}
                rowClassName="[&>td]:h-11"
                tableClassName="table-fixed"
                emptyState={<span className="text-sm text-gray-400 italic">No roles match the current filter.</span>}
            />
            <RankBarsMotion />
        </div>
    );
};
