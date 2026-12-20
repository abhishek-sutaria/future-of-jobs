import React, { useState } from 'react';
import { Modal } from './ui/Modal';
import { ResumePrivacyNote } from './ui/ResumePrivacyNote';
import { IconShield, IconAlertTriangle, IconCheck } from './ui/Icons';
import { FileUpload } from './kit/FileUpload';
import { AgentThinking } from './kit/AgentThinking';
import { Reveal } from './panel/PanelKit';
import { ResumeBadges } from './ui/ResumeBadges';
import { Skeleton } from './ui/Skeleton';
import { toast } from './ui/Toast';
import { useResumeInput } from '../hooks/useResumeInput';
import { getClaudeUserFriendlyMessage } from '../utils/analysis';
import { useUserStore } from '../userStore';
import { resumeCacheKey, loadSkillsAnalysis, saveSkillsAnalysis } from '../lib/userData';

interface SkillsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export const SkillsModal: React.FC<SkillsModalProps> = ({ isOpen, onClose }) => {
    const { resumeText: skillInput, setResumeText: setSkillInput, handleFile, isParsing } = useResumeInput();
    const [analysisResult, setAnalysisResult] = useState<import('../utils/analysis').ResumeAnalysisResult | null>(null);
    const [step, setStep] = useState<'input' | 'analyzing' | 'result' | 'error'>('input');
    const [errorMessage, setErrorMessage] = useState('');
    const [restoredFromSaved, setRestoredFromSaved] = useState(false);
    const [saved, setSaved] = useState(false);
    const [cacheKey, setCacheKey] = useState<string | null>(null);
    const authStatus = useUserStore((s) => s.authStatus);

    const handleAnalyze = async () => {
        if (!skillInput.trim()) return;
        setStep('analyzing');
        setErrorMessage('');
        setRestoredFromSaved(false);
        setSaved(false);

        try {
            // The resume text itself is never stored — only a content hash, used
            // to look up a previously SAVED (opt-in) report for this exact input
            // without re-billing a Claude call. See src/lib/userData.ts.
            const key = await resumeCacheKey(skillInput);
            setCacheKey(key);
            const existing = authStatus !== 'disabled' ? await loadSkillsAnalysis(key) : null;
            if (existing) {
                setAnalysisResult(existing);
                setStep('result');
                setRestoredFromSaved(true);
                setSaved(true);
                return;
            }

            const { analyzeResume } = await import('../utils/analysis');
            const result = await analyzeResume(skillInput);
            setAnalysisResult(result);
            setStep('result');
            toast.success('Analysis complete');
        } catch (error: unknown) {
            console.error('Analysis failed', error);
            setErrorMessage(getClaudeUserFriendlyMessage(error));
            setStep('error');
            toast.error('Analysis failed');
        }
    };

    const handleSaveReport = async () => {
        if (!cacheKey || !analysisResult) return;
        const ok = await saveSkillsAnalysis(cacheKey, analysisResult);
        if (ok) {
            setSaved(true);
            toast.success('Report saved to your activity');
        } else {
            toast.warning('Could not save the report. Please try again.');
        }
    };

    const handleClose = () => {
        // The resume text lives only in this component's state and is discarded
        // here — it is never written to localStorage or any backend.
        setSkillInput('');
        setAnalysisResult(null);
        setErrorMessage('');
        setStep('input');
        setRestoredFromSaved(false);
        setSaved(false);
        setCacheKey(null);
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Resume Health Check" size="md" layer="overlay">
            {step === 'input' && (
                <div className="space-y-4">
                    <p className="text-ink-muted text-body-medium">
                        Upload your resume or paste your skills to get a <strong className="text-ink">qualitative 5-year relevance check</strong> powered by AI.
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
                        placeholder="e.g., Python, Data Analysis, Project Management, Communication..."
                        value={skillInput}
                        onChange={(e) => setSkillInput(e.target.value)}
                    />

                    <button
                        onClick={handleAnalyze}
                        disabled={!skillInput.trim()}
                        className="w-full py-3 bg-accent hover:bg-accent-deep text-on-accent font-semibold rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none uppercase tracking-wider text-sm"
                    >
                        Analyze Relevance
                    </button>
                </div>
            )}

            {step === 'analyzing' && (
                <div className="flex flex-col items-center justify-center text-center space-y-6 py-12" aria-busy="true">
                    <div className="flex flex-col items-center gap-1">
                        <AgentThinking label="Analyzing Career Resilience" showTimer={false} tone="primary" />
                        <p className="text-ink-muted text-caption-1-regular">This usually takes a few seconds...</p>
                    </div>
                    <div className="w-full max-w-xs space-y-3">
                        <Skeleton className="h-3 w-full" />
                        <Skeleton className="h-3 w-4/5" />
                        <Skeleton className="h-3 w-3/5" />
                    </div>
                </div>
            )}

            {step === 'result' && analysisResult && (
                <Reveal className="space-y-5">
                    {restoredFromSaved && (
                        <p className="text-caption-1-regular text-accent-ink bg-accent-soft border border-glass-edge-accent rounded-lg px-3 py-2">
                            Restored from your saved reports for this exact resume — no new AI call was made.
                        </p>
                    )}
                    <div className="p-4 bg-surface-tint rounded-xl border border-glass-edge">
                        <h3 className="text-caption-1-semibold text-ink-muted uppercase tracking-wider mb-2">Executive Summary</h3>
                        <p className="text-ink-secondary text-body-medium leading-relaxed">{analysisResult.feedback}</p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                        <div className="p-4 bg-exposure-low/[0.04] border border-exposure-low/15 rounded-xl">
                            <h3 className="text-exposure-low font-semibold uppercase tracking-wider text-xs mb-3 flex items-center gap-2">
                                <IconShield size={14} /> Resilience Strengths
                            </h3>
                            <ul className="space-y-2">
                                {analysisResult.strengths?.map((item, i) => (
                                    <li key={i} className="text-body-medium text-ink-secondary flex items-start gap-2">
                                        <IconCheck size={14} className="text-exposure-low mt-0.5 shrink-0" /> {item}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="p-4 bg-exposure-high/[0.04] border border-exposure-high/15 rounded-xl">
                            <h3 className="text-exposure-high font-semibold uppercase tracking-wider text-xs mb-3 flex items-center gap-2">
                                <IconAlertTriangle size={14} /> Future Gaps (2030)
                            </h3>
                            <ul className="space-y-2">
                                {analysisResult.gaps?.map((item, i) => (
                                    <li key={i} className="text-body-medium text-ink-secondary flex items-start gap-2">
                                        <span className="text-exposure-high mt-0.5 shrink-0 text-xs font-bold">!</span> {item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    <div className="p-5 bg-accent-soft/40 border border-glass-edge-accent rounded-xl">
                        <h3 className="text-accent-ink font-semibold uppercase tracking-wider text-xs mb-2">5-Year Strategic Outlook</h3>
                        <p className="text-ink-secondary text-body-medium leading-relaxed">{analysisResult.plan}</p>
                    </div>

                    {authStatus !== 'disabled' && (
                        <button
                            onClick={() => void handleSaveReport()}
                            disabled={saved}
                            className="w-full py-2.5 border border-glass-edge-accent bg-accent-soft/40 hover:bg-accent-soft disabled:opacity-50 disabled:cursor-default rounded-lg text-xs font-semibold uppercase tracking-wider text-accent-ink transition-colors motion-reduce:transition-none"
                        >
                            {saved ? 'Saved to your activity' : 'Save this report'}
                        </button>
                    )}
                </Reveal>
            )}

            {step === 'error' && (
                <div className="flex flex-col items-center justify-center text-center space-y-4 py-8">
                    <IconAlertTriangle size={40} className="text-exposure-high" />
                    <h3 className="text-title-3-semibold text-ink">Analysis Failed</h3>
                    <p className="text-ink-muted text-body-medium max-w-xs">{errorMessage}</p>
                    {(errorMessage.includes('429') || /quota|rate limit/i.test(errorMessage)) && (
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
