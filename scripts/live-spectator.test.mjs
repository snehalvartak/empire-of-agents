import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rename, writeFile, symlink, utimes, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { request } from 'node:http';
import { createInterface } from 'node:readline';

test('loopback CLI serves a live trace, then archives a completed recording, without writes or private reads',{timeout:10000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'empire-spectator-'));
 const web=join(dir,'web'),runs=join(dir,'runs'),archive=join(dir,'archive'),traceFile=join(runs,'active.json');
 await Promise.all([mkdir(web),mkdir(runs),mkdir(archive)]);
 const frame={snapshot:{agents:[],objects:[]}};
 const draft={version:1,model:'fixture',seed:42,plannedTurns:1,completed:false,environment:{},frames:[frame]};
 const full={...draft,completed:true,frames:[frame,frame]};
 const opt=(...parts)=>join(dir,...parts);
 await Promise.all([
  writeFile(opt('web','index.html'),'<p>Spectator</p>'),writeFile(opt('web','app.js'),'export {};'),
  writeFile(opt('archive','prior.json'),JSON.stringify(full)),writeFile(opt('archive','broken.json'),'{'),
  writeFile(opt('archive','unfinished.json'),JSON.stringify(draft)),writeFile(opt('archive','secret.chk'),'PRIVATE'),
  symlink(opt('archive','prior.json'),opt('archive','escape.json')),
  symlink(opt('archive','secret.chk'),opt('web','escape.js')),
 ]);
 const child=spawn(process.execPath,['scripts/live-spectator.mjs','--web-dir',web,'--live-file',traceFile,
  '--replay-dir',archive,'--port','0'],{stdio:['ignore','pipe','pipe']});
 const done=once(child,'exit');
 t.after(async()=>{child.kill();await done;await rm(dir,{recursive:true,force:true});});
 const logs=createInterface({input:child.stdout});
 const line=await Promise.race([once(logs,'line').then(([l])=>l),done.then(()=>{throw Error('Server exited');})]);
 const base=line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
 assert.ok(base);
 const get=async path=>fetch(base+path);
 const readJSON=async path=>{const r=await get(path);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');return r.json();};
 assert.match(await (await get('/')).text(),/Spectator/);
 assert.match((await get('/app.js')).headers.get('content-type'),/javascript/);
 assert.deepEqual(await readJSON('/api/live'),{status:'waiting',trace:null});
 assert.deepEqual((await readJSON('/api/replays')).replays.map(r=>r.id),['prior']);
 assert.deepEqual(await readJSON('/api/replays/prior'),full);
 for(const path of ['/escape.js','/api/replays/escape','/api/replays/secret.chk','/api/replays/%2e%2e%2fsecret','/api/replays/unfinished','/api/replays/current']){
  assert.equal((await get(path)).status,404,path);
 }
 assert.equal((await fetch(base+'/api/live',{method:'POST'})).status,405);
 const forged=await new Promise((resolve,reject)=>{
  const req=request(base+'/api/live',{headers:{Host:'external.example'}},response=>{response.resume();resolve(response.statusCode);});
  req.on('error',reject);req.end();
 });
 assert.equal(forged,403);
 const publish=async data=>{const temp=traceFile+'.tmp';await writeFile(temp,JSON.stringify(data));await rename(temp,traceFile);};
 await publish(draft);
 assert.deepEqual(await readJSON('/api/live'),{status:'live',trace:draft});
 const old=new Date(Date.now()-180_000);await utimes(traceFile,old,old);
 assert.deepEqual(await readJSON('/api/live'),{status:'paused',trace:draft});
 await publish(full);
 assert.deepEqual(await readJSON('/api/live'),{status:'complete',trace:full});
 assert.deepEqual(await readJSON('/api/replays/current'),full);
 assert.deepEqual((await readJSON('/api/replays')).replays.map(r=>r.id),['current','prior']);
});
