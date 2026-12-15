import { lazy, Suspense } from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';

const WorldApp = lazy(() => import('@/components/WorldApp'));

function App() {
  const configured = Boolean(import.meta.env.VITE_SUPABASE_URL?.trim() && import.meta.env.VITE_SUPABASE_ANON_KEY?.trim());
  if (!configured) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-950 p-6 text-slate-100">
        <div className="max-w-lg">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-amber-300">Empire of Agents</p>
          <h1 className="font-serif text-5xl">Founding Island</h1>
          <p className="my-5 text-lg text-slate-300">Watch two model-driven villagers share an island without an assigned goal. Explore their real actions, setbacks and emerging behavior in the experiment replay.</p>
          <a className="inline-block rounded-lg bg-amber-300 px-5 py-3 font-bold text-slate-950" href={`${import.meta.env.BASE_URL}experiments/`}>Watch the experiment</a>
        </div>
      </main>
    );
  }
  return <ErrorBoundary><Suspense fallback={<p role="status">Loading the live island…</p>}><WorldApp /></Suspense></ErrorBoundary>;
}

export default App;
