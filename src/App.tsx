import { lazy, Suspense, useEffect, useState } from 'react';
import { Landscape } from './components/Landscape';
import { UI } from './components/UI';
import { MapView } from './components/MapView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RescoreConfirmModal } from './components/RescoreConfirmModal';
import { CareerPathsHost } from './components/careerPaths/CareerPathsHost';
import { WebGLFallback } from './components/WebGLFallback';
import { useStore } from './store';
import { useUserStore } from './userStore';
import { useSchoolShortcut } from './hooks/useSchoolShortcut';
import { useLandingStore } from './components/landing/landingStore';

// The first screen, in its own chunk (revamp Step 2): only a first visit to the map needs it.
const Landing = lazy(() => import('./components/landing/Landing'));
// Pages that load with their view (revamp Step 4): their kit pieces (Data Table, Rank Bars, Tabs) stay out of the main bundle.
const TaskSplitView = lazy(() => import('./components/TaskSplitView').then((m) => ({ default: m.TaskSplitView })));
const DashboardPage = lazy(() => import('./components/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));

/**
 * Feature-detect WebGL before mounting the 3D canvas.
 *
 * The ErrorBoundary below cannot cover this case: three.js raises "Error creating
 * WebGL context" from its own render loop, outside React's render phase, so the
 * boundary never trips and the user is left staring at UI chrome around an empty
 * void — with no hint that the 2D map still works. Machines without a usable GPU
 * (VMs, remote desktops, locked-down laptops) hit this.
 */
function hasWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function App() {
  // Probed once — the answer cannot change for the life of the page.
  const [webglSupported] = useState(hasWebGLSupport);
  const mapView = useStore((state) => state.mapView);
  const fetchRealData = useStore((state) => state.fetchRealData);
  const scoreAllJobsWithAI = useStore((state) => state.scoreAllJobsWithAI);
  const hasConfiguredAI = useStore((state) => state.hasConfiguredAI);
  const hasAIScores = useStore((state) => state.hasAIScores);
  const isScoring = useStore((state) => state.isScoring);
  const hydrateAIConfig = useStore((state) => state.hydrateAIConfig);
  const scoresSource = useStore((state) => state.scoresSource);
  const hydrateUserSession = useUserStore((state) => state.hydrateUserSession);
  const route = useStore((state) => state.route);
  const syncRouteFromLocation = useStore((state) => state.syncRouteFromLocation);
  const landingOn = useLandingStore((state) => state.phase !== 'off');

  // No 3D scene to land on: straight to the app, as if the landing had been closed.
  useEffect(() => {
    if (!webglSupported) useLandingStore.getState().finish();
  }, [webglSupported]);

  useEffect(() => {
    hydrateAIConfig();
  }, [hydrateAIConfig]);

  // Cmd/Ctrl+S: the hidden IU school filter. Also keeps the browser's Save page from opening.
  useSchoolShortcut();

  // The single popstate listener for the whole app. `route` itself is seeded
  // synchronously from window.location at store creation (store.ts), so a
  // direct hit on /dashboard already renders correctly before this effect
  // even runs — this only needs to catch the browser Back/Forward buttons.
  useEffect(() => {
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => window.removeEventListener('popstate', syncRouteFromLocation);
  }, [syncRouteFromLocation]);

  // Establish the user session (anonymous by default) and load their saved
  // activity. Never awaited and never blocking: exploration must stay available
  // whether or not accounts are configured or reachable. Internally guarded
  // against StrictMode's double-invoked effects.
  useEffect(() => {
    void hydrateUserSession();
  }, [hydrateUserSession]);

  // BLS employment refresh. Deliberately not awaited and not gated behind any
  // overlay — it's one batched call with a 24h cache, and the app is fully
  // usable from bundled values while it lands.
  useEffect(() => {
    void fetchRealData();
  }, [fetchRealData]);

  // Scores normally come precomputed from src/data/ai_scores.json (applied at
  // store init), so nothing to do here. Only fall back to live scoring when that
  // file is missing/stale — and even then in the background, never blocking.
  useEffect(() => {
    if (!hasConfiguredAI) return;
    if (scoresSource !== 'none') return;
    if (hasAIScores || isScoring) return;
    console.warn('[Scores] No precomputed scores found — falling back to live scoring. Run `npm run generate-scores`.');
    void scoreAllJobsWithAI();
  }, [hasConfiguredAI, scoresSource, hasAIScores, isScoring, scoreAllJobsWithAI]);

  return (
    <div className="relative w-full h-full bg-gray-900">
      {/* isolate creates a stacking context so drei <Html> label z-indexes (up to 100) can never escape above the fixed UI overlay */}
      <div className="absolute inset-0 z-0 isolate">
        {webglSupported ? (
          <ErrorBoundary fallback={<WebGLFallback />}>
            <Landscape />
          </ErrorBoundary>
        ) : (
          <WebGLFallback />
        )}
      </div>

      <div className={`absolute inset-0 z-10 transition-opacity duration-300 ${mapView === 'map' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        {mapView === 'map' && <MapView />}
      </div>

      <div className={`absolute inset-0 z-10 transition-opacity duration-300 ${mapView === 'tasks' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        {mapView === 'tasks' && (
          <Suspense fallback={null}>
            <TaskSplitView />
          </Suspense>
        )}
      </div>

      <UI dashboardOpen={route === 'dashboard'} landingOpen={landingOn} />
      {landingOn && webglSupported && (
        <Suspense fallback={null}>
          <Landing />
        </Suspense>
      )}
      {route === 'dashboard' && (
        <Suspense fallback={null}>
          <DashboardPage />
        </Suspense>
      )}
      <RescoreConfirmModal />
      {/* Portalled to <body>, above everything; lazy (its view and data load on first open). */}
      <CareerPathsHost />
    </div>
  );
}

export default App;
