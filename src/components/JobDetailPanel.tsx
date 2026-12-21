import React from 'react';
import RoadmapModal from './Modals/RoadmapModal';
import { ScenarioModal } from './Modals/ScenarioModal';
import { UpskillModal } from './UpskillModal';
import type { UpskillMode } from '../utils/analysis';
import { generateJobScenario, analyzeJob, alignAnalysisToTasks, getClaudeUserFriendlyMessage, AiLimitError, type ScenarioResult, type JobAnalysis } from '../utils/analysis';
import { IconBrain, IconSparkles, IconAlertTriangle, IconShield, IconTarget, IconInfo, IconTrendingDown, IconCheck, IconBookmark, IconAward } from './ui/Icons';
import { UI, RESILIENCE_LABELS, RISK_THRESHOLDS } from '../config/constants';
import { RISK_BAND_COLORS } from '../config/theme';
import { partitionRoleTasks, isHybridTask, pickRoadmapPair, emptyColumnNote } from '../utils/taskPartition';
import { blsEpGrowthPathPoints } from '../utils/terrainMath';
import { jobSourceProvenanceChips, panelSourceList } from '../utils/provenance';
import { PanelScroll, PanelShell } from './panel/PanelShell';
import { CountText, Reveal, SourceBadges } from './panel/PanelKit';
import { StatTile } from './kit/StatCards';
import { AgentThinking } from './kit/AgentThinking';
import { ContextMeter } from './kit/ContextMeter';
import { RolePay } from './RolePay';
import { CloseButton } from './ui/CloseButton';
import { useUserStore } from '../userStore';
import { saveScenario } from '../lib/userData';
import { SharedAnswerNote } from './SharedAnswerNote';
import { OccupationAbout } from './OccupationPanel';
import { OpenCareerPathsButton } from './careerPaths/OpenCareerPathsButton';
import { ShowPathsOnMapButton } from './mapPaths/ShowPathsOnMapButton';
import { useStore } from '../store';
import { roleScaleFor } from '../utils/allRoleScale';
import { bandFor, rankScopeText, roundHuman } from '../utils/roleScale';
import { meanPercent, percentOf } from '../utils/scoreRounding';
import { isBlsRoleId, socOfBlsRoleId } from '../utils/blsRoleJob';
import { KELLEY_SOC_SCORES, blsScoreFor } from '../utils/blsScores';
import { MAP_TITLE_TO_SOC } from '../utils/onet';
import { CONTINENT_DISPLAY_NAMES } from '../config/continents';
import { continentOf, INDEX_OCCUPATION_BY_SOC, type OccupationEntry } from '../utils/occupationIndex';
import type { SharedAnswerMeta } from '../utils/claude';
import type { Job } from '../types';
import { windowOpen } from './ui/windowOpen';

/**
 * THE role panel, for every scored role: the 50 Kelley titles and every other
 * scored BLS occupation (as a Job from utils/blsRoleJob). Same tiles, same
 * Analyze / Strategic Insight, Roadmap, Scenario, Defend / Build and Save role
 * for all of them. Kelley-only facts (the Kelley label, "Shares BLS code
 * with…") show on Kelley roles only. Live Claude answers about a role are
 * saved server-side on first use and shared with every later visitor.
 */
interface JobDetailPanelProps {
    job: Job;
    /** The role's BLS occupation (pay for a non-Kelley role, and the About section), once its field is loaded. */
    occupation?: OccupationEntry | null;
    analysisResult: (JobAnalysis & { shared?: SharedAnswerMeta }) | null;
    analysisLoading: boolean;
    analysisError: string | null;
    missingApiKey: boolean;
    onClose: () => void;
    onSetAnalysisResult: (result: JobAnalysis | null) => void;
    onSetAnalysisLoading: (loading: boolean) => void;
    onShowMethodology: () => void;
}

/** A 0 to 1 cut-off as a percent with one decimal, so a tie at the cut-off reads as one: 0.84 → "84.0%". */
const cutPct = (v: number) => `${(roundHuman(v) * 100).toFixed(1)}%`;

const BAND_NAME = { safe: 'green', hybrid: 'amber', high: 'red' } as const;

const RESILIENCE_COLOR: Record<string, string> = {
    [RESILIENCE_LABELS.TOP]: 'text-exposure-low',
    [RESILIENCE_LABELS.MID]: 'text-accent-ink',
    [RESILIENCE_LABELS.BOTTOM]: 'text-exposure-mid',
};

export const JobDetailPanel: React.FC<JobDetailPanelProps> = ({
    job, occupation = null, analysisResult, analysisLoading, analysisError, missingApiKey,
    onClose, onSetAnalysisResult, onSetAnalysisLoading, onShowMethodology,
}) => {
    const isKelley = !isBlsRoleId(job.id);
    const soc = socOfBlsRoleId(job.id) ?? MAP_TITLE_TO_SOC[job.title] ?? null;
    const fieldName = soc ? CONTINENT_DISPLAY_NAMES[continentOf(soc)] : job.cluster;
    const kelleyTracks = isKelley && soc ? INDEX_OCCUPATION_BY_SOC.get(soc)?.kelleyTracks ?? [] : [];
    const jobs = useStore((s) => s.jobs);
    const scale = roleScaleFor(jobs);
    const [showScenarioModal, setShowScenarioModal] = React.useState(false);
    const [scenarioLoading, setScenarioLoading] = React.useState(false);
    const [scenarioResult, setScenarioResult] = React.useState<ScenarioResult | null>(null);
    const [scenarioError, setScenarioError] = React.useState<string | null>(null);
    const [scenarioShared, setScenarioShared] = React.useState<SharedAnswerMeta | undefined>(undefined);
    const [analyzeError, setAnalyzeError] = React.useState<string | null>(null);
    const [showRoadmapModal, setShowRoadmapModal] = React.useState(false);
    // Carries the mode and the task's real exposure, because both are sent to
    // the model as fact — see UpskillMode in utils/analysis.
    const [upskillTarget, setUpskillTarget] = React.useState<{ name: string; mode: UpskillMode; riskPercent: number } | null>(null);

    // Which of THIS job's tasks the signed-in user has already trained on —
    // drives the "Trained" badge vs the Defend/Build button below. Select the
    // raw array (stable reference unless it actually changes) and derive the
    // Set with useMemo — building a new Set directly inside the selector
    // returns a new object every call, which Zustand's default reference
    // check sees as "always changed" and sends React into an infinite render
    // loop (confirmed: crashed the panel via ErrorBoundary in testing).
    const upskillCompletions = useUserStore((s) => s.activity.upskillCompletions);
    const completedTaskNames = React.useMemo(
        () => new Set(upskillCompletions.filter((u) => u.jobId === job.id).map((u) => u.taskName)),
        [upskillCompletions, job.id]
    );

    const sourceChips = React.useMemo(() => jobSourceProvenanceChips(job), [job]);

    // Match every other modal in the app (ui/Modal, RescoreConfirmModal):
    // Escape closes it. Skipped while a nested modal (Scenario/Roadmap/Upskill)
    // is open so Escape closes that top layer first, not this panel out from
    // under it.
    const hasNestedModalOpen = showScenarioModal || showRoadmapModal || upskillTarget !== null;
    React.useEffect(() => {
        if (hasNestedModalOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !windowOpen()) onClose();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [hasNestedModalOpen, onClose]);

    // Tracks the currently displayed role so in-flight Analyze/Scenario replies
    // for a previous role cannot write onto the panel after a search-switch.
    const jobIdRef = React.useRef(job.id);
    React.useEffect(() => { jobIdRef.current = job.id; }, [job.id]);

    const handleAnalyze = async () => {
        const startedFor = job.id;
        const startedTitle = job.title;
        const startedTasks = job.tasks;
        const startedEmployment = job.employment;
        const startedGrowth = job.projectedGrowth;
        onSetAnalysisLoading(true);
        setAnalyzeError(null);
        try {
            const taskList = startedTasks.map(t => t.name);
            const res = await analyzeJob(startedFor, startedTitle, taskList, {
                employment: startedEmployment,
                projectedGrowth: startedGrowth,
            });
            if (jobIdRef.current !== startedFor) return;
            onSetAnalysisResult(res);
        } catch (e) {
            if (!(e instanceof AiLimitError)) console.error(e);
            if (jobIdRef.current !== startedFor) return;
            setAnalyzeError(getClaudeUserFriendlyMessage(e));
        } finally {
            if (jobIdRef.current === startedFor) onSetAnalysisLoading(false);
        }
    };

    const handleCrystalBall = async () => {
        const startedFor = job.id;
        const startedTitle = job.title;
        const startedRisk = job.automationCostIndex;
        const startedTasks = job.tasks;
        setShowScenarioModal(true);
        setScenarioError(null);
        setScenarioResult(null);
        setScenarioShared(undefined);

        // One shared scenario per role on the server: the first visitor's click
        // makes it, and every later open (anyone's) gets it with no Claude call.
        setScenarioLoading(true);
        try {
            const { result, shared } = await generateJobScenario(startedFor, startedTitle, startedRisk, startedTasks);
            if (jobIdRef.current !== startedFor) return;
            setScenarioResult(result);
            setScenarioShared(shared);
            // Also kept in the signed-in user's own saved reports (dashboard).
            void saveScenario(startedFor, startedTitle, result);
        } catch (err) {
            if (!(err instanceof AiLimitError)) console.error(err);
            if (jobIdRef.current !== startedFor) return;
            setScenarioError(getClaudeUserFriendlyMessage(err));
        } finally {
            if (jobIdRef.current === startedFor) setScenarioLoading(false);
        }
    };

    // Reset nested modal state when the selected role changes (same panel instance).
    React.useEffect(() => {
        setShowScenarioModal(false);
        setScenarioResult(null);
        setScenarioShared(undefined);
        setScenarioError(null);
        setScenarioLoading(false);
        setAnalyzeError(null);
        setShowRoadmapModal(false);
        setUpskillTarget(null);
    }, [job.id]);

    const isRoleSaved = useUserStore((state) => state.isRoleSaved(job.id));
    const toggleSavedRole = useUserStore((state) => state.toggleSavedRole);
    const authStatus = useUserStore((state) => state.authStatus);

    const riskValue = job.automationCostIndex;
    // The map's own band function and colours (utils/roleScale bandFor, thirds of
    // every scored occupation), so the gauge and the number always match the hill.
    const riskBandName = bandFor(riskValue, scale);
    const riskColor = RISK_BAND_COLORS[riskBandName];
    const riskTitle =
        `${percentOf(riskValue)}% AI Exposure is ${BAND_NAME[riskBandName]} on the map. Colours split all ${scale.count.toLocaleString('en-US')} scored occupations into thirds: ` +
        `green below ${percentOf(scale.risk.lower)}%, amber from ${percentOf(scale.risk.lower)}%, red from ${percentOf(scale.risk.upper)}%.`;

    const { riskTask, safeTask } = pickRoadmapPair(job.tasks);
    const canShowRoadmap = !!riskTask && !!safeTask;

    // The gauge is the mean of these same per-task scores, and every task shows
    // its score in one of the two columns (see utils/taskPartition).
    const { exposed, resistant } = React.useMemo(
        () => partitionRoleTasks(job.tasks, (t) => completedTaskNames.has(t.name)),
        [job.tasks, completedTaskNames],
    );
    const highRiskTasks = exposed.slice(0, UI.MAX_TASK_PREVIEW);
    const safeTasks = resistant.slice(0, UI.MAX_TASK_PREVIEW);

    // Claude contributes prose only; scores on every task stay the published ones.
    const reasoningByTask = React.useMemo(() => {
        const rows = alignAnalysisToTasks(job.tasks, analysisResult?.tasks ?? []);
        return new Map(rows.map((r) => [r.name, r.reasoning]));
    }, [job.tasks, analysisResult]);

    const humanAvg = job.tasks.reduce((sum, t) => sum + t.humanCriticalityScore, 0) / (job.tasks.length || 1);
    // Rounded from whole hundredths, halves up (utils/scoreRounding): 72.5% shows as 73%.
    const humanDisplay = meanPercent(job.tasks.map((t) => t.humanCriticalityScore));
    const resilienceTitle =
        `This role's average Human Criticality is ${cutPct(humanAvg)}. Human Resilience ranks it ${rankScopeText(scale)}: ` +
        `Future-Proof from ${cutPct(scale.humanP75)} (top quarter), High from ${cutPct(scale.humanP25)} (middle half), At Risk below ${cutPct(scale.humanP25)}. ` +
        `It is rated separately from AI Exposure, so a role can be Future-Proof and still red on the map.`;
    const insightError = analysisResult ? analyzeError : (analyzeError ?? analysisError);

    const renderTaskScores = (task: Job['tasks'][number], riskChipClass: string) => {
        const isHumanCritical = task.humanCriticalityScore > RISK_THRESHOLDS.HUMAN_CRITICAL_SCORE;
        return (
            <div className="flex items-center gap-1.5">
                <div className={`text-caption-2-semibold px-2 py-1 rounded border tabular-nums ${riskChipClass}`}>
                    {percentOf(task.aiCapabilityScore)}% AI EXPOSURE
                </div>
                <div
                    title="Need for human judgment on this task. Rated separately from the AI Exposure score."
                    className={`text-caption-2-semibold px-2 py-1 rounded border tabular-nums ${isHumanCritical ? 'text-exposure-low bg-exposure-low/10 border-exposure-low/20' : 'text-ink-muted bg-surface-hover border-glass-edge'}`}
                >
                    {percentOf(task.humanCriticalityScore)}% HUMAN
                </div>
            </div>
        );
    };

    const renderReasoning = (taskName: string) => {
        const reasoning = reasoningByTask.get(taskName);
        if (!reasoning) return null;
        return <Reveal key={reasoning}><p className="text-caption-1-regular text-ink-muted mt-1.5 pl-2 border-l-2 border-glass-edge italic leading-relaxed">{reasoning}</p></Reveal>;
    };

    const saveTitle = isRoleSaved ? 'Remove from saved roles' : 'Save this role to your activity';
    const actionButton = 'items-center gap-2 px-4 py-2.5 border border-glass-edge bg-surface-tint hover:bg-surface-hover text-ink-secondary hover:text-ink rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors motion-reduce:transition-none min-h-[44px]';
    const growthEnd = job.projectedGrowth;
    const growthColor = growthEnd < 0 ? 'var(--color-exposure-high)' : 'var(--color-exposure-low)';
    const growthLabel = `${growthEnd > 0 ? '+' : ''}${growthEnd}%`;
    const tileLabel = 'text-caption-2-semibold uppercase text-ink-muted tracking-wider';
    const tileNote = 'text-caption-2-regular text-ink-muted';

    return (
        <>
            <PanelShell
                onClose={onClose}
                label={job.title}
                nestedOpen={hasNestedModalOpen}
                padClass="[--pad:0.5rem] md:[--pad:2rem] [@media(max-height:480px)]:![--pad:0.5rem] safe-pad"
                panelClass="max-w-6xl max-h-[calc(92vh-var(--safe-top)-var(--safe-bottom))] [@media(max-height:480px)]:!max-h-[calc(100vh-var(--safe-top)-var(--safe-bottom)-1rem)]"
            >
                    {/* Header */}
                    <div className="flex-none px-4 py-3 md:px-6 md:py-4 border-b border-glass-edge flex justify-between items-start gap-4">
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                <span className="px-2 py-0.5 rounded text-caption-2-semibold uppercase tracking-wider bg-accent-soft text-accent-ink border border-glass-edge-accent">
                                    {fieldName}
                                </span>
                                {soc && <span className="text-caption-2-regular text-ink-muted font-mono">BLS {soc}</span>}
                                {/* Kelley-only fact, as a small label on those roles only. */}
                                {isKelley && (
                                    <span className="text-caption-2-medium text-exposure-mid bg-surface-hover border border-glass-edge px-1.5 py-0.5 rounded" data-testid="kelley-label">
                                        Kelley role{kelleyTracks.length === 1 ? ` · ${kelleyTracks[0]} track` : ''}
                                    </span>
                                )}
                            </div>
                            <h2 className="text-title-2-semibold md:text-title-1-semibold font-heading text-ink tracking-tight">{job.title}</h2>
                        </div>

                        <div className="flex items-center gap-2">
                            {authStatus !== 'disabled' && (
                                <button
                                    onClick={() => void toggleSavedRole(job.id, job.title)}
                                    title={saveTitle}
                                    aria-pressed={isRoleSaved}
                                    className={`hidden md:flex items-center justify-center w-11 h-11 rounded-lg transition-colors motion-reduce:transition-none ${
                                        isRoleSaved
                                            ? 'bg-accent-soft text-accent-ink hover:bg-surface-active'
                                            : 'bg-surface-hover text-ink-muted hover:bg-surface-active hover:text-ink'
                                    }`}
                                >
                                    <IconBookmark size={16} {...(isRoleSaved ? { fill: 'currentColor' } : {})} />
                                </button>
                            )}
                            {canShowRoadmap && (
                                <button
                                    onClick={() => setShowRoadmapModal(true)}
                                    title="Step-by-step plan to move from your most automatable task toward your most human-critical one"
                                    className={`hidden md:flex ${actionButton}`}
                                >
                                    <IconTarget size={14} className="text-accent-ink" /> Roadmap
                                </button>
                            )}
                            <button
                                onClick={handleCrystalBall}
                                className={`hidden md:flex ${actionButton}`}
                            >
                                <IconSparkles size={14} className="text-accent-ink" /> Scenario
                            </button>
                            <CloseButton onClick={onClose} label="Close panel" />
                        </div>
                    </div>

                    {/* Only the title row and its buttons stay pinned (the header above).
                        Pay, the data badges, the four stat tiles, the note and the
                        content all scroll together, so a short window (1280x680, a
                        phone on its side) keeps its height for the tasks. */}
                    <PanelScroll>
                    <div className="px-4 md:px-6 pt-3 pb-1">
                        {/* The two paths buttons lead the scrolling part, under the pinned title row. */}
                        {soc && (
                            <div className="flex flex-wrap items-center gap-2 mb-2.5">
                                <OpenCareerPathsButton soc={soc} roleKey={job.id} />
                                <ShowPathsOnMapButton soc={soc} roleKey={job.id} />
                            </div>
                        )}
                        <RolePay title={job.title} occupation={occupation} />
                        <SourceBadges chips={sourceChips} label="Data sources for this role" hint="Tap any badge for a simple explanation." />
                    </div>
                    {/* Metrics Row — four slim tiles (BoardUI Stat Cards' plain card): risk,
                        human criticality, BLS growth, resilience. Risk and human criticality
                        sit side by side so the "rated separately" note reads against both. */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3 px-4 md:px-6 py-3 border-b border-glass-edge">
                        {/* Risk Gauge */}
                        <StatTile className="px-3 py-2 flex items-center gap-3 relative group" title={riskTitle} data-testid="risk-tile" data-band={riskBandName}>
                            <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                                <svg className="w-full h-full -rotate-90" viewBox="0 0 96 96">
                                    <circle cx="48" cy="48" r="38" stroke="currentColor" strokeWidth="10" fill="transparent" className="text-surface-active" />
                                    <circle
                                        cx="48" cy="48" r="38" stroke={riskColor} strokeWidth="10" fill="transparent"
                                        strokeDasharray={2 * Math.PI * 38}
                                        strokeDashoffset={2 * Math.PI * 38 * (1 - riskValue)}
                                        strokeLinecap="round"
                                        className="transition-all duration-700 motion-reduce:transition-none"
                                        data-testid="risk-gauge"
                                    />
                                </svg>
                            </div>
                            <div className="min-w-0">
                                <div className="text-title-3-semibold tabular-nums leading-tight" style={{ color: riskColor }} data-testid="risk-value">
                                    <CountText to={percentOf(riskValue)} suffix="%" text={`${percentOf(riskValue)}%`} />
                                </div>
                                <div className="relative group/gauge flex items-center gap-1">
                                    <p className={tileLabel}>AI Exposure</p>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); onShowMethodology(); }}
                                        aria-label="View methodology"
                                        className="relative shrink-0 pointer-coarse:after:absolute pointer-coarse:after:-inset-[17px]"
                                    >
                                        <IconInfo size={10} className="text-ink-muted hover:text-accent-ink" />
                                    </button>
                                    <div className="absolute top-full left-0 mt-2 w-56 p-2 bg-surface-raised border border-glass-edge-strong rounded-lg text-caption-2-regular text-ink-secondary opacity-0 group-hover/gauge:opacity-100 pointer-events-none transition-opacity motion-reduce:transition-none z-10 leading-tight">
                                        The average of the AI Exposure scores shown on each of this role&rsquo;s tasks below. It is not a count of highly exposed tasks, so it can sit in the middle even when no single task is mostly automated. {riskTitle}
                                    </div>
                                </div>
                            </div>
                        </StatTile>

                        {/* Human Criticality — mean of the published per-task scores */}
                        <StatTile className="px-3 py-2 flex flex-col justify-center">
                            <div className="text-title-3-semibold tabular-nums leading-tight text-exposure-low" data-testid="human-value">
                                <CountText to={humanDisplay} suffix="%" text={`${humanDisplay}%`} />
                            </div>
                            <p className={tileLabel}>Human Criticality</p>
                            <p className={`${tileNote} leading-tight`}>Average need for human judgment</p>
                        </StatTile>

                        {/* BLS Growth Outlook — official EP % change + linear 2025–35 path (no AI forecast) */}
                        <StatTile
                            className="px-3 py-2 flex items-center gap-3"
                            aria-label={`Growth Outlook ${job.projectedGrowth > 0 ? '+' : ''}${job.projectedGrowth}%, BLS outlook 2025–35`}
                        >
                            <div className="min-w-0">
                                <div className="text-title-3-semibold tabular-nums leading-tight" style={{ color: growthColor }}>
                                    <CountText to={growthEnd} prefix={growthEnd > 0 ? '+' : ''} suffix="%" text={growthLabel} />
                                </div>
                                <p className={tileLabel}>Growth Outlook</p>
                                <p className={tileNote}>BLS outlook, 2025–35</p>
                            </div>
                            <GrowthSparkline pct={growthEnd} color={growthColor} />
                        </StatTile>

                        {/* Human Resilience */}
                        <StatTile className="px-3 py-2 flex flex-col justify-center">
                            {/* Published percentile label (store.ts applyPercentileLabels), the same
                                one the 3D view colours by. A live Analyze run no longer overrides it. */}
                            <div
                                title={resilienceTitle}
                                data-testid="resilience-label"
                                className={`text-title-3-semibold leading-tight cursor-help ${RESILIENCE_COLOR[job.humanResilienceLabel] ?? 'text-ink-muted'}`}
                            >
                                {job.humanResilienceLabel}
                            </div>
                            <p className={tileLabel}>Human Resilience</p>
                            <p className={tileNote} data-testid="rank-scope">Rank {rankScopeText(scale)}</p>
                        </StatTile>
                        <p className="col-span-2 md:col-span-4 text-caption-2-regular text-ink-muted leading-snug flex items-start gap-1.5">
                            <IconInfo size={12} className="text-accent-ink mt-0.5 shrink-0" />
                            <span>AI Exposure and Human Criticality are rated separately, on the role and on each task, so they are not meant to add up to 100%.</span>
                        </p>
                    </div>

                    {/* Main Content */}
                    <div className="px-4 py-4 md:px-6 space-y-4">
                        {(analysisLoading || insightError || analysisResult?.strategic_insight) && (
                            <div className="bg-accent-soft/40 border border-glass-edge-accent rounded-xl px-4 py-3" aria-live="polite">
                                <div className="flex items-center gap-2 mb-2">
                                    <IconBrain size={14} className="text-accent-ink" />
                                    <h3 className="text-accent-ink text-caption-1-semibold uppercase tracking-wider">Strategic Insight</h3>
                                    <span className="text-accent-ink text-caption-2-semibold uppercase tracking-wider bg-accent-soft px-1.5 py-0.5 rounded">Claude</span>
                                </div>
                                {analysisLoading ? (
                                    <AgentThinking label="Asking Claude about this role…" showTimer={false} />
                                ) : insightError ? (
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <p className="text-exposure-high text-body-medium leading-relaxed flex-1 min-w-0">{insightError}</p>
                                        <button
                                            onClick={handleAnalyze}
                                            className="px-3 py-2 min-h-[44px] bg-accent hover:bg-accent-deep text-on-accent rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors motion-reduce:transition-none shrink-0"
                                        >
                                            Try again
                                        </button>
                                    </div>
                                ) : (
                                    <Reveal key={analysisResult?.strategic_insight}>
                                        <p className="text-ink-secondary text-body-medium leading-relaxed italic">&ldquo;{analysisResult?.strategic_insight}&rdquo;</p>
                                        <p className="text-caption-2-regular text-ink-muted leading-relaxed mt-3">
                                            Claude writes this insight, the reasoning under each task, and the likely replacements and required traits. Every score on this page is the published figure, the same for every visitor.
                                        </p>
                                        <SharedAnswerNote shared={analysisResult?.shared} className="!mt-1" />
                                    </Reveal>
                                )}
                            </div>
                        )}

                        {/* Bencho Context Meter: the role's tasks split between the two
                            columns below, in their colours (the counts are the rows). */}
                        {(exposed.length > 0 || resistant.length > 0) && (
                            <ContextMeter
                                kinds={[
                                    { id: 'exposed', name: 'AI Exposure', k: exposed.length, color: 'var(--color-exposure-high)' },
                                    { id: 'resistant', name: 'Human Skills', k: resistant.length, color: 'var(--color-exposure-low)' },
                                ]}
                            />
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 [@media(max-height:480px)]:!grid-cols-1 gap-5">

                            {/* Automation Risk Card */}
                            <div className="rounded-xl p-4 border border-exposure-high/15 bg-exposure-high/[0.03]">
                                <h3 className="text-exposure-high font-semibold uppercase tracking-wider text-xs mb-2 flex items-center gap-2">
                                    <IconAlertTriangle size={14} /> AI Exposure
                                </h3>
                                {highRiskTasks.length > 0 && (
                                    <p className="text-caption-2-regular text-ink-muted leading-relaxed mb-4">
                                        Current GenAI can handle much of the following tasks (capability, not guaranteed
                                        adoption). Defending one means owning the judgment around it: reviewing the output
                                        and making the calls AI can&apos;t.
                                    </p>
                                )}
                                <div className="space-y-3">
                                    {highRiskTasks.map((task) => {
                                        const trained = completedTaskNames.has(task.name);
                                        return (
                                            <div key={task.name} className="bg-surface-tint border border-exposure-high/10 hover:border-exposure-high/25 p-3.5 rounded-lg flex max-md:flex-col justify-between items-start gap-3 max-md:gap-2 transition-colors motion-reduce:transition-none">
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-ink-secondary text-sm font-medium">{task.name}</div>
                                                    {renderReasoning(task.name)}
                                                </div>
                                                <div className="flex flex-col items-end gap-1.5 shrink-0 mt-0.5 max-md:mt-0 max-md:flex-row max-md:flex-wrap max-md:items-center">
                                                    {renderTaskScores(task, 'text-exposure-high bg-exposure-high/10 border-exposure-high/15')}
                                                    {isHybridTask(task) && (
                                                        <span
                                                            title="GenAI is capable of much of this task, but human judgment still decides the outcome. This is where defending it pays off most."
                                                            className="text-caption-2-semibold text-exposure-mid bg-exposure-mid/10 px-1.5 py-0.5 rounded border border-exposure-mid/20 uppercase tracking-wider cursor-help"
                                                        >
                                                            Hybrid
                                                        </span>
                                                    )}
                                                    {trained ? (
                                                        <span className="flex items-center gap-1 text-caption-2-semibold text-exposure-low uppercase tracking-wider">
                                                            <IconAward size={11} /> Trained
                                                        </span>
                                                    ) : (
                                                        <button
                                                            onClick={() => setUpskillTarget({ name: task.name, mode: 'defend', riskPercent: task.aiCapabilityScore * 100 })}
                                                            title="Move from performing this task to owning the judgment around it"
                                                            className="inline-flex items-center max-md:min-h-[44px] pointer-coarse:min-h-[44px] text-caption-2-semibold text-accent-ink hover:text-ink uppercase tracking-wider underline decoration-accent-ink/30 hover:decoration-ink underline-offset-2 transition-colors motion-reduce:transition-none"
                                                        >
                                                            Defend this task
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {highRiskTasks.length === 0 && (
                                        <EmptyState loading={analysisLoading} error={analysisError} missingKey={missingApiKey} type="risk" />
                                    )}
                                </div>
                                <div className="mt-5 pt-3 border-t border-glass-edge">
                                    <p className="text-caption-2-regular text-exposure-high/70 font-mono uppercase tracking-widest mb-2">Likely Replacements</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {(analysisResult?.likely_replacements || []).length > 0 ? (
                                            <Reveal key={(analysisResult?.likely_replacements ?? []).join('|')} className="contents">
                                                {analysisResult?.likely_replacements.map((skill, i) => (
                                                    <span key={i} className="px-2 py-0.5 bg-exposure-high/[0.06] border border-exposure-high/15 rounded text-caption-2-regular text-ink-secondary">{skill}</span>
                                                ))}
                                            </Reveal>
                                        ) : (
                                            <span className="text-ink-muted text-caption-2-regular italic">
                                                {analysisLoading ? 'Analysis running…' : 'Appears once the analysis loads'}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Human Skills Card */}
                            <div className="rounded-xl p-4 border border-exposure-low/15 bg-exposure-low/[0.03]">
                                <h3 className="text-exposure-low font-semibold uppercase tracking-wider text-xs mb-2 flex items-center gap-2">
                                    <IconShield size={14} /> Human Skills
                                </h3>
                                {safeTasks.length > 0 && (
                                    <p className="text-caption-2-regular text-ink-muted leading-relaxed mb-4">
                                        The following tasks are rated as resisting automation relative to others here. This is where deepening your skill compounds.
                                    </p>
                                )}
                                <div className="space-y-3">
                                    {safeTasks.map((task) => {
                                        const trained = completedTaskNames.has(task.name);
                                        return (
                                            <div key={task.name} className="bg-surface-tint border border-exposure-low/10 hover:border-exposure-low/25 p-3.5 rounded-lg flex max-md:flex-col justify-between items-start gap-3 max-md:gap-2 transition-colors motion-reduce:transition-none">
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-ink text-sm font-medium">{task.name}</div>
                                                    {renderReasoning(task.name)}
                                                </div>
                                                <div className="flex flex-col items-end gap-1.5 shrink-0 mt-1 max-md:mt-0 max-md:flex-row max-md:flex-wrap max-md:items-center">
                                                    {renderTaskScores(task, 'text-exposure-low bg-exposure-low/10 border-exposure-low/15')}
                                                    {trained ? (
                                                        <span className="flex items-center gap-1 text-caption-2-semibold text-exposure-low uppercase tracking-wider">
                                                            <IconAward size={11} /> Trained
                                                        </span>
                                                    ) : (
                                                        <button
                                                            onClick={() => setUpskillTarget({ name: task.name, mode: 'build', riskPercent: task.aiCapabilityScore * 100 })}
                                                            title="Deepen this into a durable advantage"
                                                            className="inline-flex items-center max-md:min-h-[44px] pointer-coarse:min-h-[44px] text-caption-2-semibold text-exposure-low hover:text-ink uppercase tracking-wider underline decoration-exposure-low/30 hover:decoration-ink underline-offset-2 transition-colors motion-reduce:transition-none"
                                                        >
                                                            Build on this
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {safeTasks.length === 0 && (
                                        <EmptyState loading={analysisLoading} error={analysisError} missingKey={missingApiKey} type="safe" hasHybrid={exposed.some(isHybridTask)} />
                                    )}
                                </div>
                                <div className="mt-5 pt-3 border-t border-glass-edge">
                                    <p className="text-caption-2-regular text-exposure-low/70 font-mono uppercase tracking-widest mb-2">Required Traits</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {(analysisResult?.human_centric_traits || []).length > 0 ? (
                                            <Reveal key={(analysisResult?.human_centric_traits ?? []).join('|')} className="contents">
                                                {analysisResult?.human_centric_traits.map((skill, i) => (
                                                    <span key={i} className="px-2 py-0.5 bg-exposure-low/[0.06] border border-exposure-low/15 rounded text-caption-2-regular text-ink-secondary">{skill}</span>
                                                ))}
                                            </Reveal>
                                        ) : (
                                            <span className="text-ink-muted text-caption-2-regular italic">
                                                {analysisLoading ? 'Analysis running…' : 'Appears once the analysis loads'}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Action Plan Bar */}
                        <div className="bg-surface-tint border border-glass-edge rounded-xl p-4">
                            <div className="flex flex-col md:flex-row items-center justify-between gap-5">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-accent-soft border border-glass-edge-accent flex items-center justify-center shrink-0">
                                        <IconTarget size={18} className="text-accent-ink" />
                                    </div>
                                    <div>
                                        <h3 className="text-ink text-body-semibold">Career Transition Strategy</h3>
                                        <p className="text-ink-muted text-caption-1-regular">Data-driven upskilling plan</p>
                                    </div>
                                </div>

                                <div className="flex-1 md:border-l border-glass-edge md:pl-5">
                                    {(() => {
                                        const riskItem = highRiskTasks[0];
                                        const safeItem = safeTasks[0];
                                        if (riskItem && safeItem) {
                                            return (
                                                <div className="space-y-2 text-body-medium text-ink-secondary">
                                                    <div className="flex items-start gap-2">
                                                        <IconTrendingDown size={14} className="text-exposure-high mt-0.5 shrink-0" />
                                                        <span>Shift <span className="text-exposure-high font-medium">{riskItem.name}</span> toward oversight rather than execution</span>
                                                    </div>
                                                    <div className="flex items-start gap-2">
                                                        <IconCheck size={14} className="text-exposure-low mt-0.5 shrink-0" />
                                                        <span>Develop expertise in <span className="text-exposure-low font-medium">{safeItem.name}</span></span>
                                                    </div>
                                                </div>
                                            );
                                        }
                                        return <p className="text-body-medium text-ink-muted">Focus on developing social intelligence and complex problem-solving skills.</p>;
                                    })()}
                                </div>
                            </div>
                        </div>

                        {occupation && (
                            <OccupationAbout
                                occupation={occupation}
                                roleTitle={job.title}
                                // The codes its published tasks came from (none for a Kelley title still on its first score).
                                scoredFrom={soc ? (isKelley ? KELLEY_SOC_SCORES.get(soc) : blsScoreFor(soc))?.onetCodes ?? [] : []}
                            />
                        )}
                    </div>
                    </PanelScroll>

                    {/* Mobile action row. Roadmap, Scenario and save live in the panel
                        header, which is `hidden md:flex`, so a phone needs its own copy. */}
                    <div className="flex-none md:hidden flex items-center gap-2 p-3 border-t border-glass-edge">
                        {canShowRoadmap && (
                            <button
                                onClick={() => setShowRoadmapModal(true)}
                                className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] border border-glass-edge bg-surface-tint active:bg-surface-hover text-ink-secondary rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors motion-reduce:transition-none"
                            >
                                <IconTarget size={14} className="text-accent-ink" /> Roadmap
                            </button>
                        )}
                        <button
                            onClick={handleCrystalBall}
                            className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] border border-glass-edge bg-surface-tint active:bg-surface-hover text-ink-secondary rounded-lg font-semibold text-xs uppercase tracking-wider transition-colors motion-reduce:transition-none"
                        >
                            <IconSparkles size={14} className="text-accent-ink" /> Scenario
                        </button>
                        {authStatus !== 'disabled' && (
                            <button
                                onClick={() => void toggleSavedRole(job.id, job.title)}
                                aria-pressed={isRoleSaved}
                                aria-label={saveTitle}
                                className={`flex items-center justify-center w-11 h-11 shrink-0 rounded-lg transition-colors motion-reduce:transition-none ${
                                    isRoleSaved
                                        ? 'bg-accent-soft text-accent-ink'
                                        : 'bg-surface-hover text-ink-muted'
                                }`}
                            >
                                <IconBookmark size={16} {...(isRoleSaved ? { fill: 'currentColor' } : {})} />
                            </button>
                        )}
                    </div>

                    {/* Footer */}
                    <div
                        className="flex-none p-3 [@media(max-height:480px)]:!pt-1.5 border-t border-glass-edge flex justify-end text-caption-2-regular text-ink-muted font-mono uppercase tracking-wider"
                        style={{ paddingBottom: 'max(0.75rem, calc(env(safe-area-inset-bottom) - var(--safe-bottom)))' }}
                    >
                        <span>Sources: {panelSourceList(job).join(', ')}</span>
                    </div>
            </PanelShell>

            {/* Sub-modals */}
            <ScenarioModal
                isOpen={showScenarioModal}
                isLoading={scenarioLoading}
                result={scenarioResult}
                errorMessage={scenarioError}
                shared={scenarioShared}
                onClose={() => setShowScenarioModal(false)}
            />
            {showRoadmapModal && riskTask && safeTask && (
                <RoadmapModal job={job} riskTask={riskTask} targetTask={safeTask} onClose={() => setShowRoadmapModal(false)} />
            )}
            {upskillTarget && (
                <UpskillModal
                    isOpen={true}
                    onClose={() => setUpskillTarget(null)}
                    jobId={job.id}
                    jobTitle={job.title}
                    taskName={upskillTarget.name}
                    mode={upskillTarget.mode}
                    aiRiskPercent={upskillTarget.riskPercent}
                />
            )}
        </>
    );
};

function EmptyState({ type, hasHybrid = false }: { loading?: boolean; error?: string | null; missingKey?: boolean; type: 'risk' | 'safe'; hasHybrid?: boolean }) {
    // Task columns come from published scores, not live Analyze — never flash
    // "Analyzing…" here (that implied the lists depend on the prose call), and
    // never show an Analyze error here either: the Strategic Insight box does.
    return (
        <div className="flex flex-col items-center justify-center py-6 text-center space-y-2 opacity-70">
            {type === 'risk' ? <IconShield size={20} className="text-exposure-low" /> : <IconAlertTriangle size={20} className="text-exposure-mid" />}
            <p className="text-ink-muted text-caption-1-regular max-w-[16rem] leading-relaxed">
                {emptyColumnNote(type === 'risk' ? 'exposed' : 'resistant', hasHybrid)}
            </p>
        </div>
    );
}

/** The Growth Outlook tile's straight-line BLS path, 2025 to 2035 (same points and scale as before). */
function GrowthSparkline({ pct, color }: { pct: number; color: string }) {
    const points = blsEpGrowthPathPoints(pct);
    const lo = Math.min(0, ...points);
    const span = Math.max(0, ...points) - lo || 1;
    const y = (v: number) => 22 - ((v - lo) / span) * 20;
    return (
        <svg width="56" height="24" className="overflow-visible shrink-0 ml-auto max-md:hidden" aria-hidden="true">
            <line x1="0" y1={y(0)} x2="56" y2={y(0)} stroke="var(--color-glass-edge)" strokeWidth="1" strokeDasharray="3 2" />
            <polyline
                fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                points={points.map((v, i) => `${i * (56 / (points.length - 1))},${y(v)}`).join(' ')}
            />
            <circle cx="56" cy={y(pct)} r="2.5" fill={color} />
        </svg>
    );
}
