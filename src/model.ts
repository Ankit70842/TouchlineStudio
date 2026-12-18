export const formats = ['stat', 'comparison', 'ranking', 'quiz', 'timeline', 'chart'] as const;
export type Format = typeof formats[number];
export type Row = {label: string; value: string; detail: string};
export type Scene = {id: string; kind: Format | 'headline'; title: string; body: string; seconds: number; rows: Row[]};
export type Source = {label: string; url: string; verified: boolean};
export type Project = {id: string; title: string; format: Format; brand: string; accent: string; facts: string; conclusion: string; sources: Source[]; scenes: Scene[]; demonstration: boolean; audioUrl?: string; audioByScene?: Record<string,string>; version: number; approvedVersion?: number; createdAt: string; updatedAt: string};
export type Job = {id: string; projectId: string; version: number; title: string; kind: 'render'|'publish'; platform?: 'instagram'|'youtube'; status: 'pending'|'running'|'completed'|'failed'; progress: number; scheduledAt: string; createdAt: string; error?: string; output?: string; receipt?: {mode: 'dry-run'; simulatedAt: string; platform: string; message: string}; snapshot: Project};
export const formatNames: Record<Format,string> = {stat:'Stat story',comparison:'Player comparison',ranking:'Ranked list',quiz:'Football quiz',timeline:'Career timeline',chart:'Chart explainer'};

export function parseFacts(text: string): Row[] {
  return text.split('\n').filter(s=>s.trim()).slice(0,8).map(line=>{const [label='',value='',...detail]=line.split('|').map(s=>s.trim()); return {label,value,detail:detail.join(' | ')};});
}
export function generateScenes(project: Pick<Project,'title'|'facts'|'format'|'conclusion'>): Scene[] {
  const rows=parseFacts(project.facts);
  if(!rows.length) throw new Error('Add at least one fact before generating scenes.');
  const opener: Scene={id:'opening',kind:'headline',title:project.title,body:'',seconds:4,rows:[]};
  const content: Scene[]= project.format==='quiz'
    ? rows.map((r,i)=>({id:`clue-${i}`,kind:'quiz',title:`Clue ${i+1}`,body:r.label,seconds:4,rows:[]}))
    : project.format==='stat'
      ? rows.map((r,i)=>({id:`fact-${i}`,kind:'stat',title:r.label,body:r.detail,seconds:5,rows:[r]}))
      : [{id:'evidence',kind:project.format,title:formatNames[project.format],body:'',seconds:Math.max(8,rows.length*3),rows}];
  return [opener,...content,{id:'closing',kind:'headline',title:project.conclusion || 'What do you think?',body:'',seconds:5,rows:[]}];
}
export const duration = (p: Pick<Project,'scenes'>) => p.scenes.reduce((n,s)=>n+s.seconds,0);

export function validateProject(value: unknown): asserts value is Project {
  if(!value || typeof value!=='object') throw new Error('Invalid project.');
  const p=value as Project;
  const text=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max;
  if(!text(p.title,100)||!p.title.trim()) throw new Error('Use a title between 1 and 100 characters.');
  if(!formats.includes(p.format)||!text(p.brand,40)||!/^#[0-9a-f]{6}$/i.test(p.accent)) throw new Error('Check format, brand and accent color.');
  if(!text(p.facts,4000)||!text(p.conclusion,180)||typeof p.demonstration!=='boolean') throw new Error('Check facts and conclusion.');
  if(!Array.isArray(p.sources)||p.sources.length>12) throw new Error('Use at most 12 sources.');
  for(const s of p.sources) {if(!text(s.label,120)||!text(s.url,2048)||typeof s.verified!=='boolean') throw new Error('Invalid source.'); if(s.url&&!/^https?:\/\/[^\s]+$/i.test(s.url)) throw new Error('Source links must use http or https.');}
  if(!Array.isArray(p.scenes)||p.scenes.length>20) throw new Error('Use at most 20 scenes.');
  for(const s of p.scenes) {
    if(!text(s.id,100)||!['headline',...formats].includes(s.kind)||!text(s.title,180)||!text(s.body,400)||!Number.isFinite(s.seconds)||s.seconds<2||s.seconds>30) throw new Error('Check scene text and duration (2–30 seconds).');
    if(!Array.isArray(s.rows)||s.rows.length>8||s.rows.some(r=>!text(r.label,80)||!text(r.value,40)||!text(r.detail,160))) throw new Error('Check scene rows.');
  }
  if(duration(p)>180) throw new Error('Keep videos within 180 seconds.');
}
export function canApprove(p:Project,render?:Job): string|undefined {
  if(!p.scenes.length) return 'Generate scenes first.';
  if(!p.demonstration&&!p.sources.some(s=>s.verified&&s.url)) return 'Verify at least one source before approval.';
  if(!render||render.status!=='completed'||render.version!==p.version) return 'Export the current version before approval.';
}
export function validateSchedule(p:Project, render:Job|undefined, when:string):void {
  const reason=canApprove(p,render); if(reason) throw new Error(reason);
  if(p.approvedVersion!==p.version) throw new Error('Review and approve the current export first.');
  if(!Number.isFinite(Date.parse(when))) throw new Error('Select a valid date and time.');
}
export function exampleProject(id:string): Project {
  const date=new Date().toISOString();
  const p:Project={id,title:'Same points. A different story.',format:'comparison',brand:'TOUCHLINE',accent:'#ff784f',facts:'Northbridge FC | 42 | 18 matches\nEastport FC | 42 | 18 matches\nGoal difference | +18 vs +6 | Points alone do not tell the whole story',conclusion:'Look beyond the league position.',sources:[],scenes:[],demonstration:true,version:1,createdAt:date,updatedAt:date};
  p.scenes=generateScenes(p);return p;
}
