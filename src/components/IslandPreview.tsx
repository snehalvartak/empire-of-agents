import { useEffect, useState } from 'react';
import { GRID_SIZE, isRoad, territoryAt } from '@/sim/world';
import { previewFrames } from '@/sim/preview';

const frames = previewFrames();
const last = frames.length - 1;
const terrainColors: Record<string, string> = { forest: "#346355", valley: "#858451", hills: "#6b6c7a" };
const tiles = Array.from({ length: GRID_SIZE ** 2 }, (_, index) => {
  const x = index % GRID_SIZE, y = Math.floor(index / GRID_SIZE);
  const color = isRoad({ x, y }) ? '#b89b70' : (
    terrainColors[territoryAt({ x, y }) ?? ''] ?? '#143048'
  );
  return { x, y, color };
});

export default function IslandPreview({ canGoLive }: { canGoLive: boolean }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { snapshot } = frames[index];
  useEffect(() => {
    if (!playing || index === last) return;
    const timer = window.setTimeout(() => setIndex(index + 1), 920);
    return () => window.clearTimeout(timer);
  }, [index, playing]);

  function toggle() {
    if (index === last) {
      setIndex(0);
      setPlaying(true);
      return;
    }
    setPlaying(!playing);
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">Empire of Agents · Offline preview</p>
        <h1 className="mt-2 font-serif text-4xl">The First House</h1>
        <p className="mb-6 mt-2 max-w-xl text-slate-300">Watch Alder and Bramble build their first home. This short chapter uses the island’s real rules with scripted villagers. No account, model, or database needed.</p>
        <div className="grid gap-5 md:grid-cols-2">
          <section aria-label="Island and replay controls" className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
            <svg role="img" aria-label="Map of Founding Island" viewBox={`0 0 ${GRID_SIZE} ${GRID_SIZE}`} className="w-full rounded-lg">
              {tiles.map(({ x, y, color }) => <rect key={`${x}:${y}`} x={x} y={y} width="1" height="1" fill={color} />)}
              {snapshot.objects.map(({ id, pos, kind }) => kind === 'house' || kind === 'town_center'
                ? <rect key={id} x={pos.x + .1} y={pos.y + .1} width=".8" height=".8" rx=".13" fill={kind === 'house' ? '#fb923c' : '#e5dbc8'} />
                : kind === 'tree' || kind === 'berry_bush'
                  ? <circle key={id} cx={pos.x + .5} cy={pos.y + .5} r=".27" fill={kind === 'tree' ? '#193f37' : '#e98ba4'} /> : null)}
              {snapshot.agents.map(({ id, pos, color, name }) =>
                <g key={id}><circle cx={pos.x + .5} cy={pos.y + .5} r=".4" fill={color} stroke="#0f172a" strokeWidth=".08"/>
                  <text x={pos.x + .5} y={pos.y + .66} textAnchor="middle" fontSize=".45" fill="#101f22">{name[0]}</text>
                </g>)}
            </svg>
            <div className="mt-4 flex flex-wrap gap-3">
              <button className="rounded-lg bg-emerald-300 px-4 py-2 font-bold text-slate-950" onClick={toggle}>
                {index === last ? 'Replay chapter' : playing ? 'Pause' : index ? 'Resume' : 'Play chapter'}
              </button>
              <button className="rounded-lg border border-slate-500 px-3 py-2 disabled:opacity-40" disabled={index === last} onClick={() => { setPlaying(false); setIndex(index + 1); }}>Next turn</button>
              <button className="rounded-lg border border-slate-500 px-3 py-2 disabled:opacity-40" disabled={!index && !playing} onClick={() => { setPlaying(false); setIndex(0); }}>Restart</button>
            </div>
            <p className="mt-3 text-sm text-slate-300">Turn {index} / {last} · Wood stockpile: {snapshot.civ.wood}</p>
          </section>
          <section className="rounded-2xl border border-slate-700 bg-slate-900 p-4">
            <h2 className="font-serif text-2xl">Island chronicle</h2>
            <p role="status" className="my-3 rounded-lg bg-slate-800 p-3">{index === last ? 'Chapter complete. ' : ''}{frames[index].line}</p>
            <ol className="space-y-2 pl-5 text-sm text-slate-300">
              {frames.slice(0, index).reverse().map((frame, i) => <li key={index - i}>{frame.line}</li>)}
            </ol>
          </section>
        </div>
        {canGoLive && <a className="mt-5 inline-block text-emerald-300 underline" href="?mode=live">Open live world</a>}
      </div>
    </main>
  );
}
