'use strict';
/* Projects home (Edits-style) — v8.1 polish. Own IndexedDB, editor untouched.
   Bottom-sheet menus (no prompt/alert/confirm), collapsible search, clean grid. */
(function(){
const home=document.getElementById('home');if(!home)return;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let view='projects',query='',searchOpen=false,projects=[],currentId=localStorage.getItem('tls_current_id')||'',lastThumb=0,db=null,loaded=false;
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('tamil_lyric_studio_projects',1);r.onupgradeneeded=()=>r.result.createObjectStore('projects',{keyPath:'id'});r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
const tx=(mode,fn)=>new Promise((res,rej)=>{const t=db.transaction('projects',mode),s=t.objectStore('projects');const r=fn(s);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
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
  +'</button>'
  +'<button class="pdots" data-h="menu" data-id="'+p.id+'" aria-label="Options for '+esc(p.name)+'">'+icon('dots')+'</button>'
  +'<div class="pname" title="'+esc(p.name)+'">'+esc(p.name)+'</div>'
  +'<div class="pmeta">'+ago(p.updated)+' · '+sizeOf(p)+'</div></div>';
}
function emptyState(kind){
 if(kind==='search')return '<div class="pemptyState"><div class="pemptyIcon">'+icon('search')+'</div><h3>No results for “'+esc(query)+'”</h3><p>Try a different project name.</p><button class="pcreate" data-h="clearSearch">Clear search</button></div>';
 if(kind==='saved')return '<div class="pemptyState"><div class="pemptyIcon">'+icon('mark')+'</div><h3>Nothing saved yet</h3><p>Tap ⋯ on a project and choose Save. Hearted songs also appear here.</p></div>';
 return '<div class="pemptyState"><div class="pemptyIcon">'+icon('film')+'</div><h3>Your first reel starts here</h3><p>Create a project, add a song, and edit with keyframes.</p><button class="pcreate" data-h="new">'+icon('plus')+' Create project</button></div>';
}
function gridHTML(list,kind){
 if(!list.length)return emptyState(kind);
 return '<div class="pgrid">'+list.map(card).join('')+'</div>';
}
function filtered(){return projects.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>b.updated-a.updated)}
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
     :'<p class="pnote">Heart a song in the editor Music tab and it appears here.</p>');
 }else{
  const totalDur=projects.reduce((n,p)=>n+(p.state?.clips||[]).reduce((a,c)=>a+c.b-c.a,0),0);
  let storage='—';try{const e=await navigator.storage.estimate();storage=(e.usage/1048576).toFixed(1)+' MB used'}catch(e){}
  body='<div class="pstats">'
   +'<div class="pstat"><strong>'+projects.length+'</strong><span>Projects</span></div>'
   +'<div class="pstat"><strong>'+Math.round(totalDur)+'s</strong><span>Total edit length</span></div>'
   +'<div class="pstat"><strong>'+(window.TLS?TLS.getSongs().length:0)+'</strong><span>Songs in catalogue</span></div>'
   +'<div class="pstat"><strong>'+storage+'</strong><span>Browser storage</span></div></div>'
   +'<p class="pnote">Last edited: '+(projects.length?ago(Math.max(...projects.map(p=>p.updated)))+' ago':'—')+'. Projects autosave in this browser.</p>';
 }
 const titles={projects:'Projects',saved:'Saved',insights:'Insights'};
 home.innerHTML='<div class="pwrap"><header class="ptop"><button class="ptitle" data-h="title" aria-label="Projects home">'+titles[view]+' '+icon('down')+'</button><div class="pspacer"></div>'
  +'<button class="picon'+(searchOpen&&view==='projects'?' on':'')+'" data-h="search" aria-label="Search projects" aria-expanded="'+(searchOpen&&view==='projects')+'">'+icon('search')+'</button>'
  +'<button class="picon" data-h="cloud" aria-label="Cloud save status">'+icon('cloud')+'</button>'
  +'<button class="picon" data-h="backup" aria-label="Download project backup">'+icon('dl')+'</button>'
  +'<div class="pavatar" title="Tamil AI Reels" aria-label="Tamil AI Reels">🦚</div></header>'
  +'<main class="pbody">'+body+'</main></div>'
  +'<button class="pfab" data-h="new" aria-label="New project">'+icon('plus')+'</button>'
  +'<nav class="pnav" aria-label="Studio sections">'+[['projects','grid','Projects'],['saved','mark','Saved'],['insights','chart','Insights']].map(([v,i,l])=>'<button data-h="view" data-id="'+v+'" class="'+(view===v?'on':'')+'" aria-label="'+l+'"'+(view===v?' aria-current="page"':'')+'>'+icon(i)+'<span>'+l+'</span></button>').join('')+'</nav>';
 const q=document.getElementById('pq');
 if(q&&searchOpen){q.focus({preventScroll:true});q.setSelectionRange(q.value.length,q.value.length)}
}
function show(){home.hidden=false;render()}
function hide(){closeSheet(true);home.hidden=true}
async function persistCurrent(state,liked,withThumb){
 if(!currentId)return;
 let p=projects.find(x=>x.id===currentId);
 if(!p){p={id:currentId,saved:false};projects.push(p)}
 p.name=cleanName(state.name);state.name=p.name;p.state=JSON.parse(JSON.stringify(state));p.liked=liked;p.updated=Date.now();
 if(withThumb&&Date.now()-lastThumb>4000){const t=window.TLS&&TLS.snapshot();if(t){p.thumb=t;lastThumb=Date.now()}}
 await put(p);
}
window.__tlsOnSave=(state,liked)=>{persistCurrent(state,liked,true).catch(()=>{})};
async function openProject(p){currentId=p.id;localStorage.setItem('tls_current_id',currentId);TLS.loadState(p.state,p.liked||[]);hide()}
async function createFrom(state){state.name=cleanName(state.name);const p={id:uid(),name:state.name,state,liked:TLS.getLiked(),updated:Date.now(),saved:false,thumb:''};projects.push(p);await put(p);await openProject(p);setTimeout(()=>persistCurrent(TLS.getState(),TLS.getLiked(),true),600)}

/* ---------- Bottom sheet (replaces prompt/confirm) ---------- */
let sheetRoot=null,sheetProject=null;
function ensureSheet(){
 if(sheetRoot)return sheetRoot;
 sheetRoot=document.createElement('div');
 sheetRoot.id='psheetRoot';sheetRoot.hidden=true;
 sheetRoot.innerHTML='<div class="pscrim" data-sheet="close"></div><div class="psheet" role="dialog" aria-modal="true"><div class="pgrab"></div><div class="psheetBody"></div></div>';
 document.body.appendChild(sheetRoot);
 sheetRoot.addEventListener('click',async e=>{
  const b=e.target.closest('[data-sheet]');if(!b)return;
  const a=b.dataset.sheet,p=sheetProject;
  if(a==='close')closeSheet();
  else if(!p)return;
  else if(a==='rename')openRename(p);
  else if(a==='duplicate'){
   const d=JSON.parse(JSON.stringify(p));d.id=uid();d.name=p.name+' copy';if(d.state)d.state.name=d.name;d.updated=Date.now();
   projects.push(d);await put(d);closeSheet();render();TLS.toast('Duplicated “'+p.name+'”');
  }
  else if(a==='save'){
   p.saved=!p.saved;await put(p);closeSheet();render();TLS.toast(p.saved?'Saved to Saved tab 🔖':'Removed from Saved');
  }
  else if(a==='delete')openDelete(p);
  else if(a==='deleteConfirm'){
   await del(p.id);projects=projects.filter(x=>x.id!==p.id);
   if(currentId===p.id){currentId='';localStorage.removeItem('tls_current_id')}
   closeSheet();render();TLS.toast('Deleted “'+p.name+'”');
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
 if(instant){sheetRoot.hidden=true;sheetProject=null;return}
 setTimeout(()=>{sheetRoot.hidden=true;sheetProject=null},220);
}
function sheetHead(p){
 return '<div class="psheetHead">'
  +(p.thumb?'<img alt="" src="'+p.thumb+'">':'<span class="psheetThumbEmpty">'+icon('film')+'</span>')
  +'<div><strong>'+esc(p.name)+'</strong><small>'+ago(p.updated)+' · '+sizeOf(p)+(p.saved?' · Saved':'')+'</small></div></div>';
}
function openMenu(p){
 sheetProject=p;
 openSheet(sheetHead(p)
  +'<button class="paction" data-sheet="rename">'+icon('pen')+'<span>Rename</span></button>'
  +'<button class="paction" data-sheet="duplicate">'+icon('copy')+'<span>Duplicate</span></button>'
  +'<button class="paction" data-sheet="save">'+icon('mark')+'<span>'+(p.saved?'Remove from Saved':'Save')+'</span></button>'
  +'<button class="paction danger" data-sheet="delete">'+icon('trash')+'<span>Delete</span></button>'
  +'<button class="paction cancel" data-sheet="close">Cancel</button>');
}
function openRename(p){
 sheetProject=p;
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
 const n=cleanName(input?input.value:p.name);
 p.name=n;if(p.state)p.state.name=n;p.updated=Date.now();
 await put(p);
 if(p.id===currentId&&p.state)TLS.loadState(p.state,p.liked||[]);
 closeSheet();render();TLS.toast('Renamed to “'+n+'”');
}
function openDelete(p){
 sheetProject=p;
 openSheet(sheetHead(p)
  +'<p class="psheetText">Delete this project? This cannot be undone.</p>'
  +'<div class="psheetBtns"><button class="psheetBtn" data-sheet="close">Cancel</button>'
  +'<button class="psheetBtn dangerBtn" data-sheet="deleteConfirm">'+icon('trash')+' Delete</button></div>');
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
 else if(a==='cloud'){TLS.toast('Projects autosave in this browser ☁️')}
 else if(a==='backup'){const blob=new Blob([JSON.stringify(projects.map(({thumb,...p})=>p),null,1)],{type:'application/json'});const a2=document.createElement('a');a2.href=URL.createObjectURL(blob);a2.download='tamil-lyric-studio-projects.json';a2.click();URL.revokeObjectURL(a2.href)}
 else if(a==='new'){const s=TLS.initial();s.name='Untitled Reel';createFrom(s)}
 else if(a==='open'){const p=projects.find(x=>x.id===id);if(p)openProject(p)}
 else if(a==='menu'){const p=projects.find(x=>x.id===id);if(p)openMenu(p)}
});
document.getElementById('homeBtn')?.addEventListener('click',async()=>{
 try{await persistCurrent(TLS.getState(),TLS.getLiked(),true)}catch(e){}
 lastThumb=0;try{await persistCurrent(TLS.getState(),TLS.getLiked(),true)}catch(e){}
 view='projects';show();
});
document.addEventListener('keydown',e=>{
 if(sheetRoot&&!sheetRoot.hidden&&e.key==='Escape'){closeSheet();return}
 if(!home.hidden&&!e.target.matches('input,textarea,select'))e.stopPropagation();
},true);
(async function init(){
 render(); /* loading skeleton first */
 try{await openDB()}catch(e){home.hidden=true;return}
 projects=await all();
 /* migrate old seeded name wording */
 for(const p of projects){
  const n=cleanName(p.name);
  if(n!==p.name){p.name=n;if(p.state)p.state.name=n;await put(p)}
 }
 const wait=setInterval(async()=>{
  if(!window.TLS||!TLS.ready())return;clearInterval(wait);
  if(!projects.length){
   const s=TLS.getState();s.name=cleanName(s.name);
   const p={id:uid(),name:s.name,state:s,liked:TLS.getLiked(),updated:Date.now(),saved:false,thumb:TLS.snapshot()};
   projects=[p];currentId=p.id;localStorage.setItem('tls_current_id',currentId);await put(p);
  }else if(!projects.some(p=>p.id===currentId)){
   currentId=projects.slice().sort((a,b)=>b.updated-a.updated)[0].id;localStorage.setItem('tls_current_id',currentId);
  }
  loaded=true;show();
 },150);
})();
})();
