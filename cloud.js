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
const CLIENT_VERSION='19.2';
const versionHeaders=()=>({'X-TLS-Client-Version':CLIENT_VERSION});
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
const sameContent=(l,c)=>l.name===c.name&&JSON.stringify(l.state||{})===JSON.stringify(c.state||{})
 &&JSON.stringify(l.liked||[])===JSON.stringify(c.liked||[])&&!!l.saved===!!c.saved;
function mergeProjects(local,cloudRows,deletedIds,opts){
 const lastSyncAt=(opts&&opts.lastSyncAt)||0;
 const syncAt=(opts&&opts.syncAt)||Date.now();
 const byId=new Map(),toPush=[],cloudIds=new Set(),toDelete=[],cleanup=[],warnings=[];
 const dead=new Set(deletedIds||[]);
 let cloudCount=0;
 /* Dedupe strictly by ID (never by name): duplicate local ids keep the
    newest copy; same-name different-id projects are distinct projects
    and only produce a diagnostic warning. */
 for(const p of local||[]){
  if(dead.has(p.id))continue;
  const prev=byId.get(p.id);
  if(prev){warnings.push({type:'duplicate-id',id:p.id,name:p.name});
   if((p.updated||0)<=(prev.updated||0))continue}
  byId.set(p.id,{...p});
 }
 const liveNames=new Map();
 for(const p of byId.values()){
  const k=String(p.name||'').trim().toLowerCase();
  if(!liveNames.has(k))liveNames.set(k,[]);
  liveNames.get(k).push(p.id);
 }
 for(const [name,ids] of liveNames)if(ids.length>1)
  warnings.push({type:'duplicate-name',name,ids:[...ids]});
 const cloudNames=new Map(); /* name -> row ids */
 const noteCloudName=(name,id)=>{const k=String(name||'').trim().toLowerCase();
  if(!cloudNames.has(k))cloudNames.set(k,[]);cloudNames.get(k).push(id)};
 for(const r of cloudRows||[]){
  cloudCount++; /* v11.6: count EVERY database row, incl. dead-id /
     tombstone rows. Filtering dead ids out made Insights show 1 while
     Supabase held 3 rows — the delete failure was invisible. */
  if(isTombstone(r)||dead.has(r.id)){
   /* Automatic cleanup must NEVER delete a row whose name matches a
      live local project under a DIFFERENT id: that is exactly the
      duplicate/diverged-id situation (two "Test Project" rows, live
      "Nila" whose row was renamed) where blind cleanup destroyed the
      only cloud copy. Explicit user delete of that exact id still
      works via removeVerified; sync cleanup skips + warns instead.
      A dead row whose name matches only the deleted project itself
      (no live same-name project) still cleans up normally. */
   const nameKey=String(r.name||'').trim().toLowerCase();
   const liveSameName=(liveNames.get(nameKey)||[]).filter(id=>id!==r.id);
   byId.delete(r.id);
   /* A same-name tombstone/dead row also proves identity divergence:
      record the name so the watermark below cannot delete a live
      same-name project under a different id. */
   noteCloudName(r.name,r.id);
   if(!toDelete.includes(r.id))toDelete.push(r.id);
   if(liveSameName.length){
    warnings.push({type:'cleanup-skipped-name-match',id:r.id,name:r.name,liveIds:liveSameName});
   }else if(!cleanup.some(c=>c.id===r.id))cleanup.push({id:r.id,media:r.media||[]});
   continue}
  cloudIds.add(r.id);
  noteCloudName(r.name,r.id);
  const c=rowToProject(r),l=byId.get(c.id);
  if(!l){c.cloudSyncedAt=syncAt;byId.set(c.id,c);if(c.legacy)toPush.push(c)}
  else if(c.updated>l.updated){c.cloudSyncedAt=syncAt;byId.set(c.id,{...c});if(c.legacy)toPush.push(byId.get(c.id))}
  else{const m={...l,cloud:true,legacy:c.legacy,mediaRefs:(l.mediaRefs&&l.mediaRefs.length)?l.mediaRefs:c.mediaRefs};
   /* Equal/older cloud timestamp but different name/state = diverged
      row (e.g. row renamed by a stale editor autosave while local
      kept the real name, both stamped the same updated ms). The old
      merge called this "synced" and never pushed, so the database
      permanently disagreed with the UI (Nila in UI, no Nila row).
      Local content wins the tie and re-pushes to heal the row. */
   if(l.updated>c.updated||c.legacy||!sameContent(l,c))toPush.push(m);else m.cloudSyncedAt=syncAt;
   byId.set(c.id,m)}
 }
 for(const p of [...byId.values()]){
  if(cloudIds.has(p.id)||toPush.includes(p))continue;
  /* Never watermark-delete a project that was edited since its last
     confirmed sync (updated > cloudSyncedAt), was never confirmed in
     the cloud (no cloudSyncedAt / not cloud-flagged), or is newer than
     this device's last successful sync — those push instead. Only a
     confirmed, unedited, pre-watermark copy missing from the cloud
     list counts as deleted on another device.
     v11.5 extra guard: if a cloud row with the SAME NAME exists under
     a different id, identity has diverged — never watermark-delete
     the local project; push it so its own row exists again and warn
     about the duplicate name instead. */
  /* Only counts as divergence if the same-name row belongs to an id
     that is NOT itself a live local project. If that row is the
     renamed row of a live local project (Nila's row renamed
     "Test Project"), it must not resurrect a deleted Test copy. */
  const localIds=new Set([...liveNames.values()].flat());
  const nameDiverged=(cloudNames.get(String(p.name||'').trim().toLowerCase())||[])
   .some(id=>id!==p.id&&!localIds.has(id));
  /* v19.2: a project confirmed in the cloud AFTER the last completed
     sync (cloudSyncedAt > lastSyncAt — e.g. a Muse direct project
     pulled by ?openProject= while this sync was in flight) cannot be
     proved deleted by this sync's possibly-stale list. Push/keep it. */
  const deletedElsewhere=!nameDiverged&&p.cloud&&p.cloudSyncedAt&&p.updated<=p.cloudSyncedAt
   &&lastSyncAt&&p.updated<=lastSyncAt&&p.cloudSyncedAt<=lastSyncAt;
  if(deletedElsewhere){byId.delete(p.id);if(!toDelete.includes(p.id))toDelete.push(p.id)}
  else{
   if(nameDiverged)warnings.push({type:'name-diverged-push',id:p.id,name:p.name});
   toPush.push(p);
  }
 }
 /* Duplicate-name warning must reflect the MERGED list: a duplicate
    pulled from the cloud (created on the other device) counts too. */
 const mergedNames=new Map();
 for(const p of byId.values()){
  const k=String(p.name||'').trim().toLowerCase();
  if(!mergedNames.has(k))mergedNames.set(k,[]);
  mergedNames.get(k).push(p.id);
 }
 for(const [name,ids] of mergedNames)
  if(ids.length>1&&!warnings.some(w=>w.type==='duplicate-name'&&w.name===name))
   warnings.push({type:'duplicate-name',name,ids:[...ids]});
 return {merged:[...byId.values()].sort((a,b)=>b.updated-a.updated),toPush,toDelete,cleanup,cloudCount,warnings};
}
function mediaIdsOf(state){
 const ids=new Set();if(!state)return[];
 for(const c of state.clips||[])if(c.src&&String(c.src).startsWith('local'))ids.add(c.src);
 for(const o of state.objects||[])if(o.assetId&&String(o.assetId).startsWith('local'))ids.add(o.assetId);
 if(state.music&&String(state.music).startsWith('local'))ids.add(state.music);
 return [...ids];
}

/* ---- REST (direct /api only, login cookie sent same-origin) ---- */
/* v19.2: every cloud fetch has a timeout. A single hung request (the
   54-file media-cleanup queue retrying sequentially before the sync
   list) used to block sync + ?openProject= indefinitely — the Kadal
   direct project sat in Supabase while the studio showed "Saving…".
   AbortController where available; timeout = offline-style error. */
async function fetchT(url,opts,ms){
 const timeout=ms||20000;
 if(typeof AbortController==='undefined')return fetch(url,opts);
 const ctl=new AbortController();
 const timer=setTimeout(()=>{try{ctl.abort()}catch(e){}},timeout);
 try{return await fetch(url,{...(opts||{}),signal:ctl.signal})}
 finally{clearTimeout(timer)}
}
async function directReq(kind,opts){
 let res;
 try{res=await fetchT(kind,{credentials:'same-origin',...opts,headers:{'Content-Type':'application/json',...versionHeaders(),...(opts&&opts.headers||{})}})}
 catch(e){throw Object.assign(new Error('Offline or network error'),{code:'offline'})}
 if(res.status===501||res.status===404){directDown=true;
  throw Object.assign(new Error('Direct connection not set up in Vercel yet — add SUPABASE_ANON_KEY env var'),{code:'direct501'})}
 if(!res.ok){let msg='Cloud error '+res.status,extra={};try{const j=await res.json();msg=j.message||msg;
   extra={deleted:j.deleted,remaining:j.remaining,serverError:j.error};
   if(res.status===401)msg='Sign in to use cloud save';
   if(res.status===426)msg='Studio updated — refresh this page to continue syncing'}catch(e){}
  throw Object.assign(new Error(msg),{code:res.status===401?'not_logged_in':res.status===426?'upgrade_required':res.status===409?'delete_unverified':'http'+res.status,status:res.status,...extra})}
 return res;
}
async function test(){
 const res=await directReq('/api/projects?ping=1',{method:'GET'});
 await res.json().catch(()=>[]);return true}
async function list(){
 const res=await directReq('/api/projects',{method:'GET'});return res.json()}
/* v19.1 direct deep-link pull: fresh row lookup by id, bypassing a
   coalesced/stale sync (a sync started before the Muse project was
   sent, or stuck behind media-cleanup retries, must not make
   ?openProject=<id> report "not synced"). Returns project or null.
   v19.2: single-row server lookup (?id=) instead of downloading every
   project row; an older server ignoring ?id= returns the full list
   and the find below still works. Callers must try this BEFORE any
   sync — sync's cleanup queues are exactly what can block. */
async function fetchProject(id){
 const res=await directReq('/api/projects?id='+encodeURIComponent(id),{method:'GET'});
 const rows=await res.json().catch(()=>[]);
 const row=(Array.isArray(rows)?rows:[rows]).find(r=>r&&r.id===id&&!isTombstone(r));
 if(!row)return null;
 const p=rowToProject(row);p.cloudSyncedAt=Date.now();return p;
}
async function push(p){
 return directReq('/api/projects',{method:'POST',body:JSON.stringify(projectToRow(p))})}
/* Delete everywhere + database (v11.7 row-first): HARD DELETE the
   studio_projects row FIRST and verify it, then delete media objects
   best-effort. Live v11.6 failure: media deleted first and THREW
   ("Media delete failed") before the row DELETE was ever attempted,
   so 2 Test rows stayed in Supabase forever queued behind a media
   error (likely storage RLS / owner-folder mismatch on legacy media
   paths — version header was present, empty media cannot fail).
   A media failure must NEVER block the database row delete (user
   rule: direct database delete, storage maintenance): media failures
   are collected with their exact HTTP/server error code and returned
   so the caller queues a SEPARATE media-cleanup retry + shows it in
   diagnostics. No tombstone row is left. Other devices drop their
   stale local copy via the cloudSyncedAt/lastSyncAt watermark. */
async function removeMedia(mediaRefs){
 const failed=[];let deleted=0;
 /* v19 Muse direct API media is ALWAYS chunked (<path>.part0..N),
    even parts=1 (api/muse.js stores every upload as .partN): expand
    refs so project delete removes every chunk object too. v19.0 used
    parts>1 here + in downloadMedia, so single-part direct media was
    fetched/deleted at the plain path (404) = media missing. Legacy
    studio uploads have no `parts` field and keep the plain path. */
 const expanded=[];
 for(const ref of mediaRefs||[]){
  if(ref&&ref.path&&(ref.parts>=1||ref.chunked))for(let i=0;i<(ref.parts||1);i++)expanded.push({path:ref.path+'.part'+i});
  else if(ref)expanded.push(ref);
 }
 /* v19.2: bounded parallelism (6) + per-request timeout — deleting
    54 queued files one-by-one was the sync-blocking stall. */
 const todo=expanded.filter(r=>r&&r.path);
 let next=0;
 async function worker(){
  while(next<todo.length){
   const ref=todo[next++];
   try{
    const res=await fetchT('/api/media?path='+encodeURIComponent(ref.path),
     {method:'DELETE',credentials:'same-origin',headers:versionHeaders()},15000);
    if(res.ok||res.status===404){deleted++;continue}
    let serverError='',msg='';
    try{const j=await res.json();serverError=j.supabaseError||j.error||'';
     msg=j.message||''}catch(e){}
    failed.push({path:ref.path,status:res.status,code:'http'+res.status,
     serverError,error:'Media delete failed ('+res.status
      +(serverError?': '+serverError:'')+')'+(msg?' — '+msg:'')});
   }catch(e){
    failed.push({path:ref.path,status:0,code:'offline',serverError:'',
     error:'Media delete failed (network)'});
   }
  }
 }
 await Promise.all(Array.from({length:Math.min(6,todo.length)},worker));
 return {deleted,failed};
}
async function deleteRow(id){
 const res=await directReq('/api/projects?id='+encodeURIComponent(id),{method:'DELETE'});
 const body=await res.json().catch(()=>({}));
 if(typeof body.remaining==='number'&&body.remaining>0)
  throw Object.assign(new Error('Cloud delete not confirmed — '+body.remaining+' row(s) still in database'),
   {code:'delete_unverified',deleted:body.deleted,remaining:body.remaining,rowsLeft:body.remaining});
 return {deleted:typeof body.deleted==='number'?body.deleted:null,
  remaining:typeof body.remaining==='number'?body.remaining:null};
}
async function remove(id,mediaRefs){
 const row=await deleteRow(id); /* row first — media can never block it */
 const media=await removeMedia(mediaRefs);
 return {ok:true,...row,mediaDeleted:media.deleted,mediaFailed:media.failed};
}
/* Delete + verify (v11.4 race fix, v11.7 row-first): a DELETE that
   reports 0 rows is NOT success until a re-list confirms the row is
   really gone — it may have been re-pushed by a concurrent
   sync/autosave after the delete landed, or the row may belong to a
   scope the delete missed. If the row is still listed, retry the row
   delete once and re-list; still present => throw so the caller
   queues it and does NOT toast "deleted". Media is attempted once,
   only after the row is verified gone, and media failures ride along
   in the result (mediaFailed) instead of throwing. */
async function removeVerified(id,mediaRefs,opts){
 const expectRow=!!(opts&&opts.expectRow);
 let r=await deleteRow(id);
 let rows=await list();
 let left=rows.filter(row=>row.id===id).length;
 let retried=false;
 if(left){
  retried=true;
  r=await deleteRow(id);
  rows=await list();
  left=rows.filter(row=>row.id===id).length;
 }
 if(left)throw Object.assign(new Error('Cloud delete not confirmed — '+left+' row(s) still in database'),
  {code:'delete_unverified',rowsLeft:left});
 /* deleted=0 + row not in the scoped re-list is only "already gone"
    when no row was expected. For a project the UI believed was in
    the cloud (expectRow), 0 deleted + invisible row can equally be
    an RLS/scope-blocked row the list cannot see — that false
    "verified" hid the live v11.5 failure. Fail loudly instead;
    the queued retry (expectRow off) clears it if it truly is gone. */
 if(expectRow&&r.deleted===0)throw Object.assign(new Error('Cloud delete not confirmed — database deleted 0 rows for a cloud project (row may be blocked by RLS/scope)'),
  {code:'delete_zero_rows',deleted:0,rowsLeft:0});
 const media=await removeMedia(mediaRefs);
 return {...r,verified:true,retried,alreadyGone:r.deleted===0,
  mediaDeleted:media.deleted,mediaFailed:media.failed};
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
   const res=await fetchT('/api/media?path='+encodeURIComponent(path),
      {method:'POST',credentials:'same-origin',headers:{'Content-Type':item.file.type||'application/octet-stream',...versionHeaders()},body:item.file},60000);
   if(res.ok)refs.push({id,name:item.name,type:item.type,duration:item.duration||0,
    thumb:item.thumb||'',path,fileName:item.file.name||item.name,mime:item.file.type||''});
  }catch(e){/* offline / no bucket: project JSON still syncs */}
 }
 return refs;
}
/* Download media refs missing on this device. Returns count restored.
   v19.1: direct-API refs carry parts>=1 and objects live ONLY at
   <path>.part0..N-1 (even a 1-part file) — v19.0 fetched the plain
   path for parts=1, got 404 and silently skipped it, so a direct
   project opened with almost all media missing (only the one
   multi-part clip restored). Legacy refs (no parts) use plain path,
   with a .part0 fallback if the plain object is absent (and the
   reverse for parts=1) so either storage layout heals. */
async function fetchMediaBlob(path){
 const r=await fetchT('/api/media?path='+encodeURIComponent(path),
  {credentials:'same-origin',headers:versionHeaders()},60000);
 if(!r.ok)throw Object.assign(Error('media HTTP '+r.status),{status:r.status});
 return r.blob();
}
async function downloadMedia(p,register){
 let restored=0;
 if(!configured())return 0;
 const want=(p.mediaRefs||[]).filter(ref=>ref&&ref.id&&ref.path
  &&!(global.TLS&&TLS.hasMedia&&TLS.hasMedia(ref.id)));
 /* v19.2: fetch blobs with bounded parallelism (4) so opening a
    direct project is not 8 sequential downloads; registration stays
    sequential in ref order (IndexedDB writes never race). */
 const fetched=new Map();let next=0;
 async function worker(){
  while(next<want.length){
   const ref=want[next++];
   try{
    let blob;
    const parts=(ref.parts>=1||ref.chunked)?(ref.parts||1):0;
    if(parts>=1){
     try{
      const chunks=[];
      for(let i=0;i<parts;i++)chunks.push(await fetchMediaBlob(ref.path+'.part'+i));
      blob=new Blob(chunks,{type:ref.mime||'application/octet-stream'});
     }catch(e){
      if(parts!==1||e.status!==404)throw e;
      blob=await fetchMediaBlob(ref.path); /* plain-object layout fallback */
     }
    }else{
     try{blob=await fetchMediaBlob(ref.path)}
     catch(e){
      if(e.status!==404)throw e;
      blob=await fetchMediaBlob(ref.path+'.part0'); /* chunked layout fallback */
     }
    }
    /* Never register a truncated/corrupt reassembly as the media. */
    if(ref.bytes&&blob.size!==ref.bytes)
     throw Error('media size mismatch '+blob.size+' != '+ref.bytes);
    if(!blob.size)throw Error('media empty');
    fetched.set(ref.id,blob);
   }catch(e){
    if(global.console)console.warn('TLSCloud media restore failed',ref.id,e&&e.message);
   }
  }
 }
 await Promise.all(Array.from({length:Math.min(4,want.length)},worker));
 for(const ref of want){
  const blob=fetched.get(ref.id);if(!blob)continue;
  try{
   const file=new File([blob],ref.fileName||ref.name||ref.id,{type:ref.mime||blob.type});
   const item={id:ref.id,type:ref.type,file,name:ref.name,duration:ref.duration,thumb:ref.thumb||''};
   if(register)await register(item);restored++;
  }catch(e){
   if(global.console)console.warn('TLSCloud media register failed',ref.id,e&&e.message);
  }
 }
 return restored;
}
function missingMedia(p){
 return mediaIdsOf(p.state).filter(id=>!(global.TLS&&TLS.hasMedia&&TLS.hasMedia(id)));
}

const api={DEFAULT_URL,SQL,loggedIn,isDirect,configured,
 projectToRow,rowToProject,mergeProjects,mediaIdsOf,isTombstone,test,list,fetchProject,push,remove,
 removeVerified,removeMedia,createQueue,uploadMedia,downloadMedia,missingMedia,CLIENT_VERSION};
global.TLSCloud=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
