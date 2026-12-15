'use strict';
const byId = (id) => document.getElementById(id);
const timeline = byId('timeline'), canvas = byId('island'), ctx = canvas.getContext('2d');
const play = byId('play'), next = byId('next'), previous = byId('previous');
const ageNames = ['Dark Age','Feudal Age','Castle Age','Imperial Age'];
const colors = {forest:'#3f7c5f',valley:'#899255',hills:'#858193'};
let run, cursor=0, timer;
const project=(x,y)=>[470+(x-y)*16, 42+(x+y)*10.5];
const tiles=(size)=>Array.from({length:size*size},(_,i)=>[i%size,Math.floor(i/size)]).sort((a,b)=>a[0]+a[1]-b[0]-b[1]);
function diamond(x,y,color){
  const [cx,cy]=project(x,y);
  ctx.beginPath();ctx.moveTo(cx,cy-10);ctx.lineTo(cx+16,cy);ctx.lineTo(cx,cy+10);ctx.lineTo(cx-16,cy);ctx.closePath();ctx.fillStyle=color;ctx.fill();
  ctx.strokeStyle='#10282b55';ctx.lineWidth=1;ctx.stroke();
}
function map(s){
  const bg=ctx.createLinearGradient(0,0,0,600);bg.addColorStop(0,'#203f42');bg.addColorStop(1,'#10262d');
  ctx.fillStyle=bg;ctx.fillRect(0,0,940,600);
  const {territories,roads,size}=run.environment, road=new Set(roads.flatMap(r=>r.cells.map(c=>c.x+':'+c.y)));
  for(const [x,y] of tiles(size)){
    const t=territories.find(t=>x>=t.offset.x&&y>=t.offset.y&&x<t.offset.x+t.size&&y<t.offset.y+t.size);
    if(t||road.has(x+':'+y))diamond(x,y,road.has(x+':'+y)?'#c0a579':colors[t.id]||'#5d8069');
  }
  const items=[...s.objects,...s.agents.map(a=>({...a,kind:'villager'}))].sort((a,b)=>a.pos.x+a.pos.y-b.pos.x-b.pos.y);
  for(const o of items){
    const [x,y]=project(o.pos.x,o.pos.y);
    const icon={tree:'♠',berry_bush:'✿',gold_mine:'◆',stone_mine:'▲',town_center:'⌂',house:'⌂',mill:'⌂',barracks:'⌂',watch_tower:'⌂',wonder:'★',cube:'▪',rock:'▲',deer:'•',boar:'•',sheep:'•'}[o.kind];
    if(o.kind==='villager'){
      ctx.beginPath();ctx.arc(x,y-9,9,0,Math.PI*2);ctx.fillStyle=o.color;ctx.fill();ctx.strokeStyle='#121d20';ctx.lineWidth=3;ctx.stroke();
      ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillStyle='#f9e8c4';ctx.strokeStyle='#111d1e';ctx.lineWidth=3;
      ctx.strokeText(o.name,x,y-24);ctx.fillText(o.name,x,y-24);
    } else if(icon){
      ctx.font=o.kind==='town_center'?'bold 35px Georgia':'bold 20px Georgia';ctx.textAlign='center';
      ctx.fillStyle={tree:'#173a32',berry_bush:'#ee97a2',town_center:'#fff1c8',house:'#ffe0a0',gold_mine:'#f5cb70',cube:'#c7b7e9'}[o.kind]||'#c4baa4';
      ctx.fillText(icon,x,y+3);
    }
  }
  ctx.font='600 18px Georgia';ctx.textAlign='left';ctx.fillStyle='#b4c9be';ctx.fillText('Founding Island',28,44);
}
function stop(){clearInterval(timer);timer=undefined;play.textContent=cursor===Number(timeline.max)?'Replay from start':'Play replay';}
function turnOutcome(frame){
 if(frame.invalid)return 'Invalid output';
 if(!frame.moves?.length)return 'No action';
 if(frame.moves.every(move=>move.ok))return 'Accepted';
 return 'Rejected';
}
function render(){
  const f=run.frames[cursor], s=f.snapshot;
  timeline.value=cursor;byId('turn').textContent='Turn '+cursor+' / '+timeline.max;
  byId('age').textContent=ageNames[s.civ.age-1];
  byId('stock').textContent=['Wood','Food','Gold','Stone'].map(n=>n+' '+s.civ[n.toLowerCase()]).join('  ·  ');
  byId('legend').replaceChildren(...s.agents.map(a=>{
    const label=document.createElement('span');
    label.textContent=a.name+' ('+a.pos.x+', '+a.pos.y+') · carries '+(a.inventory?.length?a.inventory.join(', '):'nothing');
    return label;
  }));
  const detail=document.createElement('small');detail.textContent=f.actor ? 'Turn '+s.tick+' · '+f.actor+' · '+(f.action?.type??'no action')+' · '+turnOutcome(f) : 'Opening state';
  byId('current').replaceChildren(detail,document.createTextNode(f.line));
  byId('action-detail').textContent=f.action?JSON.stringify(f.action,null,2):f.invalid?'No valid action was executed.':'No action at the opening state.';
  const elapsed=run.frames.slice(1,cursor+1);
  byId('villager-turns').replaceChildren(...s.agents.map(a=>{
    const own=elapsed.filter(frame=>frame.actor===a.name);
    const pill=document.createElement('span');
    pill.textContent=a.name+': '+own.length+(own.length===1?' turn':' turns')+' · '+own.filter(frame=>turnOutcome(frame)==='Accepted').length+' accepted';
    return pill;
  }));
  byId('history').replaceChildren(...run.frames.slice(Math.max(0,cursor-9),cursor).reverse().map(frame=>{
    const li=document.createElement('li');
    if(frame.actor){
      const label=document.createElement('strong');
      label.textContent='Turn '+frame.snapshot.tick+' · '+frame.actor+' · '+turnOutcome(frame)+': ';
      li.append(label);
    }
    li.append(document.createTextNode(frame.line));
    return li;
  }));
  previous.disabled=cursor===0;next.disabled=cursor===Number(timeline.max);map(s);
}
function seek(value){cursor=value;render();}
play.onclick=()=>{
  if(timer){stop();return;}
  if(cursor===Number(timeline.max))seek(0);
  play.textContent='Pause';timer=setInterval(()=>{seek(cursor+1);if(cursor===Number(timeline.max))stop();},950);
};
next.onclick=()=>{stop();seek(cursor+1);};previous.onclick=()=>{stop();seek(cursor-1);};
timeline.oninput=()=>{stop();seek(Number(timeline.value));};
const files={'long-baseline':'long-run-seed17.json','long-carry':'long-run-seed17-carry.json',persona:'persona-excerpt.json','neutral-readable':'readable-objects.json',neutral:'founding-island.json','split-free':'split-free.json','split-observed':'split-observed.json',
 'model-1p5b-17':'reach-facts.json','model-3b-17':'scale-3b-seed17.json',
 'model-1p5b-42':'scale-1p5b-seed42.json','model-3b-42':'scale-3b-seed42.json'};
let loadVersion=0;
async function load(condition){
 const version=++loadVersion;
 stop();play.disabled=previous.disabled=next.disabled=timeline.disabled=true;
 byId('provenance').textContent='Loading the recorded experiment…';
 const file=files[condition];
 try {
  const embedded=typeof OFFLINE_RECORDINGS!=='undefined'?OFFLINE_RECORDINGS[condition]:null;
  const data=embedded??await fetch(file).then(r=>{if(!r.ok)throw Error(r.status);return r.json();});
  if(version!==loadVersion)return;
  if(data.version!==1||!data.frames?.length)throw Error('Invalid recording');
  byId('download').href=embedded ? 'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(data)) : file;
  byId('download').download=file;
  run=data;cursor=0;play.disabled=timeline.disabled=run.frames.length<2;timeline.max=run.frames.length-1;stop();
  byId('provenance').textContent='Recorded model run · '+run.model+' · seed '+run.seed+' · '+(run.layout==='split'?'separate starts':'shared territory')+' · '+timeline.max+' turns'+(run.carryFacts?' · added carry facts':'')+(run.completed?'':' · partial recording');
  const turns=run.frames.slice(1), success=turns.filter(f=>f.moves.length&&f.moves.every(m=>m.ok)).length;
  const kinds=new Set(turns.filter(f=>f.action).map(f=>f.action.type));
  const invalid=turns.filter(f=>f.invalid).length;
  byId('result').textContent='Observed in this recording: '+success+'/'+turns.length+' turns executed successfully; '+kinds.size+' action types selected; '+invalid+' invalid model outputs. Final age: '+ageNames[run.frames[run.frames.length-1].snapshot.civ.age-1]+'.';
  render();
 } catch {
  if(version===loadVersion) byId('provenance').textContent='Recording unavailable. Serve this directory over HTTP and check that the run JSON files are alongside this page.';
 }
}
byId('run').onchange=()=>load(byId('run').value);
load(byId('run').value);

byId('comparison').addEventListener('toggle',async()=>{
 if(!byId('comparison').open || byId('compare-output').childElementCount)return;
 const out=byId('compare-output');
 try{
  const data=typeof OFFLINE_RECORDINGS!=='undefined'?OFFLINE_RECORDINGS:
   Object.fromEntries(await Promise.all([['split-free','split-free.json'],['split-observed','split-observed.json']].map(async ([k,file])=>[k,await fetch(file).then(r=>{if(!r.ok)throw Error(r.status);return r.json();})])));
  const a=data['split-free'],b=data['split-observed'];
  if(a.model!==b.model || a.seed!==b.seed || JSON.stringify(a.frames[0].snapshot)!==JSON.stringify(b.frames[0].snapshot))throw Error('Unmatched observations');
  const count=Math.min(a.frames.length,b.frames.length)-1;
  const table=document.createElement('table'),make=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value});
  const head=table.createTHead().insertRow();
  ['First '+count+' turns','Accepted','Unknown or unseen ID','Movement turns'].forEach(s=>head.append(make('th',s)));
  for(const [label,data] of [['Free-text IDs',a],['Observed IDs',b]]){
   const f=data.frames.slice(1,count+1);
   const accepted=f.filter(x=>x.moves.length&&x.moves.every(m=>m.ok)).length;
   const unknown=f.filter(x=>x.moves.some(m=>!m.ok&&/no resource with that id|object address not in/i.test(m.message))).length;
   const movement=f.filter(x=>x.moves.some(m=>m.ok&&m.events.some(e=>e.type==='move'))).length;
   const row=table.insertRow();row.append(make('th',label),make('td',accepted),make('td',unknown),make('td',movement));
  }
  out.replaceChildren(table,make('p','Same split spawn, model and sampling seed. One short run per condition. An accepted action is not necessarily useful.'));
 }catch{out.textContent='Comparable recordings unavailable.';}
});

byId('model-comparison').addEventListener('toggle',async()=>{
 const details=byId('model-comparison'),out=byId('model-output');
 if(!details.open||out.childElementCount)return;
 try{
  const keys=['model-1p5b-17','model-3b-17','model-1p5b-42','model-3b-42'];
  const runs=await Promise.all(keys.map(k=>typeof OFFLINE_RECORDINGS!=='undefined'?OFFLINE_RECORDINGS[k]:
   fetch(files[k]).then(r=>{if(!r.ok)throw Error(r.status);return r.json();})));
  const table=document.createElement('table');
  const entry=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  const head=table.createTHead().insertRow();
  ['Model','Seed','Accepted','Position changed','Deposit turns'].forEach(text=>head.append(entry('th',text)));
  for(const r of runs){
   if(!r.completed)throw Error('Incomplete run');
   const turns=r.frames.slice(1);
   const accepted=turns.filter(x=>x.moves.length&&x.moves.every(m=>m.ok)).length;
   const moved=turns.filter((x,i)=>x.snapshot.agents.some(a=>{const b=r.frames[i].snapshot.agents.find(o=>o.id===a.id);return b&&(a.pos.x!==b.pos.x||a.pos.y!==b.pos.y);})).length;
   const deposited=turns.filter(x=>x.moves.some(m=>m.ok&&m.type==='deposit')).length;
   const row=table.insertRow();
   row.append(entry('th',r.model),entry('td',r.seed),entry('td',accepted+'/'+turns.length),entry('td',moved),entry('td',deposited));
  }
  out.replaceChildren(table,entry('p','Two short paired seeds in the same simulated world. Not proof of a general model-size effect.'));
 }catch{out.textContent='Model comparison unavailable.';}
});

byId('carry-comparison').addEventListener('toggle',async()=>{
 const details=byId('carry-comparison'),out=byId('carry-output');
 if(!details.open||out.childElementCount)return;
 try{
  const table=document.createElement('table');
  const add=(row,tag,label)=>{const cell=document.createElement(tag);cell.textContent=label;row.append(cell);};
  const head=table.createTHead().insertRow();
  ['Observation','Accepted','Position changed','Inventory full','Deposits'].forEach(label=>add(head,'th',label));
  const conditions=['long-baseline','long-carry'];
  const [baseline,carry]=await Promise.all(conditions.map(k=>typeof OFFLINE_RECORDINGS!=='undefined'?OFFLINE_RECORDINGS[k]:fetch(files[k]).then(r=>{if(!r.ok)throw Error(r.status);return r.json();})));
  if(!baseline.completed||!carry.completed||baseline.carryFacts||!carry.carryFacts||baseline.frames.length!==carry.frames.length
    ||baseline.model!==carry.model||baseline.seed!==carry.seed
    ||JSON.stringify(baseline.frames[0].snapshot)!==JSON.stringify(carry.frames[0].snapshot)) throw Error('Unmatched recordings');
  const body=table.createTBody();
  for(const [label,trace] of [['Baseline',baseline],['Carry facts',carry]]){
   const turns=trace.frames.slice(1);
   const row=body.insertRow();
   add(row,'th',label);
   add(row,'td',turns.filter(f=>turnOutcome(f)==='Accepted').length+'/'+turns.length);
   add(row,'td',turns.filter((f,i)=>f.snapshot.agents.some(a=>{
     const b=trace.frames[i].snapshot.agents.find(o=>o.id===a.id);
     return b&&(a.pos.x!==b.pos.x||a.pos.y!==b.pos.y);
   })).length);
   add(row,'td',turns.filter(f=>f.moves.some(m=>!m.ok&&m.message.includes('carrying enough'))).length);
   add(row,'td',turns.filter(f=>f.moves.some(m=>m.ok&&m.type==='deposit')).length);
  }
  const note=document.createElement('p');note.textContent='One matched seed, 24 turns each. Neither run stocked the town. The baseline resumed at turn 17 without changing the earlier turns.';
  out.replaceChildren(table,note);
 }catch{out.textContent='Comparable 24-turn recordings unavailable.';}
});
