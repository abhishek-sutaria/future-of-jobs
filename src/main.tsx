import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ToastContainer } from './components/ui/Toast'
import { reloadForNewBuild } from './utils/staleBuild'

// A lazy chunk from an older deploy failed to preload: reload once into the new build (utils/staleBuild).
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewBuild()) event.preventDefault()
})

// Dev: open with ?resetClaude=1 to see the Connect Claude modal again (clears saved choice before React boots).
// Optional: &clearScores=1 also drops cached AI task scores so scoring runs fresh.
if (import.meta.env.DEV) {
  // Paths mode has no buttons yet (docs/plans/map-paths.md, Step 3): enter it from the console.
  void import('./worldStore').then((m) => { (window as unknown as { __fojWorld?: unknown }).__fojWorld = m.useWorldStore; });
  // The screen points of the path lines, for the browser checks (dev only, like __fojWorld).
  void import('./components/world/pathsScreen').then((m) => { (window as unknown as { __fojPathsScreen?: unknown }).__fojPathsScreen = m.pathsScreen; });
  const params = new URLSearchParams(window.location.search)
  if (params.get('resetClaude') === '1') {
    localStorage.removeItem('foj_ai_mode')
    localStorage.removeItem('foj_user_claude_key')
    if (params.get('clearScores') === '1') {
      localStorage.removeItem('foj_ai_scores_v1')
    }
    params.delete('resetClaude')
    params.delete('clearScores')
    const q = params.toString()
    const next = `${window.location.pathname}${q ? `?${q}` : ''}${window.location.hash}`
    window.history.replaceState({}, '', next)
  }
}

// Revamp kit review page (Step 1): only with ?kit=1, never linked. Its own lazy chunk.
const KitPage = lazy(() => import('./kit/KitPage'))
const showKit = new URLSearchParams(window.location.search).get('kit') === '1'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {showKit ? (
        <Suspense fallback={null}>
          <KitPage />
        </Suspense>
      ) : (
        <>
          <App />
          <ToastContainer />
        </>
      )}
    </ErrorBoundary>
  </StrictMode>
)
