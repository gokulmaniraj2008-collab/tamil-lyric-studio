'use strict';
/* Cloud save — v10.1 Vercel direct connection (default, auto-on).
   Same-origin /api/projects + /api/media (Vercel serverless) hold the
   Supabase key server-side in env vars — no key paste on phone/browser,
   key never reaches the client. Manual anon-key mode remains as fallback
   in settings. Offline / direct not configured = local IndexedDB fallback. */
(function(global){
const DEFAULT_URL='https://bgklyojukodfovlxityq.supabase.co';
const KEY_STORE='tls_supabase_anon_key',URL_STORE='tls_supabase_url',MODE_STORE='tls_cloud_mode';
let directDown=false; /* /api said env not set: stop retrying this session */
const SQL=[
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
"alter table public.studio_projects enable row level security;",
"drop policy if exists \"studio anon select\" on public.studio_projects;",
"drop policy if exists \"studio anon insert\" on public.studio_projects;",
"drop policy if exists \"studio anon update\" on public.studio_projects;",
"drop policy if exists \"studio anon delete\" on public.studio_projects;",
"create policy \"studio anon select\" on public.studio_projects for select to anon using (true);",
"create policy \"studio anon insert\" on public.studio_projects for insert to anon with check (true);",
"create policy \"studio anon update\" on public.studio_projects for update to anon using (true) with check (true);",
"create policy \"studio anon delete\" on public.studio_projects for delete to anon using (true);",
"",
"-- Optional: media files (MP3/images) in Storage. Create bucket first:",
"-- Dashboard > Storage > New bucket > name: studio-media (private), then run:",
"drop policy if exists \"studio media select\" on storage.objects;",
"drop policy if exists \"studio media insert\" on storage.objects;",
"drop policy if exists \"studio media update\" on storage.objects;",
"drop policy if exists \"studio media delete\" on storage.objects;",
"create policy \"studio media select\" on storage.objects for select to anon using (bucket_id='studio-media');",
"create policy \"studio media insert\" on storage.objects for insert to anon with check (bucket_id='studio-media');",
"create policy \"studio media update\" on storage.objects for update to anon using (bucket_id='studio-media') with check (bucket_id='studio-media');",
"create policy \"studio media delete\" on storage.objects for delete to anon using (bucket_id='studio-media');"
].join('\n');

function store(){try{return global.localStorage}catch(e){return null}}
function getKey(){const s=store();return s?(s.getItem(KEY_STORE)||'').trim():''}
function setKey(k){const s=store();if(!s)return;if(k)s.setItem(KEY_STORE,k.trim());else s.removeItem(KEY_STORE)}
function getUrl(){const s=store();return ((s&&s.getItem(URL_STORE))||DEFAULT_URL).replace(/\/+$/,'')}
function setUrl(u){const s=store();if(!s)return;u=(u||'').trim().replace(/\/+$/,'');if(u&&u!==DEFAULT_URL)s.setItem(URL_STORE,u);else s.removeItem(URL_STORE)}
function getMode(){const s=store();const m=s&&s.getItem(MODE_STORE);return m==='manual'?'manual':'direct'}
function setMode(m){const s=store();if(!s)return;if(m==='manual')s.setItem(MODE_STORE,'manual');else s.removeItem(MODE_STORE);directDown=false}
const isDirect=()=>getMode()==='direct'&&!directDown;
const configured=()=>isDirect()||!!getKey();

/* ---- pure conversions / merge (unit-testable) ---- */
function projectToRow(p){
 return {id:p.id,name:p.name,state:p.state||{},liked:p.liked||[],saved:!!p.saved,
  thumb:p.thumb||null,media:p.mediaRefs||[],updated_at:new Date(p.updated||Date.now()).toISOString()};
}
function rowToProject(r){
 return {id:r.id,name:r.name,state:r.state||{},liked:r.liked||[],saved:!!r.saved,
  thumb:r.thumb||'',mediaRefs:r.media||[],updated:Date.parse(r.updated_at)||0,cloud:true};
}
/* Latest updated_at wins. Returns merged list + local projects to push. */
function mergeProjects(local,cloudRows){
 const byId=new Map(),toPush=[];
 for(const p of local||[])byId.set(p.id,{...p});
 for(const r of cloudRows||[]){
  const c=rowToProject(r),l=byId.get(c.id);
  if(!l){byId.set(c.id,c)}
  else if(c.updated>l.updated){byId.set(c.id,{...c})}
  else{byId.set(c.id,{...l,cloud:true,mediaRefs:(l.mediaRefs&&l.mediaRefs.length)?l.mediaRefs:c.mediaRefs});
   if(l.updated>c.updated)toPush.push(byId.get(c.id))}
 }
 for(const p of byId.values())if(!p.cloud)toPush.push(p);
 return {merged:[...byId.values()].sort((a,b)=>b.updated-a.updated),toPush};
}
function mediaIdsOf(state){
 const ids=new Set();if(!state)return[];
 for(const c of state.clips||[])if(c.src&&String(c.src).startsWith('local'))ids.add(c.src);
 for(const o of state.objects||[])if(o.assetId&&String(o.assetId).startsWith('local'))ids.add(o.assetId);
 if(state.music&&String(state.music).startsWith('local'))ids.add(state.music);
 return [...ids];
}

/* ---- REST ---- */
async function directReq(kind,opts){
 let res;
 try{res=await fetch(kind,{...opts,headers:{'Content-Type':'application/json',...(opts&&opts.headers||{})}})}
 catch(e){throw Object.assign(new Error('Offline or network error'),{code:'offline'})}
 if(res.status===501||res.status===404){directDown=true;
  throw Object.assign(new Error('Direct connection not set up in Vercel yet — add SUPABASE_ANON_KEY env var'),{code:'direct501'})}
 if(!res.ok){let msg='Cloud error '+res.status;try{const j=await res.json();msg=j.message||msg}catch(e){}
  throw Object.assign(new Error(msg),{code:'http'+res.status,status:res.status})}
 return res;
}
async function req(path,opts,keyOverride){
 const key=(keyOverride!==undefined?keyOverride:getKey());
 if(!key)throw Object.assign(new Error('No cloud key set'),{code:'nokey'});
 let res;
 try{
  res=await fetch(getUrl()+path,{...opts,headers:{apikey:key,Authorization:'Bearer '+key,
   'Content-Type':'application/json',...(opts&&opts.headers||{})}});
 }catch(e){throw Object.assign(new Error('Offline or network error'),{code:'offline'})}
 if(!res.ok){
  let msg='Cloud error '+res.status;try{const j=await res.json();msg=j.message||j.hint||msg;
   if(j.code==='PGRST205'||/studio_projects/.test(msg)&&res.status===404)msg='Table missing — run the SQL setup once in Supabase';
  }catch(e){}
  if(res.status===401||res.status===403)msg='Key rejected — check the anon key';
  throw Object.assign(new Error(msg),{code:'http'+res.status,status:res.status});
 }
 return res;
}
async function test(keyOverride){
 if(keyOverride===undefined&&isDirect()){
  const res=await directReq('/api/projects?ping=1',{method:'GET'});
  await res.json().catch(()=>[]);return true}
 const res=await req('/rest/v1/studio_projects?select=id&limit=1',{method:'GET'},keyOverride);
 await res.json().catch(()=>[]);
 return true;
}
async function list(){
 if(isDirect()){const res=await directReq('/api/projects',{method:'GET'});return res.json()}
 const res=await req('/rest/v1/studio_projects?select=*&order=updated_at.desc',{method:'GET'});
 return res.json();
}
async function push(p){
 if(isDirect())return directReq('/api/projects',{method:'POST',body:JSON.stringify(projectToRow(p))});
 const res=await req('/rest/v1/studio_projects',{method:'POST',
  headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
  body:JSON.stringify(projectToRow(p))});
 return res;
}
async function remove(id){
 if(isDirect())return directReq('/api/projects?id='+encodeURIComponent(id),{method:'DELETE'});
 return req('/rest/v1/studio_projects?id=eq.'+encodeURIComponent(id),{method:'DELETE',
  headers:{Prefer:'return=minimal'}});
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
  if(item.file.size>(isDirect()?4:50)*1048576)continue; /* Vercel body cap / free-tier cap */
  const path=p.id+'/'+id+'-'+safeName(item.file.name||item.name);
  try{
   const res=isDirect()
    ?await fetch('/api/media?path='+encodeURIComponent(path),
      {method:'POST',headers:{'Content-Type':item.file.type||'application/octet-stream'},body:item.file})
    :await fetch(getUrl()+'/storage/v1/object/studio-media/'+path.split('/').map(encodeURIComponent).join('/'),
      {method:'POST',headers:{apikey:getKey(),Authorization:'Bearer '+getKey(),'x-upsert':'true',
       'Content-Type':item.file.type||'application/octet-stream'},body:item.file});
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
   const res=isDirect()
    ?await fetch('/api/media?path='+encodeURIComponent(ref.path))
    :await fetch(getUrl()+'/storage/v1/object/studio-media/'+ref.path.split('/').map(encodeURIComponent).join('/'),
      {headers:{apikey:getKey(),Authorization:'Bearer '+getKey()}});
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

const api={DEFAULT_URL,SQL,getKey,setKey,getUrl,setUrl,getMode,setMode,isDirect,configured,
 projectToRow,rowToProject,mergeProjects,mediaIdsOf,test,list,push,remove,
 uploadMedia,downloadMedia,missingMedia};
global.TLSCloud=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
