import '../interaction';
import { lazy, Suspense, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Specimens } from '../Specimens';
import { UI } from '../../components/UI';
import { HelpMenu } from '../../components/HelpMenu';
import { IntroModal } from '../../components/IntroModal';
import { InstallTip } from '../../components/InstallTip';
import { YearSlider } from '../../components/YearSlider';
import { MobileMoreSheet } from '../../components/MobileMoreSheet';
import { MapView } from '../../components/MapView';
import { TaskSplitView } from '../../components/TaskSplitView';
import RoleSelector from '../../components/RoleSelector';
import { RoleFilterButton } from '../../components/RoleFilterButton';
import { RoleFilterSheet } from '../../components/RoleFilterSheet';
import { RolePay } from '../../components/RolePay';
import { ProvenanceBadge } from '../../components/ProvenanceBadge';
import { SharedAnswerNote } from '../../components/SharedAnswerNote';
import { SkillsModal } from '../../components/SkillsModal';
import { StartupIdeasModal } from '../../components/StartupIdeasModal';
import { UpskillModal } from '../../components/UpskillModal';
import RoadmapModal from '../../components/Modals/RoadmapModal';
import { ScenarioModal } from '../../components/Modals/ScenarioModal';
import { StudentGuideModal } from '../../components/Modals/StudentGuideModal';
import { HealthCheckModal } from '../../components/Modals/HealthCheckModal';
import { MethodologyModal } from '../../components/MethodologyModal';
import { RescoreConfirmModal } from '../../components/RescoreConfirmModal';
import { GuidedTour } from '../../components/GuidedTour';
import { CareerPathsHost } from '../../components/careerPaths/CareerPathsHost';
import { DashboardPage } from '../../components/dashboard/DashboardPage';
import { SavedReports } from '../../components/dashboard/SavedReports';
import { TrainingLog } from '../../components/dashboard/TrainingLog';
import { AccountSection } from '../../components/dashboard/AccountSection';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { WebGLFallback } from '../../components/WebGLFallback';
import { useStore } from '../../store';
import { useUserStore } from '../../userStore';
import { useWorldStore } from '../../worldStore';
import { buildJobIndex, groupTrainingByRole } from '../../utils/dashboardSelectors';
import { INTRO_CLOSED_EVENT } from '../../utils/installTip';
import { jobSourceProvenanceChips } from '../../utils/provenance';
import { percentOf } from '../../utils/scoreRounding';
import { pickRoadmapPair } from '../../utils/taskPartition';
import { job } from './state';
import { scenario, shared } from './fixtures';

const Terrain = lazy(() => import('./Terrain'));

function Specimen({ children }: { children: ReactNode }) {
    return <div className="specimen"><div className="specimen-card">{children}</div></div>;
}

function Reopen() {
    return <div className="grid h-full place-items-center">
        <button className="stage-reopen" onClick={() => location.reload()}>Reopen preview</button>
    </div>;
}

// Seed the real boundary's fallback without actually crashing a preview.
class ExampleError extends ErrorBoundary {
    state = ErrorBoundary.getDerivedStateFromError(new Error('Example render failure'));
}

function ReadOnlyRescore() {
    const open = useStore(s => s.rescoreModalOpen);
    useLayoutEffect(() => {
        // The dialog is portalled to body. Lock its controls before paint,
        // including when opened through the real header or mobile menu.
        const field = document.querySelector<HTMLInputElement>('#rescore-claude-api-key');
        if (!field) return;
        field.disabled = true;
        field.placeholder = 'Preview only';
        const start = field.parentElement?.nextElementSibling?.querySelector('button');
        if (start) start.disabled = true;
    }, [open]);
    return <RescoreConfirmModal />;
}

// Use the production UI to coordinate search, filters, world bar, role panels,
// related jobs and nested dialogs. Only mount WebGL for a terrain preview.
function Explorer({ scene }: { scene: string }) {
    const view = useStore(s => s.mapView);
    const dashboard = useStore(s => s.route === 'dashboard');
    const career = useWorldStore(s => s.careerPathsOpen);
    const paths = useWorldStore(s => !!s.pathsFrom);
    const selected = useStore(s => !!s.selectedJob);
    const occupation = useWorldStore(s => !!s.selectedOccupationSoc);
    const detail = selected || occupation || paths || career || dashboard;
    if (!detail && ['career', 'career-search', 'job', 'unscored', 'dashboard', 'paths'].includes(scene)) return <Reopen />;
    if (!detail && ['reports', 'training'].includes(scene)) return <Activity scene={scene} />;
    if (view === 'globe' && !detail) {
        if (scene === 'webgl') return <WebGLFallback />;
        if (scene === 'particles') return <Terrain particles />;
    }
    const terrain = paths || ['landscape', 'field', 'schools', 'paths', 'map', 'tasks'].includes(scene);
    return <>
        {view === 'globe' && terrain && <Terrain />}
        {view === 'map' && <div className="absolute inset-0 z-10"><MapView /></div>}
        {view === 'tasks' && <div className="absolute inset-0 z-10"><TaskSplitView /></div>}
        <UI dashboardOpen={dashboard} />
        {dashboard && <DashboardPage />}
        <ReadOnlyRescore />
        <CareerPathsHost />
    </>;
}

function Activity({ scene }: { scene: string }) {
    const activity = useUserStore(s => s.activity);
    const index = buildJobIndex(useStore(s => s.jobs));
    const open = (id: string) => useStore.getState().setSelectedJob(index.get(id) ?? null);
    return <Specimen>
        {scene === 'reports'
            ? <SavedReports artifacts={activity.artifacts} onOpenJob={open} />
            : <TrainingLog groups={groupTrainingByRole(activity.upskillCompletions, index)} onOpenJob={open} />}
    </Specimen>;
}

function Filters() {
    const [open, setOpen] = useState(true);
    return <>
        <RoleFilterButton onClick={() => setOpen(true)} />
        <RoleFilterSheet isOpen={open} onClose={() => setOpen(false)} />
    </>;
}

function Help({ show }: { show: (scene: string) => void }) {
    useEffect(() => { document.querySelector<HTMLButtonElement>('[data-testid="help-menu-button"]')?.click(); }, []);
    return <Specimen>
        <HelpMenu buttonClassName="flex items-center justify-center gap-2 h-10 px-3 text-sm font-semibold"
            onOpenStudentGuide={() => show('guide')} onStartTour={() => show('tour')} />
    </Specimen>;
}

function Scene({ initial }: { initial: string }) {
    const [scene, show] = useState(initial);
    const onClose = () => show(scene === initial ? '' : initial);
    const scoring = useStore(s => s.rescoreModalOpen);
    const { riskTask, safeTask } = pickRoadmapPair(job.tasks);
    useEffect(() => {
        const close = () => show('');
        window.addEventListener(INTRO_CLOSED_EVENT, close);
        return () => window.removeEventListener(INTRO_CLOSED_EVENT, close);
    }, []);
    switch (scene) {
        case '': return <Reopen />;
        case 'intro': return <IntroModal />;
        case 'help': return <Help show={show} />;
        case 'more': return <MobileMoreSheet isOpen onClose={onClose}
            onOpenSkillsModal={() => show('skills')} onOpenStartupIdeasModal={() => show('ideas')}
            onOpenStudentGuide={() => show('guide')} onOpenHealthCheck={() => show('health')}
            onShowMethodology={() => show('methods')}
            onOpenRescore={() => { useStore.getState().openRescoreModal(); show('rescore'); }} />;
        case 'install': return <>
            <YearSlider />
            <div onClick={e => { if ((e.target as Element).closest('button')) onClose(); }}><InstallTip /></div>
        </>;
        case 'header': case 'landscape': case 'field': case 'schools': case 'paths':
        case 'map': case 'tasks': case 'job': case 'unscored': case 'webgl': case 'particles':
        case 'career': case 'career-search': case 'dashboard': case 'reports': case 'training':
            return <Explorer scene={scene} />;
        case 'roles': return <div className="flex h-full justify-center"><RoleSelector /></div>;
        case 'filters': return <Filters />;
        case 'pay': return <Specimen>
            <h2>{job.title}</h2>
            <RolePay title={job.title} />
            <div className="mt-3 flex flex-wrap gap-2">
                {jobSourceProvenanceChips(job).map(c => <ProvenanceBadge key={c.key} label={c.label} provenance={c.provenance} />)}
            </div>
            <SharedAnswerNote shared={shared} />
        </Specimen>;
        case 'skills': return <SkillsModal isOpen onClose={onClose} />;
        case 'ideas': return <StartupIdeasModal isOpen onClose={onClose} />;
        case 'upskill': return <UpskillModal isOpen jobId={job.id} jobTitle={job.title} mode="defend"
            taskName={riskTask!.name} aiRiskPercent={percentOf(riskTask!.aiCapabilityScore)} onClose={onClose} />;
        case 'roadmap': return <RoadmapModal job={job} riskTask={riskTask!} targetTask={safeTask!} onClose={onClose} />;
        case 'scenario': return <ScenarioModal isOpen isLoading={false} result={scenario} shared={shared} onClose={onClose} />;
        case 'guide': return <StudentGuideModal isOpen onClose={onClose} />;
        case 'health': return <HealthCheckModal isOpen onClose={onClose} />;
        case 'methods': return <MethodologyModal isOpen onClose={onClose} />;
        case 'rescore': return scoring ? <ReadOnlyRescore /> : <Reopen />;
        case 'account': return <Specimen><AccountSection /></Specimen>;
        case 'tour': return <><Explorer scene="header" /><GuidedTour isActive onClose={onClose} /></>;
        case 'error': return <ExampleError>{null}</ExampleError>;
        default: return <Specimens scene={scene} />;
    }
}

export function Stage({ scene }: { scene: string }) {
    return <div className="stage-scene relative w-full h-full">
        <Suspense fallback={null}><Scene initial={scene} /></Suspense>
    </div>;
}
