import { createServer } from 'node:http';
import { constants } from 'node:fs';
import { open, readdir, realpath, stat } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const {values}=parseArgs({ options:{
  'web-dir':{type:'string'}, 'live-file':{type:'string'}, 'replay-dir':{type:'string'},
  port:{type:'string',default:'4173'}, 'pause-ms':{type:'string',default:'90000'},
} });
for(const k of ['web-dir','live-file','replay-dir']){
 if(!values[k])throw Error('Required: --web-dir PATH --live-file PATH --replay-dir PATH [--port PORT]');
}
const port=Number(values.port),pauseMs=Number(values['pause-ms']);
if(!/^\d+$/.test(values.port)||!Number.isInteger(port)||port<0||port>65535||
 !Number.isSafeInteger(pauseMs)||pauseMs<1)throw Error('Invalid port or pause interval.');
const dir=async path=>{
 const target=await realpath(resolve(path));
 if(!(await stat(target)).isDirectory())throw Error('Expected directory.');
 return target;
};
const webDir=await dir(values['web-dir']),replayDir=await dir(values['replay-dir']);
const livePath=join(await dir(dirname(values['live-file'])),basename(values['live-file']));
if(!/^[A-Za-z0-9_-]+\.json$/.test(basename(livePath)))throw Error('Live trace must be a named JSON file.');
if(webDir===replayDir||webDir===dirname(livePath))throw Error('Static and trace directories must differ.');

const limit=12*1024*1024;
const slug=/^[a-z0-9][a-z0-9_-]{0,63}$/;
const publicAssets=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}\.(?:css|js|mjs|svg|png|webp|jpg|jpeg|ico|woff2)$/;
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',
 mjs:'text/javascript; charset=utf-8',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',
 jpeg:'image/jpeg',ico:'image/x-icon',woff2:'font/woff2'};

// Open one published file now; a concurrent atomic rename leaves this handle on the same inode.
async function readPublished(path){
 let fd;
 try{
  fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  const s=await fd.stat();
  if(!s.isFile()||s.size>limit)return null;
  const buffer=Buffer.allocUnsafe(s.size+1);
  let pos=0;
  while(pos<buffer.length){
   const {bytesRead}=await fd.read(buffer,pos,buffer.length-pos,pos);
   if(!bytesRead)break;
   pos+=bytesRead;
  }
  if(pos!==s.size)return null;
  return {bytes:buffer.subarray(0,pos),mtimeMs:s.mtimeMs};
 }catch(e){
  if(['ENOENT','ENOTDIR','EACCES','EPERM','ELOOP'].includes(e.code))return null;
  throw e;
 }finally{await fd?.close();}
}

async function readTrace(path){
 const file=await readPublished(path);
 if(!file)return null;
 let trace;
 try{trace=JSON.parse(file.bytes.toString('utf8'));}catch{return null;}
 if(!trace||trace.version!==1||typeof trace.model!=='string'||!Number.isInteger(trace.seed)||
    typeof trace.completed!=='boolean'||!Number.isInteger(trace.plannedTurns)||trace.plannedTurns<1||
    !Array.isArray(trace.frames)||trace.frames.length<1||trace.frames.length>trace.plannedTurns+1||
    (trace.completed&&trace.frames.length!==trace.plannedTurns+1)||
    !trace.environment||!trace.frames.every(f=>f?.snapshot&&Array.isArray(f.snapshot.agents)&&Array.isArray(f.snapshot.objects)))return null;
 return {...file,trace};
}
function metadata(id,trace){
 return {id,title:id==='current'?'Latest live recording':id.replace(/[-_]/g,' '),
   turns:trace.frames.length-1,seed:trace.seed,model:trace.model};
}

function send(res,status,body,type){
 res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
  'Content-Length':Buffer.byteLength(body)});
 res.end(body);
}
const json=(res,status,data)=>send(res,status,JSON.stringify(data),'application/json; charset=utf-8');
const miss=res=>json(res,404,{error:'Not found'});

const server=createServer(async(req,res)=>{
 try{
  const bound=server.address().port;
  const host=(req.headers.host??'').toLowerCase();
  if(!['localhost','127.0.0.1','localhost:'+bound,'127.0.0.1:'+bound].includes(host))
   return json(res,403,{error:'Loopback only'});
  if(req.method!=='GET'){
   res.setHeader('Allow','GET');
   return json(res,405,{error:'Read only'});
  }
  const path=req.url.split('?')[0];
  if(path==='/api/live'){
   const file=await readTrace(livePath);
   const status=!file?'waiting':file.trace.completed?'complete':Date.now()-file.mtimeMs>=pauseMs?'paused':'live';
   return json(res,200,{status,trace:file?.trace??null});
  }
  if(path==='/api/replays'){
   const names=(await readdir(replayDir,{withFileTypes:true}))
    .filter(e=>e.isFile()&&e.name.endsWith('.json')).map(e=>e.name.slice(0,-5))
    .filter(id=>id!=='current'&&slug.test(id)).sort().slice(0,250);
   const replays=[];
   const active=await readTrace(livePath);
   if(active?.trace.completed)replays.push(metadata('current',active.trace));
   for(const id of names){
    const f=await readTrace(join(replayDir,id+'.json'));
    if(f?.trace.completed)replays.push(metadata(id,f.trace));
   }
   return json(res,200,{replays});
  }
  const prefix='/api/replays/';
  if(path.startsWith(prefix)){
   const id=path.slice(prefix.length);
   if(!slug.test(id))return miss(res);
   const file=await readTrace(id==='current'?livePath:join(replayDir,id+'.json'));
   if(!file?.trace.completed)return miss(res);
   return send(res,200,file.bytes,'application/json; charset=utf-8');
  }
  const name=path==='/'?'index.html':path.slice(1);
  if(!path.startsWith('/')||(name!=='index.html'&&!publicAssets.test(name)))return miss(res);
  const file=await readPublished(join(webDir,name));
  if(!file)return miss(res);
  return send(res,200,file.bytes,types[name.split('.').at(-1)]);
 }catch{
  if(!res.headersSent)json(res,500,{error:'Spectator unavailable'});
  else res.destroy();
 }
});
server.listen(port,'127.0.0.1',()=>console.log('Spectator listening at http://127.0.0.1:'+server.address().port));
