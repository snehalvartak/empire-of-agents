/**
 * Observe model-driven villagers without player commands or scenario objectives.
 * The model may only emit typed world actions; it has no shell, network tools, or filesystem.
 * Usage: node scripts/autonomy-run.mjs --model qwen2.5:1.5b --turns 40 --out neutral.json
 * Defaults to a local Ollama OpenAI-compatible endpoint. A local GGUF adapter is also supported.
 */
import { parseArgs } from 'node:util';
import { renameSync, writeFileSync } from 'node:fs';
import { applyHeadlessResult } from './headless-effects.mjs';
import { presentNearby } from './resource-references.mjs';
import { annotateReach, nearbyObjects, observedAddressSchema, startingLocations } from './observation-addresses.mjs';
import { ACTION_DEFS } from '../src/sim/actions.ts';
import { parseReply, systemPrompt } from '../src/sim/brain.ts';
import { seedObjects, nextIdFor, STARTING_VILLAGERS, observe, step, planSteps, TERRITORIES, ROADS, GRID_SIZE, AGE_NAMES, AGE_COSTS, BUILD_COSTS } from '../src/sim/world.ts';

const { values } = parseArgs({ options: {
  model: { type: 'string', default: 'qwen2.5:1.5b' },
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
const responseSchema = { type: 'object', additionalProperties: false, required: ['thought','action'], properties: {
  thought: { type: 'string', description: 'Brief statement of intended action' },
  action: { type: 'object', additionalProperties: false, required: ['type','data'], properties: {
    type: { type: 'string', enum: Object.keys(ACTION_DEFS) },
    data: { type: 'object', additionalProperties: true },
  }},
}};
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
const objects = seedObjects();
const world = {
  tick: 0, objects, nextId: nextIdFor(objects), civ: {age:1,wood:0,food:0,gold:0,stone:0},
  agents: startingLocations(STARTING_VILLAGERS,values.layout).map((v, i) => ({...v, island:v.territory, pos:{...v.pos},
    id:'villager'+i, model:values.model, mood:'neutral', status:'idle', hunger:0, energy:100, inventory:[], goals:[], inbox:[],
  })),
};
const possibleRespawns = new Map();
const ledgers = new Map(world.agents.map(a => [a.id, {recent:[], memory:[]}]));
const sharedMemory = [];
const frames = [{snapshot:structuredClone(world), line:'Two villagers arrive on Founding Island.'}];
const data = {version:1, effects:'shared-xp-territory-bonds-v1', model:values.model, condition:values.condition, layout:values.layout, addresses:values.addresses, reach:values.reach, seed, plannedTurns:turns,
  environment:{size:GRID_SIZE,territories:TERRITORIES,roads:ROADS}, frames, completed:false};
const save = () => {
  const temp = values.out + '.' + process.pid + '.tmp';
  writeFileSync(temp, JSON.stringify(data));
  renameSync(temp, values.out);
};
save();
const rules = Object.values(ACTION_DEFS).map(({catalog}) => catalog.split(/\s\s+/)[0]).join('\n');
const costs = Object.entries(BUILD_COSTS).map(([name,c])=>[name,c.wood,c.stone,c.gold]);
function neutralInput(agent, ledger) {
  const near = (p, radius) => Math.max(Math.abs(p.x-agent.pos.x), Math.abs(p.y-agent.pos.y)) <= radius;
  const system = [
    'You control one embodied villager. Select one world action per turn. No task, victory condition, score, or behavioral instruction is assigned.',
    'Return JSON: {"thought":"short statement of the action you intend","action":{"type":"action name","data":{}}}.',
    'Coordinates are grid tiles. Land and roads are walkable. goto finds a land path. Carry at most two items. Gathering works at reach one; deposit works at the Town Center or beside it. wait restores energy. eat uses food at the Town Center. chat and gift require proximity. Builds and age changes consume shared stock.',
    'Building costs (name, wood, stone, gold): '+JSON.stringify(costs),
    'Age costs (wood, food, gold): '+JSON.stringify(AGE_COSTS.slice(1))+'; wonder requires the final age.',
    'Action formats:\n'+rules,
    ...(values.condition==='neutral-readable' ? [
      'Each nearby object has an id, kind, x, and y. An object_id argument is the exact id string, not the kind or its coordinates.',
    ] : []),
  ].join('\n');
  const nearby=presentNearby(nearbyObjects(world,agent), values.condition==='neutral-readable');
  const observation = JSON.stringify({
    tick:world.tick, villager:agent.name, position:agent.pos, hunger:agent.hunger, energy:agent.energy,
    age:AGE_NAMES[world.civ.age-1], stockpile:world.civ, inventory:agent.inventory,
    townCenter:world.objects.find(o=>o.kind==='town_center')?.pos,
    nearby:values.reach==='facts'?annotateReach(nearby,agent):nearby,
    villagers:world.agents.filter(a=>a.id!==agent.id&&near(a.pos,4)).map(a=>({id:a.id,name:a.name,pos:a.pos})),
    messages:agent.inbox, goals:agent.goals, traits:agent.traits??{}, relationships:agent.relationships??[], memory:ledger.memory, sharedDiscoveries:sharedMemory, recent:ledger.recent,
  });
  return {system,observation};
}
for (let turn=1; turn<=turns; turn++) {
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
    const result=step(world,agent.id,action);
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
