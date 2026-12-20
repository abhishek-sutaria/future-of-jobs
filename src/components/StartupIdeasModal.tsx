import React, { useState } from 'react';
import { Modal } from './ui/Modal';
import { ResumePrivacyNote } from './ui/ResumePrivacyNote';
import {
    IconAlertTriangle,
    IconSparkles,
    IconTarget,
    IconTrendingUp,
    IconChevronDown,
    IconCheck,
    IconArrowRight,
    IconRocket,
} from './ui/Icons';
import { Skeleton } from './ui/Skeleton';
import { FileUpload } from './kit/FileUpload';
import { AgentThinking } from './kit/AgentThinking';
import { StatTile } from './kit/StatCards';
import { Reveal } from './panel/PanelKit';
import { ResumeBadges } from './ui/ResumeBadges';
import { useKit } from './kitChunk';
import { toast } from './ui/Toast';
import { useResumeInput } from '../hooks/useResumeInput';
import { getClaudeUserFriendlyMessage, type StartupIdeasResult, type StartupIdea } from '../utils/analysis';
import { useUserStore } from '../userStore';
import { resumeCacheKey, loadStartupIdeas, saveStartupIdeas } from '../lib/userData';

interface StartupIdeasModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const RECOMMENDATION_STYLES: Record<string, string> = {
    pursue: 'bg-exposure-low/10 text-exposure-low border-exposure-low/30',
    test: 'bg-exposure-mid/10 text-exposure-mid border-exposure-mid/30',
    avoid: 'bg-exposure-high/10 text-exposure-high border-exposure-high/30',
};

function recommendationClass(rec: string): string {
    return RECOMMENDATION_STYLES[rec.trim().toLowerCase()] || 'bg-surface-hover text-ink-secondary border-glass-edge';
}

const ScoreBar: React.FC<{ label: string; score: number; color: string }> = ({ label, score, color }) => (
    <div className="flex-1 min-w-[80px]">
        <div className="flex justify-between items-baseline mb-1">
            <span className="text-caption-2-regular text-ink-muted uppercase tracking-wider">{label}</span>
            <span className="text-caption-1-bold text-ink tabular-nums">{score}/10</span>
        </div>
        <div className="h-1.5 rounded-full bg-surface-active overflow-hidden">
            <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(10, score)) * 10}%` }} />
        </div>
    </div>
);

const Chips: React.FC<{ items: string[]; className: string }> = ({ items, className }) => (
    <div className="flex flex-wrap gap-1.5">
        {items.map((item, i) => (
            <span key={i} className={`inline-block px-2.5 py-1 rounded-md text-caption-1-medium border ${className}`}>
                {item}
            </span>
        ))}
    </div>
);

const DetailRow: React.FC<{ label: string; value?: string }> = ({ label, value }) =>
    value ? (
        <div>
            <p className="text-caption-2-regular text-ink-muted uppercase tracking-wider mb-0.5">{label}</p>
            <p className="text-body-medium text-ink-secondary leading-relaxed">{value}</p>
        </div>
    ) : null;

const IdeaCard: React.FC<{ idea: StartupIdea; rank: number }> = ({ idea, rank }) => {
    const [expanded, setExpanded] = useState(rank === 1);
    return (
        <StatTile className={`overflow-hidden ${expanded ? 'md:col-span-2' : ''}`}>
            <button
                onClick={() => setExpanded((v) => !v)}
                className="w-full flex items-start gap-3 p-4 text-left hover:bg-surface-hover transition-colors motion-reduce:transition-none"
                aria-expanded={expanded}
            >
                <span className="shrink-0 w-7 h-7 rounded-full bg-accent-soft border border-glass-edge-accent text-accent-ink text-caption-1-bold flex items-center justify-center mt-0.5">
                    {rank}
                </span>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-body-semibold text-ink">{idea.name}</h4>
                        <span className={`px-2 py-0.5 rounded text-caption-2-semibold uppercase tracking-wider border ${recommendationClass(idea.recommendation)}`}>
                            {idea.recommendation}
                        </span>
                    </div>
                    {idea.summary && <p className="text-caption-1-regular text-ink-muted mt-1 leading-relaxed">{idea.summary}</p>}
                    <div className="flex flex-wrap gap-3 mt-3">
                        <ScoreBar label="Fit" score={idea.resumeFitScore} color="bg-exposure-low" />
                        <ScoreBar label="Revenue" score={idea.revenuePotentialScore} color="bg-accent-ink" />
                        <ScoreBar label="Difficulty" score={idea.difficultyScore} color="bg-exposure-mid" />
                    </div>
                </div>
                <IconChevronDown
                    size={18}
                    className={`text-ink-muted shrink-0 mt-1 transition-transform motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`}
                />
            </button>

            {expanded && (
                <div className="px-4 pb-4 pt-1 space-y-4 border-t border-glass-edge animate-in fade-in duration-200 motion-reduce:animate-none">
                    <div className="grid md:grid-cols-2 gap-4 pt-3">
                        <DetailRow label="Customer" value={idea.customer} />
                        <DetailRow label="Painful problem" value={idea.problem} />
                        <DetailRow label="Why now" value={idea.whyNow} />
                        <DetailRow label="Why AI" value={idea.whyAI} />
                    </div>

                    <div className="p-3 rounded-lg bg-accent-soft/40 border border-glass-edge-accent">
                        <DetailRow label="Why you're a fit" value={idea.whyYou} />
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                        {idea.applicableSkills.length > 0 && (
                            <div>
                                <p className="text-caption-2-regular text-exposure-low uppercase tracking-wider mb-1.5">Skills that apply</p>
                                <Chips items={idea.applicableSkills} className="bg-exposure-low/[0.06] text-ink-secondary border-exposure-low/20" />
                            </div>
                        )}
                        {idea.skillsNeeded.length > 0 && (
                            <div>
                                <p className="text-caption-2-regular text-exposure-mid uppercase tracking-wider mb-1.5">Skills still needed</p>
                                <Chips items={idea.skillsNeeded} className="bg-exposure-mid/[0.06] text-ink-secondary border-exposure-mid/20" />
                            </div>
                        )}
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                        <DetailRow label="MVP plan" value={idea.mvpPlan} />
                        <DetailRow label="First paying customer" value={idea.firstCustomerPath} />
                        <DetailRow label="Pricing model" value={idea.pricingModel} />
                        <DetailRow label="Validate in 7-14 days" value={idea.validation} />
                        <DetailRow label="Path to $10k MRR" value={idea.pathTo10kMrr} />
                        <DetailRow label="Path to $1M+" value={idea.pathToScale} />
                    </div>

                    {idea.risks.length > 0 && (
                        <div>
                            <p className="text-caption-2-regular text-exposure-high uppercase tracking-wider mb-1.5">Main risks</p>
                            <ul className="space-y-1">
                                {idea.risks.map((risk, i) => (
                                    <li key={i} className="text-body-medium text-ink-secondary flex items-start gap-2">
                                        <span className="text-exposure-high mt-0.5 shrink-0 text-xs font-bold">!</span> {risk}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </StatTile>
    );
};

/**
 * The analyzing line that really changes as the first answer streams in
 * ("Drafted N of 5 ideas…", counted from the streamed text): beUI Streaming
 * Response once the kit chunk is in, the same line as plain text before.
 */
const StreamLine: React.FC<{ text: string }> = ({ text }) => {
    const kit = useKit();
    if (!kit) return <p className="text-ink-muted text-caption-1-regular">{text}</p>;
    return (
        <div data-testid="stream-line">
            <kit.StreamingResponse status="streaming" className="text-ink-muted text-caption-1-regular">
                {text}
            </kit.StreamingResponse>
        </div>
    );
};

export const StartupIdeasModal: React.FC<StartupIdeasModalProps> = ({ isOpen, onClose }) => {
    const { resumeText, setResumeText, handleFile, isParsing } = useResumeInput();
    const [result, setResult] = useState<StartupIdeasResult | null>(null);
    const [step, setStep] = useState<'input' | 'analyzing' | 'result' | 'error'>('input');
    const [errorMessage, setErrorMessage] = useState('');
    const [ideasDrafted, setIdeasDrafted] = useState(0);
    const [plansLoading, setPlansLoading] = useState(false);
    const [restoredFromSaved, setRestoredFromSaved] = useState(false);
    const [saved, setSaved] = useState(false);
    const [cacheKey, setCacheKey] = useState<string | null>(null);
    const authStatus = useUserStore((s) => s.authStatus);

    const handleGenerate = async () => {
        if (!resumeText.trim()) return;
        setStep('analyzing');
        setErrorMessage('');
        setIdeasDrafted(0);
        setPlansLoading(false);
        setRestoredFromSaved(false);
        setSaved(false);
        try {
            // Resume text is never stored — only a content hash, to look up a
            // previously SAVED (opt-in) dashboard for this exact input and skip
            // ~55s / two Claude calls. See src/lib/userData.ts.
            const key = await resumeCacheKey(resumeText);
            setCacheKey(key);
            const existing = authStatus !== 'disabled' ? await loadStartupIdeas(key) : null;
            if (existing) {
                setResult(existing);
                setStep('result');
                setRestoredFromSaved(true);
                setSaved(true);
                return;
            }

            const { generateStartupCore, generateStartupTopThree, mergeStartupResult } = await import('../utils/analysis');
            // Call 1: founder profile + 5 light ideas (name/summary/why/scores). Each
            // idea has one "recommendation" field, so counting them in the stream is a
            // cheap progress signal. Kept light so it stays well under Vercel's limit.
            const core = await generateStartupCore(resumeText, (text) => {
                const matches = text.match(/"recommendation"/g);
                setIdeasDrafted(Math.min(5, matches ? matches.length : 0));
            });
            // Render the ideas immediately, then fill in the deep detail + execution
            // plans for the top 3 from a second (shorter) call so neither request
            // nears the 60s function limit.
            setResult({ ...core, topThree: [] });
            setStep('result');
            toast.success('Startup ideas ready');

            setPlansLoading(true);
            try {
                const details = await generateStartupTopThree(resumeText, core.ideas.map((i) => i.name));
                setResult(mergeStartupResult(core, details));
            } catch (planErr) {
                // Ideas are already shown; the deep top-3 detail is a bonus, so don't fail hard.
                console.error('Top-3 detail failed (ideas still shown)', planErr);
            } finally {
                setPlansLoading(false);
            }
        } catch (error: unknown) {
            console.error('Startup idea generation failed', error);
            setErrorMessage(getClaudeUserFriendlyMessage(error));
            setStep('error');
            toast.error('Could not generate ideas');
        }
    };

    const handleSaveDashboard = async () => {
        if (!cacheKey || !result) return;
        const ok = await saveStartupIdeas(cacheKey, result);
        if (ok) {
            setSaved(true);
            toast.success('Dashboard saved to your activity');
        } else {
            toast.warning('Could not save the dashboard. Please try again.');
        }
    };

    const handleClose = () => {
        // resumeText lives only in this component's state (via useResumeInput)
        // and is discarded here — never written to localStorage or a backend.
        setResumeText('');
        setResult(null);
        setErrorMessage('');
        setIdeasDrafted(0);
        setPlansLoading(false);
        setRestoredFromSaved(false);
        setSaved(false);
        setCacheKey(null);
        setStep('input');
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Startup Ideas" size="lg" layer="overlay">
            {step === 'input' && (
                <div className="space-y-4">
                    <p className="text-ink-muted text-body-medium">
                        Upload your resume or paste your experience to get a <strong className="text-ink">personalized startup opportunity dashboard</strong> — tailored ideas, resume-fit scores, and a 90-day action plan, powered by AI.
                    </p>

                    <ResumePrivacyNote />

                    <FileUpload
                        onFile={(file) => void handleFile(file)}
                        busy={isParsing}
                        accept=".txt,.md,.json,.pdf"
                        ariaLabel="Upload resume file"
                        title="Upload your Resume"
                        busyTitle="Reading file…"
                        hint="Drag & drop or click to browse"
                        badges={<ResumeBadges />}
                    />
                    <div className="relative">
                        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-glass-edge"></div></div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-surface-panel px-3 text-ink-muted">Or paste text</span>
                        </div>
                    </div>

                    <textarea
                        className="dark-field w-full h-32 border border-glass-edge rounded-lg p-3 focus:border-accent-ink/40 focus:ring-1 focus:ring-accent-ink/20 outline-none transition-all motion-reduce:transition-none text-body-medium resize-none"
                        placeholder="Paste your CV, work history, or a summary of your skills and experience..."
                        value={resumeText}
                        onChange={(e) => setResumeText(e.target.value)}
                    />

                    <button
                        onClick={handleGenerate}
                        disabled={!resumeText.trim()}
                        className="w-full py-3 bg-accent hover:bg-accent-deep text-on-accent font-semibold rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none uppercase tracking-wider text-sm flex items-center justify-center gap-2"
                    >
                        <IconSparkles size={16} /> Generate Startup Ideas
                    </button>
                </div>
            )}

            {step === 'analyzing' && (
                <div className="flex flex-col items-center justify-center text-center space-y-6 py-12" aria-busy="true">
                    <div className="flex flex-col items-center gap-1">
                        <AgentThinking label="Building your startup dashboard" showTimer={false} tone="primary" />
                        {ideasDrafted > 0 ? (
                            <StreamLine text={`Drafted ${ideasDrafted} of 5 ideas…`} />
                        ) : (
                            <p className="text-ink-muted text-caption-1-regular">Analyzing your resume and market fit — this can take up to a minute.</p>
                        )}
                    </div>
                    <div className="w-full max-w-xs space-y-3">
                        <Skeleton className="h-3 w-full" />
                        <Skeleton className="h-3 w-4/5" />
                        <Skeleton className="h-3 w-3/5" />
                    </div>
                </div>
            )}

            {step === 'result' && result && (
                <Reveal className="space-y-6">
                    {restoredFromSaved && (
                        <p className="text-caption-1-regular text-accent-ink bg-accent-soft border border-glass-edge-accent rounded-lg px-3 py-2">
                            Restored from your saved dashboards for this exact resume — no new AI calls were made.
                        </p>
                    )}
                    {authStatus !== 'disabled' && !plansLoading && result.topThree.length > 0 && (
                        <button
                            onClick={() => void handleSaveDashboard()}
                            disabled={saved}
                            className="w-full py-2.5 border border-glass-edge-accent bg-accent-soft/40 hover:bg-accent-soft disabled:opacity-50 disabled:cursor-default rounded-lg text-xs font-semibold uppercase tracking-wider text-accent-ink transition-colors motion-reduce:transition-none"
                        >
                            {saved ? 'Saved to your activity' : 'Save this dashboard'}
                        </button>
                    )}
                    {/* Founder profile */}
                    <StatTile className="p-4">
                        <h3 className="text-caption-1-semibold text-accent-ink uppercase tracking-wider mb-2 flex items-center gap-2">
                            <IconTarget size={14} /> Founder Profile
                        </h3>
                        {result.founderProfile.summary && (
                            <p className="text-ink-secondary text-body-medium leading-relaxed mb-3">{result.founderProfile.summary}</p>
                        )}
                        <div className="grid md:grid-cols-2 gap-3">
                            {result.founderProfile.coreSkills.length > 0 && (
                                <div>
                                    <p className="text-caption-2-regular text-ink-muted uppercase tracking-wider mb-1.5">Core skills</p>
                                    <Chips items={result.founderProfile.coreSkills} className="bg-surface-hover text-ink-secondary border-glass-edge" />
                                </div>
                            )}
                            {result.founderProfile.unfairAdvantages.length > 0 && (
                                <div>
                                    <p className="text-caption-2-regular text-exposure-low uppercase tracking-wider mb-1.5">Unfair advantages</p>
                                    <Chips items={result.founderProfile.unfairAdvantages} className="bg-exposure-low/[0.06] text-ink-secondary border-exposure-low/20" />
                                </div>
                            )}
                            {result.founderProfile.domains.length > 0 && (
                                <div>
                                    <p className="text-caption-2-regular text-ink-muted uppercase tracking-wider mb-1.5">Domains</p>
                                    <Chips items={result.founderProfile.domains} className="bg-surface-hover text-ink-secondary border-glass-edge" />
                                </div>
                            )}
                            {result.founderProfile.gaps.length > 0 && (
                                <div>
                                    <p className="text-caption-2-regular text-exposure-mid uppercase tracking-wider mb-1.5">Gaps to watch</p>
                                    <Chips items={result.founderProfile.gaps} className="bg-exposure-mid/[0.06] text-ink-secondary border-exposure-mid/20" />
                                </div>
                            )}
                        </div>
                    </StatTile>

                    {/* Comparison table */}
                    {result.ideas.length > 1 && (
                        <div className="rounded-xl border border-glass-edge overflow-hidden">
                            <div className="px-4 py-2.5 bg-surface-tint border-b border-glass-edge">
                                <h3 className="text-caption-1-semibold text-ink-secondary uppercase tracking-wider">Idea Comparison</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="text-caption-2-regular text-ink-muted uppercase tracking-wider">
                                            <th className="text-left font-medium px-4 py-2">#</th>
                                            <th className="text-left font-medium px-4 py-2">Idea</th>
                                            <th className="text-center font-medium px-3 py-2">Fit</th>
                                            <th className="text-center font-medium px-3 py-2">Revenue</th>
                                            <th className="text-center font-medium px-3 py-2">Difficulty</th>
                                            <th className="text-center font-medium px-4 py-2">Call</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {result.ideas.map((idea, i) => (
                                            <tr key={i} className="border-t border-glass-edge">
                                                <td className="px-4 py-2.5 text-ink-muted tabular-nums">{i + 1}</td>
                                                <td className="px-4 py-2.5 text-ink-secondary font-medium">{idea.name}</td>
                                                <td className="px-3 py-2.5 text-center text-exposure-low tabular-nums">{idea.resumeFitScore}</td>
                                                <td className="px-3 py-2.5 text-center text-accent-ink tabular-nums">{idea.revenuePotentialScore}</td>
                                                <td className="px-3 py-2.5 text-center text-exposure-mid tabular-nums">{idea.difficultyScore}</td>
                                                <td className="px-4 py-2.5 text-center">
                                                    <span className={`px-2 py-0.5 rounded text-caption-2-semibold uppercase tracking-wider border ${recommendationClass(idea.recommendation)}`}>
                                                        {idea.recommendation}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Ranked ideas */}
                    <div className="space-y-3">
                        <h3 className="text-caption-1-semibold text-ink-secondary uppercase tracking-wider flex items-center gap-2">
                            <IconTrendingUp size={14} className="text-accent-ink" /> Ranked Startup Ideas
                        </h3>
                        <div className="grid md:grid-cols-2 gap-3 items-start">
                            {result.ideas.map((idea, i) => (
                                <IdeaCard key={i} idea={idea} rank={i + 1} />
                            ))}
                        </div>
                    </div>

                    {/* Execution plans still generating (second call) */}
                    {plansLoading && result.topThree.length === 0 && (
                        <StatTile className="p-4">
                            <AgentThinking label="Building the Top 3 execution plans…" showTimer={false} />
                        </StatTile>
                    )}

                    {/* Top 3 execution plans */}
                    {result.topThree.length > 0 && (
                        <div className="space-y-3">
                            <h3 className="text-caption-1-semibold text-ink-secondary uppercase tracking-wider flex items-center gap-2">
                                <IconRocket size={14} className="text-accent-ink" /> Top 3 · Execution Plans
                            </h3>
                            {result.topThree.map((plan, i) => (
                                <StatTile key={i} className="p-4 space-y-3">
                                    <h4 className="text-body-semibold text-ink">{plan.name}</h4>
                                    <div className="grid md:grid-cols-2 gap-3">
                                        <DetailRow label="48-hour validation" value={plan.validation48h} />
                                        <DetailRow label="7-day MVP" value={plan.mvp7day} />
                                        <DetailRow label="30-day launch" value={plan.launch30day} />
                                        <DetailRow label="90-day revenue" value={plan.revenue90day} />
                                    </div>
                                    {plan.techStack.length > 0 && (
                                        <div>
                                            <p className="text-caption-2-regular text-ink-muted uppercase tracking-wider mb-1.5">Recommended stack</p>
                                            <Chips items={plan.techStack} className="bg-surface-hover text-ink-secondary border-glass-edge" />
                                        </div>
                                    )}
                                    {plan.firstCustomers.length > 0 && (
                                        <div>
                                            <p className="text-caption-2-regular text-ink-muted uppercase tracking-wider mb-1.5">First customers to target</p>
                                            <ul className="space-y-1">
                                                {plan.firstCustomers.map((c, j) => (
                                                    <li key={j} className="text-body-medium text-ink-secondary flex items-start gap-2">
                                                        <IconArrowRight size={13} className="text-accent-ink mt-1 shrink-0" /> {c}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                    {plan.outreachScript && (
                                        <div>
                                            <p className="text-caption-2-regular text-ink-muted uppercase tracking-wider mb-1.5">Outreach script</p>
                                            <p className="text-body-medium text-ink-secondary leading-relaxed whitespace-pre-line bg-ground/40 border border-glass-edge rounded-lg p-3">{plan.outreachScript}</p>
                                        </div>
                                    )}
                                    <DetailRow label="Kill criteria" value={plan.killCriteria} />
                                </StatTile>
                            ))}
                        </div>
                    )}

                    {/* Start here */}
                    {result.startHere && (
                        <div className="p-5 bg-accent-soft/40 border border-glass-edge-accent rounded-xl">
                            <h3 className="text-accent-ink font-semibold uppercase tracking-wider text-xs mb-2 flex items-center gap-2">
                                <IconCheck size={14} /> Start Here
                            </h3>
                            <p className="text-ink-secondary text-body-medium leading-relaxed">{result.startHere}</p>
                        </div>
                    )}

                    <button
                        onClick={() => setStep('input')}
                        className="w-full py-3 border border-glass-edge hover:bg-surface-hover rounded-lg text-body-medium text-ink-muted transition-colors motion-reduce:transition-none"
                    >
                        New Analysis
                    </button>
                </Reveal>
            )}

            {step === 'error' && (
                <div className="flex flex-col items-center justify-center text-center space-y-4 py-8">
                    <IconAlertTriangle size={40} className="text-exposure-high" />
                    <h3 className="text-title-3-semibold text-ink">Could Not Generate Ideas</h3>
                    <p className="text-ink-muted text-body-medium max-w-xs">{errorMessage}</p>
                    {/quota|rate limit/i.test(errorMessage) && (
                        <div className="p-3 bg-surface-tint rounded-lg border border-exposure-mid/20 text-caption-1-regular text-exposure-mid text-left max-w-sm">
                            <strong>Tip:</strong> The shared AI quota may be exhausted. Wait a minute and retry. To use your own key for a full map re-score, open the AI Scores badge in the header.
                        </div>
                    )}
                    <button
                        onClick={() => setStep('input')}
                        className="mt-2 px-6 py-2.5 border border-glass-edge-strong hover:bg-surface-hover rounded-lg text-body-medium text-ink transition-colors motion-reduce:transition-none"
                    >
                        Retry
                    </button>
                </div>
            )}
        </Modal>
    );
};
