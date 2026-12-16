/**
 * Observe model-driven villagers without player commands or scenario objectives.
 * The model may only emit typed world actions; it has no shell, network tools, or filesystem.
 * Usage: node scripts/autonomy-run.mjs --model qwen2.5:1.5b --turns 40 --out neutral.json
 * Defaults to a local Ollama OpenAI-compatible endpoint. A local GGUF adapter is also supported.
 */
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { closeSync, existsSync, fsyncSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { serialize, deserialize } from 'node:v8';
import { applyHeadlessResult } from './headless-effects.mjs';
import { presentNearby } from './resource-references.mjs';
import { carryObservation, annotateReach, nearbyObjects, observedAddressSchema, startingLocations } from './observation-addresses.mjs';
import { ACTION_DEFS } from '../src/sim/actions.ts';
import { parseReply, systemPrompt } from '../src/sim/brain.ts';
import { seedObjects, territoryAt, nextIdFor, STARTING_VILLAGERS, observe, step, planSteps, TERRITORIES, ROADS, GRID_SIZE, AGE_NAMES, AGE_COSTS, BUILD_COSTS } from '../src/sim/world.ts';

const { values } = parseArgs({ options: {
  model: { type: 'string', default: 'qwen2.5:1.5b' },
  'bramble-factual-gather-feedback': { type:'boolean' },
  'bramble-sparse-opening': { type:'boolean' },
  'bramble-gold-out-of-reach': { type:'boolean' },
  'minimal-interface': { type:'boolean' },
  'carry-facts': { type:'boolean' },
  checkpoint: { type: 'string' },
  resume: { type: 'boolean', default:false },
  turns: { type: 'string', default: '40' },
  out: { type: 'string', default: 'autonomy-run.json' },
  condition: { type: 'string', default: 'neutral' },
  seed: { type: 'string', default: '17' },
  adapter: { type: 'string' },
  layout: {type:'string',default:'together'},
  addresses: {type:'string',default:'free'},
  reach: {type:'string',default:'hidden'},
}});
const turns = Number(values.turns), seed = Number(values.seed);
if (!Number.isInteger(turns) || turns < 1 || turns > 1000 || !Number.isInteger(seed)) throw Error('Use 1–1000 turns and an integer seed.');
if (!['neutral','neutral-readable','persona'].includes(values.condition)) throw Error('Condition must be neutral, neutral-readable, or persona.');
if (!['together','split'].includes(values.layout)) throw Error('Layout must be together or split.');
if (!['free','observed'].includes(values.addresses)) throw Error('Addresses must be free or observed.');
if (values.addresses==='observed' && values.condition!=='neutral-readable') throw Error('Observed addresses require neutral-readable observations.');
if (!['hidden','facts'].includes(values.reach) || (values.reach==='facts' && values.condition!=='neutral-readable')) throw Error('Use hidden or facts in the readable condition.');
if (values['carry-facts'] && (values.condition !== 'neutral-readable' || values.reach !== 'facts')) throw Error('--carry-facts requires neutral-readable observations with reach facts.');
if (values['minimal-interface'] && values.condition === 'persona') throw Error('--minimal-interface requires a neutral condition.');
if (values['bramble-gold-out-of-reach'] && values.layout !== 'split') throw Error('--bramble-gold-out-of-reach requires split starts.');
if (values['bramble-sparse-opening'] && (values.layout !== 'split' || values.condition !== 'neutral-readable' || values.addresses !== 'observed' || values['bramble-gold-out-of-reach'])) throw Error('--bramble-sparse-opening requires separate starts, neutral readable observed IDs, and no other opening variant.');
if (values['bramble-factual-gather-feedback'] && !values['bramble-sparse-opening']) throw Error('--bramble-factual-gather-feedback requires --bramble-sparse-opening.');
const responseSchema = { type: 'object', additionalProperties: false, required: ['thought','action'], properties: {
  thought: { type: 'string', description: 'Brief statement of intended action' },
  action: { type: 'object', additionalProperties: false, required: ['type','data'], properties: {
    type: { type: 'string', enum: Object.keys(ACTION_DEFS) },
    data: { type: 'object', additionalProperties: true },
  }},
}};
const checkpoint = values.checkpoint && resolve(values.checkpoint);
if (values.resume && !checkpoint) throw Error('--resume requires --checkpoint.');
if (checkpoint && checkpoint === resolve(values.out)) throw Error('Checkpoint and replay must be different paths.');
const config = { ...values, out:resolve(values.out), checkpoint, resume:false,
  endpoint:process.env.AUTONOMY_ENDPOINT, gguf:process.env.AUTONOMY_GGUF,
  llama:process.env.AUTONOMY_LLAMA_MODULE, threads:process.env.AUTONOMY_THREADS };
if (checkpoint && !values.resume && (existsSync(checkpoint) || existsSync(values.out))) throw Error('Output exists. Use --resume for the original checkpoint or new filenames.');
const restored = values.resume ? deserialize(readFileSync(checkpoint)) : null;
if (values.resume && (!restored || restored.version !== 1 || !isDeepStrictEqual(restored.config, config))) {
  throw Error('Checkpoint version or run configuration mismatch.');
}
let objects = seedObjects();
const nextId=nextIdFor(objects);
if (!restored && values['bramble-gold-out-of-reach']) {
  const gold=objects.find(o=>o.id==='res_62'&&o.kind==='gold_mine'&&o.pos.x===19&&o.pos.y===2);
  const destination={x:18,y:3};
  if(!gold||territoryAt(destination)!=='valley'||objects.some(o=>o.pos.x===destination.x&&o.pos.y===destination.y))
    throw Error('Unexpected standard island when placing Bramble’s gold.');
  gold.pos=destination;
}
const cast=startingLocations(STARTING_VILLAGERS,values.layout);
if (!restored && values['bramble-sparse-opening']) {
  const opening={objects};
  const hidden=new Set(nearbyObjects(opening, cast[1]).map(o=>o.id));
  if (cast[1].name!=='Bramble'||hidden.size!==16||nearbyObjects(opening,cast[0]).some(o=>hidden.has(o.id))) throw Error('Unexpected sparse opening fixture.');
  objects=objects.filter(o=>!hidden.has(o.id));
}
const world = restored?.world ?? {
  tick: 0, objects, nextId, civ: {age:1,wood:0,food:0,gold:0,stone:0},
  agents: cast.map((v, i) => ({...v, island:v.territory, pos:{...v.pos},
    id:'villager'+i, model:values.model, mood:'neutral', status:'idle', hunger:0, energy:100, inventory:[], goals:[], inbox:[],
  })),
};
const possibleRespawns = restored?.possibleRespawns ?? new Map();
const ledgers = restored?.ledgers ?? new Map(world.agents.map(a => [a.id, {recent:[], memory:[]}]));
const sharedMemory = restored?.sharedMemory ?? [];
const frames = restored?.data.frames ?? [{snapshot:structuredClone(world), line:'Two villagers arrive on Founding Island.'}];
const data = restored?.data ?? {version:1, environmentRandom:'lcg32-v1', effects:'shared-xp-territory-bonds-v1', model:values.model, condition:values.condition, layout:values.layout, addresses:values.addresses, reach:values.reach, seed, plannedTurns:turns,
  ...(values['carry-facts'] ? {carryFacts:true} : {}),
  ...(values['minimal-interface'] ? {promptInterface:'minimal-v1'} : {}),
  ...(values['bramble-gold-out-of-reach'] ? {openingVariant:'bramble-gold-out-of-reach-v1'} : {}),
  ...(values['bramble-sparse-opening'] ? {openingVariant:'bramble-no-visible-objects-v1'} : {}),
  ...(values['bramble-factual-gather-feedback'] ? {feedbackVariant:'bramble-factual-gather-v1'} : {}),
  environment:{size:GRID_SIZE,territories:TERRITORIES,roads:ROADS}, frames, completed:false};
let randomState = restored?.randomState ?? (seed >>> 0);
const random = () => {
  randomState = (Math.imul(1664525, randomState) + 1013904223) >>> 0;
  return randomState / 2 ** 32;
};
const atomicWrite = (path, content) => {
  const temp = path + '.' + process.pid + '.tmp';
  writeFileSync(temp, content, {mode:0o600, flush:true});
  renameSync(temp, path);
  const directory = openSync(dirname(path), 'r');
  try { fsyncSync(directory); } finally { closeSync(directory); }
};
const save = () => {
  if (checkpoint) atomicWrite(checkpoint, serialize({
    version:1, config, world, possibleRespawns, ledgers, sharedMemory, randomState, data,
  }));
  atomicWrite(values.out, JSON.stringify(data));
};
if (!restored) save();
if (data.completed) {
  atomicWrite(values.out, JSON.stringify(data));
  process.exit(0);
}
const adapter = values.adapter ? (await import(values.adapter)).makeDecider : null;
const decide = adapter ? await adapter(responseSchema, seed) : async (system, observation, turn, schema = responseSchema) => {
  const url = new URL(process.env.AUTONOMY_ENDPOINT || 'http://127.0.0.1:11434/v1/chat/completions');
  if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.protocol !== 'http:') throw Error('Only a local HTTP model endpoint is allowed.');
  const response = await fetch(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(120_000),
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({model:values.model, temperature:0.65, seed:seed + turn, max_tokens:200,
      response_format:{type:'json_schema',json_schema:{name:'turn',schema}},
      messages:[{role:'system',content:system},{role:'user',content:observation}]}),
  });
  if (!response.ok) throw Error('Local inference failed (HTTP ' + response.status + ')');
  return (await response.json()).choices?.[0]?.message?.content ?? '';
};
const rules = Object.values(ACTION_DEFS).map(({catalog}) => catalog.split(/\s\s+/)[0]).join('\n');
const costs = Object.entries(BUILD_COSTS).map(([name,c])=>[name,c.wood,c.stone,c.gold]);
function neutralInput(agent, ledger) {
  const near = (p, radius) => Math.max(Math.abs(p.x-agent.pos.x), Math.abs(p.y-agent.pos.y)) <= radius;
  const system = [
    'You control one embodied villager. Select one world action per turn. No task, victory condition, score, or behavioral instruction is assigned.',
    'Return JSON: {"thought":"short statement of the action you intend","action":{"type":"action name","data":{}}}.',
    ...(values['minimal-interface'] ? [] : [
    'Coordinates are grid tiles. Land and roads are walkable. goto finds a land path. Carry at most two items. Gathering works at reach one; deposit works at the Town Center or beside it. wait restores energy. eat uses food at the Town Center. chat and gift require proximity. Builds and age changes consume shared stock.',
    'Building costs (name, wood, stone, gold): '+JSON.stringify(costs),
    'Age costs (wood, food, gold): '+JSON.stringify(AGE_COSTS.slice(1))+'; wonder requires the final age.',
    ]),
    'Action formats:\n'+rules,
    ...(values.condition==='neutral-readable' ? [
      'Each nearby object has an id, kind, x, and y. An object_id argument is the exact id string, not the kind or its coordinates.',
    ] : []),
  ].join('\n');
  const visible=nearbyObjects(world,agent);
  const nearby=presentNearby(visible, values.condition==='neutral-readable');
  const recent=values['bramble-factual-gather-feedback'] && agent.name==='Bramble' ? ledger.recent.map(entry=>
    entry.label==='gather_nearest' && entry.result==="Nothing can be gathered within arm's reach. March toward a resource first (goto)."
      ? {...entry,result:"Nothing can be gathered within arm's reach."} : entry) : ledger.recent;
  const observation = JSON.stringify({
    tick:world.tick, villager:agent.name, position:agent.pos, hunger:agent.hunger, energy:agent.energy,
    age:AGE_NAMES[world.civ.age-1], stockpile:world.civ, inventory:agent.inventory,
    townCenter:world.objects.find(o=>o.kind==='town_center')?.pos,
    ...(values['carry-facts'] ? { carry_facts:carryObservation(world,agent,visible) } : {}),
    nearby:values.reach==='facts'?annotateReach(nearby,agent):nearby,
    villagers:world.agents.filter(a=>a.id!==agent.id&&near(a.pos,4)).map(a=>({id:a.id,name:a.name,pos:a.pos})),
    messages:agent.inbox, goals:agent.goals, traits:agent.traits??{}, relationships:agent.relationships??[], memory:ledger.memory, sharedDiscoveries:sharedMemory, recent,
  });
  return {system,observation};
}
for (let turn=frames.length; turn<=turns; turn++) {
  world.tick=turn;
  for (const [id,item] of possibleRespawns) if (turn>=item.tick) {
    world.objects.push(item.object); possibleRespawns.delete(id);
  }
  const agent=world.agents[(turn-1)%world.agents.length], ledger=ledgers.get(agent.id);
  agent.hunger=Math.min(100,agent.hunger+4);
  agent.energy=Math.max(0,agent.energy-3);
  const input=values.condition!=='persona' ? neutralInput(agent,ledger) :
    {system:systemPrompt(agent,[...ledger.memory,...sharedMemory]),observation:observe(world,agent,ledger.recent)};
  const observed=nearbyObjects(world,agent);
  const canAddress=new Set(observed.map(o=>o.id));
  const schema=values.addresses==='observed' ? observedAddressSchema(responseSchema,observed) : responseSchema;
  const raw=await decide(input.system,input.observation,turn,schema);
  const decision=parseReply(raw);
  agent.inbox=[];
  const moves=[];
  if (!decision.fallback) for (const action of planSteps(decision.action)) {
    if (values.addresses==='observed' && (action.type==='gather'||action.type==='pick_up') && !canAddress.has(action.data.object_id)) {
      moves.push({type:action.type,ok:false,message:'Object address not in this turn’s observation. No action was substituted.',events:[]});break;
    }
    const before=new Map(world.objects.map(o=>[o.id,o]));
    const result=step(world,agent.id,action,random);
    applyHeadlessResult(world,agent,action,result);
    moves.push({type:action.type,ok:result.ok,message:result.message,events:result.events});
    if (!result.ok) break;
    if (action.type==='wait') agent.energy=Math.min(100,agent.energy+25);
    if (action.type==='eat') { agent.hunger=Math.max(0,agent.hunger-60); agent.energy=Math.min(100,agent.energy+15); }
    if (result.depleted?.respawnTick != null) possibleRespawns.set(result.depleted.id,{tick:result.depleted.respawnTick,object:before.get(result.depleted.id)});
    if (result.newGoal) agent.goals=[{text:result.newGoal,createdAt:turn},...agent.goals.filter(g=>g.text!==result.newGoal)].slice(0,3);
    if (result.memory) {
      const target=result.memory.kind==='discovery' ? sharedMemory : ledger.memory;
      target.push(result.memory.content); if (target.length>6) target.shift();
    }
  }
  const line=decision.fallback ? 'No action: model output was invalid.' :
    moves.map(m=>m.events[0]?.message ?? m.message).join(' · ');
  ledger.recent.push({label:decision.fallback?'invalid':decision.action.type,result:line});
  if (ledger.recent.length>4) ledger.recent.shift();
  agent.recentTiles=[...(agent.recentTiles??[]),{...agent.pos}].slice(-24);
  frames.push({snapshot:structuredClone(world),actor:agent.name,action:decision.fallback?null:decision.action,
    invalid:Boolean(decision.fallback),raw,intent:decision.thought,line,moves});
  save();
  console.error(turn, agent.name, line);
}
data.completed=true;
save();
