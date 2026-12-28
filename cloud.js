'use strict';
/* Cloud save — v11 login + Vercel direct connection.
   Same-origin /api/projects + /api/media (Vercel serverless) hold the
   Supabase key server-side; login session is in httpOnly cookies and
   projects/media are scoped to the signed-in user. Guest mode = local
   IndexedDB only, cloud off. Offline = local fallback, sync on reconnect. */
(function(global){
const DEFAULT_URL='https://bgklyojukodfovlxityq.supabase.co';
const KEY_STORE='tls_supabase_anon_key',URL_STORE='tls_supabase_url',MODE_STORE='tls_cloud_mode'; /* legacy manual-mode keys, cleaned on load */
let directDown=false; /* /api said env not set: stop retrying this session */
const SQL=[
"-- Tamil Lyric Studio v11 — login + per-user cloud (run once in Supabase SQL Editor)",
"create table if not exists public.studio_projects (",
"  id text primary key,",
"  name text not null,",
"  state jsonb not null,",
"  liked jsonb not null default '[]'::jsonb,",
"  saved boolean not null default false,",
"  thumb text,",
"  media jsonb not null default '[]'::jsonb,",
"  updated_at timestamptz not null default now()",
");",
"alter table public.studio_projects add column if not exists user_id text;",
"create index if not exists studio_projects_user_idx on public.studio_projects (user_id, updated_at desc);",
"alter table public.studio_projects enable row level security;",
"-- remove old open anon access; only the signed-in owner can touch rows",
"drop policy if exists \"studio anon select\" on public.studio_projects;",
"drop policy if exists \"studio anon insert\" on public.studio_projects;",
"drop policy if exists \"studio anon update\" on public.studio_projects;",
"drop policy if exists \"studio anon delete\" on public.studio_projects;",
"drop policy if exists \"studio owner select\" on public.studio_projects;",
"drop policy if exists \"studio owner insert\" on public.studio_projects;",
"drop policy if exists \"studio owner update\" on public.studio_projects;",
"drop policy if exists \"studio owner delete\" on public.studio_projects;",
"-- user_id is null = legacy v10 row (pre-login): first signed-in sync claims it, then owner-only",
"create policy \"studio owner select\" on public.studio_projects for select to authenticated using (user_id is null or auth.uid()::text = user_id);",
"create policy \"studio owner insert\" on public.studio_projects for insert to authenticated with check (auth.uid()::text = user_id);",
"create policy \"studio owner update\" on public.studio_projects for update to authenticated using (user_id is null or auth.uid()::text = user_id) with check (auth.uid()::text = user_id);",
"create policy \"studio owner delete\" on public.studio_projects for delete to authenticated using (user_id is null or auth.uid()::text = user_id);",
"",
"-- Media files: create private bucket first:",
"-- Dashboard > Storage > New bucket > name: studio-media (private), then run:",
"drop policy if exists \"studio media select\" on storage.objects;",
"drop policy if exists \"studio media insert\" on storage.objects;",
"drop policy if exists \"studio media update\" on storage.objects;",
"drop policy if exists \"studio media delete\" on storage.objects;",
"drop policy if exists \"studio media owner select\" on storage.objects;",
"drop policy if exists \"studio media owner insert\" on storage.objects;",
"drop policy if exists \"studio media owner update\" on storage.objects;",
"drop policy if exists \"studio media owner delete\" on storage.objects;",
"create policy \"studio media owner select\" on storage.objects for select to authenticated using (bucket_id='studio-media' and (storage.foldername(name))[1] = auth.uid()::text);",
"create policy \"studio media owner insert\" on storage.objects for insert to authenticated with check (bucket_id='studio-media' and (storage.foldername(name))[1] = auth.uid()::text);",
"create policy \"studio media owner update\" on storage.objects for update to authenticated using (bucket_id='studio-media' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id='studio-media' and (storage.foldername(name))[1] = auth.uid()::text);",
"create policy \"studio media owner delete\" on storage.objects for delete to authenticated using (bucket_id='studio-media' and (storage.foldername(name))[1] = auth.uid()::text);"
].join('\n');

function store(){try{return global.localStorage}catch(e){return null}}
/* Legacy manual anon-key mode removed in v11 (login + Vercel direct only):
   wipe any stored key so it cannot linger in the browser. */
(function(){const s=store();if(s){s.removeItem(KEY_STORE);s.removeItem(URL_STORE);s.removeItem(MODE_STORE)}})();
const loggedIn=()=>!!(global.TLSAuth&&TLSAuth.user);
const isDirect=()=>!directDown;
const configured=()=>loggedIn()&&!directDown;

/* ---- pure conversions / merge (unit-testable) ---- */
function projectToRow(p){
 return {id:p.id,name:p.name,state:p.state||{},liked:p.liked||[],saved:!!p.saved,
  thumb:p.thumb||null,media:p.mediaRefs||[],updated_at:new Date(p.updated||Date.now()).toISOString()};
}
function rowToProject(r){
 return {id:r.id,name:r.name,state:r.state||{},liked:r.liked||[],saved:!!r.saved,
  thumb:r.thumb||'',mediaRefs:r.media||[],updated:Date.parse(r.updated_at)||0,cloud:true,
  legacy:!r.user_id};
}
/* Latest updated_at wins. Returns merged list + projects to push.
   v11.3 direct database delete (storage maintenance): deleting hard-
   deletes the studio_projects row + media objects — no tombstone row
   is left in the database. Resurrection from a stale copy on another
   device is prevented by sync watermarks instead:
   - every project records cloudSyncedAt when a push/pull confirms it
     is in the cloud, and the device records lastSyncAt after each
     successful sync;
   - a local project that WAS cloud-synced (cloudSyncedAt set, no edit
     since: updated <= cloudSyncedAt), is older than lastSyncAt, and is
     now MISSING from the cloud list was deleted on another device:
     drop the local copy, do not re-push;
   - a brand-new never-synced local project (no cloudSyncedAt) missing
     from the cloud still pushes; a synced project edited since its
     last sync (updated > cloudSyncedAt) also pushes (newer edit wins);
   - first sync on a device (lastSyncAt 0) never deletes local copies,
     so pre-login/legacy projects still migrate + claim as in v11.1;
   - legacy cloud rows (user_id null) are pushed back once to claim;
   - leftover v11.2 tombstone rows / rows for locally-deleted ids are
     returned in `cleanup` so the caller hard-deletes them from the
     database (media first) — storage maintenance, nothing lingers;
   - empty local list never deletes anything: cloud rows merge in. */
const isTombstone=r=>!!(r&&r.state&&r.state.__deleted);
function mergeProjects(local,cloudRows,deletedIds,opts){
 const lastSyncAt=(opts&&opts.lastSyncAt)||0;
 const syncAt=(opts&&opts.syncAt)||Date.now();
 const byId=new Map(),toPush=[],cloudIds=new Set(),toDelete=[],cleanup=[];
 const dead=new Set(deletedIds||[]);
 let cloudCount=0;
 for(const p of local||[])if(!dead.has(p.id))byId.set(p.id,{...p});
 for(const r of cloudRows||[]){
  if(isTombstone(r)||dead.has(r.id)){
   byId.delete(r.id);
   if(!toDelete.includes(r.id))toDelete.push(r.id);
   if(!cleanup.some(c=>c.id===r.id))cleanup.push({id:r.id,media:r.media||[]});
   continue}
  cloudIds.add(r.id);cloudCount++;
  const c=rowToProject(r),l=byId.get(c.id);
  if(!l){c.cloudSyncedAt=syncAt;byId.set(c.id,c);if(c.legacy)toPush.push(c)}
  else if(c.updated>l.updated){c.cloudSyncedAt=syncAt;byId.set(c.id,{...c});if(c.legacy)toPush.push(byId.get(c.id))}
  else{const m={...l,cloud:true,legacy:c.legacy,mediaRefs:(l.mediaRefs&&l.mediaRefs.length)?l.mediaRefs:c.mediaRefs};
   if(l.updated>c.updated||c.legacy)toPush.push(m);else m.cloudSyncedAt=syncAt;
   byId.set(c.id,m)}
 }
 for(const p of [...byId.values()]){
  if(cloudIds.has(p.id)||toPush.includes(p))continue;
  /* Never watermark-delete a project that was edited since its last
     confirmed sync (updated > cloudSyncedAt), was never confirmed in
     the cloud (no cloudSyncedAt / not cloud-flagged), or is newer than
     this device's last successful sync — those push instead. Only a
     confirmed, unedited, pre-watermark copy missing from the cloud
     list counts as deleted on another device. */
  const deletedElsewhere=p.cloud&&p.cloudSyncedAt&&p.updated<=p.cloudSyncedAt
   &&lastSyncAt&&p.updated<=lastSyncAt;
  if(deletedElsewhere){byId.delete(p.id);if(!toDelete.includes(p.id))toDelete.push(p.id)}
  else toPush.push(p);
 }
 return {merged:[...byId.values()].sort((a,b)=>b.updated-a.updated),toPush,toDelete,cleanup,cloudCount};
}
function mediaIdsOf(state){
 const ids=new Set();if(!state)return[];
 for(const c of state.clips||[])if(c.src&&String(c.src).startsWith('local'))ids.add(c.src);
 for(const o of state.objects||[])if(o.assetId&&String(o.assetId).startsWith('local'))ids.add(o.assetId);
 if(state.music&&String(state.music).startsWith('local'))ids.add(state.music);
 return [...ids];
}

/* ---- REST (direct /api only, login cookie sent same-origin) ---- */
async function directReq(kind,opts){
 let res;
 try{res=await fetch(kind,{credentials:'same-origin',...opts,headers:{'Content-Type':'application/json',...(opts&&opts.headers||{})}})}
 catch(e){throw Object.assign(new Error('Offline or network error'),{code:'offline'})}
 if(res.status===501||res.status===404){directDown=true;
  throw Object.assign(new Error('Direct connection not set up in Vercel yet — add SUPABASE_ANON_KEY env var'),{code:'direct501'})}
 if(!res.ok){let msg='Cloud error '+res.status;try{const j=await res.json();msg=j.message||msg;
   if(res.status===401)msg='Sign in to use cloud save'}catch(e){}
  throw Object.assign(new Error(msg),{code:res.status===401?'not_logged_in':'http'+res.status,status:res.status})}
 return res;
}
async function test(){
 const res=await directReq('/api/projects?ping=1',{method:'GET'});
 await res.json().catch(()=>[]);return true}
async function list(){
 const res=await directReq('/api/projects',{method:'GET'});return res.json()}
async function push(p){
 return directReq('/api/projects',{method:'POST',body:JSON.stringify(projectToRow(p))})}
/* Delete everywhere + database (v11.3, storage maintenance): media
   objects first, then HARD DELETE the studio_projects row via
   DELETE /api/projects?id= (owner-scoped server-side). No tombstone
   row is left taking database space. Other devices drop their stale
   local copy via the cloudSyncedAt/lastSyncAt watermark merge above
   instead of resurrecting it. Throws on failure so the caller can
   queue + retry (offline). */
async function remove(id,mediaRefs){
 for(const ref of mediaRefs||[]){
  if(!ref||!ref.path)continue;
  const res=await fetch('/api/media?path='+encodeURIComponent(ref.path),
   {method:'DELETE',credentials:'same-origin'});
  if(!res.ok&&res.status!==404)throw Object.assign(new Error('Media delete failed'),{code:'http'+res.status});
 }
 const res=await directReq('/api/projects?id='+encodeURIComponent(id),{method:'DELETE'});
 const body=await res.json().catch(()=>({}));
 return {ok:true,deleted:typeof body.deleted==='number'?body.deleted:null};
}
/* Delete + verify (v11.4 race fix): a DELETE that reports 0 rows is
   NOT success until a re-list confirms the row is really gone — it
   may have been re-pushed by a concurrent sync/autosave after the
   delete landed, or the row may belong to a scope the delete missed.
   If the row is still listed, retry the delete once and re-list;
   still present => throw so the caller queues it and does NOT toast
   "deleted". Returns {deleted, verified:true} only when confirmed. */
async function removeVerified(id,mediaRefs){
 let r=await remove(id,mediaRefs);
 if(r.deleted>0)return {...r,verified:true};
 let rows=await list();
 if(!rows.some(row=>row.id===id))return {deleted:0,verified:true,alreadyGone:true};
 r=await remove(id,mediaRefs);
 rows=await list();
 if(!rows.some(row=>row.id===id))return {...r,verified:true,retried:true};
 throw Object.assign(new Error('Cloud delete not confirmed — project still in database'),
  {code:'delete_unverified'});
}
/* FIFO mutex queue (v11.4): sync, delete, cloud push and autosave
   persist must never interleave. The live failure was a sync whose
   list/merge/toPush straddled a delete: it re-put the deleted project
   into IndexedDB and re-pushed its row after the DELETE landed, so
   the project came back. Serializing every mutating op through one
   queue makes delete-vs-sync order deterministic: whichever op is
   queued last wins, and delete marks the id dead before queueing so
   no later push can resurrect it. */
function createQueue(){
 let chain=Promise.resolve();
 return function enqueue(fn){
  const run=chain.then(fn,fn);
  chain=run.then(()=>{},()=>{});
  return run;
 };
}

/* ---- media in Storage bucket `studio-media` (optional, graceful) ---- */
function localFiles(){
 return new Promise(resolve=>{
  try{
   const r=indexedDB.open('tamil_lyric_studio_6',1);
   r.onsuccess=()=>{try{
     const q=r.result.transaction('files').objectStore('files').getAll();
     q.onsuccess=()=>resolve(q.result||[]);q.onerror=()=>resolve([]);
    }catch(e){resolve([])}};
   r.onerror=()=>resolve([]);
  }catch(e){resolve([])}
 });
}
const safeName=s=>String(s||'file').replace(/[^\w.-]+/g,'_').slice(0,60);
/* Upload this project's imported media; returns refs (existing + new).
   Bucket missing / any failure => keep refs we have, never throw. */
async function uploadMedia(p){
 const refs=[...(p.mediaRefs||[])];
 const have=new Set(refs.map(r=>r.id));
 const want=mediaIdsOf(p.state).filter(id=>!have.has(id));
 if(!want.length||!configured())return refs;
 const files=await localFiles();
 for(const id of want){
  const item=files.find(f=>f.id===id);
  if(!item||!item.file)continue;
  if(item.file.size>4*1048576)continue; /* Vercel body cap */
  const uid=global.TLSAuth&&TLSAuth.user&&TLSAuth.user.id;if(!uid)break;
  const path=uid+'/'+p.id+'/'+id+'-'+safeName(item.file.name||item.name);
  try{
   const res=await fetch('/api/media?path='+encodeURIComponent(path),
      {method:'POST',credentials:'same-origin',headers:{'Content-Type':item.file.type||'application/octet-stream'},body:item.file});
   if(res.ok)refs.push({id,name:item.name,type:item.type,duration:item.duration||0,
    thumb:item.thumb||'',path,fileName:item.file.name||item.name,mime:item.file.type||''});
  }catch(e){/* offline / no bucket: project JSON still syncs */}
 }
 return refs;
}
/* Download media refs missing on this device. Returns count restored. */
async function downloadMedia(p,register){
 let restored=0;
 for(const ref of p.mediaRefs||[]){
  if(global.TLS&&TLS.hasMedia&&TLS.hasMedia(ref.id))continue;
  try{
   if(!configured())break;
   const res=await fetch('/api/media?path='+encodeURIComponent(ref.path),{credentials:'same-origin'});
   if(!res.ok)continue;
   const blob=await res.blob();
   const file=new File([blob],ref.fileName||ref.name||ref.id,{type:ref.mime||blob.type});
   const item={id:ref.id,type:ref.type,file,name:ref.name,duration:ref.duration,thumb:ref.thumb||''};
   if(register)await register(item);restored++;
  }catch(e){}
 }
 return restored;
}
function missingMedia(p){
 return mediaIdsOf(p.state).filter(id=>!(global.TLS&&TLS.hasMedia&&TLS.hasMedia(id)));
}

const api={DEFAULT_URL,SQL,loggedIn,isDirect,configured,
 projectToRow,rowToProject,mergeProjects,mediaIdsOf,isTombstone,test,list,push,remove,
 removeVerified,createQueue,uploadMedia,downloadMedia,missingMedia};
global.TLSCloud=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
