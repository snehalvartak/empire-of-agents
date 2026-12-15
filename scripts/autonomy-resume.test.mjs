import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('checkpoint resumes the exact replay, observations, ledgers and seeded movement', t => {
  const dir = mkdtempSync(join(tmpdir(),'island-resume-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const adapter = join(dir,'adapter.mjs');
  writeFileSync(adapter,`
    import { createHash } from 'node:crypto';
    export async function makeDecider() {
      return async (system, observation, turn, schema) => {
        if (turn === Number(process.env.INTERRUPT)) process.kill(process.pid,'SIGKILL');
        const type = turn === 1 ? 'remember' : turn === 2 ? 'set_goal' : 'wander';
        const data = turn === 1 ? {kind:'episodic',content:'At the west shore'} :
          turn === 2 ? {goal:'Read the map'} : {};
        const thought = createHash('sha256').update(JSON.stringify([system,observation,schema])).digest('hex');
        return JSON.stringify({thought,action:{type,data}});
      };
    }
  `);
  function run(name, extra=[], interrupt='') {
    return spawnSync(process.execPath,['scripts/autonomy-run.mjs','--adapter',adapter,
      '--checkpoint',join(dir,name+'.checkpoint'),'--out',join(dir,name+'.json'),
      '--turns','12','--layout','split','--condition','neutral-readable','--addresses','observed',
      '--reach','facts',...extra],{env:{...process.env,INTERRUPT:interrupt},encoding:'utf8'});
  }
  const uninterrupted = run('whole');
  assert.equal(uninterrupted.status,0,uninterrupted.stderr);
  assert.equal(run('split',[],'7').signal,'SIGKILL');
  const partial = JSON.parse(readFileSync(join(dir,'split.json')));
  assert.equal(partial.frames.length,7);
  assert.equal(partial.completed,false);
  assert.match(run('split',['--resume','--seed','42']).stderr,/configuration mismatch/);
  assert.match(run('split').stderr,/Output exists/);
  const resumed = run('split',['--resume']);
  assert.equal(resumed.status,0,resumed.stderr);
  const full = readFileSync(join(dir,'whole.json'));
  assert.deepEqual(readFileSync(join(dir,'split.json')),full);
  const replay = JSON.parse(full);
  assert.deepEqual(replay.frames.slice(0,7),partial.frames);
  assert.equal(replay.frames[7].actor,'Alder');
  assert.equal(replay.frames[1].moves[0].ok,true);
  assert.equal(replay.frames[2].moves[0].ok,true);
  assert.ok(replay.frames.slice(3).some((frame,index) =>
    JSON.stringify(frame.snapshot.agents.map(a=>a.pos)) !==
    JSON.stringify(replay.frames[index+2].snapshot.agents.map(a=>a.pos))));
});
