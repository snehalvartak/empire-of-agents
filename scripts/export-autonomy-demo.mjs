/** Package the real recorded runs as a single HTML file, with no fetch on playback. */
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../public/experiments/', import.meta.url);
const read = (file) => readFileSync(new URL(file, dir), 'utf8');
const runs = {neutral:JSON.parse(read('founding-island.json')),persona:JSON.parse(read('persona-excerpt.json')),'neutral-readable':JSON.parse(read('readable-objects.json')),'split-free':JSON.parse(read('split-free.json')),'split-observed':JSON.parse(read('split-observed.json'))};
if (!runs.neutral.completed || runs.neutral.frames.length!==runs.neutral.plannedTurns+1 || runs.persona.frames.length<2||!runs['neutral-readable'].completed||!runs['split-free'].completed||!runs['split-observed'].completed) throw Error('Complete neutral and split runs and a nonempty persona excerpt are required');
Object.assign(runs,{
 'model-1p5b-17':JSON.parse(read('reach-facts.json')),'model-3b-17':JSON.parse(read('scale-3b-seed17.json')),
 'model-1p5b-42':JSON.parse(read('scale-1p5b-seed42.json')),'model-3b-42':JSON.parse(read('scale-3b-seed42.json')),
});
if (Object.entries(runs).some(([k,r])=>k.startsWith('model-')&&!r.completed)) throw Error('All model-comparison traces must be complete');
Object.assign(runs,{'long-baseline':JSON.parse(read('long-run-seed17.json')),'long-carry':JSON.parse(read('long-run-seed17-carry.json'))});
if (!runs['long-baseline'].completed || !runs['long-carry'].completed) throw Error('Complete paired long runs required');
const safeJson=JSON.stringify(runs).replaceAll('<','\\u003c');
const html=read('index.html')
  .replace('<link rel="stylesheet" href="replay.css">',()=>'<style>'+read('replay.css')+'</style>')
  .replace('<script src="replay.js"></script>',()=>'<script>const OFFLINE_RECORDINGS='+safeJson+';\n'+read('replay.js')+'</script>');
writeFileSync(process.argv[2] || 'Founding-Island-Replay.html', html);
