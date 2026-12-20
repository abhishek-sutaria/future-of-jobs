import React from 'react';
import { IconBook, IconAward, IconCheck } from '../ui/Icons';
import type { RoadmapResult } from '../../utils/analysis';
import { PHASE_COLORS } from '../../config/theme';
import { CourseLinkButton } from '../CourseLinkButton';
import { useKit } from '../kitChunk';

type Phase = RoadmapResult['phases'][number];

const PhaseItems: React.FC<{ items: string[] }> = ({ items }) => (
    <ul className="text-ink-secondary text-body-medium space-y-1.5 print:text-black">
        {items.map((item, i) => (
            <li key={i} className="flex items-start gap-2">
                <span className="text-ink-muted mt-1 shrink-0">&bull;</span>
                <span>{item}</span>
            </li>
        ))}
    </ul>
);

/** The phases as a list: the print copy, and the screen copy until the kit chunk loads. */
const PhaseList: React.FC<{ phases: Phase[]; className?: string }> = ({ phases, className = '' }) => (
    <div className={`space-y-4 ${className}`}>
        {phases.map((phase, idx) => (
            <div key={idx} data-print-card className={`border-l-2 ${PHASE_COLORS[idx] || 'border-glass-edge-strong'} pl-4`}>
                <h4 className="text-ink text-body-semibold mb-2 print:text-black">{phase.title}</h4>
                <PhaseItems items={phase.items} />
            </div>
        ))}
    </div>
);

/**
 * The phases on screen: beUI Timeline, one card per phase (its title and its
 * steps, the same text), named by the section's heading. Paper keeps the list.
 */
const PhaseTimeline: React.FC<{ phases: Phase[] }> = ({ phases }) => {
    const kit = useKit();
    if (!kit) return <PhaseList phases={phases} />;
    return (
        <>
            <div className="print:hidden" data-testid="roadmap-timeline">
                <kit.Timeline
                    aria-label="6-Month Learning Path"
                    events={phases.map((phase, idx) => ({ id: `phase-${idx}`, title: phase.title, body: <PhaseItems items={phase.items} /> }))}
                    itemWidth={320}
                    height={420}
                    years={false}
                />
            </div>
            <PhaseList phases={phases} className="hidden print:block" />
        </>
    );
};

/** Presentational only. Shared by RoadmapModal and the dashboard viewer. */
export const RoadmapReport: React.FC<{ result: RoadmapResult }> = ({ result }) => (
    <div className="space-y-6">
        {result.phases?.length > 0 && <PhaseTimeline phases={result.phases} />}

        {(result.resources?.length > 0 || (result.courses?.length ?? 0) > 0) && (
            <div data-print-card className="bg-surface-tint border border-glass-edge rounded-xl p-5">
                <h3 className="text-accent-ink text-caption-1-semibold uppercase tracking-wider mb-3 flex items-center gap-2 print:text-black">
                    <IconBook size={14} /> Recommended Resources
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(result.courses?.length ?? 0) > 0 && (
                        <div className="md:col-span-2">
                            <p className="text-ink-muted text-caption-1-medium mb-1 print:text-black">Courses & Certifications</p>
                            <ul className="space-y-2">
                                {result.courses!.map((course, j) => (
                                    <li key={j} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 print:text-black">
                                        <span className="text-ink-secondary text-body-medium flex items-start gap-1.5 min-w-0 print:text-black">
                                            <span className="text-accent-ink mt-1 shrink-0 text-xs">&rsaquo;</span>
                                            <span>
                                                {course.title}
                                                <span className="text-ink-muted"> · {course.provider}</span>
                                            </span>
                                        </span>
                                        <CourseLinkButton link={course.link} courseTitle={course.title} className="self-start sm:self-auto sm:shrink-0 ml-4 sm:ml-0" />
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {(result.resources ?? []).map((resource, i) => (
                        <div key={i}>
                            <p className="text-ink-muted text-caption-1-medium mb-1 print:text-black">{resource.category}</p>
                            <ul className="space-y-1">
                                {resource.items.map((item, j) => (
                                    <li key={j} className="text-ink-secondary text-body-medium flex items-start gap-1.5 print:text-black">
                                        <span className="text-accent-ink mt-1 shrink-0 text-xs">&rsaquo;</span>
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            </div>
        )}

        {result.successMetrics?.length > 0 && (
            <div data-print-card className="bg-exposure-mid/[0.03] border border-exposure-mid/15 rounded-xl p-5">
                <h3 className="text-exposure-mid text-caption-1-semibold uppercase tracking-wider mb-1 flex items-center gap-2 print:text-black">
                    <IconAward size={14} /> Success Milestones
                </h3>
                <p className="text-caption-2-regular text-ink-muted mb-3 print:text-black">Role-specific targets for this transition</p>
                <ul className="text-ink-secondary text-body-medium space-y-2 print:text-black">
                    {result.successMetrics.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                            <IconCheck size={14} className="text-exposure-mid mt-0.5 shrink-0" />
                            <span>{item}</span>
                        </li>
                    ))}
                </ul>
            </div>
        )}
    </div>
);
