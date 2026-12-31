import { UI } from '../../config/constants';
import { EMPTY_ACTIVITY, type ArtifactKind, type UserActivity } from '../../lib/userData';
import { useStore } from '../../store';
import { useUserStore } from '../../userStore';
import { useWorldStore } from '../../worldStore';
import { loadIuSchools, schoolFilterOf } from '../../utils/iuSchools';
import { INSTALL_TIP_STORAGE_KEY } from '../../utils/installTip';
import { MAP_TITLE_TO_SOC } from '../../utils/onet';
import { getRoleEntries } from '../../utils/roles';
import { ideas, roadmap, scenario, skills } from './fixtures';

const { jobs } = useStore.getState();
export const job = jobs.find(j => j.title === 'Financial Analyst') ?? jobs[0];
const soc = MAP_TITLE_TO_SOC[job.title];
const sample = [job, ...jobs.filter(j => j !== job)].slice(0, 10);
const date = (i: number) => new Date(Date.now() - i * 86_400_000).toISOString();

function activity(): UserActivity {
    const reports: [ArtifactKind, unknown][] = [
        ['scenario', scenario], ['roadmap', roadmap], ['startup_ideas', ideas], ['skills_analysis', skills],
    ];
    return {
        savedRoles: sample.slice(0, 6).map((j, i) => ({ jobId: j.id, jobTitle: j.title, createdAt: date(i) })),
        recentViews: sample.map((j, i) => ({ jobId: j.id, jobTitle: j.title, viewCount: 10 - i, lastViewedAt: date(i) })),
        upskillCompletions: sample.slice(0, 3).flatMap((j, i) => j.tasks.slice(0, 2).map((t, k) => ({
            jobId: j.id, taskName: t.name, completedAt: date(2 * i + k),
        }))),
        artifacts: reports.map(([kind, payload], i) => {
            const hasJob = kind === 'scenario' || kind === 'roadmap';
            return { id: kind, kind, payload, cacheKey: kind, updatedAt: date(i),
                jobId: hasJob ? job.id : null, jobTitle: hasJob ? job.title : null };
        }),
    };
}

export async function prepare(scene: string) {
    if (scene !== 'intro') localStorage.setItem(UI.INTRO_STORAGE_KEY, '1');
    if (scene !== 'install') localStorage.setItem(INSTALL_TIP_STORAGE_KEY, '1');

    // The dashboard is still navigable, but cannot push the iframe onto an
    // actual app URL. All account actions terminate in this store.
    useStore.setState({
        navigate: route => useStore.setState({ route, rescoreModalOpen: false }),
        setUserClaudeApiKey: () => {},
        refreshAIScores: async () => {},
        scoreAllJobsWithAI: async () => {},
    });
    useUserStore.setState({
        authStatus: ['skills', 'ideas', 'more'].includes(scene) ? 'disabled' : 'anonymous',
        activity: activity(),
        hydrateUserSession: async () => {},
        refreshActivity: async () => {},
        signInWithEmail: async () => ({ ok: true, message: 'Preview only. No email was sent.' }),
        signOut: async () => {},
        deleteMyData: async () => { useUserStore.setState({ activity: EMPTY_ACTIVITY }); return true; },
        recordJobView: async () => {},
        toggleSavedRole: async (jobId, jobTitle) => {
            const { activity, isRoleSaved } = useUserStore.getState();
            const savedRoles = isRoleSaved(jobId) ? activity.savedRoles.filter(r => r.jobId !== jobId)
                : [{ jobId, jobTitle, createdAt: date(0) }, ...activity.savedRoles];
            useUserStore.setState({ activity: { ...activity, savedRoles } });
        },
        recordUpskillCompletion: async (jobId, taskName, mode) => {
            const { activity } = useUserStore.getState();
            const rows = activity.upskillCompletions;
            if (rows.some(r => r.jobId === jobId && r.taskName === taskName)) return;
            const completion = { jobId, taskName, mode, completedAt: date(0) };
            useUserStore.setState({ activity: { ...activity, upskillCompletions: [completion, ...rows] } });
        },
    });

    const world = useWorldStore.getState();
    switch (scene) {
        case 'job': useStore.setState({ selectedJob: job }); break;
        case 'unscored': {
            const role = getRoleEntries(jobs).find(r => r.kind === 'bls' && !r.scored);
            if (role) world.openRole(role);
            break;
        }
        case 'roles': case 'filters': case 'map': case 'tasks':
            world.focusContinent('13');
            useStore.setState({ mapView: scene === 'tasks' ? 'tasks' : 'map' });
            if (scene !== 'tasks') useStore.getState().selectAllRoles([job.id]);
            break;
        case 'field': world.focusContinent('13'); break;
        case 'schools': {
            const schools = await loadIuSchools();
            world.toggleSchools();
            world.setSchool(schoolFilterOf(schools.find(s => s.id === 'kelley') ?? schools[0]));
            break;
        }
        case 'paths': world.enterPaths(soc, job.id); break;
        case 'career': world.openCareerPaths(soc, job.id); break;
        case 'career-search': world.openCareerPaths(); break;
        case 'dashboard': useStore.setState({ route: 'dashboard' }); break;
        case 'rescore': useStore.getState().openRescoreModal(); break;
    }
}
