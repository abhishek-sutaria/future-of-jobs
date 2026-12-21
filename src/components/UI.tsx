import React, { Suspense, useState } from 'react';
import { useStore } from '../store';
import { IntroModal } from './IntroModal';
import { InstallTip } from './InstallTip';
import { SkillsModal } from './SkillsModal';
import { useUserStore } from '../userStore';
import { StartupIdeasModal } from './StartupIdeasModal';
import { MethodologyModal } from './MethodologyModal';
import { HealthCheckModal } from './Modals/HealthCheckModal';
import { BLS_API, MAP_SIDEBAR } from '../config/constants';
import RoleSelector from './RoleSelector';
import { RoleFilterButton } from './RoleFilterButton';
import { RoleFilterSheet } from './RoleFilterSheet';
import { useIsCompact } from '../hooks/useIsMobile';
import { analyzeJob, getClaudeUserFriendlyMessage, AiLimitError, type JobAnalysis, type SharedAnswerMeta } from '../utils/analysis';
import { useFieldOccupation, useOccupationRole } from '../hooks/useOccupationRole';
import { MAP_TITLE_TO_SOC } from '../utils/onet';
import { Legend } from './Legend';
import { Header } from './Header';
import { JobPaletteLauncher } from './JobPaletteLauncher';
import { YearSlider } from './YearSlider';
import { JobDetailPanel } from './JobDetailPanel';
import { OccupationPanel } from './OccupationPanel';
import { WorldBar } from './WorldBar';
import { PathsCardHost } from './mapPaths/PathsHosts';
import { useWorldStore } from '../worldStore';
import { ErrorBoundary } from './ErrorBoundary';
import { toast } from './ui/Toast';
import { IconInfo } from './ui/Icons';
import { Z } from '../config/layers';

// Loaded on first open. Its Career Paths card quotes the paths card's button,
// which must stay out of the main bundle (audit T72).
const GuidedTour = React.lazy(() => import('./GuidedTour').then((m) => ({ default: m.GuidedTour })));

/** True from the first time the tour starts. */
function useTourStarted(active: boolean): boolean {
    const [started, setStarted] = useState(active);
    if (active && !started) setStarted(true);
    return started;
}
const StudentGuideModal = React.lazy(() => import('./Modals/StudentGuideModal').then((m) => ({ default: m.StudentGuideModal })));

interface UIProps {
    /** True while /dashboard is showing. The map/3D chrome stays mounted
     * (unmounting would drop economyData, autoAnalyzedJobIdsRef, and
     * re-trigger the BLS fetch on return) but must become inert: invisible to
     * screen readers and unreachable by click/tab, since a full-page view is
     * covering it visually. */
    dashboardOpen: boolean;
    /** True while the landing (components/landing) is the first screen: the chrome waits, inert and hidden, then fades in. */
    landingOpen?: boolean;
}

export const UI: React.FC<UIProps> = ({ dashboardOpen, landingOpen = false }) => {
    const selectedJob = useStore((state) => state.selectedJob);
    const setSelectedJob = useStore((state) => state.setSelectedJob);
    const mapView = useStore((state) => state.mapView);
    const selectedOccupationSoc = useWorldStore((state) => state.selectedOccupationSoc);
    const closeOccupation = useWorldStore((state) => state.closeOccupation);
    const openRole = useWorldStore((state) => state.openRole);
    // A scored BLS occupation opens the same role panel as a Kelley role, as a
    // Job built from its published data (hooks/useOccupationRole). An unscored
    // one keeps the numbers-only OccupationPanel and never reaches Claude.
    const { occupation: openOccupation, job: occupationJob } = useOccupationRole(selectedJob ? null : selectedOccupationSoc);
    const kelleyOccupation = useFieldOccupation(selectedJob ? MAP_TITLE_TO_SOC[selectedJob.title] ?? null : null);
    const activeJob = selectedJob ?? occupationJob;

    const [showSkillsModal, setShowSkillsModal] = useState(false);
    const [showStartupIdeasModal, setShowStartupIdeasModal] = useState(false);
    const [showMethodologyModal, setShowMethodologyModal] = useState(false);
    const [showStudentGuide, setShowStudentGuide] = useState(false);
    const [showHealthCheck, setShowHealthCheck] = useState(false);
    // IntroModal no longer opens on its own (the landing is the first screen); Help reopens it.
    const [showIntro, setShowIntro] = useState(false);
    const [tourActive, setTourActive] = useState(false);
    // Mounted from the first start on, so a later start finds it loaded.
    const tourStarted = useTourStarted(tourActive);
    const [roleFilterOpen, setRoleFilterOpen] = useState(false);
    // Phone chrome: a narrow or a short screen (a phone on its side).
    const isMobile = useIsCompact();

    // Rotating back to mobile with the sheet open should not leave it primed
    // to silently reopen if the user rotates away and back; rotating INTO
    // mobile mid-session and out again should not carry stale open state
    // either, since the desktop sidebar takes over immediately in that case.
    React.useEffect(() => {
        setRoleFilterOpen(false);
    }, [isMobile]);

    // The tour's spotlight targets data-tour selectors on chrome that is
    // covered (and inert) while the dashboard is open — its getBoundingClientRect
    // math would highlight nothing. inert alone only blocks interaction/a11y,
    // not this component's own effects, so it must be stopped explicitly.
    React.useEffect(() => {
        if (dashboardOpen) setTourActive(false);
    }, [dashboardOpen]);

    const [economyData, setEconomyData] = useState<{ value: string, period: string, color: string } | null>(null);
    const [loadingEconomy, setLoadingEconomy] = useState(true);

    const [analysisLoading, setAnalysisLoading] = useState(false);
    type Analysis = JobAnalysis & { shared?: SharedAnswerMeta };
    const [analysisResult, setAnalysisResult] = useState<Analysis | null>(null);
    const [analysisError, setAnalysisError] = useState<string | null>(null);
    const missingApiKey = false;

    // Session cache of successful auto-analyze prose. Mark ids only after
    // success so a failed/in-flight call can retry, and restore on revisit
    // instead of clearing to blank.
    const analysisCacheRef = React.useRef<Map<string, Analysis>>(new Map());
    const analyzeGenerationRef = React.useRef(0);

    // Record the view as user activity. Kept in its own effect rather than
    // folded into auto-analysis below, which short-circuits for already-analyzed
    // jobs and would therefore miss most repeat visits.
    React.useEffect(() => {
        if (!activeJob) return;
        void useUserStore.getState().recordJobView(activeJob.id, activeJob.title);
    }, [activeJob?.id]);

    // Auto-analyze the open role: any scored role, Kelley or not. Generation id
    // + stale checks prevent a slow response for role A from writing onto role
    // B. The answer is saved server-side on first use and shared, so later
    // visitors get it back with no Claude call. An occupation without
    // published scores never gets here (activeJob stays null for it).
    React.useEffect(() => {
        if (!activeJob) return;
        const jobId = activeJob.id;
        const { title, tasks, employment, projectedGrowth } = activeJob;
        const currentRoleId = () =>
            useStore.getState().selectedJob?.id
            ?? (useWorldStore.getState().selectedOccupationSoc ? `soc:${useWorldStore.getState().selectedOccupationSoc}` : null);

        const cached = analysisCacheRef.current.get(jobId);
        if (cached) {
            setAnalysisResult(cached);
            setAnalysisError(null);
            setAnalysisLoading(false);
            return;
        }

        setAnalysisResult(null);
        setAnalysisError(null);

        const generation = ++analyzeGenerationRef.current;
        const isStale = () =>
            analyzeGenerationRef.current !== generation
            || currentRoleId() !== jobId;

        const runAnalysis = async () => {
            setAnalysisLoading(true);
            setAnalysisError(null);

            try {
                const taskList = tasks.map(t => t.name);
                const res = await analyzeJob(jobId, title, taskList, { employment, projectedGrowth });
                if (res) analysisCacheRef.current.set(jobId, res);
                // A slow response for a job the user already navigated away from
                // must not overwrite the panel they're looking at now — but the
                // cache above still preserves prose for when they return.
                if (isStale()) return;
                // Prose only: reasoning, insight, replacements, traits. The role's
                // numbers stay the published ones, identical for every visitor.
                setAnalysisResult(res);
                toast.success('AI analysis complete');
            } catch (e: unknown) {
                // The visitor limit is an expected state, not a fault.
                if (e instanceof AiLimitError) console.info('[Analyze] visitor limit reached; saved answers still open.');
                else console.error('Auto-analysis failed', e);
                if (isStale()) return;
                const msg = e instanceof Error ? e.message : 'Failed to analyze';
                if (e instanceof AiLimitError) {
                    // The visitor limit: say so in the panel, with the server's own words.
                    setAnalysisError(e.message);
                } else if (msg.includes('429') || msg.includes('quota')) {
                    toast.warning('AI analysis rate limited. Try again in a moment.');
                } else {
                    setAnalysisError(getClaudeUserFriendlyMessage(e));
                }
            } finally {
                if (analyzeGenerationRef.current === generation) {
                    setAnalysisLoading(false);
                }
            }
        };
        void runAnalysis();
    }, [activeJob?.id]);

    // Fetch BLS unemployment
    React.useEffect(() => {
        const fetchBLS = async () => {
            const fallbackData = { value: 'Offline', period: 'Cached', color: 'text-gray-400' };
            try {
                const res = await fetch(`${BLS_API.PROXY_URL}/${BLS_API.UNEMPLOYMENT_SERIES_ID}`);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);

                const json = await res.json();
                const resultObj = json.Results || json.result;

                if (json.status === 'REQUEST_SUCCEEDED' && resultObj?.series?.[0]?.data?.length > 0) {
                    const latest = resultObj.series[0].data[0];
                    const val = parseFloat(latest.value);
                    setEconomyData({
                        value: `${val}%`,
                        period: `${latest.periodName} ${latest.year}`,
                        color: val < BLS_API.UNEMPLOYMENT_THRESHOLD ? 'text-emerald-400' : 'text-red-400'
                    });
                } else {
                    setEconomyData(fallbackData);
                }
            } catch {
                setEconomyData(fallbackData);
                toast.warning('Live economic data unavailable. Showing cached data.');
            } finally {
                setLoadingEconomy(false);
            }
        };
        fetchBLS();
    }, []);

    return (
        // Plain, non-positioned wrapper — deliberately not `relative`/`absolute`
        // so it stays transparent to its children's own `absolute` positioning,
        // which resolves against the App root two levels up exactly as it did
        // when this returned a bare fragment. `inert` (React 19) removes the
        // whole subtree from the accessibility tree and blocks all pointer/
        // keyboard interaction — the belt to the individual suppressions
        // already applied to IntroModal/RescoreConfirmModal/tour.
        <div
            inert={dashboardOpen || landingOpen}
            data-landing-chrome={landingOpen ? 'hidden' : undefined}
            style={{ opacity: landingOpen ? 0 : 1, visibility: landingOpen ? 'hidden' : 'visible', transition: 'opacity 600ms var(--ease-foj)' }}
        >
            <IntroModal isOpen={showIntro} onClose={() => setShowIntro(false)} />
            <MethodologyModal isOpen={showMethodologyModal} onClose={() => setShowMethodologyModal(false)} />
            {showStudentGuide && (
                <ErrorBoundary fallback={<></>}>
                    <React.Suspense fallback={null}>
                        <StudentGuideModal isOpen onClose={() => setShowStudentGuide(false)} />
                    </React.Suspense>
                </ErrorBoundary>
            )}
            <HealthCheckModal isOpen={showHealthCheck} onClose={() => setShowHealthCheck(false)} />

            <Header
                economyData={economyData}
                loadingEconomy={loadingEconomy}
                onOpenSkillsModal={() => setShowSkillsModal(true)}
                onOpenStartupIdeasModal={() => setShowStartupIdeasModal(true)}
                onStartTour={() => setTourActive(true)}
                onOpenStudentGuide={() => setShowStudentGuide(true)}
                onOpenHealthCheck={() => setShowHealthCheck(true)}
                onShowMethodology={() => setShowMethodologyModal(true)}
                onOpenIntro={() => setShowIntro(true)}
            />
            {/* Cmd/Ctrl+K: the header's job search in the 21st command palette (Cmd/Ctrl+S stays the IU school filter). */}
            <JobPaletteLauncher onSelectRole={openRole} />

            {mapView !== 'globe' && (
                isMobile ? (
                    <>
                        <RoleFilterButton onClick={() => setRoleFilterOpen(true)} />
                        <RoleFilterSheet isOpen={roleFilterOpen} onClose={() => setRoleFilterOpen(false)} />
                    </>
                ) : (
                    <div className="absolute left-0 bottom-0" style={{ zIndex: Z.sidebar, top: 'var(--header-h, 0px)' }}>
                        <RoleSelector />
                    </div>
                )
            )}

            {selectedJob && (
                <ErrorBoundary fallback={<div className="fixed inset-0 flex items-center justify-center pointer-events-auto" style={{ zIndex: Z.detailPanel }}><div className="bg-gray-900 border border-white/10 rounded-xl p-6 text-center"><p className="text-white mb-3">Panel encountered an error</p><button onClick={() => setSelectedJob(null)} className="px-4 py-2 bg-white/10 rounded-lg text-sm text-white">Close</button></div></div>}>
                    <JobDetailPanel
                        job={selectedJob}
                        occupation={kelleyOccupation}
                        analysisResult={analysisResult}
                        analysisLoading={analysisLoading}
                        analysisError={analysisError}
                        missingApiKey={missingApiKey}
                        onClose={() => setSelectedJob(null)}
                        onSetAnalysisResult={(res) => {
                            if (res && selectedJob) analysisCacheRef.current.set(selectedJob.id, res);
                            setAnalysisResult(res);
                        }}
                        onSetAnalysisLoading={setAnalysisLoading}
                        onShowMethodology={() => setShowMethodologyModal(true)}
                    />
                </ErrorBoundary>
            )}

            {!selectedJob && selectedOccupationSoc && (
                <ErrorBoundary fallback={<div className="fixed inset-0 flex items-center justify-center pointer-events-auto" style={{ zIndex: Z.detailPanel }}><div className="bg-gray-900 border border-white/10 rounded-xl p-6 text-center"><p className="text-white mb-3">Panel encountered an error</p><button onClick={closeOccupation} className="px-4 py-2 bg-white/10 rounded-lg text-sm text-white">Close</button></div></div>}>
                    {occupationJob ? (
                        <JobDetailPanel
                            job={occupationJob}
                            occupation={openOccupation}
                            analysisResult={analysisResult}
                            analysisLoading={analysisLoading}
                            analysisError={analysisError}
                            missingApiKey={missingApiKey}
                            onClose={closeOccupation}
                            onSetAnalysisResult={(res) => {
                                if (res) analysisCacheRef.current.set(occupationJob.id, res);
                                setAnalysisResult(res);
                            }}
                            onSetAnalysisLoading={setAnalysisLoading}
                            onShowMethodology={() => setShowMethodologyModal(true)}
                        />
                    ) : (
                        <OccupationPanel soc={selectedOccupationSoc} onClose={closeOccupation} />
                    )}
                </ErrorBoundary>
            )}

            {mapView === 'globe' && <WorldBar />}
            {mapView === 'globe' && <PathsCardHost />}

            {/* Both are 3D-terrain controls/keys — they do nothing over the 2D map, so
                they are hidden there rather than floating inertly above it. */}
            {mapView === 'globe' && <YearSlider />}

            {/* left-4/md:left-8 covers the 3D view; in 2D map view on desktop
                this sat directly under RoleSelector's sidebar and was never
                clickable there — confirmed live via elementFromPoint, and
                it's this button's own tour-methodology target, so the
                guided tour's final step also spotlit nothing reachable. */}
            <div
                className="hidden tall:block absolute bottom-[calc(1rem+var(--safe-bottom))] left-4 tall:left-[calc(2rem+var(--safe-left))] pointer-events-auto"
                style={{
                    zIndex: Z.base,
                    ...(mapView !== 'globe' && !isMobile ? { left: MAP_SIDEBAR.CLEARANCE_PX } : {}),
                    // The task view fills the width with role rows, so a pill floating
                    // bottom-left covers role names at every scroll position. Its usual
                    // partner, the Legend, is not rendered here, so the right is free.
                    ...(mapView === 'tasks' ? { left: 'auto', right: 24 } : {}),
                }}
            >
                <div className="flex items-center bg-gray-900/70 backdrop-blur-sm border border-white/15 rounded-full shadow-lg text-[11px] text-gray-200 overflow-hidden">
                    <button
                        data-tour="tour-methodology"
                        onClick={() => setShowMethodologyModal(true)}
                        title="Sources, methodology & data"
                        aria-label="Sources, methodology and data"
                        className="pl-4 pr-3 py-2 [@media(pointer:coarse)]:min-h-[44px] flex items-center gap-1.5 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                        <IconInfo size={12} className="text-cyan-400" />
                        Sources
                    </button>
                    <span className="w-px h-4 bg-white/15" aria-hidden="true" />
                    <button
                        onClick={() => setShowHealthCheck(true)}
                        title="System status — check that every part of the app is working"
                        aria-label="System status"
                        className="pl-3 pr-4 py-2 [@media(pointer:coarse)]:min-h-[44px] flex items-center gap-1.5 text-gray-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                        Status
                    </button>
                </div>
            </div>

            <SkillsModal isOpen={showSkillsModal} onClose={() => setShowSkillsModal(false)} />
            <StartupIdeasModal isOpen={showStartupIdeasModal} onClose={() => setShowStartupIdeasModal(false)} />
            {mapView === 'globe' && <Legend />}
            <InstallTip />
            {/* Help > Take the tour: its own chunk (the kit Product Tour uses motion), loaded on the first start. */}
            {tourStarted && (
                <Suspense fallback={null}>
                    <GuidedTour isActive={tourActive} onClose={() => setTourActive(false)} />
                </Suspense>
            )}
        </div>
    );
};
