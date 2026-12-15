import { lazy, Suspense } from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';

const WorldApp = lazy(() => import('@/components/WorldApp'));
const IslandPreview = lazy(() => import('@/components/IslandPreview'));

function App() {
  const configured = Boolean(import.meta.env.VITE_SUPABASE_URL?.trim() && import.meta.env.VITE_SUPABASE_ANON_KEY?.trim());
  const previewRequested = new URLSearchParams(window.location.search).get('mode') === 'preview';
  return (
    <ErrorBoundary>
      <Suspense fallback={<p role="status">Loading Founding Island…</p>}>
        {configured && !previewRequested ? <WorldApp /> : <IslandPreview canGoLive={configured} />}
      </Suspense>
    </ErrorBoundary>
  );
}
export default App;
