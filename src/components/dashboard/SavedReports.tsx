import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Empty } from '../ui/EmptyState';
import { IconSparkles, IconTarget, IconRocket, IconShield } from '../ui/Icons';
import type { StoredArtifact, ArtifactKind } from '../../lib/userData';
import type { ResumeAnalysisResult, StartupIdeasResult, ScenarioResult, RoadmapResult } from '../../utils/analysis';
import { summarizeArtifacts } from '../../utils/dashboardSelectors';
import { reportToMarkdown, reportFilename } from '../../utils/reportExport';
import { ScenarioReport } from '../reports/ScenarioReport';
import { RoadmapReport } from '../reports/RoadmapReport';
import { SkillsReport } from '../reports/SkillsReport';
import { StartupIdeasReport } from '../reports/StartupIdeasReport';
import { DataTable } from '../kit/DataTable';

// Kind chips are one neutral style (Iteration 2, Step 4): green, amber and red mean AI Exposure
// levels everywhere else, so the icon alone tells the kinds apart.
const KIND_META: Record<ArtifactKind, { label: string; icon: React.ReactNode; color: string }> = {
    scenario: { label: 'Day in the Life', icon: <IconSparkles size={13} />, color: 'text-gray-300 border-white/[0.08] bg-white/[0.04]' },
    roadmap: { label: 'Career Roadmap', icon: <IconTarget size={13} />, color: 'text-gray-300 border-white/[0.08] bg-white/[0.04]' },
    startup_ideas: { label: 'Startup Ideas', icon: <IconRocket size={13} />, color: 'text-gray-300 border-white/[0.08] bg-white/[0.04]' },
    skills_analysis: { label: 'My Skills', icon: <IconShield size={13} />, color: 'text-gray-300 border-white/[0.08] bg-white/[0.04]' },
};

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Every kind renders here, in full. Previously scenario/roadmap navigated the
 * user out of the dashboard to the map, and startup_ideas rendered only each
 * idea's name and summary — so most of a saved report was unreachable from the
 * place it was saved. Ray asked whether these can be viewed, printed or
 * downloaded from the dashboard; this is the "viewed" half.
 */
const ReportDetail: React.FC<{ artifact: StoredArtifact }> = ({ artifact }) => {
    switch (artifact.kind) {
        case 'scenario':
            return <ScenarioReport result={artifact.payload as ScenarioResult} />;
        case 'roadmap':
            return <RoadmapReport result={artifact.payload as RoadmapResult} />;
        case 'skills_analysis':
            return <SkillsReport result={artifact.payload as ResumeAnalysisResult} />;
        case 'startup_ideas':
            return <StartupIdeasReport result={artifact.payload as StartupIdeasResult} />;
    }
};

function downloadMarkdown(artifact: StoredArtifact): void {
    const blob = new Blob([reportToMarkdown(artifact)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = reportFilename(artifact);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

interface SavedReportsProps {
    artifacts: StoredArtifact[];
    onOpenJob: (jobId: string, jobTitle: string) => void;
}

export const SavedReports: React.FC<SavedReportsProps> = ({ artifacts, onOpenJob }) => {
    const [viewing, setViewing] = useState<StoredArtifact | null>(null);
    const summaries = summarizeArtifacts(artifacts);

    if (artifacts.length === 0) {
        return (
            <Empty>
                Scenarios and roadmaps are saved automatically when you generate them. Startup Ideas
                and My Skills are saved only when you choose to.
            </Empty>
        );
    }

    return (
        <>
            {/* The kit Data Table (BoardUI): one row per report, newest first as stored; the same chip, date,
                title, preview and buttons as the cards it replaces. */}
            <DataTable
                aria-label="Saved reports"
                headerHidden
                size="sm"
                tableClassName="table-fixed"
                columns={[
                    {
                        id: 'report',
                        header: 'Report',
                        isRowHeader: true,
                        cell: (artifact) => {
                            const meta = KIND_META[artifact.kind];
                            const summary = summaries.find((s) => s.id === artifact.id);
                            const isRoleBased = artifact.kind === 'scenario' || artifact.kind === 'roadmap';
                            return (
                                <div className="py-1.5 whitespace-normal">
                                    <button onClick={() => setViewing(artifact)} className="text-left w-full">
                                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 mb-2 rounded text-xs font-semibold border ${meta.color}`}>
                                            {meta.icon} {meta.label}
                                        </span>
                                        {artifact.jobTitle && <span className="block text-white font-medium text-sm mb-1">{artifact.jobTitle}</span>}
                                        <span className="block text-gray-400 text-xs leading-relaxed line-clamp-3">{summary?.preview || 'Open to view full report.'}</span>
                                    </button>
                                    {isRoleBased && artifact.jobId && artifact.jobTitle && (
                                        <button
                                            onClick={() => onOpenJob(artifact.jobId!, artifact.jobTitle!)}
                                            className="mt-2 text-xs font-semibold text-gray-400 hover:text-gray-300 transition-colors motion-reduce:transition-none"
                                        >
                                            Open this role &rsaquo;
                                        </button>
                                    )}
                                </div>
                            );
                        },
                    },
                    {
                        id: 'date',
                        header: 'Saved',
                        className: 'w-[7.5rem] text-right !align-top',
                        cell: (artifact) => <span className="inline-block pt-2 text-xs text-gray-400 tabular-nums">{formatDate(artifact.updatedAt)}</span>,
                    },
                ]}
                rows={artifacts}
                rowKey={(a) => a.id}
                rowProps={(a) => ({ 'data-report-row': a.id })}
            />

            {viewing && (
                <Modal
                    isOpen={true}
                    onClose={() => setViewing(null)}
                    title={KIND_META[viewing.kind].label}
                    size="lg"
                    layer="top"
                    printable
                    footer={
                        <div className="flex items-center justify-between gap-4">
                            <p className="text-gray-400 text-xs">futureofjobs.vercel.app</p>
                            <div className="flex gap-2 print:hidden">
                                <button
                                    onClick={() => downloadMarkdown(viewing)}
                                    className="px-4 py-2 bg-white/[0.06] hover:bg-white/10 text-gray-300 text-sm font-semibold rounded-lg transition-colors"
                                >
                                    Download
                                </button>
                                <button
                                    onClick={() => window.print()}
                                    className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold rounded-lg transition-colors"
                                >
                                    Print / Save as PDF
                                </button>
                            </div>
                        </div>
                    }
                >
                    {/* Print-only header, so a printed page identifies itself. */}
                    <div className="hidden print:block mb-6 pb-4 border-b border-gray-300">
                        <h1 className="text-2xl font-bold text-gray-900">
                            {KIND_META[viewing.kind].label}{viewing.jobTitle ? `: ${viewing.jobTitle}` : ''}
                        </h1>
                        <p className="text-gray-400 text-sm mt-1">
                            Saved {formatDate(viewing.updatedAt)} &middot; futureofjobs.vercel.app
                        </p>
                    </div>
                    <ReportDetail artifact={viewing} />
                </Modal>
            )}
        </>
    );
};
