'use strict';
/* Projects home (Edits-style) — v7. Own IndexedDB, editor untouched. */
(function(){
const home=document.getElementById('home');if(!home)return;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let view='projects',query='',searchOpen=false,projects=[],currentId=localStorage.getItem('tls_current_id')||'',lastThumb=0,db=null;
const TEMPLATES=[
 {id:'tpl-lyric',name:'Nee Adhikaalai – Lyric Template',tag:'Lyric · 9 scenes',hue:338,music:'adhikaalai',layout:'band'},
 {id:'tpl-romantic',name:'Romantic Character',tag:'Boy + Girl · Keyframes',hue:200,music:'mazhai',layout:'band'},
 {id:'tpl-full',name:'Full Screen Lyric',tag:'Lyric · Full screen',hue:150,music:'vennila',layout:'full'}];
function tplThumb(hue,label){return 'data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="270" height="480"><rect width="270" height="480" fill="#050507"/><rect y="125" width="270" height="230" fill="hsl('+hue+' 80% 82%)"/><circle cx="55" cy="180" r="30" fill="hsl('+hue+' 90% 70%)" opacity=".8"/><circle cx="220" cy="310" r="38" fill="hsl('+((hue+60)%360)+' 90% 72%)" opacity=".7"/><text x="135" y="248" font-family="sans-serif" font-size="17" font-weight="800" fill="#222" text-anchor="middle">'+label+'</text></svg>')}
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('tamil_lyric_studio_projects',1);r.onupgradeneeded=()=>r.result.createObjectStore('projects',{keyPath:'id'});r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
const tx=(mode,fn)=>new Promise((res,rej)=>{const t=db.transaction('projects',mode),s=t.objectStore('projects');const r=fn(s);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const all=()=>tx('readonly',s=>s.getAll());
const put=p=>tx('readwrite',s=>s.put(p));
const del=id=>tx('readwrite',s=>s.delete(id));
function sizeOf(p){const b=JSON.stringify(p.state||{}).length+(p.thumb?p.thumb.length:0);return b>1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB'}
function ago(ts){const m=(Date.now()-ts)/60000;if(m<2)return'Now';if(m<60)return Math.floor(m)+'m';if(m<1440)return Math.floor(m/60)+'h';const d=Math.floor(m/1440);return d+'d'}
function icon(n){const p={search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0M16 16l5 5',cloud:'M7 18a4.5 4.5 0 1 1 .8-8.9A5.5 5.5 0 0 1 18.5 11 3.8 3.8 0 0 1 17.5 18z',dl:'M12 3v12m-5-5 5 5 5-5M4 19h16',grid:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',mark:'M6 3h12v18l-6-4-6 4z',clip:'M4 5h16v14H4zM4 9h16M8 5v14M16 5v14',chart:'M4 20V10M10 20V4M16 20v-8M22 20H2',dots:'M5 12h.1M12 12h.1M19 12h.1',plus:'M12 5v14M5 12h14',down:'M5 9l7 7 7-7'}[n];return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+p+'"/></svg>'}
function card(p){return '<div class="pcard"><button class="pthumb" data-h="open" data-id="'+p.id+'" aria-label="Open '+esc(p.name)+'">'+(p.thumb?'<img alt="" src="'+p.thumb+'">':'<span class="pempty">🎬</span>')+'</button><button class="pdots" data-h="menu" data-id="'+p.id+'" aria-label="Project options">'+icon('dots')+'</button><div class="pmeta">'+ago(p.updated)+' · '+sizeOf(p)+(p.saved?' · 🔖':'')+'</div><div class="pname">'+esc(p.name)+'</div></div>'}
function tplCard(t){return '<div class="pcard"><button class="pthumb" data-h="template" data-id="'+t.id+'" aria-label="Use template '+esc(t.name)+'"><img alt="" src="'+tplThumb(t.hue,'TEMPLATE')+'"></button><div class="pmeta">Template</div><div class="pname">'+esc(t.name)+'</div><div class="ptag">'+esc(t.tag)+'</div></div>'}
async function render(){
 const list=projects.filter(p=>p.name.toLowerCase().includes(query)).sort((a,b)=>b.updated-a.updated);
 let body='';
 if(view==='projects'){
  body=(searchOpen?'<div class="psearch"><input id="pq" type="search" placeholder="Search projects" value="'+esc(query)+'"></div>':'')
   +'<div class="pgrid">'+list.map(card).join('')+'</div>'
   +(list.length?'':'<p class="pnote">No projects yet. Tap + to create your first reel.</p>')
   +'<h3 class="ph3">Templates</h3><div class="pgrid">'+TEMPLATES.map(tplCard).join('')+'</div>';
 }else if(view==='saved'){
  const saved=list.filter(p=>p.saved),songs=(window.TLS?TLS.getSongs():[]),liked=new Set(window.TLS?TLS.getLiked():[]);
  body='<div class="pgrid">'+saved.map(card).join('')+'</div>'+(saved.length?'':'<p class="pnote">No saved projects. Use ⋯ on a project → Save.</p>')
   +'<h3 class="ph3">Saved songs</h3>'+songs.filter(s=>liked.has(s.id)).map(s=>'<div class="prow"><span>🎵</span><div><strong>'+esc(s.name)+'</strong><small>'+esc(s.genre)+'</small></div></div>').join('')
   +(liked.size?'':'<p class="pnote">Heart a song in the editor Music tab and it appears here.</p>');
 }else if(view==='templates'){
  body='<div class="pgrid">'+TEMPLATES.map(tplCard).join('')+'</div><p class="pnote">Templates open as a new project with keyframe motion, black-bar layout and small-medium lyric text.</p>';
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
 const titles={projects:'Projects',saved:'Saved',templates:'Templates',insights:'Insights'};
 home.innerHTML='<div class="pwrap"><header class="ptop"><button class="ptitle" data-h="title">'+titles[view]+' '+icon('down')+'</button><div class="pspacer"></div>'
  +'<button class="picon" data-h="search" aria-label="Search">'+icon('search')+'</button>'
  +'<button class="picon" data-h="cloud" aria-label="Cloud save status">'+icon('cloud')+'</button>'
  +'<button class="picon" data-h="backup" aria-label="Download project backup">'+icon('dl')+'</button>'
  +'<div class="pavatar" title="Tamil AI Reels">🦚</div></header>'
  +'<main class="pbody">'+body+'</main></div>'
  +'<button class="pfab" data-h="new" aria-label="New project">'+icon('plus')+'</button>'
  +'<nav class="pnav">'+[['projects','grid','Projects'],['saved','mark','Saved'],['templates','clip','Templates'],['insights','chart','Insights']].map(([v,i,l])=>'<button data-h="view" data-id="'+v+'" class="'+(view===v?'on':'')+'" aria-label="'+l+'">'+icon(i)+'<span>'+l+'</span></button>').join('')+'</nav>';
 const q=document.getElementById('pq');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length);q.oninput=()=>{query=q.value;render()}}
}
function show(){home.hidden=false;render()}
function hide(){home.hidden=true}
async function refresh(){projects=await all();if(view!=='insights'||!home.hidden)render()}
async function persistCurrent(state,liked,withThumb){
 if(!currentId)return;
 let p=projects.find(x=>x.id===currentId);
 if(!p){p={id:currentId,saved:false};projects.push(p)}
 p.name=state.name;p.state=JSON.parse(JSON.stringify(state));p.liked=liked;p.updated=Date.now();
 if(withThumb&&Date.now()-lastThumb>4000){const t=window.TLS&&TLS.snapshot();if(t){p.thumb=t;lastThumb=Date.now()}}
 await put(p);
}
window.__tlsOnSave=(state,liked)=>{persistCurrent(state,liked,true).catch(()=>{})};
async function openProject(p){currentId=p.id;localStorage.setItem('tls_current_id',currentId);TLS.loadState(p.state,p.liked||[]);hide()}
async function createFrom(state){const p={id:uid(),name:state.name,state,liked:TLS.getLiked(),updated:Date.now(),saved:false,thumb:''};projects.push(p);await put(p);await openProject(p);setTimeout(()=>persistCurrent(TLS.getState(),TLS.getLiked(),true),600)}
home.addEventListener('click',async e=>{
 const b=e.target.closest('[data-h]');if(!b)return;const a=b.dataset.h,id=b.dataset.id;
 if(a==='view'){view=id;query='';searchOpen=false;render()}
 else if(a==='title'){view='projects';render()}
 else if(a==='search'){view='projects';searchOpen=!searchOpen;if(!searchOpen)query='';render()}
 else if(a==='cloud'){TLS.toast('Projects autosave in this browser ☁️')}
 else if(a==='backup'){const blob=new Blob([JSON.stringify(projects.map(({thumb,...p})=>p),null,1)],{type:'application/json'});const a2=document.createElement('a');a2.href=URL.createObjectURL(blob);a2.download='tamil-lyric-studio-projects.json';a2.click();URL.revokeObjectURL(a2.href)}
 else if(a==='new'){const s=TLS.initial();s.name='Untitled Reel';createFrom(s)}
 else if(a==='template'){const t=TEMPLATES.find(x=>x.id===id);const s=TLS.initial();s.name=t.name;s.music=t.music;s.layout=t.layout;createFrom(s)}
 else if(a==='open'){const p=projects.find(x=>x.id===id);if(p)openProject(p)}
 else if(a==='menu'){
  const p=projects.find(x=>x.id===id);if(!p)return;
  const choice=prompt(p.name+'\n\nType: rename / duplicate / save / delete','rename');
  if(!choice)return;const c=choice.trim().toLowerCase();
  if(c==='rename'){const n=prompt('Project name',p.name);if(n&&n.trim()){p.name=n.trim();p.state.name=p.name;p.updated=Date.now();await put(p);if(p.id===currentId)TLS.loadState(p.state,p.liked)}}
  else if(c==='duplicate'){const d=JSON.parse(JSON.stringify(p));d.id=uid();d.name=p.name+' copy';d.state.name=d.name;d.updated=Date.now();projects.push(d);await put(d)}
  else if(c==='save'){p.saved=!p.saved;await put(p)}
  else if(c==='delete'){if(confirm('Delete "'+p.name+'"?')){await del(p.id);projects=projects.filter(x=>x.id!==p.id);if(currentId===p.id){currentId='';localStorage.removeItem('tls_current_id')}}}
  render();
 }
});
document.getElementById('homeBtn')?.addEventListener('click',async()=>{
 try{await persistCurrent(TLS.getState(),TLS.getLiked(),true)}catch(e){}
 lastThumb=0;try{await persistCurrent(TLS.getState(),TLS.getLiked(),true)}catch(e){}
 view='projects';show();
});
document.addEventListener('keydown',e=>{if(!home.hidden&&!e.target.matches('input,textarea,select'))e.stopPropagation()},true);
(async function init(){
 try{await openDB()}catch(e){home.hidden=true;return}
 projects=await all();
 const wait=setInterval(async()=>{
  if(!window.TLS||!TLS.ready())return;clearInterval(wait);
  if(!projects.length){
   const s=TLS.getState();const p={id:uid(),name:s.name,state:s,liked:TLS.getLiked(),updated:Date.now(),saved:false,thumb:TLS.snapshot()};
   projects=[p];currentId=p.id;localStorage.setItem('tls_current_id',currentId);await put(p);
  }else if(!projects.some(p=>p.id===currentId)){
   currentId=projects.sort((a,b)=>b.updated-a.updated)[0].id;localStorage.setItem('tls_current_id',currentId);
  }
  show();
 },150);
})();
})();
