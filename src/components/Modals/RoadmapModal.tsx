import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { IconAlertTriangle, IconTarget, IconBook, IconArrowRight } from '../ui/Icons';
import { Skeleton, SkeletonText } from '../ui/Skeleton';
import type { Job } from '../../types';
import { getClaudeUserFriendlyMessage, AiLimitError, type RoadmapResult, type SharedAnswerMeta } from '../../utils/analysis';
import { UI } from '../../config/constants';
import { saveRoadmap } from '../../lib/userData';
import { SharedAnswerNote } from '../SharedAnswerNote';
import { RoadmapReport } from '../reports/RoadmapReport';
import { percentOf } from '../../utils/scoreRounding';
import { AgentThinking } from '../kit/AgentThinking';
import { Reveal } from '../panel/PanelKit';

interface RoadmapModalProps {
    job: Job;
    riskTask: { name: string; aiCapabilityScore: number };
    targetTask: { name: string; humanCriticalityScore: number };
    onClose: () => void;
}

export default function RoadmapModal({ job, riskTask, targetTask, onClose }: RoadmapModalProps) {
    const [isLoading, setIsLoading] = useState(true);
    const [roadmapData, setRoadmapData] = useState<RoadmapResult | null>(null);
    const [roadmapError, setRoadmapError] = useState<string | null>(null);
    const [shared, setShared] = useState<SharedAnswerMeta | undefined>(undefined);

    useEffect(() => {
        let mounted = true;
        const fetchRoadmap = async () => {
            setRoadmapError(null);
            setRoadmapData(null);
            setShared(undefined);
            setIsLoading(true);
            try {
                // The server keeps one shared roadmap per role and exact
                // (riskTask, targetTask) pair: the first visitor's click makes it,
                // and every later open, by anyone, gets it back with no Claude call.
                const { generateRoadmap } = await import('../../utils/analysis');
                const { result, shared: meta } = await generateRoadmap(job.id, job.title, riskTask.name, targetTask.name);
                if (mounted) { setRoadmapData(result); setShared(meta); }
                // Also kept in the signed-in user's own saved reports (dashboard).
                void saveRoadmap(job.id, job.title, riskTask.name, targetTask.name, result);
            } catch (err) {
                if (!(err instanceof AiLimitError)) console.error(err);
                if (mounted) setRoadmapError(getClaudeUserFriendlyMessage(err));
            } finally {
                if (mounted) setIsLoading(false);
            }
        };
        fetchRoadmap();
        return () => { mounted = false; };
    }, [job.id, job.title, riskTask.name, targetTask.name]);

    // PHASE_COLORS imported from config/theme

    return (
        <Modal isOpen={true} onClose={onClose} title="Defend & Build Roadmap" size="lg" layer="top">
            <p className="text-ink-muted text-body-medium mb-6">
                For: <span className="text-ink font-medium">{job.title}</span>
            </p>

            {/* Defend -> Build Flow */}
            <div className="flex flex-col md:flex-row gap-4 items-stretch mb-8">
                <div className="flex-1 bg-exposure-high/[0.04] border border-exposure-high/15 rounded-xl p-5">
                    <h3 className="text-exposure-high font-semibold text-xs uppercase tracking-wider mb-3 flex items-center gap-2">
                        <IconAlertTriangle size={14} /> Defend this task
                    </h3>
                    <p className="text-ink text-body-medium leading-relaxed mb-3">{riskTask.name}</p>
                    <p className="text-caption-2-regular text-ink-muted leading-relaxed mb-3">
                        Own the judgment and oversight around this highly AI-exposed work — do not abandon it.
                    </p>
                    <div className="flex justify-between items-end pt-3 border-t border-glass-edge">
                        <span className="text-caption-2-regular text-ink-muted uppercase">AI Exposure</span>
                        <span className="text-title-2-semibold text-exposure-high tabular-nums">{percentOf(riskTask.aiCapabilityScore)}%</span>
                    </div>
                </div>

                <div className="flex items-center justify-center text-ink-muted">
                    <IconArrowRight size={20} className="rotate-90 md:rotate-0" />
                </div>

                <div className="flex-1 bg-exposure-low/[0.04] border border-exposure-low/15 rounded-xl p-5">
                    <h3 className="text-exposure-low font-semibold text-xs uppercase tracking-wider mb-3 flex items-center gap-2">
                        <IconTarget size={14} /> Build on this task
                    </h3>
                    <p className="text-caption-2-regular text-ink-muted leading-relaxed mb-3">
                        Deepen the human-critical work that resists automation.
                    </p>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                        {targetTask.name.split(' ').length > UI.LONG_TEXT_WORD_THRESHOLD ? (
                            <p className="text-ink text-body-medium leading-relaxed">{targetTask.name}</p>
                        ) : (
                            targetTask.name.split(/,| and /).map((chunk, i) => (
                                <span key={i} className="inline-block px-2.5 py-1 bg-exposure-low/10 text-ink-secondary rounded-md text-caption-1-medium border border-exposure-low/20">
                                    {chunk.trim()}
                                </span>
                            ))
                        )}
                    </div>
                    <div className="flex justify-between items-end pt-3 border-t border-glass-edge">
                        <span className="text-caption-2-regular text-ink-muted uppercase">Human Criticality</span>
                        <span className="text-title-2-semibold text-exposure-low tabular-nums">{percentOf(targetTask.humanCriticalityScore)}%</span>
                    </div>
                </div>
            </div>

            {/* Learning Path */}
            <div className="mb-8">
                <h3 className="text-ink text-body-semibold mb-4 flex items-center gap-2">
                    <IconBook size={16} className="text-accent-ink" /> 6-Month Learning Path
                </h3>

                {/* The answer is read out once it is in (polite; busy while it is written). */}
                <div aria-live="polite" aria-busy={isLoading}>
                    {isLoading ? (
                        <div className="space-y-4 py-4" aria-busy="true">
                            <div className="flex justify-center mb-4">
                                <AgentThinking label="Generating personalized curriculum..." showTimer={false} />
                            </div>
                            {[1, 2, 3].map(i => (
                                <div key={i} className="space-y-2">
                                    <Skeleton className="h-5 w-40" />
                                    <SkeletonText lines={3} />
                                </div>
                            ))}
                        </div>
                    ) : roadmapError ? (
                        <div className="py-6 px-2 text-center rounded-xl bg-exposure-high/[0.04] border border-exposure-high/15">
                            <p className="text-exposure-high text-sm leading-relaxed">{roadmapError}</p>
                        </div>
                    ) : roadmapData ? (
                        <Reveal>
                            <RoadmapReport result={roadmapData} />
                            <SharedAnswerNote shared={shared} />
                        </Reveal>
                    ) : (
                        <div className="flex flex-col items-center py-8 text-center bg-exposure-high/[0.04] border border-exposure-high/15 rounded-xl">
                            <IconAlertTriangle size={28} className="text-exposure-high mb-2" />
                            <h4 className="text-exposure-high font-semibold text-sm mb-1">Service Unavailable</h4>
                            <p className="text-ink-muted text-caption-1-regular max-w-sm">Could not generate a roadmap. Check your Claude setup or try again.</p>
                        </div>
                    )}
                </div>
            </div>

        </Modal>
    );
}
