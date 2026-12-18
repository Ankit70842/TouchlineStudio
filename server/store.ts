import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {exampleProject, type Project, type Job} from '../src/model';
export const dataDir=path.resolve(process.env.FOOTBALL_DATA_DIR||'data');
mkdirSync(dataDir,{recursive:true});
export const db=new DatabaseSync(path.join(dataDir,'studio.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, fingerprint TEXT UNIQUE NOT NULL, body TEXT NOT NULL);`);
export const allProjects=()=>db.prepare('SELECT body FROM projects ORDER BY rowid DESC').all().map(r=>JSON.parse(r.body as string) as Project);
export const allJobs=()=>db.prepare('SELECT body FROM jobs ORDER BY rowid DESC').all().map(r=>JSON.parse(r.body as string) as Job);
export const getProject=(id:string)=>allProjects().find(p=>p.id===id);
export function putProject(p:Project) {db.prepare('INSERT INTO projects(id,body) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(p.id,JSON.stringify(p));return p;}
export function putJob(job:Job, fingerprint?:string) {
  if(fingerprint) {const existing=db.prepare('SELECT body FROM jobs WHERE fingerprint=?').get(fingerprint);if(existing) return JSON.parse(existing.body as string) as Job;db.prepare('INSERT INTO jobs(id,fingerprint,body) VALUES(?,?,?)').run(job.id,fingerprint,JSON.stringify(job));}
  else db.prepare('UPDATE jobs SET body=? WHERE id=?').run(JSON.stringify(job),job.id);
  return job;
}
if(!allProjects().length) putProject(exampleProject(randomUUID()));
for(const job of allJobs().filter(j=>j.status==='running')) putJob({...job,status:'failed',error:'The server stopped during this job. Retry when ready.'});
