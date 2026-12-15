/** Compare an equal number of turns from two immutable recordings. */
import { readFileSync } from 'node:fs';
import { summarizeRun } from './resource-references.mjs';

const paths = process.argv.slice(2);
if (paths.length!==2) throw Error('Provide two recording JSON paths');
const [a,b] = paths.map(path=>JSON.parse(readFileSync(path,'utf8')));
if (a.version!==1 || b.version!==1 || !a.frames?.length || !b.frames?.length) throw Error('Both files must be v1 recordings.');
if(a.model!==b.model || a.seed!==b.seed || JSON.stringify(a.frames[0].snapshot)!==JSON.stringify(b.frames[0].snapshot)) {
  throw Error('Model, sampling seed and opening snapshot must match.');
}
const label = r=>[r.condition,r.layout||'together',r.addresses||'free',r.reach||'hidden'].join(' / ');
if(label(a)===label(b)) throw Error('Choose different conditions.');
const limit=Math.min(a.frames.length,b.frames.length)-1;
if(limit===0) throw Error('No shared turn window.');
console.table(Object.fromEntries([a,b].map(r=>[label(r),summarizeRun(r.frames,limit)])));
