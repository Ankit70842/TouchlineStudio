import express from 'express';
import multer from 'multer';
import path from 'node:path';
import {mkdirSync,writeFileSync,readFileSync,existsSync,renameSync,unlinkSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {bundle} from '@remotion/bundler';
import {selectComposition,renderMedia,renderStill} from '@remotion/renderer';
import {allProjects,allJobs,getProject,putProject,putJob,dataDir} from './store';
import {canApprove,duration,exampleProject,generateScenes,validateProject,validateSchedule,type Job,type Project} from '../src/model';

const app=express();const port=Number(process.env.PORT||4310);const base=`http://127.0.0.1:${port}`;
const media=path.join(dataDir,'media');mkdirSync(media,{recursive:true});
app.use((req,res,next)=>{const origin=req.headers.origin;if(req.path.startsWith('/api')&&origin&&!([base,`http://localhost:${port}`].includes(origin))){res.status(403).json({error:'This local studio accepts requests from its own window only.'});return;}next();});
app.use(express.json({limit:'1mb'}));app.use('/media',express.static(media));
const upload=multer({dest:media,limits:{fileSize:30*1024*1024,files:1},fileFilter:(_req,file,cb)=>{cb(null,['.mp3','.wav','.m4a','.ogg'].includes(path.extname(file.originalname).toLowerCase()));}});
const current=(id:string)=>{const p=getProject(id);if(!p)throw new Error('Project not found.');return p;};
const latestRender=(p:Project)=>allJobs().find(j=>j.kind==='render'&&j.projectId===p.id&&j.version===p.version&&j.status==='completed');
const commit=(p:Project)=>putProject({...p,version:p.version+1,approvedVersion:undefined,updatedAt:new Date().toISOString()});
const newJob=(p:Project,kind:Job['kind']):Job=>({id:randomUUID(),projectId:p.id,version:p.version,title:p.title,kind,status:'pending',progress:0,scheduledAt:new Date().toISOString(),createdAt:new Date().toISOString(),snapshot:structuredClone(p)});
app.get('/api/state',(_req,res)=>res.json({projects:allProjects(),jobs:allJobs(),publishingMode:'dry-run',voiceMode:process.platform==='win32'?'windows':'upload'}));
app.post('/api/projects',(req,res)=>{const p=exampleProject(randomUUID());if(req.body.blank){p.title='Your next football story';p.facts='';p.conclusion='';p.scenes=[];p.demonstration=false;}res.status(201).json(putProject(p));});
app.put('/api/projects/:id',(req,res)=>{const p=current(String(req.params.id));const data=req.body;const next:Project={...p,title:data.title,format:data.format,brand:data.brand,accent:data.accent,facts:data.facts,conclusion:data.conclusion,sources:data.sources,scenes:data.scenes,demonstration:data.demonstration};validateProject(next);res.json(commit(next));});
app.post('/api/projects/:id/generate',(req,res)=>{const p=current(String(req.params.id));res.json(commit({...p,scenes:generateScenes(p)}));});
app.post('/api/projects/:id/audio',upload.single('audio'),(req,res)=>{const p=current(String(req.params.id));if(!req.file)throw new Error('Upload an MP3, WAV, M4A or OGG file (up to 30 MB).');const name=`${randomUUID()}${path.extname(req.file.originalname).toLowerCase()}`;renameSync(req.file.path,path.join(media,name));res.json(commit({...p,audioUrl:`${base}/media/${name}`}));});
app.delete('/api/projects/:id/audio',(req,res)=>res.json(commit({...current(String(req.params.id)),audioUrl:undefined})));
app.post('/api/projects/:id/narrate',async(req,res,next)=>{try{
  if(process.platform!=='win32')throw new Error('Local speech is available on Windows. Upload narration instead.');
  const p=current(String(req.params.id));if(!p.scenes.length)throw new Error('Generate scenes first.');
  const version=p.version;const sceneResults=[] as {scene:Project['scenes'][number];url:string}[];
  // One WAV per scene keeps narration aligned when scene timing changes.
  for(const scene of p.scenes){
    const stem=randomUUID();const input=path.join(media,`${stem}.txt`);const output=path.join(media,`${stem}.wav`);
    const words=[scene.title,scene.body,...scene.rows.map(r=>`${r.label}. ${r.value}. ${r.detail}`)].filter(Boolean).join('. ');writeFileSync(input,words,'utf8');
    await new Promise<void>((resolve,reject)=>{const child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-File',path.resolve('server/speak.ps1'),'-TextPath',input,'-OutputPath',output],{windowsHide:true});let error='';child.stderr.on('data',d=>error+=d.toString());child.on('error',reject);child.on('close',code=>code===0?resolve():reject(new Error(error||'Windows speech could not generate narration.')));});
    unlinkSync(input);sceneResults.push({scene,url:`${base}/media/${stem}.wav`});
  }
  if(current(p.id).version!==version)throw new Error('The project changed while narrating. Generate narration again.');
  const audioByScene=Object.fromEntries(sceneResults.map(r=>[r.scene.id,r.url]));
  // WAV durations are inspected by the renderer media parser before the scene is committed.
  const scenes=sceneResults.map(({scene,url})=>{
    const bytes=readFileSync(path.join(media,url.split('/').pop()!));let offset=12,rate=0,size=0;
    while(offset+8<=bytes.length){const key=bytes.toString('ascii',offset,offset+4);const len=bytes.readUInt32LE(offset+4);if(key==='fmt ')rate=bytes.readUInt32LE(offset+16);if(key==='data')size=len;offset+=8+len+(len%2);}
    return {...scene,seconds:Math.min(30,Math.max(scene.seconds,Math.ceil(size/Math.max(rate,1))+1))};
  });
  const next={...p,scenes,audioUrl:undefined,audioByScene};validateProject(next);res.json(commit(next));
}catch(e){next(e);}});
app.post('/api/projects/:id/render',(req,res)=>{const p=current(String(req.params.id));if(!p.scenes.length)throw new Error('Generate scenes first.');const active=allJobs().find(j=>j.kind==='render'&&j.projectId===p.id&&j.version===p.version&&['pending','running'].includes(j.status));res.json(active||putJob(newJob(p,'render'),randomUUID()));});
app.post('/api/projects/:id/approve',(req,res)=>{const p=current(String(req.params.id));const reason=canApprove(p,latestRender(p));if(reason)throw new Error(reason);res.json(putProject({...p,approvedVersion:p.version}));});
app.post('/api/projects/:id/schedule',(req,res)=>{const p=current(String(req.params.id));const when=req.body.scheduledAt||new Date().toISOString();validateSchedule(p,latestRender(p),when);if(!['instagram','youtube'].includes(req.body.platform))throw new Error('Choose Instagram or YouTube.');const job={...newJob(p,'publish'),platform:req.body.platform,scheduledAt:new Date(when).toISOString()};res.json(putJob(job,`${p.id}:${p.version}:${job.platform}:${job.scheduledAt.slice(0,16)}`));});
app.post('/api/jobs/:id/retry',(req,res)=>{const j=allJobs().find(x=>x.id===req.params.id);if(!j||j.status!=='failed')throw new Error('Only failed jobs can be retried.');res.json(putJob({...j,status:'pending',progress:0,error:undefined}));});
app.get('/api/jobs/:id/package',(req,res)=>{const j=allJobs().find(x=>x.id===req.params.id);if(!j)throw new Error('Job not found.');res.attachment(`publishing-package-${j.id}.json`).json({mode:'dry-run',project:j.snapshot,video:latestRender(j.snapshot)?.output,platform:j.platform,scheduledAt:j.scheduledAt,receipt:j.receipt,caption:`${j.snapshot.title}\n\n${j.snapshot.conclusion}\n\n${j.snapshot.sources.map(s=>`${s.label}: ${s.url}`).join('\n')}`});});

let busy=false;let bundled:Promise<string>|undefined;
async function work(){if(busy)return;const job=allJobs().reverse().find(j=>j.status==='pending'&&Date.parse(j.scheduledAt)<=Date.now());if(!job)return;busy=true;putJob({...job,status:'running'});
try{
  if(job.kind==='publish'){
    const p=current(job.projectId);if(p.version!==job.version)throw new Error('The project changed after scheduling. Review and schedule the new version.');validateSchedule(p,latestRender(p),job.scheduledAt);
    putJob({...job,status:'completed',progress:1,receipt:{mode:'dry-run',simulatedAt:new Date().toISOString(),platform:job.platform!,message:'Simulation completed. No account was contacted and nothing was posted.'}});
  }else{
    bundled??=bundle({entryPoint:path.resolve('src/index.ts')});const serveUrl=await bundled;const inputProps={project:job.snapshot};
    const composition=await selectComposition({serveUrl,id:'FootballVideo',inputProps});const output=path.join(media,`${job.id}.mp4`);
    await renderMedia({serveUrl,composition,inputProps,codec:'h264',outputLocation:output,concurrency:2,onProgress:({progress})=>putJob({...job,status:'running',progress})});
    await renderStill({serveUrl,composition,inputProps,output:path.join(media,`${job.id}.png`),frame:Math.min(30,composition.durationInFrames-1)});
    putJob({...job,status:'completed',progress:1,output:`/media/${job.id}.mp4`});
  }
}catch(e){if(job.kind==='render')bundled=undefined;putJob({...job,status:'failed',error:e instanceof Error?e.message:'Job failed.'});}finally{busy=false;}}
setInterval(()=>void work(),1500);
if(process.argv.includes('--production')){app.use(express.static(path.resolve('dist')));app.get('/{*path}',(_req,res)=>res.sendFile(path.resolve('dist/index.html')));}else{const {createServer}=await import('vite');const vite=await createServer({server:{middlewareMode:true},appType:'spa'});app.use(vite.middlewares);}
app.use((error:Error,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{res.status(400).json({error:error.message||'Request failed.'});});
app.listen(port,'127.0.0.1',()=>console.log(`Touchline studio: ${base}\nPublishing: dry-run. Accounts are not connected.`));
