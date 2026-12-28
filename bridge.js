'use strict';
/* v19 Muse ⇄ Studio DIRECT website API (api/muse.js + Supabase,
   no GitHub pack): Muse sends media chunks + project row to the
   website, studio syncs + opens it (?openProject=<id>). Fallbacks:
   v18 Muse pushes a pack to the repo
   (bridge-inbox/<packId>/bridge.json + media, media as .b64 text so the
   GitHub connector can push it) and sends ONE link:
   ?bridgeInbox=<packId> -> after login the studio auto-imports the pack
   (song/clips/lyrics/comment-end) with NO manual file select.
   Also: ?bridgeUrl=<https json> (relative media resolved vs the JSON),
   ?bridge=<base64url>, manual FULL pack select (fallback), paste JSON.
   Login still required: link import waits until signed in, no guest
   bypass, link carries no credentials. Same packId imports once per
   device (dedupe). Export: current project -> JSON for Muse script. */
(function(){
const $=q=>document.querySelector(q);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=(v,d=0)=>{const n=Number(v);return Number.isFinite(n)?n:d};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
let busy=false,linkDone=false;

function toast(t){window.TLS&&TLS.toast?TLS.toast(t):console.log(t)}
function extOf(url,type){
 const m=String(url||'').split('?')[0].match(/\.([a-z0-9]{2,5})$/i);
 if(m)return m[1].toLowerCase();
 return {'audio/mpeg':'mp3','audio/wav':'wav','audio/mp4':'m4a','audio/ogg':'ogg','video/mp4':'mp4','video/webm':'webm','image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[String(type||'').split(';')[0]]||'bin';
}
const MIME={mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'};
async function fetchFile(url,name){
 if(!/^https?:\/\//i.test(url||''))throw Error('only http(s) media URLs');
 const r=await fetch(url,{mode:'cors',cache:'no-store'});
 if(!r.ok)throw Error('HTTP '+r.status);
 const len=num(r.headers.get('content-length'));
 if(len>120*1024*1024)throw Error('file too large for browser import');
 const base=String(name||'bridge-media').replace(/[^\w\- ]+/g,'').trim()||'bridge-media';
 /* Direct packs store media as <file>.b64 text (GitHub connector pushes
    UTF-8 only): decode back to the real binary file here. */
 if(/\.b64(\?|$)/i.test(url)){
  const ext=extOf(url.replace(/\.b64(\?|$)/i,'$1'),'');
  const text=(await r.text()).replace(/\s+/g,'');
  const bin=atob(text),bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return new File([bytes],base+'.'+ext,{type:MIME[ext]||'application/octet-stream'});
 }
 const blob=await r.blob();
 return new File([blob],base+'.'+extOf(url,blob.type),{type:blob.type||'application/octet-stream'});
}
function solidFile(name,color,label){
 return new Promise(res=>{
  const c=document.createElement('canvas');c.width=720;c.height=1280;
  const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,720,1280);
  if(label){g.fillStyle='rgba(255,255,255,.85)';g.font='700 34px system-ui';g.textAlign='center';
   String(label).slice(0,42).split(' ').reduce((rows,w)=>{const last=rows[rows.length-1];if(last&& (last+' '+w).length<24)rows[rows.length-1]=last+' '+w;else rows.push(w);return rows},[])
   .forEach((row,i)=>g.fillText(row,360,600+i*44));}
  c.toBlob(b=>res(new File([b],name+'.png',{type:'image/png'})),'image/png');
 });
}
async function register(file){return TLS.registerBridgeFile(file)}

function normLines(d){
 const raw=d.lyrics||d.lines||d.titles||[];
 return (Array.isArray(raw)?raw:[]).map((l,i)=>{
  if(typeof l==='string')return{text:l,sub:'',a:i*4,b:i*4+4};
  return{text:String(l.text||l.line||l.caps||''),sub:String(l.sub||l.cursive||''),
   a:num(l.a??l.start,i*4),b:num(l.b??l.end,num(l.a??l.start,i*4)+4),
   subColor:l.subColor||l.color,style:l.style,size:l.size,y:l.y};
 }).filter(l=>l.text&&l.b>l.a).sort((x,y)=>x.a-y.a);
}

async function importBridge(d,source,localFiles,opts){
 const baseUrl=(opts&&opts.baseUrl)||'';
 const local=new Map((localFiles||[]).map(f=>[f.name.toLowerCase(),f]));
 const strict=d.strict!==false&&d.allowPlaceholders!==true;
 if(busy)throw Error('Bridge import already running');
 if(!d||typeof d!=='object')throw Error('Bridge JSON invalid');
 if(!window.TLS||!TLS.ready())throw Error('Studio still loading — try again');
 if(window.TLSAuth&&!TLSAuth.user)throw Error('Login first, then bridge import runs');
 busy=true;
 const failed=[];
 try{
  toast('Bridge import start… song + clips timeline-la set pannuren');
  const lines=normLines(d);
  const style=d.style||{};
  const comment=d.commentEnd===false?null:(d.commentEnd||{text:'COMMENT PANNUNGA',duration:2.2});
  const commentDur=comment?clamp(num(comment.duration,2.2),.5,6):0;
  const lastLyric=lines.length?Math.max(...lines.map(l=>l.b)):0;
  const clipsIn=Array.isArray(d.clips)?d.clips:[];
  const state=TLS.initial();
  state.name=String(d.name||d.title||'Bridge Project').slice(0,80);
  state.layout=(d.layout==='full'||style.blackBars===false)?'full':'band';
  state.bandTop=clamp(num(style.bandTop??.20),.08,.34);state.bandHeight=clamp(num(style.bandHeight??.60),.40,.80);
  state.ratio=d.ratio||'9:16';state.hd=num(d.hd,1080);
  state.transition=style.transition||'fade';

  /* 02 video track — v15 full merge: real media only, parallel load */
  const getMedia=async(spec,label)=>{
   const fileName=String(spec.file||spec.fileName||'').split('/').pop().toLowerCase();
   if(fileName&&local.has(fileName))return register(local.get(fileName));
   /* Direct link: relative url/file resolves against the pack folder,
      so Muse packs need no absolute URLs and no manual select. */
   const rel=spec.url||spec.file||spec.fileName;
   if(rel&&baseUrl)return register(await fetchFile(new URL(rel,baseUrl).href,spec.name||label));
   if(spec.url)return register(await fetchFile(spec.url,spec.name||label));
   throw Error(label+': no file/url (placeholder blocked)');
  };
  const clipItems=await Promise.all(clipsIn.map(async(c,i)=>{
   try{return await getMedia(c,c.name||('clip '+(i+1)))}
   catch(e){failed.push((c.name||('clip '+(i+1)))+': '+e.message);return null}
  }));
  const songSpec=typeof d.song==='string'?{url:d.song}:(d.song||{});
  let songItem=null;
  if(songSpec.url||songSpec.file){try{songItem=await getMedia(songSpec,songSpec.name||'song')}catch(e){failed.push('song: '+e.message)}}
  else if(d.song)failed.push('song: no file/url (placeholder blocked)');
  if(strict&&failed.length)throw Error('Full merge stopped — real media missing: '+failed.join('; '));
  let cursor=0;
  for(const [i,c] of clipsIn.entries()){
   const dur=clamp(num(c.duration??((c.end??c.b)!==undefined?(num(c.end??c.b)-num(c.start??c.a)):0),4),.3,120);
   let item=clipItems[i];
   if(!item)item=await register(await solidFile('bridge-clip-'+(i+1),'#14202e',c.name||('Scene '+(i+1))));
   const srcIn=clamp(num(c.sourceIn??c.in,0),0,Math.max(0,(item.duration||dur)-.1));
   state.clips.push({id:'b'+Date.now().toString(36)+i,src:item.id,a:srcIn,
    b:srcIn+(item.type==='image'?dur:Math.min(dur,Math.max(.3,(item.duration||dur)-srcIn))),
    fit:c.fit||'fill',zoom:num(c.zoom,100),speed:1,opacity:100,mirror:false,mask:'none',tx:0,ty:0,freeze:false,reverse:false,slip:0});
   cursor+=dur;
  }
  if(!state.clips.length){
   const item=await register(await solidFile('bridge-scene','#101820',state.name));
   const dur=Math.max(4,lastLyric||8);
   state.clips.push({id:'b'+Date.now().toString(36),src:item.id,a:0,b:dur,fit:'fill',zoom:100,speed:1,opacity:100,mirror:false,mask:'none',tx:0,ty:0,freeze:false,reverse:false,slip:0});
   cursor=dur;
  }
  const mainDur=cursor;
  if(comment){
   const item=await register(await solidFile('comment-end','#000000',''));
   state.clips.push({id:'bc'+Date.now().toString(36),src:item.id,a:0,b:commentDur,fit:'fill',zoom:100,speed:1,opacity:100,mirror:false,mask:'none',tx:0,ty:0,freeze:false,reverse:false,slip:0});
  }

  /* 01 music track */
  const song=songSpec;
  if(songItem){state.music=songItem.id;state.offset=num(song.offset,0);state.delay=num(song.delay,0);
   state.level=num(song.level,80);state.songEnd=song.end?num(song.end):undefined;state.ambient=num(song.ambient,0);state.fadeOut=num(song.fadeOut,1)}

  /* 03 text track: caps + cursive directly under (Lyric) or ★ My Style */
  const titleStyle=(style.titleStyle||style.style||'lyric').toLowerCase()==='mystyle'?'MyStyle':'Lyric';
  state.titles=lines.map((l,i)=>({id:'bt'+Date.now().toString(36)+i,
   a:clamp(l.a,0,Math.max(0,mainDur-.1)),b:clamp(l.b,l.a+.1,mainDur),
   text:style.caps===false?l.text:l.text.toUpperCase(),
   sub:l.sub||(style.cursive===false?'':l.text.toLowerCase()),
   subColor:l.subColor||style.subColor||'#ff2e7e',color:'#ffffff',
   style:l.style==='MyStyle'?'MyStyle':titleStyle,
   size:clamp(num(l.size??style.size,34),18,40),y:num(l.y??style.y,50),
   kf:{preset:'lyricrise',ease:'ease',from:{x:0,y:1.25,s:100,r:0,o:0,rx:0,ry:0},mid:{x:0,y:0,s:100,r:0,o:100,rx:0,ry:0},end:{x:0,y:0,s:100,r:0,o:100,rx:0,ry:0}}}));
  if(comment)state.titles.push({id:'bcc'+Date.now().toString(36),a:mainDur,b:mainDur+commentDur,
   text:String(comment.text||'COMMENT PANNUNGA').toUpperCase(),sub:'',subColor:'#ffd60a',color:'#ffffff',
   style:'Bold',size:36,y:50,
   kf:{preset:'none',ease:'ease',from:{x:0,y:0,s:100,r:0,o:100,rx:0,ry:0},mid:null,end:{x:0,y:0,s:100,r:0,o:100,rx:0,ry:0}}});
  state.lyrics={text:lines.map(l=>l.text).join('\n'),
   lines:lines.map(l=>({text:l.text,a:l.a,b:l.b})),method:'bridge:'+(source||'json')};
  state.bridge={schema:'tls-bridge/1',importedAt:new Date().toISOString(),source:source||'json',
   failed,commentEnd:comment?{text:comment.text||'COMMENT PANNUNGA',duration:commentDur}:null};

  /* 04 object/cutout track (optional) */
  state.objects=[];
  for(const [i,o] of (Array.isArray(d.objects)?d.objects:[]).entries()){
   if(!o.url&&!o.file)continue;
   try{const item=await getMedia(o,o.name||('object-'+(i+1)));
    state.objects.push({id:'bo'+Date.now().toString(36)+i,assetId:item.id,name:item.name,
     a:num(o.a??o.start,0),b:num(o.b??o.end,num(o.a??o.start,0)+4),
     x:num(o.x,50),y:num(o.y,55),size:num(o.size,34),opacity:100,mirror:false,
     kf:{preset:o.kf||'riseup',ease:'out',from:{x:0,y:62,s:100,r:0,o:100,rx:0,ry:0},mid:{x:0,y:-2.5,s:100,r:0,o:100,rx:0,ry:0},end:{x:0,y:0,s:100,r:0,o:100,rx:0,ry:0}}});
   }catch(e){failed.push('object '+(i+1)+': '+e.message)}
  }

  if(window.__tlsCreateFrom)await window.__tlsCreateFrom(state);
  else TLS.loadState(state,[],'');
  toast('Bridge project ready 🎬 '+state.clips.length+' clips · '+lines.length+' lyric lines'
   +(failed.length?' · ⚠ '+failed.length+' media fallback (CORS/blocked)':''));
  return{ok:true,name:state.name,clips:state.clips.length,lines:lines.length,failed};
 }finally{busy=false}
}

function exportBridge(){
 const s=TLS.getState();let cursor=0;
 const clips=s.clips.map(c=>{const info=TLS.assetInfo?TLS.assetInfo(c.src):null;
  const dur=(c.b-c.a)/(c.speed||1);const out={name:info?info.name:c.src,type:info?info.type:'video',
   mediaId:c.src,start:+cursor.toFixed(3),end:+(cursor+dur).toFixed(3),duration:+dur.toFixed(3),
   sourceIn:c.a,fit:c.fit,zoom:c.zoom};cursor+=dur;return out});
 const song=s.music&&TLS.songInfo?TLS.songInfo(s.music):null;
 const comment=s.titles.find(t=>/comment/i.test(t.text)&&t.a>=cursor-6);
 return{schema:'tls-bridge/1',name:s.name,layout:s.layout,ratio:s.ratio,hd:s.hd,
  style:{blackBars:s.layout==='band',bandTop:s.bandTop??.20,bandHeight:s.bandHeight??.60,subOverlap:true,titleStyle:s.titles[0]?.style==='MyStyle'?'mystyle':'lyric',
   caps:true,cursive:true,subColor:s.titles[0]?.subColor||'#ff2e7e',size:s.titles[0]?.size||34},
  song:song?{name:song.name,mediaId:song.id,offset:s.offset,delay:s.delay,level:s.level}:null,
  clips,lyrics:s.titles.filter(t=>t!==comment).map(t=>({text:t.text,sub:t.sub,start:t.a,end:t.b,subColor:t.subColor,size:t.size,y:t.y})),
  objects:(s.objects||[]).map(o=>({name:o.name,mediaId:o.assetId,start:o.a,end:o.b,x:o.x,y:o.y,size:o.size,kf:o.kf?.preset})),
  commentEnd:comment?{text:comment.text,duration:+(comment.b-comment.a).toFixed(3)}:null,
  note:'mediaId = studio local/cloud media; add url fields for Muse script re-import on another device.'};
}
function downloadJSON(obj,name){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}

/* ---------- UI ---------- */
let root=null;
function close(){if(root)root.hidden=true}
function openDialog(){
 if(window.TLSAuth&&!TLSAuth.user){toast('Login first bro — bridge apram work aagum');return}
 if(!root){
  root=document.createElement('div');root.id='bridgeRoot';
  root.innerHTML=`<div class="bridgeScrim"></div><div class="bridgeSheet" role="dialog" aria-modal="true" aria-label="Muse bridge">
   <div class="bridgeGrab"></div><h2>⇄ Muse Bridge</h2>
   <p class="bridgeNote">DIRECT API: Muse website-ku direct project anuppum — sync aana Projects-la varum, file select vendaam. Manual FULL pack fallback keela irukku.</p>
   <label class="bridgeBtn primary">📥 Import FULL pack (JSON + song + clips)<input type="file" id="bridgeFile" accept=".json,application/json,video/*,audio/*,image/*" multiple hidden></label>
   <textarea id="bridgePaste" rows="5" placeholder='Paste bridge JSON here… {"schema":"tls-bridge/1","name":"…","song":{"url":"…"},"clips":[…],"lyrics":[…]}'></textarea>
   <button class="bridgeBtn" id="bridgePasteBtn">Paste JSON-la project create pannu</button>
   <button class="bridgeBtn" id="bridgeExportBtn">📤 Export current project JSON (Muse-ku)</button>
   <button class="bridgeBtn ghost" id="bridgeCloseBtn">Close</button>
   <p class="bridgeNote" id="bridgeStatus"></p></div>`;
  document.body.appendChild(root);
  root.querySelector('.bridgeScrim').onclick=close;
  root.querySelector('#bridgeCloseBtn').onclick=close;
  root.querySelector('#bridgeFile').onchange=async e=>{
   const files=[...e.target.files];const jf=files.find(f=>/\.json$/i.test(f.name));if(!jf)return;
   try{root.querySelector('#bridgeStatus').textContent='Full merge importing real media…';
    await importBridge(JSON.parse(await jf.text()),'pack',files.filter(f=>f!==jf));close();
   }catch(err){root.querySelector('#bridgeStatus').textContent='⚠ '+err.message}
  };
  root.querySelector('#bridgePasteBtn').onclick=async()=>{
   try{root.querySelector('#bridgeStatus').textContent='Importing…';
    await importBridge(JSON.parse(root.querySelector('#bridgePaste').value),'paste');close();
   }catch(err){root.querySelector('#bridgeStatus').textContent='⚠ '+err.message}
  };
  root.querySelector('#bridgeExportBtn').onclick=()=>{
   const obj=exportBridge();
   downloadJSON(obj,(obj.name||'bridge').replace(/[^\w\- ]+/g,'')+'-bridge.json');
   root.querySelector('#bridgeStatus').textContent='Export ready 📤 Muse script-ku indha JSON kodu.';
  };
 }
 root.hidden=false;
}
function injectButtons(){
 const top=$('#studio .top');
 if(top&&!$('#bridgeTopBtn')){
  const b=document.createElement('button');b.id='bridgeTopBtn';b.className='topIcon bridgeTop';
  b.title='Muse Bridge import/export';b.setAttribute('aria-label','Muse Bridge');b.textContent='⇄';
  b.onclick=openDialog;
  const exp=top.querySelector('[data-act="export"]');
  top.insertBefore(b,exp||null);
 }
 const homeHead=$('#home .phead, #home header');
 if(homeHead&&!$('#bridgeHomeBtn')){
  const b=document.createElement('button');b.id='bridgeHomeBtn';b.className='picon bridgeHome';
  b.title='Muse Bridge import';b.setAttribute('aria-label','Muse Bridge import');b.textContent='⇄';
  b.onclick=openDialog;homeHead.appendChild(b);
 }
}
new MutationObserver(()=>injectButtons()).observe(document.body,{childList:true,subtree:true});
injectButtons();

/* ---------- Direct link import ----------
   ?bridgeInbox=<packId>  Muse pack in repo bridge-inbox/<packId>/
   ?bridgeUrl=<json url>  any https bridge JSON (relative media ok)
   ?bridge=<base64url>    inline JSON
   Login required first; same packId imports once per device. */
async function linkImport(){
 if(linkDone)return;
 const q=new URLSearchParams(location.search);
 const inbox=q.get('bridgeInbox'),url=q.get('bridgeUrl'),packed=q.get('bridge');
 const openId=q.get('openProject');
 if(openId&&/^[A-Za-z0-9_-]{4,80}$/.test(openId)){
  /* v19.1: keep ?openProject= in the URL until the editor actually
     opens (v19.0 stripped it first, so a failed/slow sync lost the
     deep link and landed on Projects with no retry), and keep
     waiting through a login instead of giving up after one toast. */
  for(let i=0;i<300;i++){
   if(window.TLS&&TLS.ready()&&window.__tlsOpenProjectById&&window.TLSAuth&&TLSAuth.user)break;
   if(i===120&&window.TLSAuth&&!TLSAuth.user)toast('Login pannunga bro — Muse project apram automatic open aagum');
   await new Promise(r=>setTimeout(r,1000));
  }
  if(!window.TLSAuth||!TLSAuth.user)return; /* link stays for post-login reload */
  try{
   toast('Muse direct project open pannuren 🎬');
   let ok=false;
   for(let i=0;i<6&&!ok;i++){ok=await window.__tlsOpenProjectById(openId);
    if(!ok)await new Promise(r=>setTimeout(r,3000));}
   if(ok){linkDone=true;history.replaceState(null,'',location.pathname);
    toast('Muse project ready 🎬')}
   else toast('⚠ Project innum sync aagala — link reload panna marubadiyum try aagum');
  }catch(e){toast('⚠ Muse project open failed: '+e.message+' — link reload panna retry aagum')}
  return;
 }
 if(!inbox&&!url&&!packed){linkDone=true;return}
 if(inbox&&!/^[A-Za-z0-9_-]{8,64}$/.test(inbox)){linkDone=true;toast('⚠ Bridge link invalid');return}
 /* wait for login + editor + projects (login required, no guest bypass) */
 for(let i=0;i<300;i++){
  if(window.TLS&&TLS.ready()&&window.__tlsCreateFrom&&window.TLSAuth&&TLSAuth.user)break;
  await new Promise(r=>setTimeout(r,1000));
 }
 if(window.TLSAuth&&!TLSAuth.user){toast('Login pannunga bro — bridge project apram automatic create aagum');return}
 try{
  let data,baseUrl='';
  if(inbox){baseUrl=new URL('bridge-inbox/'+inbox+'/',location.href).href;
   toast('Muse direct connect… pack import pannuren 🎬');
   const r=await fetch(baseUrl+'bridge.json',{cache:'no-store'});
   if(!r.ok)throw Error('pack HTTP '+r.status+' (deploy innum varala?)');data=await r.json()}
  else if(url){baseUrl=new URL('.',url).href;
   const r=await fetch(url,{mode:'cors',cache:'no-store'});if(!r.ok)throw Error('bridgeUrl HTTP '+r.status);data=await r.json()}
  else{const b64=packed.replace(/-/g,'+').replace(/_/g,'/');
   data=JSON.parse(decodeURIComponent(escape(atob(b64))))}
  const packId=String(data.packId||inbox||'');
  let seen=[];try{seen=JSON.parse(localStorage.getItem('tls_bridge_imported')||'[]')}catch(e){}
  linkDone=true;
  history.replaceState(null,'',location.pathname);
  if(packId&&seen.includes(packId)){toast('Indha pack already import aachu bro ✅');return}
  await importBridge(data,inbox?'direct-link':'link',null,{baseUrl});
  if(packId){seen.push(packId);try{localStorage.setItem('tls_bridge_imported',JSON.stringify(seen.slice(-50)))}catch(e){}}
 }catch(e){linkDone=true;toast('⚠ Bridge link import failed: '+e.message)}
}
linkImport();

window.TLSBridge={importBridge,exportBridge,openDialog,version:'19.1'};
})();
