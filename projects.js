'use strict';
/* Projects home (Edits-style) — v11 login required (no guest mode).
   Sign in (email/password or Google) via /api/auth; projects sync to the
   account through Vercel direct cloud, scoped per user. Existing local
   projects migrate into the account on first login (sync merge pushes
   them). IndexedDB remains the offline cache. */
(function(){
const home=document.getElementById('home');if(!home)return;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* Strong UUID project ids (v11.5): the old Date.now+6-char-random id
   could collide across phone+browser created in the same millisecond
   window, and identity is by id everywhere — a collision makes two
   projects share one database row. crypto.randomUUID, with a
   128-bit getRandomValues fallback. */
function newId(){
 let id='';
 try{id=crypto.randomUUID()}catch(e){}
 if(!id){
  const b=new Uint8Array(16);
  try{crypto.getRandomValues(b)}catch(e){for(let i=0;i<16;i++)b[i]=Math.floor(Math.random()*256)}
  b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
  const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
  id=h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
 }
 while(projects.some(p=>p.id===id)||deletedIds.has(id))return newId();
 return id;
}
const shortId=id=>String(id||'').slice(0,8);
/* Deleted ids on this device. Kept locally (capped) so a stale sync
   list or pending autosave timer can never resurrect a deleted project.
   v11.3: the cloud database row + media are hard-deleted (storage
   maintenance, no tombstone row); other devices drop their stale copy
   via the cloudSyncedAt/lastSyncAt watermark merge in cloud.js. */
const deletedIds=new Set(JSON.parse(localStorage.getItem('tls_deleted_ids')||'[]'));
function markDeleted(id){
 deletedIds.add(id);
 try{localStorage.setItem('tls_deleted_ids',JSON.stringify([...deletedIds].slice(-200)))}catch(e){}
 clearTimeout(cloudTimers[id]);delete cloudTimers[id];
}
function deleteQueue(){try{return JSON.parse(localStorage.getItem('tls_cloud_deletes')||'[]')}catch(e){return[]}}
function setDeleteQueue(q){try{localStorage.setItem('tls_cloud_deletes',JSON.stringify(q))}catch(e){}}
function queueCloudDelete(id,media,name){
 const q=deleteQueue().filter(e=>(typeof e==='string'?e:e.id)!==id);
 q.push({id,media:media||[],name:name||'',at:Date.now()});setDeleteQueue(q);
}
/* v11.7 media-cleanup queue: the database row delete goes first and
   is verified; media objects that fail to delete (storage RLS /
   owner-folder mismatch on legacy paths) land HERE, separately, so
   they can never block the row delete again. Retried on every sync,
   visible in Insights diagnostics with the exact error code. */
function mediaQueue(){try{return JSON.parse(localStorage.getItem('tls_media_cleanup')||'[]')}catch(e){return[]}}
function setMediaQueue(q){try{localStorage.setItem('tls_media_cleanup',JSON.stringify(q))}catch(e){}}
function queueMediaCleanup(id,name,failed){
 if(!failed||!failed.length)return;
 const q=mediaQueue().filter(e=>e.id!==id);
 q.push({id,name:name||'',media:failed.map(f=>({path:f.path})),
  error:failed[0].error||'Media delete failed',code:failed[0].code||'',
  serverError:failed[0].serverError||'',at:Date.now()});
 setMediaQueue(q);
}
/* After a verified row delete: queue any media failures separately and
   return diagnostic info for recordDelete/toast. */
function mediaResultInfo(id,name,r){
 const failed=(r&&r.mediaFailed)||[];
 if(failed.length)queueMediaCleanup(id,name,failed);
 return {mediaDeleted:(r&&r.mediaDeleted)||0,mediaFailed:failed.length,
  mediaError:failed.length?failed[0].error:undefined,
  mediaCode:failed.length?failed[0].code:undefined,
  mediaServerError:failed.length?failed[0].serverError:undefined};
}
/* v11.6 delete diagnostics: last delete outcome + cloud-only rows
   (in database, no local card) persist for Insights. A failed/queued
   database delete must be visible, never hidden behind a success
   toast or a filtered row count. */
function lastDelete(){try{return JSON.parse(localStorage.getItem('tls_last_delete')||'null')}catch(e){return null}}
function recordDelete(id,name,ok,info){
 try{localStorage.setItem('tls_last_delete',JSON.stringify(
  {id,name:name||'',ok:!!ok,at:Date.now(),...(info||{})}))}catch(e){}
}
function cloudOnlyRows(){try{return JSON.parse(localStorage.getItem('tls_cloud_only')||'[]')}catch(e){return[]}}
function setCloudOnlyRows(rows){try{localStorage.setItem('tls_cloud_only',JSON.stringify(rows))}catch(e){}}
let view='projects',query='',searchOpen=false,projects=[],currentId=localStorage.getItem('tls_current_id')||'',lastThumb=0,db=null,loaded=false;
let cloudStatus='local',authMode='signin',authBusy=false,authError='';const cloudTimers={};let syncing=false,syncPromise=null;
let cloudCount=parseInt(localStorage.getItem('tls_cloud_count')||'',10);
if(!Number.isFinite(cloudCount))cloudCount=null;
const lastSyncAt=()=>parseInt(localStorage.getItem('tls_last_sync_at')||'0',10)||0;
/* v11.4 race fix: ONE FIFO queue serializes sync / delete / cloud push /
   autosave persist / create / duplicate / rename / save-toggle. Live
   failure 2026-12-28: a sync straddling a delete re-put the deleted
   project into IndexedDB and re-pushed its cloud row after the DELETE
   landed (project came back), while the watermark merge dropped
   another project missing from that sync's list. With the queue,
   ops run in click order and delete (which marks the id dead first)
   always has the final word. */
const enqueue=(window.TLSCloud&&TLSCloud.createQueue)?TLSCloud.createQueue()
 :(fn=>fn());
/* IndexedDB handle can go stale ("database connection is closing")
   when another tab upgrades/closes it or the browser discards it.
   v11.3 kept the dead handle forever (loadLocal only opened when
   !db), so every later sync failed with that raw error. Now: shared
   open promise, onclose/onversionchange drop the handle, and tx()
   reopens + retries once on a closing/invalid-state error. */
let dbOpening=null;
function openDB(){
 if(db)return Promise.resolve(db);
 if(dbOpening)return dbOpening;
 dbOpening=new Promise((res,rej)=>{
  const r=indexedDB.open('tamil_lyric_studio_projects',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('projects',{keyPath:'id'});
  r.onsuccess=()=>{db=r.result;dbOpening=null;
   db.onversionchange=()=>{try{db.close()}catch(e){}db=null};
   db.onclose=()=>{db=null};
   res(db)};
  r.onerror=()=>{dbOpening=null;rej(r.error)};
  r.onblocked=()=>{dbOpening=null;rej(new Error('Projects storage blocked by another tab'))};
 });
 return dbOpening;
}
const isClosingErr=e=>!!e&&(e.name==='InvalidStateError'||/closing|connection is closed/i.test(e.message||''));
async function tx(mode,fn){
 for(let attempt=0;;attempt++){
  try{
   if(!db)await openDB();
   return await new Promise((res,rej)=>{
    let r;try{r=fn(db.transaction('projects',mode).objectStore('projects'))}
    catch(e){rej(e);return}
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
   });
  }catch(e){
   if(attempt===0&&isClosingErr(e)){db=null;continue}
   throw e;
  }
 }
}
const all=()=>tx('readonly',s=>s.getAll());
const put=p=>tx('readwrite',s=>s.put(p));
const del=id=>tx('readwrite',s=>s.delete(id));
function sizeOf(p){const b=JSON.stringify(p.state||{}).length+(p.thumb?p.thumb.length:0);return b>1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB'}
function ago(ts){const m=(Date.now()-ts)/60000;if(m<2)return'Now';if(m<60)return Math.floor(m)+'m';if(m<1440)return Math.floor(m/60)+'h';const d=Math.floor(m/1440);return d+'d'}
function cleanName(n){return String(n||'Untitled Reel').replace(/\s*[–—-]\s*Lyric Template\s*$/i,'').trim()||'Untitled Reel'}
const PATHS={search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0M16 16l5 5',cloud:'M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z',dl:'M12 3v12m-5-5 5 5 5-5M4 19h16',grid:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',mark:'M6 3h12v18l-6-4-6 4z',chart:'M4 20V10M10 20V4M16 20v-8M22 20H2',dots:'M5 12h.1M12 12h.1M19 12h.1',plus:'M12 5v14M5 12h14',down:'M5 9l7 7 7-7',x:'M6 6l12 12M18 6L6 18',pen:'M4 20l4.5-1L20 7.5a2.1 2.1 0 0 0-3-3L5.5 16zM14.5 6.5l3 3',copy:'M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',trash:'M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v6M14 11v6',check:'M4.5 12.5 10 18 19.5 6.5',film:'M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 9h16M4 15h16M9 4v16M15 4v16'};
function icon(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+PATHS[n]+'"/></svg>'}
function card(p){
 return '<div class="pcard">'
  +'<button class="pthumb" data-h="open" data-id="'+p.id+'" aria-label="Open '+esc(p.name)+'">'
  +(p.thumb?'<img alt="" loading="lazy" src="'+p.thumb+'">':'<span class="pempty">'+icon('film')+'</span>')
  +(p.saved?'<span class="psavedBadge" aria-label="Saved">'+icon('mark')+'</span>':'')
  +(p.cloud?'<span class="pcloudBadge" aria-label="Saved to cloud" title="Saved to cloud">'+icon('cloud')+'</span>':'')
  +'</button>'
  +'<button class="pdots" data-h="menu" data-id="'+p.id+'" aria-label="Options for '+esc(p.name)+'">'+icon('dots')+'</button>'
  +'<div class="pname" title="'+esc(p.name)+'">'+esc(p.name)+'</div>'
  +'<div class="pmeta">'+ago(p.updated)+' · '+sizeOf(p)+(p.cloud?' · ☁ cloud':'')+'</div></div>';
}
function emptyState(kind){
 if(kind==='search')return '<div class="pemptyState"><div class="pemptyIcon">'+icon('search')+'</div><h3>No results for “'+esc(query)+'”</h3><p>Try a different project name.</p><button class="pcreate" data-h="clearSearch">Clear search</button></div>';
 if(kind==='saved')return '<div class="pemptyState"><div class="pemptyIcon">'+icon('mark')+'</div><h3>Nothing saved yet</h3><p>Tap ⋯ on a project and choose Save. Hearted songs also appear here.</p></div>';
 return '<div class="pemptyState"><div class="pemptyIcon">'+icon('film')+'</div><h3>Clean studio — your first reel starts here</h3><p>No inbuilt songs, stickers or effects. Create a project, upload your song + images/cutout, and edit with keyframes + ★ My Style.</p><button class="pcreate" data-h="new">'+icon('plus')+' Create project</button></div>';
}
function gridHTML(list,kind){
 if(!list.length)return emptyState(kind);
 return '<div class="pgrid">'+list.map(card).join('')+'</div>';
}
function filtered(){return projects.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>b.updated-a.updated)}
function avatarHTML(){
 const u=window.TLSAuth&&TLSAuth.user;
 return u&&u.email?esc(u.email[0].toUpperCase()):'🦚';
}
function renderLogin(){
 const signup=authMode==='signup';
 home.innerHTML='<div class="plogin"><div class="ploginCard">'
  +'<div class="ploginLogo">🦚</div>'
  +'<h1>Tamil Lyric Studio</h1>'
  +'<p class="ploginSub">'+(signup?'Create your account':'Sign in to your projects')+'</p>'
  +(authError?'<p class="ploginError" role="alert">'+esc(authError)+'</p>':'')
  +'<form id="ploginForm" autocomplete="on">'
  +'<input id="pauthEmail" type="email" required placeholder="Email" autocomplete="email" aria-label="Email">'
  +'<input id="pauthPass" type="password" required minlength="6" placeholder="Password" autocomplete="'+(signup?'new-password':'current-password')+'" aria-label="Password">'
  +'<button class="ploginBtn primary" type="submit"'+(authBusy?' disabled':'')+'>'+(authBusy?'Please wait…':signup?'Create account':'Sign in')+'</button>'
  +'</form>'
  +'<button class="ploginBtn google" data-h="google"'+(authBusy?' disabled':'')+'><span class="gMark">G</span> Continue with Google</button>'
  +'<button class="ploginToggle" data-h="authToggle">'+(signup?'Already have an account? Sign in':'New here? Create account')+'</button>'
  +'</div></div>';
 const f=document.getElementById('ploginForm');
 if(f)f.addEventListener('submit',async e=>{
  e.preventDefault();if(authBusy)return;
  const email=document.getElementById('pauthEmail').value.trim();
  const pass=document.getElementById('pauthPass').value;
  authBusy=true;authError='';renderLogin();
  try{
   const data=signup?await TLSAuth.signUp(email,pass):await TLSAuth.signIn(email,pass);
   authBusy=false;
   if(data&&data.needsConfirm){authMode='signin';authError=data.message||'Check your email to confirm, then sign in';renderLogin();return}
   await afterLogin();
  }catch(err){authBusy=false;authError=err.message||'Sign in failed';renderLogin()}
 });
}
let localReadyResolve;const localReady=new Promise(r=>{localReadyResolve=r});
async function loadLocal(){
 if(!db)await openDB();
 projects=(await all()).filter(p=>!deletedIds.has(p.id));
 for(const p of projects){
  const n=cleanName(p.name);let dirty=false;
  if(n!==p.name){p.name=n;if(p.state)p.state.name=n;dirty=true}
  /* Heal stale-thumbnail bug: an empty project (no clips) cannot have a
     real thumbnail — any thumb on it was copied from the previous
     project's canvas. Clear it and bump updated so sync pushes the fix. */
  if(p.thumb&&!(p.state&&p.state.clips&&p.state.clips.length)){p.thumb='';p.updated=Date.now();dirty=true}
  if(dirty)await put(p);
 }
 localReadyResolve();
}
async function afterLogin(){
 /* Login-from-form path: init() returned at the login screen before
    opening IndexedDB, so load local projects first — otherwise sync
    merged against an empty list and put() threw on a null db, leaving
    cloud projects unpulled on a fresh device (phone bug v11.1).
    syncCloud then pulls cloud rows + pushes local/legacy (claim). */
 try{await loadLocal()}catch(e){projects=projects||[]}
 loaded=true;view='projects';show();setCloudStatus('saving');
 await syncCloud(false);
 if(!home.hidden)render();
 const u=TLSAuth.user;
 if(u&&window.TLS&&TLS.toast)TLS.toast('Welcome ☁ '+(u.email||''));
}
/* Diagnostics (v11.5): identity is by project ID, not name — show the
   short id per project, cloud row count and last sync so duplicate
   names / diverged rows are visible instead of silent. */
function duplicateNames(){
 const byName=new Map();
 for(const p of projects){
  const k=String(p.name||'').trim().toLowerCase();
  if(!byName.has(k))byName.set(k,[]);
  byName.get(k).push(p);
 }
 return [...byName.values()].filter(g=>g.length>1);
}
function diagnosticsHTML(){
 const dups=duplicateNames();
 const ls=lastSyncAt();
 let h='<h3 class="ph3">Diagnostics</h3>';
 if(dups.length)h+='<p class="pnote">⚠ Duplicate project name'+(dups.length>1?'s':'')+': '
  +dups.map(g=>'“'+esc(g[0].name)+'” ×'+g.length+' (ids '+g.map(p=>shortId(p.id)).join(', ')+')').join('; ')
  +'. Same name = separate projects; delete removes only the one you tap.</p>';
 h+='<p class="pnote">Cloud rows (database): <strong>'+(cloudCount===null?'—':cloudCount)
  +'</strong> · Local projects: <strong>'+projects.length+'</strong> · Last sync: <strong>'
  +(ls?new Date(ls).toLocaleString():'never')+'</strong> · Client v'
  +esc(window.TLSCloud&&TLSCloud.CLIENT_VERSION||'?')+'</p>';
 const pend=deleteQueue();
 if(pend.length)h+='<p class="pnote">⚠ <strong>'+pend.length+' database delete(s) pending</strong>: '
  +pend.map(e=>{const id=typeof e==='string'?e:e.id;
    return '“'+esc((e&&e.name)||'project')+'” id '+esc(shortId(id))}).join(', ')
  +'. Sync now retries them; they are NOT deleted yet.</p>';
 const ld=lastDelete();
 if(ld)h+='<p class="pnote">Last delete: '+(ld.ok?'✅':'⚠ FAILED/QUEUED')+' “'+esc(ld.name||'project')
  +'” id '+esc(shortId(ld.id))+' · '+new Date(ld.at).toLocaleString()
  +(typeof ld.deleted==='number'?' · database deleted '+ld.deleted:'')
  +(typeof ld.remaining==='number'?' · remaining '+ld.remaining:'')
  +(ld.mediaFailed?' · ⚠ '+ld.mediaFailed+' media file(s) cleanup pending'
    +(ld.mediaError?' ('+esc(ld.mediaError)+')':''):'')
  +(ld.error?' · '+esc(ld.error):'')+'</p>';
 const mq=mediaQueue();
 if(mq.length)h+='<p class="pnote">⚠ <strong>'+mq.reduce((n,e)=>n+(e.media||[]).length,0)
  +' media file(s) cleanup pending</strong> (database rows already deleted): '
  +mq.map(e=>'“'+esc(e.name||'project')+'” id '+esc(shortId(e.id))+' ×'+(e.media||[]).length
    +(e.error?' — '+esc(e.error):'')).join(', ')
  +'. Sync now retries; check storage delete policy / media path owner if it persists.</p>';
 const only=cloudOnlyRows();
 if(only.length)h+='<h3 class="ph3">Cloud-only rows (no card here)</h3>'
  +'<p class="pnote">These rows are in the database but have no project card on this device '
  +'(deleted here earlier, or created on another device). They are not hidden: delete each explicitly, or Sync now to pull live ones as cards.</p>'
  +only.map(r=>'<div class="prow"><span class="prowIcon">☁</span><div><strong>'+esc(r.name||'Untitled')
    +'</strong><small>id '+esc(shortId(r.id))+(r.tombstone?' · tombstone':'')+(r.legacy?' · legacy (no owner)':'')
    +(r.dead?' · deleted on this device':'')+'</small></div>'
    +'<button class="psheetBtn dangerBtn" style="flex:0 0 auto;min-height:40px;padding:0 16px" data-h="cloudRowDelete" data-id="'+esc(r.id)+'">Delete row</button></div>').join('');
 h+=projects.slice().sort((a,b)=>b.updated-a.updated).map(p=>
  '<div class="prow"><span class="prowIcon">'+(p.cloud?'☁':'📱')+'</span><div><strong>'
  +esc(p.name)+'</strong><small>id '+esc(shortId(p.id))+' · '+(p.cloud?'cloud':'local only')
  +' · updated '+ago(p.updated)+' ago</small></div></div>').join('');
 return h;
}
async function render(){
 const list=filtered();
 let body='';
 if(!loaded){
  body='<div class="pgrid" aria-label="Loading projects">'+'<div class="pcard"><div class="pthumb pskeleton"></div><div class="pskelLine"></div><div class="pskelLine short"></div></div>'.repeat(4)+'</div>';
 }else if(view==='projects'){
  body='<div class="psearch'+(searchOpen?' open':'')+'"><div class="psearchBox">'+icon('search')
   +'<input id="pq" type="search" placeholder="Search projects" autocomplete="off" value="'+esc(query)+'" aria-label="Search projects">'
   +'<button class="psearchClose" data-h="search" aria-label="Close search">'+icon('x')+'</button></div></div>'
   +'<div id="pgridWrap">'+gridHTML(list,query?'search':'projects')+'</div>';
 }else if(view==='saved'){
  const saved=list.filter(p=>p.saved),songs=(window.TLS?TLS.getSongs():[]),liked=new Set(window.TLS?TLS.getLiked():[]);
  const likedSongs=songs.filter(s=>liked.has(s.id));
  body=gridHTML(saved,'saved')
   +'<h3 class="ph3">Saved songs</h3>'
   +(likedSongs.length?likedSongs.map(s=>'<div class="prow"><span class="prowIcon">🎵</span><div><strong>'+esc(s.name)+'</strong><small>'+esc(s.genre)+'</small></div></div>').join('')
     :'<p class="pnote">Import a song in the editor Music tab, heart it, and it appears here.</p>');
 }else{
  const totalDur=projects.reduce((n,p)=>n+(p.state?.clips||[]).reduce((a,c)=>a+c.b-c.a,0),0);
  let storage='—';try{const e=await navigator.storage.estimate();storage=(e.usage/1048576).toFixed(1)+' MB used'}catch(e){}
  body='<div class="pstats">'
   +'<div class="pstat"><strong>'+projects.length+'</strong><span>Projects</span></div>'
   +'<div class="pstat"><strong>'+Math.round(totalDur)+'s</strong><span>Total edit length</span></div>'
   +'<div class="pstat"><strong>'+(window.TLS?TLS.getSongs().length:0)+'</strong><span>Songs in catalogue</span></div>'
   +'<div class="pstat"><strong>'+storage+'</strong><span>Browser storage</span></div>'
   +'<div class="pstat"><strong>'+(cloudCount===null?projects.filter(p=>p.cloud).length:cloudCount)+'</strong><span>Cloud projects (database)</span></div></div>'
   +'<p class="pnote">Last edited: '+(projects.length?ago(Math.max(...projects.map(p=>p.updated)))+' ago':'—')+'. '+cloudStatusText()+' Delete removes the database row + cloud media directly (storage maintenance).</p>'
   +diagnosticsHTML();
 }
 const titles={projects:'Projects',saved:'Saved',insights:'Insights'};
 home.innerHTML='<div class="pwrap"><header class="ptop"><button class="ptitle" data-h="title" aria-label="Projects home">'+titles[view]+' '+icon('down')+'</button><div class="pspacer"></div>'
  +'<button class="picon'+(searchOpen&&view==='projects'?' on':'')+'" data-h="search" aria-label="Search projects" aria-expanded="'+(searchOpen&&view==='projects')+'">'+icon('search')+'</button>'
  +'<button class="picon pcloudIcon '+cloudStatus+'" data-h="cloud" aria-label="Cloud save settings" title="'+cloudStatusText()+'">'+icon('cloud')+'</button>'
  +'<button class="picon" data-h="backup" aria-label="Download project backup">'+icon('dl')+'</button>'
  +'<button class="pavatar" data-h="account" title="Account" aria-label="Account">'+avatarHTML()+'</button></header>'
  +'<main class="pbody">'+body+'</main></div>'
  +'<button class="pfab" data-h="new" aria-label="New project">'+icon('plus')+'</button>'
  +'<nav class="pnav" aria-label="Studio sections">'+[['projects','grid','Projects'],['saved','mark','Saved'],['insights','chart','Insights']].map(([v,i,l])=>'<button data-h="view" data-id="'+v+'" class="'+(view===v?'on':'')+'" aria-label="'+l+'"'+(view===v?' aria-current="page"':'')+'>'+icon(i)+'<span>'+l+'</span></button>').join('')+'</nav>';
 const q=document.getElementById('pq');
 if(q&&searchOpen){q.focus({preventScroll:true});q.setSelectionRange(q.value.length,q.value.length)}
}
function show(){home.hidden=false;render()}
function hide(){closeSheet(true);home.hidden=true}
/* ---------- Cloud save (v10) ---------- */
function cloudStatusText(){
 const u=window.TLSAuth&&TLSAuth.user;
 if(!u)return 'Sign in to sync projects to your account.';
 const pend=deleteQueue().length;
 if(pend)return '⚠ '+pend+' database delete(s) pending — not deleted yet. Tap Sync now to retry.';
 const mq=mediaQueue().reduce((n,e)=>n+(e.media||[]).length,0);
 if(mq)return '⚠ '+mq+' media file(s) cleanup pending — database rows deleted. Tap Sync now to retry.';
 return {saving:'Saving to cloud…',saved:'Saved to cloud · Vercel ☁',offline:'Offline — cached here, will sync when online',error:'Cloud sync problem — cached in this browser'}[cloudStatus]||'Saved to cloud · Vercel ☁';
}
function setCloudStatus(st){
 cloudStatus=st;
 document.querySelectorAll('.pcloudIcon').forEach(el=>{el.className='picon pcloudIcon '+st;el.title=cloudStatusText()});
 const pill=document.getElementById('cloudPill');
 if(pill){pill.hidden=!(window.TLSCloud&&TLSCloud.configured());
  pill.textContent={saving:'☁ Saving…',saved:'☁ Saved',offline:'☁ Offline',error:'☁ Sync issue'}[st]||'☁ Saved';
  pill.title=cloudStatusText()}
 const line=document.getElementById('pcloudLine');if(line)line.textContent=cloudStatusText();
}
function scheduleCloud(p){
 if(!window.TLSCloud||!TLSCloud.configured()||!p||deletedIds.has(p.id))return;
 clearTimeout(cloudTimers[p.id]);
 setCloudStatus(navigator.onLine?'saving':'offline');
 const id=p.id; /* capture id only: the object may be replaced by a sync merge */
 cloudTimers[id]=setTimeout(()=>{delete cloudTimers[id];pushCloud(id)},1500);
}
function pushCloud(id){
 return enqueue(async()=>{
  if(!TLSCloud.configured()||deletedIds.has(id))return;
  const p=projects.find(x=>x.id===id); /* fresh copy, never a stale pre-merge object */
  if(!p)return;
  if(!navigator.onLine){setCloudStatus('offline');return}
  try{
   p.mediaRefs=await TLSCloud.uploadMedia(p);
   if(deletedIds.has(id))return;
   await TLSCloud.push(p);
   p.cloud=true;p.cloudSyncedAt=Date.now();await put(p);setCloudStatus('saved');
   if(!home.hidden)render();
  }catch(e){setCloudStatus(e.code==='offline'?'offline':'error')}
 });
}
/* Safety stash: a watermark deletion (project missing from cloud list)
   must never be unrecoverable if the list was wrong. Keep the last 5
   such projects (no thumb) in localStorage tls_trash for manual
   restore. Intentional user deletes are NOT stashed (direct delete). */
function stashTrash(p){
 try{
  const t=JSON.parse(localStorage.getItem('tls_trash')||'[]');
  t.unshift({at:Date.now(),project:{...p,thumb:''}});
  localStorage.setItem('tls_trash',JSON.stringify(t.slice(0,5)));
 }catch(e){}
}
/* v19.2 media-cleanup retries run in the BACKGROUND, capped, after
   the sync pull — never before it. Live failure: 54 queued media
   deletes ran sequentially at the START of every sync, so the cloud
   list (and the new Kadal direct project) never arrived and the pill
   sat on "Saving…". Storage maintenance must not block projects
   appearing. Budget per run: ~12 files / ~8s; the rest stays queued
   for the next sync. One runner at a time; re-reads the queue so
   entries queued during the run are picked up while budget remains,
   but stops when a pass makes no progress (permanent 403s). */
let mediaCleanupRunning=false;
async function runMediaCleanup(){
 if(mediaCleanupRunning||!window.TLSCloud||!TLSCloud.configured())return;
 mediaCleanupRunning=true;
 const deadline=Date.now()+8000;let budget=12,changed=false;
 try{
  while(budget>0&&Date.now()<deadline){
   const mq=mediaQueue();if(!mq.length)break;
   const still=[];let progressed=false;
   for(const e of mq){
    const files=e.media||[];
    if(budget<=0||Date.now()>=deadline){still.push(e);continue}
    const take=files.slice(0,budget),rest=files.slice(budget);
    budget-=take.length;
    const res=await TLSCloud.removeMedia(take);
    if(res.deleted)progressed=true;
    const left=[...res.failed.map(f=>({path:f.path})),...rest];
    if(left.length)still.push({id:e.id,name:e.name||'',media:left,
     error:(res.failed[0]&&res.failed[0].error)||e.error||'',
     code:(res.failed[0]&&res.failed[0].code)||e.code||'',
     serverError:(res.failed[0]&&res.failed[0].serverError)||e.serverError||'',
     at:Date.now()});
    else progressed=true;
   }
   /* Entries queued while this pass ran must not be clobbered. */
   const now=mediaQueue();
   const known=new Set(mq.map(e=>e.id));
   setMediaQueue([...still,...now.filter(e=>!known.has(e.id))]);
   changed=true;
   if(!progressed)break;
  }
 }catch(e){/* best-effort storage maintenance only */}
 finally{
  mediaCleanupRunning=false;
  if(changed){setCloudStatus(cloudStatus);if(!home.hidden)render()}
 }
}
function syncCloud(manual){
 if(!window.TLSCloud||!TLSCloud.configured())return Promise.resolve();
 if(!navigator.onLine){setCloudStatus('offline');if(manual)TLS.toast('Offline — will sync when online');return Promise.resolve()}
 if(syncPromise)return syncPromise; /* coalesce: one sync in queue at a time */
 syncPromise=enqueue(()=>syncCloudInner(manual))
  .finally(()=>{syncPromise=null});
 return syncPromise;
}
async function syncCloudInner(manual){
 syncing=true;setCloudStatus('saving');
 try{
  if(!db)await loadLocal(); /* fresh-device login: db may not be open yet */
  /* Offline deletes first; keep entries that still fail queued for the
     next sync instead of dropping them (delete must reach the cloud).
     v19.2 cap: at most 5 queued deletes per sync (each is DELETE +
     verify-list + media) so a long queue cannot stall the pull;
     dead ids stay filtered by the merge either way, and the rest
     drain on following syncs. */
  const queueAll=deleteQueue(),queue=queueAll.slice(0,5),
   stillQueued=queueAll.slice(5),deleteFailures=[];
  for(const e of queue){
   const id=typeof e==='string'?e:e.id,media=typeof e==='string'?[]:(e.media||[]),
    nm=typeof e==='string'?'':(e.name||'');
   markDeleted(id);
   try{const r=await TLSCloud.removeVerified(id,media);
    recordDelete(id,nm,true,{deleted:r.deleted,remaining:r.remaining,...mediaResultInfo(id,nm,r)})}
   catch(err){stillQueued.push({id,media,name:nm,at:Date.now()});
    deleteFailures.push({id,name:nm,error:err.message||'delete failed'});
    recordDelete(id,nm,false,{deleted:err.deleted,remaining:err.remaining,error:err.message})}
  }
  setDeleteQueue(stillQueued);
  /* v19.2: media-cleanup retries NO LONGER run here. They ran before
     the cloud list and blocked new projects (Kadal) from appearing.
     runMediaCleanup() is fired in the background after the pull. */
  const syncAt=Date.now();
  const rows=await TLSCloud.list();
  /* Empty-list guard: an auto sync that suddenly sees ZERO cloud rows
     while this device holds confirmed-synced projects is far more
     likely a session/RLS glitch than a real delete-everything.
     Watermark-merging it would drop every local copy (the Untitled
     Reel loss). Pause instead; a manual Sync now overrides, for the
     genuine "deleted everything on another device" case. */
  if(!rows.length&&!manual&&lastSyncAt()
   &&projects.some(p=>p.cloud&&p.cloudSyncedAt&&!deletedIds.has(p.id))){
   throw Object.assign(new Error('Cloud list came back empty — sync paused to protect local projects. Tap Sync now to confirm.'),
    {code:'empty_cloud_list'});
  }
  const {merged,toPush,toDelete,cleanup,cloudCount:cc,warnings}=TLSCloud.mergeProjects(projects,rows,deletedIds,{lastSyncAt:lastSyncAt(),syncAt});
  cloudCount=cc;try{localStorage.setItem('tls_cloud_count',String(cc))}catch(e){}
  /* Storage maintenance: hard-delete leftover v11.2 tombstone rows and
     rows for ids deleted on this device (media first, then database
     row) so nothing lingers in Supabase. Failure = queue + retry.
     v19.2 cap 5 per sync; the rest queue for the next sync instead
     of stalling this pull (rows are already excluded from cards). */
  for(const c of (cleanup||[]).slice(0,5)){
   try{const r=await TLSCloud.removeVerified(c.id,c.media,{expectRow:true});
    mediaResultInfo(c.id,'',r)}
   catch(err){queueCloudDelete(c.id,c.media);
    deleteFailures.push({id:c.id,name:'',error:err.message||'delete failed'});
    recordDelete(c.id,'',false,{deleted:err.deleted,remaining:err.remaining,error:err.message})}
  }
  for(const c of (cleanup||[]).slice(5))queueCloudDelete(c.id,c.media);
  try{localStorage.setItem('tls_cloud_count',String(cloudCount))}catch(e){}
  /* Deleted on another device (row gone from database + watermark):
     drop local copy + its local media here too, never re-push. */
  for(const id of toDelete||[]){
   const gone=projects.find(x=>x.id===id);
   /* Watermark deletions get a local safety stash (tls_trash) so a
      wrong cloud list is recoverable; intentional deletes don't. */
   if(gone&&!deletedIds.has(id))stashTrash(gone);
   markDeleted(id);await del(id);
   if(gone)await deleteLocalMedia(gone,merged);
   if(currentId===id){currentId='';localStorage.removeItem('tls_current_id')}
   if(window.TLS&&TLS.getProjectId&&TLS.getProjectId()===id&&TLS.clearProject)TLS.clearProject();
  }
  /* A delete clicked while this sync was queued/running marked its id
     dead and filtered the array; never let the stale merge resurrect
     it in memory, IndexedDB, or the cloud.
     v19.2 converse: a project pulled/created WHILE this sync ran
     (e.g. ?openProject= deep-link fetchProject, cloudSyncedAt or
     updated after syncAt) is not in this merge snapshot — preserve
     it instead of overwriting the array without it. */
  const mergedIds=new Set(merged.map(p=>p.id));
  const extras=projects.filter(p=>!mergedIds.has(p.id)&&!deletedIds.has(p.id)
   &&((p.cloudSyncedAt||0)>syncAt||(p.updated||0)>syncAt));
  projects=[...merged,...extras].filter(p=>!deletedIds.has(p.id));
  for(const p of projects)await put(p);
  for(const p of toPush){
   if(deletedIds.has(p.id))continue;
   p.mediaRefs=await TLSCloud.uploadMedia(p);
   if(deletedIds.has(p.id))continue;
   await TLSCloud.push(p);p.cloud=true;p.legacy=false;p.cloudSyncedAt=Date.now();await put(p);
  }
  /* Push verification (v11.5): re-list the database and confirm every
     local cloud project actually has a row with its id AND its name.
     The live failure had Nila flagged cloud in the UI with NO Nila
     row (row renamed/diverged) while sync reported success. Missing
     or name-diverged rows are re-pushed once and re-verified; still
     wrong => sync FAILS (status error, watermark not advanced)
     instead of toasting "synced" over a diverged database. A row
     newer than local wins instead (renamed on another device). */
  {
   let verifyRows=await TLSCloud.list();
   const rowById=new Map(verifyRows.map(r=>[r.id,r]));
   let healed=false;
   for(const p of projects){
    if(deletedIds.has(p.id)||!p.cloud)continue;
    const row=rowById.get(p.id);
    if(row&&row.name===p.name)continue;
    const rowAt=row?Date.parse(row.updated_at)||0:0;
    if(row&&rowAt>p.updated){
     const c=TLSCloud.rowToProject(row);c.cloudSyncedAt=Date.now();
     Object.assign(p,c);await put(p);healed=true;continue;
    }
    p.mediaRefs=await TLSCloud.uploadMedia(p);
    if(deletedIds.has(p.id))continue;
    await TLSCloud.push(p);p.cloudSyncedAt=Date.now();await put(p);healed=true;
   }
   if(healed)verifyRows=await TLSCloud.list();
   const finalById=new Map(verifyRows.map(r=>[r.id,r]));
   const bad=projects.filter(p=>!deletedIds.has(p.id)&&p.cloud
    &&(!finalById.has(p.id)||finalById.get(p.id).name!==p.name));
   /* Honest database count: EVERY row the list returned, including
      dead-id/tombstone rows still sitting in Supabase. The old
      filtered count showed 1 while the database held 3 rows. */
   cloudCount=verifyRows.length;
   try{localStorage.setItem('tls_cloud_count',String(cloudCount))}catch(e){}
   /* Cloud-only rows (no local card): surface in Insights with an
      explicit Delete-row button instead of hiding them. Live rows
      normally pull as cards in merge; what remains here is dead-id,
      tombstone, or otherwise unpulled rows the user must see. */
   const localIds=new Set(projects.map(p=>p.id));
   setCloudOnlyRows(verifyRows.filter(r=>!localIds.has(r.id)).map(r=>({
    id:r.id,name:r.name||'',media:r.media||[],legacy:!r.user_id,
    tombstone:TLSCloud.isTombstone(r),dead:deletedIds.has(r.id),
    updated_at:r.updated_at||null})));
   if(bad.length)throw Object.assign(
    new Error('Cloud verify failed: '+bad.map(p=>'“'+p.name+'”').join(', ')
     +' not confirmed in database — tap Sync now to retry'),
    {code:'verify_failed'});
   if(warnings&&warnings.length&&manual)
    TLS.toast('⚠ '+warnings.map(w=>w.type==='duplicate-name'
     ?'Duplicate name “'+w.name+'” ×'+w.ids.length
     :w.type).join('; '));
  }
  /* Watermark only advances after a fully successful sync. */
  try{localStorage.setItem('tls_last_sync_at',String(syncAt))}catch(e){}
  const pendNow=deleteQueue();
  if(pendNow.length||deleteFailures.length){
   /* A queued/failed database delete is NOT a successful sync:
      status error + explicit toast. Previously this toasted
      "Cloud synced ☁ 1 project" while 2 rows remained in Supabase. */
   setCloudStatus('error');if(!home.hidden)render();
   if(manual)TLS.toast('⚠ Synced, but '+pendNow.length+' database delete(s) still pending — row(s) NOT deleted. '
    +(deleteFailures[0]?deleteFailures[0].error:'See Insights diagnostics'));
  }else{
   setCloudStatus('saved');if(!home.hidden)render();
   const mqNow=mediaQueue().reduce((n,e)=>n+(e.media||[]).length,0);
   if(manual)TLS.toast('Cloud synced ☁ '+projects.length+' project'+(projects.length===1?'':'s')
    +' · '+cloudCount+' database row'+(cloudCount===1?'':'s')
    +(mqNow?' · ⚠ '+mqNow+' media file(s) cleanup pending (see Insights)':''));
  }
 }catch(e){
  setCloudStatus(e.code==='offline'?'offline':'error');
  if(manual)TLS.toast(e.message||'Cloud sync failed');
 }finally{syncing=false;
  /* Storage maintenance after the pull, background + capped (v19.2).
     Not awaited: sync/open must never wait behind cleanup again. */
  runMediaCleanup().catch(()=>{})}
}
/* Remove this project's imported files from the editor's local file
   store — only ids no remaining project still references. */
function deleteLocalMedia(p,remaining){
 return new Promise(resolve=>{
  try{
   const mine=window.TLSCloud?TLSCloud.mediaIdsOf(p.state):[];
   if(!mine.length)return resolve();
   const keep=new Set();
   for(const o of remaining||[])for(const id of (window.TLSCloud?TLSCloud.mediaIdsOf(o.state):[]))keep.add(id);
   const drop=mine.filter(id=>!keep.has(id));
   if(!drop.length)return resolve();
   const r=indexedDB.open('tamil_lyric_studio_6',1);
   r.onsuccess=()=>{try{
     const s=r.result.transaction('files','readwrite').objectStore('files');
     drop.forEach(id=>s.delete(id));
     s.transaction.oncomplete=()=>resolve();s.transaction.onerror=()=>resolve();
    }catch(e){resolve()}};
   r.onerror=()=>resolve();
  }catch(e){resolve()}
 });
}
function persistCurrent(state,liked,withThumb,forId){
 /* Editor↔project binding (v11.5 root-cause fix): the editor state
    carries the id of the project it was loaded from. Autosave writes
    ONLY to that id. The old code wrote whatever the editor held into
    currentId — after deleting the open project (editor still titled
    "Test Project", currentId cleared, then init auto-assigned the
    newest remaining project), autosave overwrote that project's
    name/state and pushed it, renaming its database row to
    "Test Project" and erasing e.g. the Nila row. No binding / dead
    binding / mismatched binding = no write, ever. */
 const id=forId||'';
 if(!id||deletedIds.has(id))return Promise.resolve();
 if(currentId&&id!==currentId)return Promise.resolve();
 if(!id||deletedIds.has(id))return Promise.resolve();
 return enqueue(async()=>{
  if(deletedIds.has(id))return; /* deleted while queued: never resurrect */
  if(window.TLSAuth&&!TLSAuth.user)return; /* login screen autosave: ignore */
  /* Wait briefly for the initial local load so an early autosave
     isn't dropped just because projects[] isn't populated yet. */
  await Promise.race([localReady,new Promise(r=>setTimeout(r,1500))]);
  if(deletedIds.has(id))return;
  const p=projects.find(x=>x.id===id);
  /* NEVER fabricate a project entry here. v11.3 created {id:currentId}
     when the entry was missing, so an autosave after a delete/sync
     removal resurrected the project locally and re-pushed it. New
     projects are created only by createFrom/duplicate. */
  if(!p)return;
  const nextState=JSON.parse(JSON.stringify(state));
  nextState.name=cleanName(nextState.name);
  const unchanged=p.state&&JSON.stringify(p.state)===JSON.stringify(nextState)
   &&JSON.stringify(p.liked||[])===JSON.stringify(liked||[]);
  /* No-change autosaves (open, visibilitychange, pagehide) must not
     bump `updated`: that made every opened project look edited,
     churned cloud rows during unrelated deletes, and defeated the
     watermark. Only a missing thumbnail justifies a write. */
  if(unchanged&&!(withThumb&&state.clips&&state.clips.length&&!p.thumb))return;
  p.name=nextState.name;p.state=nextState;p.liked=liked;p.updated=Date.now();
  /* Thumbnail belongs to THIS project only: snapshot only when it has
     its own clips; an empty project gets the blank placeholder, never
     the previous project's canvas frame. */
  if(!(state.clips&&state.clips.length))p.thumb='';
  else if(withThumb&&Date.now()-lastThumb>4000){const t=window.TLS&&TLS.snapshot();if(t){p.thumb=t;lastThumb=Date.now()}}
  await put(p);scheduleCloud(p);
 });
}
window.__tlsOnSave=(state,liked,forId)=>{persistCurrent(state,liked,true,forId).catch(()=>{})};
async function openProject(p){
 currentId=p.id;localStorage.setItem('tls_current_id',currentId);
 if(window.TLSCloud&&TLSCloud.configured()&&p.mediaRefs&&p.mediaRefs.length){
  const n=await TLSCloud.downloadMedia(p,item=>TLS.registerCloudFile&&TLS.registerCloudFile(item));
  if(n)TLS.toast('Restored '+n+' media file'+(n===1?'':'s')+' from cloud ☁');
 }
 const missing=window.TLSCloud?TLSCloud.missingMedia(p):[];
 TLS.loadState(p.state,p.liked||[],p.id);hide();
 if(missing.length)setTimeout(()=>TLS.toast('⚠ '+missing.length+' media file(s) could not restore from cloud — tap Sync now, then reopen'),600);
}
window.__tlsCreateFrom=state=>createFrom(state);
/* v19 Muse direct API: ?openProject=<id> opens the Muse project.
   v19.2 order (Kadal fix): local -> FRESH direct row pull by id
   FIRST (TLSCloud.fetchProject, single-row ?id= lookup) -> full
   sync only as fallback. v19.1 still awaited syncCloud() before
   fetchProject, and sync coalesces onto an in-flight sync whose
   media-cleanup queue (54 files) ran before its cloud list — so
   the deep link waited behind cleanup and the project "never
   appeared" even though its row was in Supabase. The direct pull
   also persists WITHOUT the FIFO enqueue (a stuck sync op in that
   queue must not block it); sync's extras-preservation + the
   cloudSyncedAt>lastSyncAt merge guard keep the pulled project
   safe from a concurrent stale merge.
   An explicit deep link also un-marks a locally-deleted id (Muse
   project ids are fresh UUIDs; the link is the user's intent). */
window.__tlsOpenProjectById=async id=>{
 if(deletedIds.has(id)){
  deletedIds.delete(id);
  try{localStorage.setItem('tls_deleted_ids',JSON.stringify([...deletedIds].slice(-200)))}catch(e){}
  setDeleteQueue(deleteQueue().filter(e=>(typeof e==='string'?e:e.id)!==id));
 }
 try{await Promise.race([localReady,new Promise(r=>setTimeout(r,5000))])}catch(e){}
 let p=projects.find(x=>x.id===id);
 const directPull=async()=>{
  if(!window.TLSCloud||!TLSCloud.configured()||!TLSCloud.fetchProject)return null;
  try{
   const fresh=await TLSCloud.fetchProject(id);
   if(!fresh)return null;
   const cur=projects.find(x=>x.id===id);
   if(!cur){projects.push(fresh);await put(fresh)}
   else if((fresh.updated||0)>=(cur.updated||0)){Object.assign(cur,fresh);await put(cur)}
   if(!home.hidden)render(); /* card appears even before editor loads */
   return projects.find(x=>x.id===id)||null;
  }catch(e){
   if(window.console)console.warn('openProject direct pull failed',e&&e.message);
   return null;
  }
 };
 if(!p)p=await directPull();
 if(!p){await syncCloud(true);p=projects.find(x=>x.id===id)}
 if(!p)p=await directPull();
 if(!p)return false;
 await openProject(p);return true;
};
async function createFrom(state){
 /* Fresh project = unique id + deep-copied empty state + blank thumb.
    No delayed snapshot persist: that captured the previous project's
    canvas frame onto the new card (shared-thumbnail bug). */
 const s=JSON.parse(JSON.stringify(state));s.name=cleanName(s.name);
 const p={id:newId(),name:s.name,state:s,liked:[...TLS.getLiked()],updated:Date.now(),saved:false,thumb:'',mediaRefs:[],cloud:false,cloudSyncedAt:null};
 const dupName=projects.some(x=>x.name.trim().toLowerCase()===p.name.trim().toLowerCase());
 await enqueue(async()=>{projects.push(p);await put(p);scheduleCloud(p)});
 if(dupName&&window.TLS&&TLS.toast)TLS.toast('⚠ Another project is also named “'+p.name+'” — they are separate projects');
 await openProject(p);
}

/* ---------- Bottom sheet (replaces prompt/confirm) ---------- */
let sheetRoot=null,sheetProject=null,sheetProjectId='';
function ensureSheet(){
 if(sheetRoot)return sheetRoot;
 sheetRoot=document.createElement('div');
 sheetRoot.id='psheetRoot';sheetRoot.hidden=true;
 sheetRoot.innerHTML='<div class="pscrim" data-sheet="close"></div><div class="psheet" role="dialog" aria-modal="true"><div class="pgrab"></div><div class="psheetBody"></div></div>';
 document.body.appendChild(sheetRoot);
 sheetRoot.addEventListener('click',async e=>{
  const b=e.target.closest('[data-sheet]');if(!b)return;
  const a=b.dataset.sheet;
  /* Stable id captured when the sheet opened; re-find the live object
     (a sync merge may have replaced the array/objects since). */
  const p=projects.find(x=>x.id===sheetProjectId)||sheetProject;
  if(a==='close')closeSheet();
  else if(a==='cloudTest')await testCloud();
  else if(a==='cloudSync'){closeSheet();await syncCloud(true)}
  else if(a==='signOut'){
   closeSheet();await TLSAuth.signOut();
   projects=[];currentId='';localStorage.removeItem('tls_current_id');
   if(window.TLS&&TLS.clearProject)TLS.clearProject();
   authMode='signin';authError='';home.hidden=false;renderLogin();
   TLS.toast('Signed out');
  }
  else if(a==='cloudCopySql'){
   try{await navigator.clipboard.writeText(TLSCloud.SQL);TLS.toast('SQL copied — paste in Supabase SQL Editor')}
   catch(e){const t=document.getElementById('pcloudSql');if(t){t.focus();t.select()}TLS.toast('Select the SQL and copy it')}
  }
  else if(!p)return;
  else if(a==='rename')openRename(p);
  else if(a==='duplicate'){
   const srcId=p.id;closeSheet();
   await enqueue(async()=>{
    const src=projects.find(x=>x.id===srcId);if(!src||deletedIds.has(srcId))return;
    const d=JSON.parse(JSON.stringify(src));d.id=newId();d.name=src.name+' copy';if(d.state)d.state.name=d.name;d.updated=Date.now();d.cloud=false;d.cloudSyncedAt=null;d.legacy=false;
    projects.push(d);await put(d);scheduleCloud(d);render();TLS.toast('Duplicated “'+src.name+'”');
   });
  }
  else if(a==='save'){
   const srcId=p.id;closeSheet();
   await enqueue(async()=>{
    const t=projects.find(x=>x.id===srcId);if(!t||deletedIds.has(srcId))return;
    t.saved=!t.saved;t.updated=Date.now();await put(t);scheduleCloud(t);render();
    TLS.toast(t.saved?'Saved to Saved tab 🔖':'Removed from Saved');
   });
  }
  else if(a==='delete')openDelete(p);
  else if(a==='deleteConfirm'){
   /* Delete EVERYWHERE + DATABASE (user rule, storage maintenance):
      this device + Supabase database row (hard delete, no tombstone)
      + cloud media objects + local media files.
      v11.4 race fix: snapshot the stable id/name/media NOW, mark the
      id dead + remove it from the list immediately (blocks autosave,
      scheduled pushes and merge resurrection), then run the actual
      IDB/media/cloud delete through the same FIFO queue as sync — so
      a sync already in flight finishes first and this delete, queued
      after it, has the final word even if that sync re-pushed the row.
      Cloud delete is verified (deleted count / re-list); unconfirmed
      deletes stay queued and are NOT toasted as deleted. */
   const snap={id:sheetProjectId||p.id,name:p.name,media:p.mediaRefs||[],cloud:!!p.cloud};
   markDeleted(snap.id);
   projects=projects.filter(x=>x.id!==snap.id);
   if(currentId===snap.id){currentId='';localStorage.removeItem('tls_current_id')}
   /* Clear the editor too: if it still holds the deleted project
      (title/state), its autosave must have nothing to write anywhere. */
   if(window.TLS&&TLS.getProjectId&&TLS.getProjectId()===snap.id&&TLS.clearProject)
    TLS.clearProject();
   closeSheet();render();
   await enqueue(async()=>{
    await del(snap.id);
    projects=projects.filter(x=>x.id!==snap.id);
    await deleteLocalMedia(p,projects);
    let cloudDone=false,delErr=null,delInfo={};
    if(window.TLSCloud&&TLSCloud.configured()&&navigator.onLine){
     try{const r=await TLSCloud.removeVerified(snap.id,snap.media,{expectRow:snap.cloud});
      cloudDone=true;delInfo={deleted:r.deleted,remaining:r.remaining,...mediaResultInfo(snap.id,snap.name,r)}}
     catch(e){delErr=e;queueCloudDelete(snap.id,snap.media,snap.name)}
    }else{
     /* Offline OR cloud not configured (directDown / signed out):
        ALWAYS queue. The old code queued only when configured(),
        so a not-configured delete silently dropped the database
        delete while toasting "queued". */
     delErr=new Error(!navigator.onLine?'Offline':'Cloud not connected');
     queueCloudDelete(snap.id,snap.media,snap.name);
    }
    recordDelete(snap.id,snap.name,cloudDone,
     cloudDone?delInfo:{deleted:delErr&&delErr.deleted,remaining:delErr&&delErr.remaining,
      error:delErr?delErr.message:'queued'});
    if(!cloudDone)setCloudStatus('error');
    render();
    if(cloudDone&&snap.cloud&&cloudCount!==null&&cloudCount>0){cloudCount--;try{localStorage.setItem('tls_cloud_count',String(cloudCount))}catch(e){}}
    TLS.toast(cloudDone?'Deleted everywhere + database ☁ “'+snap.name+'”'
      +(delInfo.mediaFailed?' · ⚠ '+delInfo.mediaFailed+' media file(s) cleanup pending ('+(delInfo.mediaError||'media error')+')':'')
     :'⚠ Deleted here, but database delete FAILED/QUEUED: '+(delErr?delErr.message:'unknown')
      +' — row still in cloud, Sync now retries');
   });
  }
  else if(a==='renameSave')await saveRename(p);
 });
 sheetRoot.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.id==='prenameInput'){e.preventDefault();saveRename(sheetProject)}
  if(e.key==='Escape')closeSheet();
 });
 return sheetRoot;
}
function openSheet(html){
 const root=ensureSheet();
 root.querySelector('.psheetBody').innerHTML=html;
 root.hidden=false;
 requestAnimationFrame(()=>root.classList.add('show'));
}
function closeSheet(instant){
 if(!sheetRoot||sheetRoot.hidden)return;
 sheetRoot.classList.remove('show');
 if(instant){sheetRoot.hidden=true;sheetProject=null;sheetProjectId='';return}
 setTimeout(()=>{sheetRoot.hidden=true;sheetProject=null;sheetProjectId=''},220);
}
function sheetHead(p){
 return '<div class="psheetHead">'
  +(p.thumb?'<img alt="" src="'+p.thumb+'">':'<span class="psheetThumbEmpty">'+icon('film')+'</span>')
  +'<div><strong>'+esc(p.name)+'</strong><small>'+ago(p.updated)+' · '+sizeOf(p)+(p.saved?' · Saved':'')+'</small></div></div>';
}
function openMenu(p){
 sheetProject=p;sheetProjectId=p.id;
 openSheet(sheetHead(p)
  +'<button class="paction" data-sheet="rename">'+icon('pen')+'<span>Rename</span></button>'
  +'<button class="paction" data-sheet="duplicate">'+icon('copy')+'<span>Duplicate</span></button>'
  +'<button class="paction" data-sheet="save">'+icon('mark')+'<span>'+(p.saved?'Remove from Saved':'Save')+'</span></button>'
  +'<button class="paction danger" data-sheet="delete">'+icon('trash')+'<span>Delete</span></button>'
  +'<button class="paction cancel" data-sheet="close">Cancel</button>');
}
function openRename(p){
 sheetProject=p;sheetProjectId=p.id;
 openSheet('<h3 class="psheetTitle">Rename project</h3>'
  +'<input id="prenameInput" class="prenameInput" type="text" maxlength="80" value="'+esc(p.name)+'" aria-label="Project name" autocomplete="off">'
  +'<div class="psheetBtns"><button class="psheetBtn" data-sheet="close">Cancel</button>'
  +'<button class="psheetBtn primary" data-sheet="renameSave">'+icon('check')+' Save</button></div>');
 const input=document.getElementById('prenameInput');
 if(input){input.focus();input.select()}
}
async function saveRename(p){
 if(!p)return;
 const input=document.getElementById('prenameInput');
 const n=cleanName(input?input.value:p.name),id=p.id;
 closeSheet();
 await enqueue(async()=>{
  const t=projects.find(x=>x.id===id);if(!t||deletedIds.has(id))return;
  t.name=n;if(t.state)t.state.name=n;t.updated=Date.now();
  await put(t);scheduleCloud(t);
  if(id===currentId&&t.state)TLS.loadState(t.state,t.liked||[],id);
  render();TLS.toast('Renamed to “'+n+'”');
 });
}
function openDelete(p){
 sheetProject=p;sheetProjectId=p.id;
 openSheet(sheetHead(p)
  +'<p class="psheetText">Delete this project from this device, cloud database and cloud media? It will disappear everywhere and free storage. This cannot be undone.</p>'
  +'<div class="psheetBtns"><button class="psheetBtn" data-sheet="close">Cancel</button>'
  +'<button class="psheetBtn dangerBtn" data-sheet="deleteConfirm">'+icon('trash')+' Delete</button></div>');
}

/* ---------- Cloud settings sheet ---------- */
function openCloud(){
 sheetProject=null;sheetProjectId='';
 const u=window.TLSAuth&&TLSAuth.user;
 openSheet('<h3 class="psheetTitle">☁ Cloud save</h3>'
  +'<p class="psheetText" id="pcloudLine">'+cloudStatusText()+'</p>'
  +'<p class="psheetText">Signed in as <strong>'+esc(u?u.email:'')+'</strong>. Projects sync to your account via <strong>Vercel direct connection</strong> — same projects on phone + browser, no key to paste.</p>'
  +'<div class="psheetBtns"><button class="psheetBtn" data-sheet="cloudTest">Test connection</button>'
  +'<button class="psheetBtn primary" data-sheet="cloudSync">'+icon('check')+' Sync now</button></div>'
  +'<details class="pcloudDetails"><summary>One-time SQL setup (Supabase → SQL Editor)</summary>'
  +'<textarea id="pcloudSql" class="pcloudSql" readonly rows="10">'+esc(TLSCloud.SQL)+'</textarea>'
  +'<button class="psheetBtn" data-sheet="cloudCopySql">Copy SQL</button></details>'
  +'<p class="psheetText">Media under 4 MB also syncs via the private Storage bucket <strong>studio-media</strong>; larger files stay on this device.</p>'
  +'<button class="paction cancel" data-sheet="close">Close</button>');
}
function openAccount(){
 sheetProject=null;sheetProjectId='';
 const u=window.TLSAuth&&TLSAuth.user;
 openSheet('<div class="psheetHead"><span class="pavatar big">'+avatarHTML()+'</span>'
  +'<div><strong>'+esc(u?u.email:'Account')+'</strong><small>'+cloudStatusText()+'</small></div></div>'
  +'<button class="paction" data-sheet="cloudSync">'+icon('cloud')+'<span>Sync now</span></button>'
  +'<button class="paction danger" data-sheet="signOut">'+icon('x')+'<span>Sign out</span></button>'
  +'<button class="paction cancel" data-sheet="close">Cancel</button>');
}
async function testCloud(){
 try{await TLSCloud.test();TLS.toast('Connection OK ☁ Account cloud ready')}
 catch(e){TLS.toast(e.message||'Connection failed')}
}

/* ---------- Home events ---------- */
home.addEventListener('input',e=>{
 if(e.target.id!=='pq')return;
 query=e.target.value;
 const wrap=document.getElementById('pgridWrap');
 if(wrap)wrap.innerHTML=gridHTML(filtered(),query?'search':'projects');
});
home.addEventListener('click',async e=>{
 const b=e.target.closest('[data-h]');if(!b)return;const a=b.dataset.h,id=b.dataset.id;
 if(a==='view'){view=id;query='';searchOpen=false;render()}
 else if(a==='title'){view='projects';render()}
 else if(a==='search'){
  if(view!=='projects'){view='projects';searchOpen=true}
  else{searchOpen=!searchOpen;if(!searchOpen)query=''}
  render();
 }
 else if(a==='clearSearch'){query='';render()}
 else if(a==='cloud'){openCloud()}
 else if(a==='account'){openAccount()}
 else if(a==='authToggle'){authMode=authMode==='signup'?'signin':'signup';authError='';renderLogin()}
 else if(a==='google'){
  if(authBusy)return;authBusy=true;authError='';renderLogin();
  try{await TLSAuth.google()}catch(err){authBusy=false;authError=err.message;renderLogin()}
 }
 else if(a==='backup'){const blob=new Blob([JSON.stringify(projects.map(({thumb,...p})=>p),null,1)],{type:'application/json'});const a2=document.createElement('a');a2.href=URL.createObjectURL(blob);a2.download='tamil-lyric-studio-projects.json';a2.click();URL.revokeObjectURL(a2.href)}
 else if(a==='new'){const s=TLS.initial();s.name='Untitled Reel';createFrom(s)}
 else if(a==='open'){const p=projects.find(x=>x.id===id);if(p)openProject(p)}
 else if(a==='menu'){const p=projects.find(x=>x.id===id);if(p)openMenu(p)}
 else if(a==='cloudRowDelete'){
  /* Explicit delete of a cloud-only database row from Insights. */
  const row=cloudOnlyRows().find(r=>r.id===id);if(!row)return;
  markDeleted(id);
  await enqueue(async()=>{
   try{
    const r=await TLSCloud.removeVerified(id,row.media||[],{expectRow:true});
    const mi=mediaResultInfo(id,row.name,r);
    recordDelete(id,row.name,true,{deleted:r.deleted,remaining:r.remaining,...mi});
    setCloudOnlyRows(cloudOnlyRows().filter(x=>x.id!==id));
    setDeleteQueue(deleteQueue().filter(e=>(typeof e==='string'?e:e.id)!==id));
    if(cloudCount!==null&&cloudCount>0){cloudCount--;try{localStorage.setItem('tls_cloud_count',String(cloudCount))}catch(e){}}
    render();TLS.toast('Database row deleted ☁ “'+(row.name||'project')+'”'
     +(mi.mediaFailed?' · ⚠ '+mi.mediaFailed+' media file(s) cleanup pending ('+(mi.mediaError||'media error')+')':''));
   }catch(e){
    queueCloudDelete(id,row.media||[],row.name);
    recordDelete(id,row.name,false,{deleted:e.deleted,remaining:e.remaining,error:e.message});
    setCloudStatus('error');render();
    TLS.toast('⚠ Database row delete FAILED: '+e.message+' — queued, Sync now retries');
   }
  });
 }
});
document.getElementById('homeBtn')?.addEventListener('click',async()=>{
 const boundId=window.TLS&&TLS.getProjectId?TLS.getProjectId():'';
 try{await persistCurrent(TLS.getState(),TLS.getLiked(),true,boundId)}catch(e){}
 lastThumb=0;try{await persistCurrent(TLS.getState(),TLS.getLiked(),true,boundId)}catch(e){}
 view='projects';show();
});
document.addEventListener('keydown',e=>{
 if(sheetRoot&&!sheetRoot.hidden&&e.key==='Escape'){closeSheet();return}
 if(!home.hidden&&!e.target.matches('input,textarea,select'))e.stopPropagation();
},true);
(async function init(){
 if(window.TLSAuth){
  await TLSAuth.ready();
  if(TLSAuth.callbackError)authError=TLSAuth.callbackError;
  if(!TLSAuth.user){renderLogin();return}
 }
 render(); /* loading skeleton first */
 try{await loadLocal()}catch(e){home.hidden=true;return}
 const wait=setInterval(async()=>{
  if(!window.TLS||!TLS.ready())return;clearInterval(wait);
  /* Never auto-assign currentId to the newest project: after a delete
     that pointed autosave at an unrelated project while the editor
     still held the deleted project's state (row-rename bug). A
     missing/dead currentId stays empty until the user opens one, and
     an editor bound to a dead/missing/mismatched id is cleared. */
  if(!projects.some(p=>p.id===currentId)){
   currentId='';localStorage.removeItem('tls_current_id');
  }
  const boundId=window.TLS&&TLS.getProjectId?TLS.getProjectId():'';
  if(boundId&&(deletedIds.has(boundId)||!projects.some(p=>p.id===boundId)||boundId!==currentId)){
   if(window.TLS&&TLS.clearProject)TLS.clearProject();
   if(boundId!==currentId){/* editor held another project's state: unbind only */}
  }
  loaded=true;show();setCloudStatus(cloudStatus);
  if(window.TLSCloud&&TLSCloud.configured())syncCloud(false);
 },150);
})();
window.addEventListener('offline',()=>{if(window.TLSCloud&&TLSCloud.configured())setCloudStatus('offline')});
window.addEventListener('online',()=>{if(window.TLSCloud&&TLSCloud.configured())syncCloud(false)});
document.getElementById('cloudPill')?.addEventListener('click',async()=>{
 try{await persistCurrent(TLS.getState(),TLS.getLiked(),true,window.TLS&&TLS.getProjectId?TLS.getProjectId():'')}catch(e){}
 view='projects';show();openCloud();
});
})();
