'use strict';
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const dom=id=>document.getElementById(id), clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const clean=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy=o=>JSON.parse(JSON.stringify(o));
const paths={
 down:'M5 9l7 7 7-7',close:'M6 6l12 12M6 18L18 6',plus:'M12 5v14M5 12h14',minus:'M5 12h14',
 upload:'M12 15V3m-5 5 5-5 5 5M4 14v4q0 3 3 3h10q3 0 3-3v-4',
 export:'M9 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5M14 3h7v7M21 3 10 14',
 undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6M21 11H10q-7 0-7 8',
 play:'M6 4.5Q6 2.7 7.8 3.7L20 11Q21.5 12 20 13L7.8 20.3Q6 21.3 6 19.5Z',pause:'M5 4h5v16H5zM14 4h5v16h-5z',
 previous:'M4 5h2.5v14H4zM19.5 5v14L8 12z',next:'M17.5 5H20v14h-2.5zM4.5 5v14L16 12z',
 music:'M9 17.5V5l12-2v12.4M9 9l12-2M9 17.5a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0M21 15.4a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0',
 film:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2zM6 4v16m12-16v16M2 9h4m12 0h4M2 15h4m12 0h4',
 media:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM2 16l5-5 6 6 4-4 5 5M17 9a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
 text:'M3 8V4h18v4M12 4v16M8 20h8',
 looks:'M17.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0M12.7 15.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0M22.3 15.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0',
 split:'M9 6.5a3.25 3.25 0 1 1-6.5 0 3.25 3.25 0 1 1 6.5 0M9 17.5a3.25 3.25 0 1 1-6.5 0 3.25 3.25 0 1 1 6.5 0M8.1 8.6 21 20M8.1 15.4 21 4',
 adjust:'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M13 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.6 2.5Q12 12.5 12 14M12 17h.01',
 expand:'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5',ratio:'M8 2h8a1.5 1.5 0 0 1 1.5 1.5v17A1.5 1.5 0 0 1 16 22H8a1.5 1.5 0 0 1-1.5-1.5v-17A1.5 1.5 0 0 1 8 2Z',
 loop:'M17 2l4 4-4 4M21 6H7a4 4 0 0 0-4 4v2m4 10-4-4 4-4M3 18h14a4 4 0 0 0 4-4v-2',
 volume:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
 duplicate:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 16q-1 0-1-2V5q0-2 2-2h9q2 0 2 1',
 trash:'M3 6h18M9 6V3h6v3M5 6l1.5 14q0 1 1.5 1h8q1.5 0 1.5-1L19 6m-9 4 .3 7m3.7-7-.3 7',
 magnet:'M4 4v9a8 8 0 0 0 16 0V4h-5v9a3 3 0 1 1-6 0V4ZM4 9h5m6 0h5',fit:'M3 4v16M21 4v16M7 8h10v8H7z',
 heart:'M20.2 5.5a5.2 5.2 0 0 0-7.4 0l-.8.8-.8-.8a5.2 5.2 0 0 0-7.4 7.4l8.2 8 8.2-8a5.2 5.2 0 0 0 0-7.4Z',
 search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0M16 16l5 5',check:'M4 12l5 5L20 6',
 mix:'M3 10v4m4.5-9v14M12 2v20m4.5-15v10M21 9v6',reset:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',save:'M3 15v4q0 2 2 2h14q2 0 2-2v-4M12 3v12m-5-5 5 5 5-5',
 folder:'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z',pencil:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',
 photo:'M5 5h14v14H5zM10 4V2m4 2V2M2 8h2m16 0h2M2 16h2m16 0h2',dots:'M4 12h.1M12 12h.1M20 12h.1',
 speed:'M4 15a8 8 0 1 1 16 0M12 15l4.5-5.5M4 19h16',effects:'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z',
 filters:'M12 3c3 4 6 7.2 6 10.5A6 6 0 0 1 6 13.5C6 10.2 9 7 12 3z',blocks:'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
 cutout:'M12 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM5 21c0-3.6 3.1-5.5 7-5.5s7 1.9 7 5.5M17 4h.1M20 7h.1M20 12h.1',
 voice:'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M17 5l.7 1.8L19.5 7.5l-1.8.7L17 10l-.7-1.8L14.5 7.5l1.8-.7z',
 crop:'M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14',transform:'M12 2v20M2 12h20M12 2L9 5m3-3 3 3M12 22l-3-3m3 3 3-3M2 12l3-3M2 12l3 3M22 12l-3-3m3 3-3 3',
 mirror:'M12 3v18M8 7L4 12l4 5zM16 7l4 5-4 5z',overlay:'M8 8h12v12H8zM4 16V4h12',mask:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
 opacity:'M12 3c3.5 4.5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.5 6-11z',replace:'M4 8h13M13 4l4 4-4 4M20 16H7m4-4-4 4 4 4',
 copy:'M9 9h11v11H9zM5 15H4V4h11v1',slip:'M8 5v14M16 5v14M3 9l-1 3 1 3M21 9l1 3-1 3M8 12h8',
 extract:'M9 18V6l10-2v11M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M19 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0M15 3l6 3',
 audiofx:'M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4',fade:'M3 18c5 0 6-12 10-12h8M3 21h18',
 freeze:'M7 4h4v16H7zM13 4h4v16h-4z',reverse:'M11 5L4 12l7 7zM20 5l-7 7 7 7z',
 restyle:'M5 19l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L9 18zM14 7l3 3M17 15l.8 2L20 18l-2.2 1L17 21l-.8-2L14 18l2.2-1z',
 green:'M4 4h16v16H4zM12 8a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM7 20c.8-2.4 2.6-3.6 5-3.6s4.2 1.2 5 3.6',
 silence:'M4 12h3l2-5 3 10 2-5h6M4 4l16 16',fx:'M13 2L4.5 13.5H11L9.5 22 19 10h-6.5z',
 gear:'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z'};
function svg(n,fill=false){const solid=['play','pause','previous','next'].includes(n);return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="'+(solid?.7:1.8)+'" stroke-linecap="round" stroke-linejoin="round" fill="'+(solid||fill?'currentColor':'none')+'"><path d="'+paths[n]+'"/></svg>'}
const I=(n,f=false)=>'<i>'+svg(n,f)+'</i>';
$$('[data-icon]').forEach(x=>x.innerHTML=svg(x.dataset.icon));
function btn(a,n,title,extra='',id='',fill=false){return '<button class="mini '+extra+'" data-act="'+a+'" data-id="'+clean(id)+'" title="'+clean(title)+'" aria-label="'+clean(title)+'">'+I(n,fill)+'</button>'}
function action(a,t,i='',cls='button',id=''){return '<button class="'+cls+'" data-act="'+a+'" data-id="'+clean(id)+'">'+(i?I(i):'')+clean(t)+'</button>'}
const frame=t=>Math.round(t*30)/30;
function tc(t,dec=false){t=Math.round(Math.max(0,t||0)*10);return String(Math.floor(t/600)).padStart(2,'0')+':'+String(Math.floor(t%600/10)).padStart(2,'0')+(dec?'.'+t%10:'')}
function xmltime(t){t=Math.floor(t+.0001);return String(Math.floor(t/60))+':'+String(Math.floor(t%60)).padStart(2,'0')}
let toastTimer;function toast(t){let n=dom('notice');n.hidden=false;n.textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.hidden=true,3500)}
const mobile=matchMedia('(max-width:850px),(max-height:570px)'),compact=matchMedia('(max-width:1140px),(max-height:570px)');
const studio=dom('studio'), modal=dom('modal'),canvas=dom('preview'), ctx=canvas.getContext('2d',{alpha:false}),scroller=dom('scroller');
const SCENE=4.2;
const LYRIC_LINES=[['NEE ADHIKAALAI KEETRIN OLIYAA','nee adhikaalai keetrin oliyaa'],['MENPESUM KAATRIN MOZHIYAA','menpesum kaatrin mozhiyaa'],['KANNAALE ENNAI KOTHTHI','kannaale ennai koththi'],['AZHAGAAKKUM AASAI OLIYAA','azhagaakkum aasai oliyaa'],['NEE THARAI VEEZHNTHA VINMEEN THUGALAA','nee tharai veezhntha vinmeen thugalaa'],['VENNILAAVIN KADAISI MAGALAA','vennilaavin kadaisi magalaa'],['PADAITHAVANIN PERUMAI PESUM','padaithavanin perumai pesum'],['NEEDHAAN AVAN PUGAZHAA','needhaan avan pugazhaa'],['THEETHIRIYAAI AANEN UNDHAN ANBILE','theethiriyaai aanen undhan anbile']];
const demoThumb='data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="540" height="960"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3d6"/><stop offset=".55" stop-color="#ffd9e8"/><stop offset="1" stop-color="#c9e7ff"/></linearGradient></defs><rect width="540" height="960" fill="#050507"/><rect y="250" width="540" height="460" fill="url(#g)"/><circle cx="90" cy="330" r="46" fill="#ffb7d1" opacity=".75"/><circle cx="450" cy="620" r="58" fill="#ff9ec2" opacity=".65"/></svg>');
let songs=[
 {id:'adhikaalai',name:'Adhikaalai Theme',genre:'Tamil romantic · Original generated',licence:'Original · Free to use',duration:40,generated:{root:261.63,scale:[0,2,4,7,9],tempo:2.1,seed:3}},
 {id:'mazhai',name:'Mazhai Kaalam',genre:'Tamil cinematic · Original generated',licence:'Original · Free to use',duration:40,generated:{root:220,scale:[0,2,3,7,8],tempo:2.4,seed:7}},
 {id:'kurai',name:'Kurai Ondum Illai — M.S. Subbulakshmi',genre:'Tamil devotional · Wikimedia Commons',licence:'CC BY 3.0 · Credit Saregama Carnatic Classical',duration:180,url:'https://commons.wikimedia.org/wiki/Special:FilePath/Kurai_Ondum_Illai_Song_-_M_S_Subbulakshmi_Birth_Anniversary.webm'},
 {id:'vennila',name:'Vennila Walk',genre:'Tamil lo-fi · Original generated',licence:'Original · Free to use',duration:40,generated:{root:293.66,scale:[0,2,4,7,11],tempo:1.9,seed:11}},
 {id:'poongothai',name:'Poongothai Breeze',genre:'Tamil folk-pop · Original generated',licence:'Original · Free to use',duration:40,generated:{root:246.94,scale:[0,2,5,7,9],tempo:1.7,seed:5}},
 {id:'kovil',name:'Kovil Mani',genre:'Tamil devotional ambience · Original generated',licence:'Original · Free to use',duration:40,generated:{root:196,scale:[0,4,7,11,12],tempo:2.8,seed:9}}
];
const assets=new Map(),buffers=new Map(),pending=new Map();
const getSong=id=>songs.find(s=>s.id===id);
const cut=(src,a,b)=>({id:uid(),src,a,b,fit:'fill',zoom:100,speed:1,opacity:100,mirror:false,mask:'none',tx:0,ty:0,freeze:false,reverse:false,slip:0});
const clipDur=c=>(c.b-c.a)/(c.speed||1);
const KF_PRESETS={
 none:{label:'None',from:{x:0,y:0,s:100,r:0,o:100},end:{x:0,y:0,s:100,r:0,o:100}},
 slide:{label:'Slide In',from:{x:-45,y:0,s:100,r:0,o:0},mid:{x:0,y:0,s:100,r:0,o:100},end:{x:6,y:0,s:100,r:0,o:100}},
 slider:{label:'Slide Right',from:{x:45,y:0,s:100,r:0,o:0},mid:{x:0,y:0,s:100,r:0,o:100},end:{x:-6,y:0,s:100,r:0,o:100}},
 zoom:{label:'Zoom',from:{x:0,y:0,s:55,r:0,o:0},mid:{x:0,y:0,s:100,r:0,o:100},end:{x:0,y:0,s:112,r:0,o:100}},
 float:{label:'Float',from:{x:0,y:4,s:100,r:-2,o:100},mid:{x:0,y:-4,s:100,r:2,o:100},end:{x:0,y:4,s:100,r:-2,o:100}},
 pulse:{label:'Pulse',from:{x:0,y:0,s:88,r:0,o:100},mid:{x:0,y:0,s:112,r:0,o:100},end:{x:0,y:0,s:92,r:0,o:100}},
 rotate:{label:'Rotate',from:{x:0,y:0,s:100,r:-14,o:0},mid:{x:0,y:0,s:100,r:0,o:100},end:{x:0,y:0,s:100,r:10,o:100}},
 drift:{label:'Drift',from:{x:-16,y:3,s:100,r:0,o:100},mid:{x:0,y:-3,s:104,r:0,o:100},end:{x:16,y:3,s:100,r:0,o:100}},
 rise:{label:'Rise',from:{x:0,y:18,s:96,r:0,o:0},mid:{x:0,y:0,s:100,r:0,o:100},end:{x:0,y:-6,s:100,r:0,o:100}},
 riseup:{label:'My Style Rise',from:{x:0,y:62,s:100,r:0,o:100},mid:{x:0,y:-2.5,s:100,r:0,o:100},end:{x:0,y:0,s:100,r:0,o:100}}};
const EASES={linear:t=>t,ease:t=>t*t*(3-2*t),in:t=>t*t,out:t=>1-(1-t)*(1-t),bounce:t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2};
function makeKf(preset='float',ease='ease'){const p=KF_PRESETS[preset]||KF_PRESETS.float;return {preset,ease,from:{...p.from},mid:p.mid?{...p.mid}:null,end:{...p.end}}}
function kfAt(kf,a,b,now){
 if(!kf||kf.preset==='none'&&!kf.from)return {x:0,y:0,s:100,r:0,o:100};
 const span=Math.max(.01,b-a);let t=clamp((now-a)/span,0,1);
 const ease=EASES[kf.ease]||EASES.ease;
 let A=kf.from,B=kf.end,u=t;
 if(kf.mid){if(t<.5){B=kf.mid;u=t*2}else{A=kf.mid;u=(t-.5)*2}}
 u=ease(clamp(u,0,1));const L=(k)=>(A[k]||0)+((B[k]||0)-(A[k]||0))*u;
 return {x:L('x'),y:L('y'),s:L('s')||100,r:L('r'),rx:L('rx'),ry:L('ry'),o:A.o===undefined&&B.o===undefined?100:L('o')}
}
const stickerImgs=new Map();
function stickerImg(id){let im=stickerImgs.get(id);if(!im){im=new Image();im.onload=()=>draw();const st=(typeof STICKERS!=='undefined'?STICKERS:[]).find(x=>x.id===id);if(st)im.src=st.src;stickerImgs.set(id,im)}return im}
function defaultObjects(){return [
 {id:uid(),sticker:'boy',name:'Boy',a:0,b:SCENE,x:32,y:58,size:34,kf:makeKf('riseup','out')},
 {id:uid(),sticker:'girl',name:'Girl',a:0,b:SCENE,x:68,y:58,size:34,kf:makeKf('riseup','out')},
 {id:uid(),sticker:'heart',name:'Heart',a:0,b:SCENE,x:50,y:38,size:13,kf:makeKf('pulse')},
 {id:uid(),sticker:'sunflower',name:'Sunflower',a:SCENE,b:SCENE*2,x:82,y:36,size:16,kf:makeKf('float')},
 {id:uid(),sticker:'saturn',name:'Saturn',a:SCENE*3,b:SCENE*4,x:78,y:34,size:20,kf:makeKf('drift')},
 {id:uid(),sticker:'feather',name:'Peacock feather',a:SCENE*5,b:SCENE*6,x:80,y:40,size:18,kf:makeKf('rotate')}]}
const VFX_TYPES={float:'Float F2',butterfly:'Butterfly',sparkle:'Sparkle',petals:'Petals',bokeh:'Bokeh'};
function defaultVfx(){return [
 {id:uid(),type:'float',a:0,b:SCENE*2},
 {id:uid(),type:'butterfly',a:SCENE*2,b:SCENE*4},
 {id:uid(),type:'sparkle',a:SCENE*4,b:SCENE*6}]}
function ensureKfPoints(kf){if(!kf)return;for(const p of [kf.from,kf.mid,kf.end])if(p){p.rx=p.rx||0;p.ry=p.ry||0}}
function ensureV6(){state.layout=state.layout||'band';if(!Array.isArray(state.objects))state.objects=defaultObjects();
 if(!Array.isArray(state.vfxClips))state.vfxClips=defaultVfx();
 state.fx=state.fx||{petals:true,bokeh:true,sparkle:false};state.transition=state.transition||'fade';state.audioFx=state.audioFx||'none';state.voiceEnhance=!!state.voiceEnhance;state.hd=state.hd||1080;
 for(const c of state.clips){c.speed=c.speed||1;c.opacity=c.opacity??100;c.mirror=!!c.mirror;c.mask=c.mask||'none';c.tx=c.tx||0;c.ty=c.ty||0;c.freeze=!!c.freeze;c.reverse=!!c.reverse;c.slip=c.slip||0}
 for(const t of state.titles){if(!t.kf)t.kf=makeKf('rise');ensureKfPoints(t.kf);t.subColor=t.subColor||'#ffd60a';if(t.style==='Viva')t.style='MyStyle';if(t.size>40&&t.style!=='MyStyle')t.size=34}
 for(const o of state.objects){if(!o.kf)o.kf=makeKf('float');ensureKfPoints(o.kf)}}
function initial(){return {name:'Nee Adhikaalai',clips:LYRIC_LINES.map((_,i)=>cut('demo',i*SCENE,(i+1)*SCENE)),ratio:'9:16',music:'adhikaalai',offset:0,delay:0,level:80,ambient:0,fadeIn:0.3,fadeOut:1,repeat:false,titles:LYRIC_LINES.map(([text,sub],i)=>({id:uid(),a:i*SCENE,b:(i+1)*SCENE,text,sub,color:'#ffffff',style:'Lyric',size:34,y:50,kf:makeKf('rise')})),layout:'band',objects:defaultObjects(),vfxClips:defaultVfx(),look:'Original',intensity:100,brightness:100,contrast:100,saturation:100,fx:{petals:true,bokeh:true,sparkle:false},transition:'fade',audioFx:'none',voiceEnhance:false,hd:1080}}
let state=initial(),pos=0,selected=state.clips[0].id,kind='song',titleId='',objectId='',tab='Music',sub='All tracks',query='',liked=new Set();
let past=[],future=[],db,saveTimer,persistError=false,hasLoaded=false,importing=false;
let running=false,rendering=false,muted=false,replay=true,snap=true,zoom=1,activeMedia=null,began=0,base=0,tickID=0;
let audioCtx,outputNode,monitor,musicGain,originalGain,musicNode,exportDest,audition=null,listenId='',prepareId=0;
const duration=()=>Math.round(state.clips.reduce((n,c)=>n+clipDur(c),0)*1e6)/1e6;
const currentTitle=()=>state.titles.find(t=>t.id===titleId)||state.titles.at(-1);
function at(t=pos){let start=0;for(let c of state.clips){let end=start+clipDur(c);if(t<end-0.0001||c===state.clips.at(-1)){let local=c.freeze?c.a:c.reverse?c.b-(t-start)*(c.speed||1):c.a+(t-start)*(c.speed||1);return {c,start,end,local:clamp(local,c.a,Math.max(c.a,c.b-.002))}}start=end}return {}}
const currentClip=()=>state.clips.find(c=>c.id===selected)||at().c;
function startOf(id){let t=0;for(const c of state.clips){if(c.id===id)break;t+=clipDur(c)}return t}
function musicLength(){const s=getSong(state.music);return s?Math.max(0,Math.min(duration()-state.delay,state.repeat?Infinity:(state.songEnd||s.duration)-state.offset)):0}
function constrain(){
 const d=duration();pos=clamp(pos,0,d);state.delay=clamp(state.delay,0,Math.max(0,d-.1));
 const song=getSong(state.music);state.offset=clamp(state.offset,0,Math.max(0,(song?.duration||0)-.1));
 for(const t of state.titles){t.a=clamp(t.a,0,Math.max(0,d-.1));t.b=clamp(t.b,Math.min(t.a+.1,d),d)}
 if(!d)state.titles=[];
 if(!state.clips.some(c=>c.id===selected))selected=at().c?.id;
 if(kind==='text'&&!currentTitle())kind='clip';
}
function trackUndo(){past.push(copy(state));if(past.length>60)past.shift();future=[];historyUI()}
function historyUI(){$('[data-act="undo"]').disabled=!past.length;$('[data-act="redo"]').disabled=!future.length}
function restore(goBack){
 const from=goBack?past:future,to=goBack?future:past;if(!from.length)return;
 stop();endListen();to.push(copy(state));state=from.pop();constrain();refresh();saveSoon()
}
function commit(change){stop();endListen();trackUndo();change();constrain();refresh();saveSoon()}
function op(store,mode='readonly'){return db.transaction(store,mode).objectStore(store)}
function done(r){return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function openLocal(){
 if(!window.indexedDB)throw Error('Storage unavailable');
 const req=indexedDB.open('tamil_lyric_studio_6',1);req.onupgradeneeded=()=>{req.result.createObjectStore('project');req.result.createObjectStore('files',{keyPath:'id'})};
 db=await done(req);
 try{const oldReq=indexedDB.open('tamil_lyric_studio_5',1);const oldDb=await done(oldReq);
  if(oldDb.objectStoreNames.contains('project')){const oldSaved=await done(oldDb.transaction('project').objectStore('project').get('last'));
   const cur=await done(op('project').get('last'));
   if(oldSaved&&!cur){await done(op('project','readwrite').put(oldSaved,'last'));
    if(oldDb.objectStoreNames.contains('files'))for(const f of await done(oldDb.transaction('files').objectStore('files').getAll()))await done(op('files','readwrite').put(f))}}
  oldDb.close()}catch(e){}
 const [saved,files]=await Promise.all([done(op('project').get('last')),done(op('files').getAll())]);
 files.forEach(registerFile);
 if(saved&&saved.state?.clips?.every(c=>assets.has(c.src))){
 state=saved.state;ensureV6();liked=new Set(saved.liked||[]);selected=state.clips[0]?.id;kind=state.music?'song':'clip';constrain()}
}
function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(saveNow,260)}
function storageIssue(){if(!persistError)toast('Storage is unavailable or full. Export before closing.');persistError=true}
function saveNow(){if(!hasLoaded)return;try{window.__tlsOnSave&&window.__tlsOnSave(state,[...liked])}catch(e){}if(!db)return;try{const r=op('project','readwrite').put({state,liked:[...liked]},'last');r.onerror=storageIssue}catch(e){storageIssue()}}
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveNow();if(rendering)cancelExport('Export stopped when the page was hidden. Keep the editor open.');else{stop();endListen()}}});
window.addEventListener('pagehide',saveNow);
function registerFile(data){
 const url=URL.createObjectURL(data.file);
 if(data.type==='song'){songs.push({...data,url,genre:'Imported',user:true});return}
 const item={...data,url,user:true};assets.set(data.id,item);bindMedia(item);
}
function bindMedia(asset){
 let el=asset.type==='image'?new Image():document.createElement('video');asset.el=el;
 if(asset.type!=='image'){
 el.preload=asset.id==='demo'?'auto':'metadata';el.muted=true;el.loop=false;el.playsInline=true;el.disablePictureInPicture=true;
 el.addEventListener('seeked',()=>{if(el===activeMedia){dom('loading').hidden=true;if(!running)draw()}});
 const ready=()=>{if(el===activeMedia&&!el.seeking){dom('loading').hidden=true;draw()}};
 el.addEventListener('loadeddata',ready);
 el.addEventListener('canplay',ready);
 el.addEventListener('error',()=>{if(activeMedia===el){dom('loading').hidden=true;toast('Video format unavailable. Import a different clip.')}})
 }else{el.onload=()=>{if(el===activeMedia){dom('loading').hidden=true;draw()}}}
 dom('store').append(el);el.src=asset.url
}
function newAudio(){
 if(!audioCtx){
 audioCtx=new (window.AudioContext||window.webkitAudioContext)();musicGain=audioCtx.createGain();originalGain=audioCtx.createGain();outputNode=audioCtx.createGain();monitor=audioCtx.createGain();
 originalGain.connect(outputNode);outputNode.connect(monitor);monitor.connect(audioCtx.destination);monitor.gain.value=muted?0:1;rebuildAudioFx();
 }return audioCtx
}
async function generatedBuffer(song){
 const g=song.generated,dur=song.duration,sr=44100,off=new OfflineAudioContext(2,sr*dur,sr),master=off.createGain();master.gain.value=.55;master.connect(off.destination);
 const note=(freq,t,len,type='sine',vol=.16)=>{const o=off.createOscillator(),gn=off.createGain();o.type=type;o.frequency.value=freq;gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(vol,t+.03);gn.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(gn);gn.connect(master);o.start(t);o.stop(t+len+.05)};
 const chords=[[0,4,7],[5,9,12],[7,11,14],[4,7,11]];
 for(let bar=0;bar*g.tempo<dur;bar++){const t=bar*g.tempo,ch=chords[(bar+g.seed)%chords.length];
  ch.forEach(n=>note(g.root*Math.pow(2,n/12),t,g.tempo*1.05,'triangle',.07));
  note(g.root/2*Math.pow(2,ch[0]/12),t,g.tempo,'sine',.14);
  for(let k=0;k<4;k++){const deg=g.scale[(bar*3+k*2+g.seed)%g.scale.length]+(k===3?12:0);note(g.root*2*Math.pow(2,deg/12),t+k*g.tempo/4,g.tempo/2.4,'sine',.11)}}
 return off.startRendering()
}
async function decode(id){
 if(buffers.has(id))return buffers.get(id);
 if(pending.has(id))return pending.get(id);
 const song=getSong(id);if(!song)return;
 const proc=(async()=>{
 const ac=newAudio();let buf;if(song.generated)buf=await generatedBuffer(song);else{const bytes=song.file?await song.file.arrayBuffer():await fetch(song.url).then(r=>{if(!r.ok)throw Error('Read error');return r.arrayBuffer()});buf=await ac.decodeAudioData(bytes)}song.duration=buf.duration;
 if(buffers.size>3)for(const key of buffers.keys()){if(key!==state.music&&key!==listenId){buffers.delete(key);break}}
 buffers.set(id,buf);return buf})();
 pending.set(id,proc);try{return await proc}finally{pending.delete(id)}
}
function connectClip(a){
 if(!a?.el||a.type==='image'||!audioCtx||a.id==='demo'||a.node)return;
 try{a.node=audioCtx.createMediaElementSource(a.el);a.node.connect(originalGain);a.el.muted=false}catch(e){toast('Could not read audio from this video.')}
}
function stopMusic(){if(musicNode){try{musicNode.stop()}catch(e){}musicNode.disconnect();musicNode=null}}
function volume(t){
 if(!audioCtx)return;
 const s=t-state.delay,l=musicLength();let fade=1;
 if(state.fadeIn>0)fade=Math.min(fade,s/state.fadeIn);
 if(state.fadeOut>0)fade=Math.min(fade,(l-s)/state.fadeOut);
 musicGain.gain.setTargetAtTime(state.level*.01*clamp(fade,0,1),audioCtx.currentTime,.008);
 originalGain.gain.setTargetAtTime(state.ambient*.01,audioCtx.currentTime,.008);
}
function beginMusic(){
 stopMusic();volume(pos);const buf=buffers.get(state.music);if(!buf||pos>=state.delay+musicLength())return;
 musicNode=audioCtx.createBufferSource();musicNode.buffer=buf;musicNode.loop=state.repeat;musicNode.connect(musicGain);
 const k=Math.max(pos-state.delay,0);
 musicNode.start(audioCtx.currentTime+Math.max(state.delay-pos,0),(state.offset+k)%buf.duration,Math.max(.01,musicLength()-k))
}
function endListen(){listenId='';if(audition){audition.onended=null;try{audition.stop()}catch(e){}audition.disconnect();audition=null}updateAudition()}
function updateAudition(){$$('[data-act=listen]').forEach(b=>{b.innerHTML='<b>'+I(b.dataset.id===listenId?'pause':'play')+'</b>';b.setAttribute('aria-label',(listenId===b.dataset.id?'Pause ':'Listen to ')+getSong(b.dataset.id).name)})}
async function previewSong(id){
 const was=listenId;stop();endListen();if(was===id)return;
 listenId=id;updateAudition();
 try{const ac=newAudio();await ac.resume();const buf=await decode(id);if(listenId!==id)return;
 audition=ac.createBufferSource();audition.buffer=buf;audition.connect(ac.destination);audition.onended=endListen;audition.start(0,id===state.music?state.offset:0)
 }catch(e){endListen();toast('This track cannot be played in this browser.')}
}
const filters={
 Original:()=>'',Cinema:k=>'contrast('+(1+.16*k)+') saturate('+(1-.20*k)+') sepia('+.15*k+')',Sunset:k=>'sepia('+.38*k+') saturate('+(1+.34*k)+')',Frost:k=>'hue-rotate('+(16*k)+'deg) saturate('+(1-.2*k)+') brightness('+(1+.08*k)+')',Mono:k=>'grayscale('+k+') contrast('+(1+.13*k)+')',Vivid:k=>'saturate('+(1+.62*k)+') contrast('+(1+.09*k)+')',Faded:k=>'contrast('+(1-.19*k)+') brightness('+(1+.1*k)+') sepia('+.13*k+')',Noir:k=>'grayscale('+k+') contrast('+(1+.37*k)+') brightness('+(1-.15*k)+')'};
function visualFilter(c){
 const a=[filters[state.look](state.intensity/100)];if(state.brightness!==100)a.push('brightness('+state.brightness+'%)');if(state.contrast!==100)a.push('contrast('+state.contrast+'%)');if(state.saturation!==100)a.push('saturate('+state.saturation+'%)');
 if(c?.adj){if(c.adj.b!==100)a.push('brightness('+c.adj.b+'%)');if(c.adj.c!==100)a.push('contrast('+c.adj.c+'%)');if(c.adj.s!==100)a.push('saturate('+c.adj.s+'%)')}
 return a.join(' ').trim()||'none'
}
const ratios={'9:16':[9,16],'1:1':[1,1],'4:5':[4,5],'16:9':[16,9]};
function sizePicture(res=540){
 const [a,b]=ratios[state.ratio],w=2*Math.round(res*a/Math.min(a,b)/2),h=2*Math.round(res*b/Math.min(a,b)/2);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 dom('ratioLabel').textContent=state.ratio;fitBox()
}
function fitBox(){const stage=dom('stage'),b=dom('picture'),ratio=canvas.width/canvas.height;
 const maxH=stage.clientHeight-(mobile.matches?15:22),maxW=stage.clientWidth-22;
 const h=Math.max(10,Math.min(maxH,maxW/ratio));b.style.width=h*ratio+'px';b.style.height=h+'px'}
function fake3d(kf){const rx=(kf.rx||0)*Math.PI/180,ry=(kf.ry||0)*Math.PI/180;
 if(!rx&&!ry)return;
 const sx=Math.cos(ry),sy=Math.cos(rx);
 ctx.transform(Math.abs(sx)<.08?.08*Math.sign(sx||1):sx,Math.sin(rx)*.28,-Math.sin(ry)*.28,Math.abs(sy)<.08?.08*Math.sign(sy||1):sy,0,0)}
function captionDraw(t,w,h,now=pos,part=''){
 const kf=kfAt(t.kf,t.a,t.b,now);
 ctx.save();ctx.globalAlpha=clamp(kf.o/100,0,1);
 if(t.style==='MyStyle'&&state.layout==='band'){ctx.beginPath();ctx.rect(0,h*.26,w,h*.48);ctx.clip()}
 ctx.translate(w/2+kf.x/100*w,h/2+kf.y/100*h);ctx.rotate(kf.r*Math.PI/180);fake3d(kf);ctx.scale(kf.s/100,kf.s/100);ctx.translate(-w/2,-h/2);
 if(t.style==='MyStyle'){
  const bandY=state.layout==='band'?h*.26:0,bandH=state.layout==='band'?h*.48:h;
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
  let size=w*.155;const font=()=>'900 '+size+'px "Arial Narrow",Inter,system-ui,sans-serif';
  const wrapV=(text,maxW)=>{ctx.font=font();const words=String(text).toUpperCase().split(' '),lines=[];let line='';
   for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>maxW&&line){lines.push(line);line=word}else line=test}
   if(line)lines.push(line);return lines};
  let lines=wrapV(t.text,w*.97);
  while(lines.length>3&&size>24){size*=.9;lines=wrapV(t.text,w*.97)}
  const lh=size*.98;let y=bandY+bandH*.42-(lines.length-1)*lh/2;
  ctx.font=font();
  if(part!=='front')for(const line of lines){ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=size*.05;ctx.shadowOffsetY=size*.045;
   ctx.fillStyle='rgba(255,255,255,.96)';ctx.fillText(line,w/2,y,w*.98);y+=lh}
  if(t.sub&&part!=='back'){const subSize=Math.max(22,w*.085);ctx.save();
   ctx.translate(w*.72,bandY+bandH*.80);ctx.rotate(-.07);
   ctx.font='italic 700 '+subSize+'px "Segoe Script","Brush Script MT",cursive';
   ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=6;ctx.shadowOffsetY=3;
   ctx.fillStyle=t.subColor||'#ffd60a';ctx.fillText(t.sub,0,0,w*.55);ctx.restore()}
  ctx.restore();ctx.restore();return
 }
 if(t.style==='Lyric'){
  const bandY=state.layout==='band'?h*.26:0,bandH=state.layout==='band'?h*.48:h,cx=w/2;let size=Math.min(t.size,40)*Math.min(w,h)/540*1.05;
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
  const wrap=(text,font,maxW)=>{ctx.font=font;const words=text.split(' '),lines=[];let line='';for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width>maxW&&line){lines.push(line);line=word}else line=test}if(line)lines.push(line);return lines};
  let lines=wrap(t.text,'900 '+size+'px Inter,system-ui,sans-serif',w*.60);
  while(lines.length>3&&size>18){size*=.9;lines=wrap(t.text,'900 '+size+'px Inter,system-ui,sans-serif',w*.60)}
  const lh=size*1.12,subSize=Math.max(20,size*.42),blockH=lines.length*lh+subSize*1.7;
  let y=bandY+Math.max(bandH*.5-blockH/2+lh/2,lh*.62);
  ctx.font='900 '+size+'px Inter,system-ui,sans-serif';
  for(const line of lines){ctx.shadowColor='rgba(90,20,60,.45)';ctx.shadowBlur=size*.12;ctx.shadowOffsetY=size*.07;ctx.lineWidth=Math.max(2,size*.055);ctx.strokeStyle='rgba(120,40,80,.55)';ctx.strokeText(line,cx,y,w*.62);ctx.fillStyle='#ffffff';ctx.fillText(line,cx,y,w*.62);y+=lh}
  if(t.sub){ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.font='italic 600 '+subSize+'px "Segoe Script","Brush Script MT",cursive';ctx.fillStyle='#c2185b';const subLines=wrap(t.sub,ctx.font,w*.58);for(const line of subLines.slice(0,2)){ctx.fillText(line,cx,Math.min(y+subSize*.55,bandY+bandH-subSize*.75),w*.60);y+=subSize*1.25}}
  ctx.restore();ctx.restore();return
 }
 if(t.style==='Block'||t.style==='Pill'||t.style==='Outline'){
  const size2=Math.min(t.size,40)*Math.min(w,h)/540,posY2=h*t.y/100;
  ctx.save();ctx.font='800 '+size2+'px Inter,Tamil,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const tw=Math.min(w*.62,ctx.measureText(t.text).width),bw=tw+size2*1.1,bh=size2*1.7;
  if(t.style!=='Outline'){ctx.fillStyle=t.style==='Pill'?'#ff2e7e':'#111114e6';ctx.beginPath();ctx.roundRect((w-bw)/2,posY2-bh/2,bw,bh,t.style==='Pill'?bh/2:size2*.22);ctx.fill()}
  if(t.style==='Outline'){ctx.lineWidth=Math.max(2,size2*.09);ctx.strokeStyle='#ff2e7e';ctx.strokeText(t.text,w/2,posY2,w*.62)}
  ctx.fillStyle=t.style==='Outline'?'#ffffff':(t.color==='#121217'?'#ffffff':t.color);ctx.fillText(t.text,w/2,posY2,w*.62);
  ctx.restore();ctx.restore();return
 }
 const size=t.size*Math.min(w,h)/540, posY=h*t.y/100;
 ctx.save();ctx.font=(t.style==='Serif'?'600 '+size+'px Georgia,Tamil,serif':'720 '+size+'px Inter,Tamil,sans-serif');
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=t.color;
 let lines=[];
 for(const para of t.text.split('\n')){let s='';for(let word of para.split(' ')){let test=s?s+' '+word:word;if(ctx.measureText(test).width>w*.60&&s){lines.push(s);s=word}else s=test}lines.push(s)}
 const lh=size*1.38;const top=clamp(posY-(lines.length-1)*lh/2,lh*.55,Math.max(lh*.55,h-(lines.length-.45)*lh));
 for(let [i,s] of lines.entries()){let cy=top+i*lh;
 if(t.style==='Box'){const wide=Math.min(w*.64,ctx.measureText(s).width+size*.66);ctx.fillStyle='#09090bd9';ctx.beginPath();ctx.roundRect((w-wide)/2,cy-lh*.51,wide,lh,size*.14);ctx.fill();ctx.fillStyle=t.color}
 else{ctx.shadowColor='#0008';ctx.shadowBlur=size*.16;ctx.shadowOffsetY=size*.05}
 ctx.fillText(s,w/2,cy,w*.62)}
 ctx.restore();ctx.restore()
}
function draw(){
 const info=at(),c=info.c;if(!c||!activeMedia)return;
 const el=activeMedia, w=canvas.width,h=canvas.height,iw=el.videoWidth||el.naturalWidth,ih=el.videoHeight||el.naturalHeight;
 if(!iw||!ih||('readyState'in el&&el.readyState<2))return;
 let t=pos;if(!running&&pos-info.start<1.4)t=Math.min(info.end-.02,info.start+1.4);
 paintSource(el,c,t,iw,ih)
}
function drawObjects(now,w,h){
 ctx.save();
 if(state.layout==='band'){ctx.beginPath();ctx.rect(0,h*.26,w,h*.48);ctx.clip()}
 for(const o of state.objects||[]){
  if(now<o.a||now>=o.b)continue;
  const img=o.assetId?assets.get(o.assetId)?.el:stickerImg(o.sticker);
  if(!img||!(img.naturalWidth||img.videoWidth))continue;
  const iw2=img.naturalWidth||img.videoWidth,ih2=img.naturalHeight||img.videoHeight;
  const kf=kfAt(o.kf,o.a,o.b,now),dw=w*o.size/100*kf.s/100,dh=dw*ih2/iw2;
  ctx.save();ctx.globalAlpha=clamp(kf.o/100,0,1)*(o.opacity??100)/100;
  ctx.translate(w*o.x/100+kf.x/100*w,h*o.y/100+kf.y/100*h);ctx.rotate(kf.r*Math.PI/180);fake3d(kf);if(o.mirror)ctx.scale(-1,1);
  ctx.drawImage(o.chroma?.on?chromaCanvas(o,img):img,-dw/2,-dh/2,dw,dh);ctx.restore()
 }
 ctx.restore()
}
function paintSource(el,c,now,iw,ih,angle=0){
 const w=canvas.width,h=canvas.height,sw=iw,sh=ih;
 if(Math.abs(Math.sin(angle))>.5){iw=sh;ih=sw}
 const scale=(c.fit==='fit'?Math.min(w/iw,h/ih):Math.max(w/iw,h/ih))*c.zoom/100;
 const cStart=startOf(c.id),localT=clamp(now-cStart,0,clipDur(c));
 const animT=c.freeze?cStart:c.reverse?cStart+clipDur(c)-localT:now;
 ctx.fillStyle='black';ctx.fillRect(0,0,w,h);
 ctx.save();
 if(c.mask&&c.mask!=='none')maskPath(c.mask,w,h);
 ctx.globalAlpha=clamp((c.opacity??100)/100,0,1);
 let trX=(c.tx||0)/100*w,trY=(c.ty||0)/100*h,trS=1;
 const tr=state.transition||'fade';
 if(tr!=='none'&&localT<.45){const u=localT/.45;if(tr==='fade')ctx.globalAlpha*=.55+.45*u;else if(tr==='slide')trX+=(1-u)*w*.35;else if(tr==='zoom')trS=.82+.18*u;else if(tr==='rise')trY+=(1-u)*h*.12}
 ctx.translate(w/2+trX,h/2+trY);ctx.scale((c.mirror?-1:1)*trS,trS);ctx.translate(-w/2,-h/2);
 if(c.src==='demo'){
  const idx=Math.max(0,state.clips.indexOf(c)),hues=[338,18,285,200,150,45,320,260,350],hue=(hues[idx%hues.length]+(c.slip||0)*18+360)%360;
  const bandY=state.layout==='band'?h*.26:0,bandH=state.layout==='band'?h*.48:h,grad=ctx.createLinearGradient(0,bandY,w,bandY+bandH);
  grad.addColorStop(0,'hsl('+hue+' 85% 92%)');grad.addColorStop(.55,'hsl('+((hue+35)%360)+' 80% 84%)');grad.addColorStop(1,'hsl('+((hue+80)%360)+' 75% 88%)');
  ctx.save();ctx.filter=visualFilter(c);ctx.beginPath();ctx.rect(0,bandY,w,bandH);ctx.clip();ctx.fillStyle=grad;ctx.fillRect(0,bandY,w,bandH);
  const zoomPulse=1+Math.sin(animT*.7)*.015;ctx.translate(w/2,bandY+bandH/2);ctx.scale(zoomPulse,zoomPulse);ctx.translate(-w/2,-(bandY+bandH/2));
  for(let i=0;i<26;i++){const px=((i*137.5+animT*(12+i%5*4))%(w+80))-40,py=bandY+((i*83.3+animT*(18+i%4*6))%(bandH+60))-30,r=5+(i%5)*4;
   ctx.fillStyle='hsla('+hue+',85%,72%,.5)';ctx.beginPath();ctx.ellipse(px,py,r*1.5,r,.7,0,Math.PI*2);ctx.fill()}
  for(const [fx,fy,fr] of [[.12,.18,54],[.9,.16,66],[.86,.86,58],[.1,.88,48]]){ctx.fillStyle='hsla('+hue+',80%,76%,.55)';ctx.beginPath();ctx.arc(w*fx,bandY+bandH*fy,fr*Math.min(w,h)/540,0,Math.PI*2);ctx.fill()}
  ctx.restore();
  ctx.fillStyle='rgba(255,210,120,.9)';ctx.font='700 '+Math.max(13,w*.026)+'px Inter,system-ui,sans-serif';ctx.textAlign='center';ctx.fillText('TAMIL AI REELS',w/2,h*.955);
 }else{
 ctx.save();ctx.filter=visualFilter(c);
 if(state.layout==='band'){ctx.beginPath();ctx.rect(0,h*.26,w,h*.48);ctx.clip()}
 if(angle){ctx.translate(w/2,h/2);ctx.rotate(angle);ctx.drawImage(el,-sw*scale/2,-sh*scale/2,sw*scale,sh*scale)}
 else ctx.drawImage(el,(w-iw*scale)/2,(h-ih*scale)/2,iw*scale,ih*scale);
 ctx.restore()}
 ctx.restore();
 drawEffects(animT,w,h,now);
 if(c.src!=='demo'){ctx.fillStyle='rgba(255,210,120,.9)';ctx.font='700 '+Math.max(13,w*.026)+'px Inter,system-ui,sans-serif';ctx.textAlign='center';ctx.fillText('TAMIL AI REELS',w/2,h*.955)}
 for(const t of state.titles)if(t.style==='MyStyle'&&t.a<=now&&now<t.b)captionDraw(t,w,h,now,'back');
 drawObjects(now,w,h);
 for(const t of state.titles)if(t.style==='MyStyle'&&t.a<=now&&now<t.b)captionDraw(t,w,h,now,'front');
 for(const t of state.titles)if(t.style!=='MyStyle'&&t.a<=now&&now<t.b)captionDraw(t,w,h,now)
}
function updateMedia(force=false){
 const {c,local}=at();const item=assets.get(c?.src),el=item?.el;
 let change=activeMedia!==el;
 if(change){if(activeMedia?.pause)activeMedia.pause();activeMedia=el}
 if(!el)return;
 if(el.tagName==='VIDEO'){
 if(change&&el.preload!=='auto')el.preload='auto';
 if(change&&item.user&&!running&&local<.006){
  const reveal=()=>{if(el===activeMedia&&!running&&at().local<.006){el.currentTime=.002;el.requestVideoFrameCallback?.(()=>{if(el===activeMedia&&!running)draw()})}};
  if(el.readyState>=1)reveal();else el.addEventListener('loadedmetadata',reveal,{once:true})
 }
 if(audioCtx)connectClip(item);
 const seekTol=(at().c?.reverse||at().c?.freeze)?.03:.18;if((force||change||(!el.seeking&&Math.abs(el.currentTime-local)>seekTol))&&Math.abs(el.currentTime-local)>.006){try{el.currentTime=local}catch(e){}}
 el.playbackRate=clamp(at().c?.speed||1,.25,4);if(running&&!at().c?.freeze&&!at().c?.reverse&&el.paused&&!el.ended)el.play().catch(()=>{});if(running&&(at().c?.freeze||at().c?.reverse))el.pause();
 dom('loading').hidden=el.readyState>=2;
 }else dom('loading').hidden=!!el.complete;
 draw()
}
function changePlay(){const b=dom('togglePlay');b.innerHTML=I(running?'pause':'play');b.title=running?'Pause (Space)':'Play (Space)';b.setAttribute('aria-label',running?'Pause':'Play')}
function stop(){
 ++prepareId;running=false;cancelAnimationFrame(tickID);stopMusic();activeMedia?.pause?.();changePlay()
}
function moveTo(t){stop();endListen();pos=clamp(t,0,duration());updateMedia(true);readTime()}
function startClock(){
 running=true;base=pos;began=audioCtx.currentTime;changePlay();updateMedia(true);beginMusic();tickID=requestAnimationFrame(tick)
}
async function play(){
 if(rendering)return;if(running){stop();return}if(!duration()){toast('Add a clip to play.');return}
 endListen();const req=++prepareId;if(pos>=duration()-.01)pos=0;
 try{const ac=newAudio();await ac.resume();if(state.music)await decode(state.music);if(req===prepareId)startClock()}
 catch(e){stop();toast('Cannot play this audio. Choose another song or remove it.')}
}
function tick(){
 if(!running)return;
 pos=base+audioCtx.currentTime-began;
 if(pos>=duration()){
 if(rendering){finishExport();return}
 if(!replay){pos=duration();stop();updateMedia(true);readTime();return}
 pos=0;stopMusic();startClock();return
 }
 updateMedia();volume(pos);
 if(rendering){if(Math.floor(100*pos/duration())!==dom('progress')?.value)updateProgress()}else readTime(true);
 tickID=requestAnimationFrame(tick)
}
function readTime(follow=false){
 const d=duration(),p=d?pos/d:0;
 dom('elapsed').textContent=tc(pos);dom('duration').textContent=tc(d);
 const head=dom('playhead');head.style.left='calc('+(100*p)+'% - 1px)';head.setAttribute('aria-valuenow',pos.toFixed(2));head.setAttribute('aria-valuemax',d);
 const x=dom('strip').clientWidth*p;
 if(follow&&(x>scroller.scrollLeft+scroller.clientWidth-8||x<scroller.scrollLeft))scroller.scrollLeft=Math.max(0,x-scroller.clientWidth*.2);
}


const navItems=[['Media','media'],['Music','music'],['Edit','split'],['Text','text'],['Motion','adjust'],['Looks','looks'],['Mix','mix']];
function nav(){
 dom('rail').innerHTML=navItems.map(([label,icon])=>'<button data-act="tab" data-id="'+label+'" class="'+(label===tab&&(!mobile.matches||studio.classList.contains('sheet'))?'active':'')+'" aria-pressed="'+(label===tab)+'">'+I(icon)+label+'</button>').join('')+btn('help','help','How to use Tamil Lyric Studio','help')
}
function openTab(t){
 if(t!=='Music')endListen();
 if(!compact.matches&&t==='Mix')t='Music';tab=t;if(mobile.matches)studio.classList.add('sheet');
 if(t==='Edit'){selected=at().c?.id;kind='clip'}
 if(t==='Mix'||t==='Music')kind='song';
 if(t==='Motion'){kind='object';if(!objectId&&state.objects?.length)objectId=state.objects[0].id}
 if(t==='Text'){kind='text';if(currentTitle()){titleId=currentTitle().id;if(pos<currentTitle().a||pos>=currentTitle().b)moveTo(currentTitle().a)}}
 panels();timeline()
}
function closeTools(){endListen();studio.classList.remove('sheet');nav();requestAnimationFrame(()=>{fitBox();timeline()})}
function cover(s,listen=false){
 return '<div class="cover art" style="--h:'+((s.name.codePointAt(0)*17+s.name.length*7)%360)+'">'+(listen?'<button style="position:absolute;inset:0;width:100%;height:100%" title="Preview track" data-id="'+s.id+'" data-act="listen"><b>'+I('play')+'</b></button>':I('music'))+'</div>'
}
function songInfo(s,tag){return '<strong>'+clean(s.name)+'</strong><small>'+clean(tag||s.genre+' · '+xmltime(s.duration))+'</small>'+(s.licence?'<span class="licence">'+clean(s.licence)+'</span>':'')}
function fillMusicList(){
 const host=dom('songs');if(!host)return;
 const list=songs.filter(s=>(s.name+' '+s.genre).toLowerCase().includes(query.trim().toLowerCase())&&(sub==='All tracks'||(sub==='Saved'?liked.has(s.id):s.user)));
 host.innerHTML=list.map(s=>{
 const active=state.music===s.id,fav=liked.has(s.id);
 return '<div class="song '+(active?'chosenRow':'')+'">'+cover(s,true)+'<button class="info" data-act="song" data-id="'+s.id+'" title="'+clean('Use '+s.name)+'">'+songInfo(s)+'</button>'+btn('heart','heart',fav?'Unsave track':'Save track',fav?'filled':'',s.id,fav)+btn('song',active?'check':'plus',active?'Edit this track':'Use this track','add',s.id)+'</div>'
 }).join('')||'<div class="empty">'+I('music')+'<p>'+clean(query?'No matching tracks. Import the audio file to use it here.':sub==='Saved'?'Tap the heart on a track to find it here.':'Choose songs on your device to add them to this library.')+'</p></div>';
 updateAudition()
}
function musicPanel(){
 return '<label class="search">'+I('search')+'<input id="songSearch" type="search" placeholder="Search Tamil music" autocomplete="off" aria-label="Search music" value="'+clean(query)+'"></label><div class="tabs">'+['All tracks','Saved','Imported'].map(s=>action('sub',s,'',s===sub?'active':'',s)).join('')+'</div><div id="songs" class="scroll"></div><p class="catalogueNote">Free-licence + original Tamil tracks play here. Film songs: import your own file, or add from the Instagram/Edits music library when posting.</p><div class="foot">'+action('pickaudio','Import music','upload')+'</div>'
}
function slider(label,key,min,max,val,step=1,unit='%',owner='state'){
 return '<div class="control"><div class="row"><label for="f-'+key+'">'+label+'</label><output for="f-'+key+'">'+(+val).toFixed(step<1?(step<.1?2:1):0)+unit+'</output></div><input type="range" id="f-'+key+'" data-key="'+key+'" data-owner="'+owner+'" data-unit="'+unit+'" aria-label="'+label+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"></div>'
}
function styleRange(x){x.style.setProperty('--fill',((x.valueAsNumber-Number(x.min))/(Number(x.max)-Number(x.min)||1))*100+'%')}
function numInput(label,key,value,min,max,owner){return '<label class="field"><span>'+label+'</span><input type="number" data-field="'+key+'" data-owner="'+owner+'" value="'+value.toFixed(2)+'" min="'+min+'" max="'+max.toFixed(2)+'" step=".01"></label>'}
function panelH(title,act=''){return '<div class="panelhead"><h2>'+title+'</h2><div class="spacer"></div>'+act+'</div>'}
function selectedSettings(){
 const s=getSong(state.music);
 if(!s)return '<div class="empty">'+I('music')+'<h3>No music selected</h3><p>Select a song or import one from your device.</p>'+action('browse','Choose music','music')+'</div>'+ambientSettings();
 const len=musicLength(),d=duration();
 return '<div class="group"><div class="chosen">'+cover(s)+'<div class="info">'+songInfo(s)+'</div>'+btn('removeMusic','trash','Remove from timeline')+'</div>'+
 slider('Music volume','level',0,100,state.level)+'</div>'+
 '<div class="group"><div class="row"><strong>Song start</strong><span class="timeval" id="offsetText">'+tc(state.offset,true)+'</span></div>'+
 '<div id="songWindow" role="slider" tabindex="0" aria-label="Song start. Drag the highlight or use the arrow keys." aria-valuemin="0" aria-valuemax="'+s.duration+'" aria-valuenow="'+state.offset+'"><canvas id="fullWave"></canvas><div id="selection"></div></div>'+
 '<div class="trimopts"><span>0:00</span><span id="useLength">'+tc(len,true)+' selected</span><span>'+xmltime(s.duration)+'</span></div>'+
 '<details><summary>Timing</summary><div class="timingFields"><div class="pair">'+numInput('Song in (s)','offset',state.offset,0,Math.max(.1,s.duration-.1),'state')+numInput('Start at (s)','delay',state.delay,0,Math.max(0,d-.1),'state')+'</div><div class="row"><span class="small">Repeat music</span><button aria-label="Repeat music" aria-pressed="'+state.repeat+'" data-act="repeat" class="switch '+(state.repeat?'on':'')+'"><b></b></button></div></div></details></div>'+
 '<div class="group">'+slider('Fade in','fadeIn',0,5,state.fadeIn,.1,'s')+slider('Fade out','fadeOut',0,5,state.fadeOut,.1,'s')+'</div>'+ambientSettings()
}
function ambientSettings(){return '<div class="group">'+slider('Clip volume','ambient',0,100,state.ambient)+'<span class="small">Applies to imported videos with sound.</span></div>'}
function clipSettings(){
 const c=currentClip();if(!c)return '<div class="empty">Choose a clip first.'+action('pickvideo','Add media','plus')+'</div>';
 const a=assets.get(c.src),idx=state.clips.indexOf(c),isPhoto=a.type==='image';
 return '<div class="group"><div class="chosen"><div class="cover"><img alt="" src="'+clean(a.thumb||demoThumb)+'"></div><div class="info"><strong>'+clean(a.name)+'</strong><small>Clip '+(idx+1)+' of '+state.clips.length+' · '+tc(clipDur(c),true)+'</small></div>'+btn('removeClip','trash','Delete clip')+'</div>'+
 '<div class="pair">'+(isPhoto?numInput('Show for (s)','b',c.b,.2,180,'clip'):numInput('Trim in (s)','a',c.a,0,c.b-.1,'clip')+numInput('Trim out (s)','b',c.b,c.a+.1,a.duration,'clip'))+'</div>'+
 '<div class="actions">'+action('split','Split','split')+action('duplicate','Copy','duplicate')+'</div></div>'+
 '<div class="group"><strong class="heading">Order</strong><div class="actions">'+action('earlier','Earlier','left')+action('later','Later','right')+'</div></div>'+
 '<div class="group"><strong class="heading">Framing</strong><div class="actions">'+['fill','fit'].map(f=>action('fitclip',f==='fill'?'Fill':'Fit','','button '+(c.fit===f?'selected':''),f)).join('')+'</div>'+slider('Zoom','zoom',100,220,c.zoom,1,'%','clip')+'</div>'+
 (a.id!=='demo'&&!isPhoto?ambientSettings():'')
}
function textSettings(){
 const t=currentTitle();if(!t)return '<div class="empty">'+I('text')+'<h3>Add a title or caption</h3><p>Enter text in English, Tamil or another language.</p>'+action('addtext','Add text','plus','button primary')+'</div>';
 return '<div class="group"><label class="field"><span>Text</span><textarea id="captionEdit" maxlength="150" placeholder="Type here…">'+clean(t.text)+'</textarea></label><label class="field"><span>Script sub-line</span><input type="text" id="captionSub" maxlength="120" placeholder="cursive sub-line" value="'+clean(t.sub||'')+'"></label>'+
 '<div class="colors">'+['#ffffff','#ffde7c','#ff638e','#9ceac5','#8ec6ff','#121217'].map(h=>'<button title="'+h+'" data-act="color" data-id="'+h+'" class="swatch '+(t.color===h?'sel':'')+'" style="background:'+h+'"></button>').join('')+'</div>'+
 '<div class="actions">'+['MyStyle','Lyric','Bold','Box','Serif','Block','Pill','Outline'].map(f=>action('textstyle',f==='MyStyle'?'★ My Style':f,'','button '+(t.style===f?'selected':''),f)).join('')+'</div>'
 +'<div class="row"><span class="small">Script colour</span><div class="colors">'+['#ffd60a','#ff2e4d','#e600c8','#ffffff'].map(h=>'<button title="'+h+'" data-act="subcolor" data-id="'+h+'" class="swatch '+((t.subColor||'#ffd60a')===h?'sel':'')+'" style="background:'+h+'"></button>').join('')+'</div></div>'+
 slider('Size (small–medium)','size',16,40,Math.min(t.size,40),1,'','title')+slider('Vertical position','y',6,93,t.y,1,'%','title')+'<strong class="heading">Text keyframes</strong>'+kfButtons('textkf',t.kf?.preset||'rise')+easeButtons('textease',t.kf?.ease||'ease')+'</div><div class="group"><div class="pair">'+numInput('Start (s)','a',t.a,0,t.b-.1,'title')+numInput('End (s)','b',t.b,t.a+.1,duration(),'title')+'</div>'+
 '<div class="actions">'+action('addtext','Add text','plus')+action('removeText','Remove','trash')+'</div></div>'
}
function textList(){return '<div class="pad">'+action('addtext','Add text','plus','button primary')+'<div class="songlist">'+state.titles.map(t=>'<div class="song '+(currentTitle()===t?'chosenRow':'')+'">'+I('text')+'<button class="info" data-act="title" data-id="'+t.id+'"><strong>'+clean(t.text||'Untitled text')+'</strong><small>'+tc(t.a,true)+' – '+tc(t.b,true)+'</small></button>'+btn('delTitle','trash','Remove title','',t.id)+'</div>').join('')+'</div></div>'}
function lookPanel(){
 return '<div class="pad"><div class="cardGrid">'+Object.keys(filters).map(f=>'<button class="tone '+(state.look===f?'selected':'')+'" data-act="preset" data-id="'+f+'"><div class="toneArt" style="filter:'+filters[f](1)+'"></div>'+f+'</button>').join('')+'</div></div>'+(compact.matches?adjustments():'')
}
function adjustments(){return '<div class="group"><div class="row"><h3>'+state.look+'</h3>'+action('resetLook','Reset','','link')+'</div>'+slider('Filter strength','intensity',0,100,state.intensity)+'</div><div class="group">'+slider('Brightness','brightness',60,145,state.brightness)+slider('Contrast','contrast',60,145,state.contrast)+slider('Saturation','saturation',0,180,state.saturation)+'</div>'}
function mediaPanel(){return '<div class="pad">'+action('pickvideo','Import videos or photos','upload','button')+'<div class="cardGrid">'+[...assets.values()].reverse().map(a=>'<div class="asset"><img class="thumb" alt="" src="'+clean(a.thumb||demoThumb)+'"><small class="time">'+(a.type==='image'?'Photo':tc(a.duration))+'</small><span title="'+clean(a.name)+'">'+clean(a.name)+'</span><div class="actions">'+btn('use','film','Start with this media','',a.id)+btn('append','plus','Add to timeline','',a.id)+'</div></div>').join('')+'</div><p class="note">Choose + to append a clip. The filmstrip icon starts a new timeline with that file.</p>'+action('new','New project','plus')+'</div>'}
const currentObject=()=> (state.objects||[]).find(o=>o.id===objectId)||state.objects?.[0];
function kfButtons(act,cur){return '<div class="actions">'+Object.entries(KF_PRESETS).map(([k,p])=>action(act,p.label,'','button '+(cur===k?'selected':''),k)).join('')+'</div>'}
function easeButtons(act,cur){return '<div class="actions">'+Object.keys(EASES).map(e=>action(act,e[0].toUpperCase()+e.slice(1),'','button '+(cur===e?'selected':''),e)).join('')+'</div>'}
function motionPanel(){
 const objs=state.objects||[];
 return '<div class="pad"><strong class="heading">Layout</strong><div class="actions">'
 +action('layout','Black bars · centre scene','','button '+(state.layout==='band'?'selected':''),'band')
 +action('layout','Full screen','','button '+(state.layout==='full'?'selected':''),'full')+'</div>'
 +'<strong class="heading">Add cutout object / character</strong><div class="cardGrid">'
 +(typeof STICKERS!=='undefined'?STICKERS:[]).map(st=>'<button class="tone" data-act="addsticker" data-id="'+st.id+'"><img alt="" src="'+st.src+'" style="width:100%;height:64px;object-fit:contain">'+st.name+'</button>').join('')
 +'</div>'+action('pickobject','Upload transparent PNG','upload')
 +'<p class="note">Objects are background-removed layers. Pick one, choose a keyframe preset, then fine-tune start/end below. Movement is included in MP4 export.</p>'
 +'<strong class="heading">Objects on timeline</strong><div class="songlist">'
 +(objs.map(o=>'<div class="song '+(currentObject()===o?'chosenRow':'')+'">'+I('adjust')+'<button class="info" data-act="object" data-id="'+o.id+'"><strong>'+clean(o.name)+'</strong><small>'+tc(o.a,true)+' – '+tc(o.b,true)+' · '+clean(KF_PRESETS[o.kf?.preset]?.label||'Float')+'</small></button>'+btn('delObject','trash','Remove object','',o.id)+'</div>').join('')||'<p class="note">No objects yet.</p>')
 +'</div>'+(compact.matches?objectSettings():'')+'</div>'
}
function kfSlider(label,path,val,min,max,unit=''){return '<div class="control"><div class="row"><label>'+label+'</label><output>'+Math.round(val)+unit+'</output></div><input type="range" data-kf="'+path+'" aria-label="'+label+'" min="'+min+'" max="'+max+'" step="1" value="'+val+'"></div>'}
function objectSettings(){
 const o=currentObject();if(!o)return '<div class="empty">'+I('adjust')+'<h3>Add an object</h3><p>Choose a cutout sticker or upload a transparent PNG.</p></div>';
 const k=o.kf||makeKf('float');
 return '<div class="group"><strong class="heading">'+clean(o.name)+' · keyframes</strong>'
 +'<div class="pair">'+numInput('Start (s)','a',o.a,0,Math.max(.1,o.b-.1),'object')+numInput('End (s)','b',o.b,o.a+.1,duration(),'object')+'</div>'
 +slider('Position X','x',0,100,o.x,1,'%','object')+slider('Position Y','y',0,100,o.y,1,'%','object')+slider('Size','size',4,70,o.size,1,'%','object')+'</div>'
 +'<div class="group"><strong class="heading">Preset (start → mid → end)</strong>'+kfButtons('objkf',k.preset)
 +'<strong class="heading">Easing</strong>'+easeButtons('objease',k.ease)+'</div>'
 +'<div class="group"><strong class="heading">Start keyframe</strong>'
 +kfSlider('Move X','from.x',k.from.x,-60,60,'%')+kfSlider('Move Y','from.y',k.from.y,-40,40,'%')+kfSlider('Scale','from.s',k.from.s,20,180,'%')+kfSlider('Rotate','from.r',k.from.r,-90,90,'°')+kfSlider('Opacity','from.o',k.from.o,0,100,'%')+'</div>'
 +'<div class="group"><strong class="heading">End keyframe</strong>'
 +kfSlider('Move X','end.x',k.end.x,-60,60,'%')+kfSlider('Move Y','end.y',k.end.y,-40,40,'%')+kfSlider('Scale','end.s',k.end.s,20,180,'%')+kfSlider('Rotate','end.r',k.end.r,-90,90,'°')+kfSlider('Opacity','end.o',k.end.o,0,100,'%')
 +'<div class="actions">'+action('delObject','Remove object','trash','button',o.id)+'</div></div>'
}
function panels(){
 const tl=dom('tools'),insp=dom('inspector'),scroll=tl.scrollTop,ip=dom('inspectBody')?.scrollTop||0;
 const old=tl.dataset.page;tl.dataset.page=tab;nav();dom('toolsTitle').textContent={Music:'Music',Edit:'Edit clip',Mix:'Audio mix',Text:'Text',Looks:'Looks',Media:'Media',Motion:'Motion · Keyframes'}[tab];
 dom('panelActions').innerHTML=tab==='Music'?btn('pickaudio','plus','Import songs','iconBtn'):tab==='Edit'?btn('pickvideo','plus','Add clip'):tab==='Mix'?btn('resetMix','reset','Reset audio settings'):tab==='Text'?btn('addtext','plus','Add text'):'';
 const narrow=compact.matches;
 tl.innerHTML=tab==='Music'?musicPanel():tab==='Media'?mediaPanel():tab==='Motion'?motionPanel():tab==='Text'?(narrow?textSettings():textList()):tab==='Looks'?lookPanel():tab==='Mix'?(narrow?selectedSettings():musicPanel()):narrow?clipSettings():clipsPanel();
 if(!narrow){
 let title,body,control='';
 if(tab==='Looks'){title='Adjust';body=adjustments()}
 else if(tab==='Motion'||kind==='object'){title='Keyframe settings';body=objectSettings()}
 else if(kind==='text'||tab==='Text'){title='Text settings';body=textSettings()}
 else if(kind==='clip'){title='Clip settings';body=clipSettings()}
 else{title='Audio mix';body=selectedSettings();control=btn('resetMix','reset','Reset audio settings','iconBtn')}
 insp.innerHTML=panelH(title,control)+'<div id="inspectBody">'+body+'</div>';if(old===tab)dom('inspectBody').scrollTop=ip;
 }else insp.innerHTML='';
 fillMusicList();if(old===tab)tl.scrollTop=scroll;else tl.scrollTop=0;
 $$('input[type=range]').forEach(styleRange);drawSongWindow()
}
function clipsPanel(){
 return '<div class="pad">'+action('pickvideo','Add clips','plus')+'<div>'+state.clips.map((c,i)=>{
 const a=assets.get(c.src);return '<div class="song '+(c.id===selected?'chosenRow':'')+'"><img alt="" class="cover" src="'+clean(a.thumb||demoThumb)+'"><button class="info" data-act="clip" data-id="'+c.id+'"><strong>'+clean(a.name)+'</strong><small>'+tc(startOf(c.id),true)+' · '+tc(clipDur(c),true)+'</small></button>'+btn('removeById','trash','Remove clip','',c.id)+'</div>'}).join('')+'</div></div>'
}
function paintClips(){
 const el=dom('film');
 [...el.children].forEach((seg,i)=>{
 const c=state.clips[i];if(!c)return;
 const a=assets.get(c.src),image=a.stripImage;
 const cv=seg.firstChild,wd=Math.max(seg.clientWidth*1.5,4),ht=seg.clientHeight*1.5;if(!ht)return;
 cv.width=wd;cv.height=ht;const g=cv.getContext('2d');
 if(c.src==='demo'){const hues=[338,18,285,200,150,45,320,260,350],hue=hues[i%hues.length],gr=g.createLinearGradient(0,0,wd,ht);gr.addColorStop(0,'hsl('+hue+' 85% 88%)');gr.addColorStop(1,'hsl('+((hue+70)%360)+' 80% 72%)');g.fillStyle='#050507';g.fillRect(0,0,wd,ht);g.fillStyle=gr;g.fillRect(0,ht*.26,wd,ht*.48);g.fillStyle='rgba(255,255,255,.95)';g.font='900 '+Math.max(11,ht*.2)+'px Inter,system-ui,sans-serif';g.textAlign='center';g.fillText(String(i+1),wd/2,ht*.58);return}
 if(!image?.naturalWidth)return;
 const count=a.tileCount||1,cw=image.naturalWidth/count,ch=image.naturalHeight,
 nw=Math.max(1,Math.round(wd/(ht*.72)));
 for(let j=0;j<nw;j++){
 const t=c.a+(j+.5)*(c.b-c.a)/nw;
 const index=Math.min(count-1,Math.floor(t*count/a.duration));const width=wd/nw;
 const scale=Math.max(width/cw,ht/ch);
 const realW=width/scale,realH=ht/scale;
 g.drawImage(image,cw*index+(cw-realW)*.5,(ch-realH)*.5,realW,realH,j*width,0,width+.6,ht)
 }
 })
}
function wavePaint(cv,buf,a,b,col,loop=false){
 if(!cv||!cv.clientWidth||!buf)return;
 const width=Math.round(cv.clientWidth*1.5),height=Math.round(cv.clientHeight*1.5);
 cv.width=width;cv.height=height;
 const wave=buf.getChannelData(0),g=cv.getContext('2d'),samples=wave.length;
 const px=4.3,num=Math.ceil(width/px);g.fillStyle=col;
 let pts=[],max=.05;
 for(let i=0;i<num;i++){let pk=0,start=Math.floor((a+(b-a)*i/num)*buf.sampleRate),len=Math.max(1,Math.floor((b-a)*buf.sampleRate/num));
 for(let j=0;j<len;j+=Math.max(1,Math.floor(len/60)))pk=Math.max(pk,Math.abs(wave[loop?(start+j)%samples:start+j]||0));pts.push(pk);max=Math.max(pk,max)}
 for(let i=0;i<num;i++){const h=Math.max(2,Math.pow(pts[i]/max,.7)*height*.98);g.fillRect(i*px,(height-h)/2,2.65,h)}
}
function drawSongWindow(){
 const s=getSong(state.music),sel=dom('selection'),b=buffers.get(state.music);if(!s||!sel)return;
 const len=Math.min(s.duration-state.offset,musicLength());
 sel.style.left=(state.offset/s.duration*100)+'%';sel.style.width=(len/s.duration*100)+'%';dom('offsetText').textContent=tc(state.offset,true);
 dom('useLength').textContent=tc(musicLength(),true)+' selected';
 dom('songWindow').setAttribute('aria-valuenow',state.offset.toFixed(2));
 wavePaint(dom('fullWave'),b,0,s.duration,'#ff7195')
}
function paintWave(){
 const s=getSong(state.music),buf=buffers.get(state.music);
 if(!s||!buf)return;
 wavePaint(dom('songWave'),buf,state.offset,state.offset+musicLength(),'#ff86a0',state.repeat);
 drawSongWindow()
}
function audioLane(){
 const d=duration(),s=getSong(state.music);
 dom('wave').innerHTML=!s||!d?action('browse','Add music','music','addMusic'):'<div class="wavebar '+(kind==='song'?'selected':'')+'" style="left:'+(state.delay/d*100)+'%;width:'+musicLength()/d*100+'%"><span>'+I('music')+clean(s.name)+'</span><canvas id="songWave" class="waveCanvas"></canvas></div>';
 $('.labelSound').classList.toggle('on',kind==='song');
 if(s){if(buffers.has(s.id))paintWave();else decode(s.id).then(()=>{if(state.music===s.id){paintWave();drawSongWindow()}}).catch(()=>{if(state.music===s.id)toast('Could not read the audio. Import another file.')})}
}
function kfDiamonds(kf){if(!kf)return '';const pts=[0];if(kf.mid)pts.push(50);pts.push(100);
 return pts.map(p=>'<i class="kfDiamond" style="left:'+p+'%"></i>').join('')}
function textLane(){
 const d=duration()||1;
 dom('titles').innerHTML=state.titles.map(t=>'<div class="textbar '+(kind==='text'&&t.id===titleId?'selected':'')+'" data-id="'+t.id+'" title="'+clean(t.text||'Text')+'" style="left:'+(t.a/d*100)+'%;width:'+((t.b-t.a)/d*100)+'%"><span>'+clean((t.text||'Text').toLowerCase())+'</span>'+kfDiamonds(t.kf)+'</div>').join('')
}
let vfxId='';
const currentVfx=()=>(state.vfxClips||[]).find(v=>v.id===vfxId)||(state.vfxClips||[]).find(v=>pos>=v.a&&pos<v.b)||state.vfxClips?.[0];
function vfxLane(){
 const d=duration()||1,el=dom('vfxlane');if(!el)return;
 el.innerHTML=(state.vfxClips||[]).map(v=>'<div class="vfxbar '+(kind==='vfx'&&currentVfx()===v?'selected':'')+'" data-id="'+v.id+'" title="'+clean(VFX_TYPES[v.type]||v.type)+'" style="left:'+(v.a/d*100)+'%;width:'+Math.max(2,(v.b-v.a)/d*100)+'%"><span>✦ '+clean(VFX_TYPES[v.type]||v.type)+'</span></div>').join('')
}
function objLane(){
 const d=duration()||1,el=dom('objlane');if(!el)return;
 el.innerHTML=(state.objects||[]).map(o=>'<div class="objbar '+(kind==='object'&&currentObject()===o?'selected':'')+'" data-id="'+o.id+'" title="'+clean(o.name)+'" style="left:'+(o.a/d*100)+'%;width:'+Math.max(2,(o.b-o.a)/d*100)+'%"><span>'+clean(o.name)+'</span>'+kfDiamonds(o.kf)+'</div>').join('')
}
function timeline(){
 const d=duration(),strip=dom('strip');studio.classList.toggle('withTitle',!!state.titles.length);
 dom('zoom').value=zoom;styleRange(dom('zoom'));strip.style.width=100*zoom+'%';strip.style.touchAction=zoom===1?'none':'pan-x';
 const w=strip.clientWidth;let scale=d/Math.max(1,w/75),step=[.1,.2,.25,.5,1,2,3,5,10,15,20,30,60,90,120,300,600,1200].find(k=>k>=scale)||Math.ceil(scale);
 const n=d?Math.max(1,Math.floor(d/step)):1;
 dom('ruler').innerHTML=Array.from({length:n+1},(_,i)=>{
 let v=i===n?d:step*i;
 return '<span style="left:'+(i===n?100:100*v/(d||1))+'%">'+(step<1?tc(v,true):xmltime(v))+'</span>'
 }).join('');
 dom('ruler').style.setProperty('--step',w*step/(d||1)/5+'px');
 dom('film').innerHTML=state.clips.map(c=>'<div data-id="'+c.id+'" class="segment '+(c.id===selected?'selected':'')+'" style="width:'+(clipDur(c)/d*100)+'%" title="'+clean(assets.get(c.src).name)+'"><canvas></canvas><span class="segDur">'+clipDur(c).toFixed(1)+'s</span></div>').join('');
 paintClips();audioLane();textLane();vfxLane();objLane();readTime();
 $('[data-act=snap]').classList.toggle('activeTone',snap);$('[data-act=loop]').classList.toggle('activeTone',replay);
 $('[data-act=mute]').innerHTML=I(muted?'mute':'volume');
}
function refresh(){
 constrain();historyUI();dom('projectName').textContent=state.name;dom('picture').hidden=!state.clips.length;dom('empty').hidden=!!state.clips.length;
 sizePicture();changePlay();updateMedia(true);panels();timeline();document.title=state.name+' · Tamil Lyric Studio';
 dom('togglePlay').disabled=!duration();$('[data-act=export]').disabled=!duration();renderEditsBar();updateHd()
}


function once(el,ev,timeout=15000){
 return new Promise((res,rej)=>{
 let timer=setTimeout(fail,timeout);
 function off(){el.removeEventListener(ev,ok);el.removeEventListener('error',fail);clearTimeout(timer)}
 function ok(){off();res()}
 function fail(){off();rej(Error('Unable to load file'))}
 el.addEventListener(ev,ok,{once:true});el.addEventListener('error',fail,{once:true})
 })
}
function chooseFiles(which){
 stop();endListen();
 dom('files').dataset.which=which;dom('files').accept=which==='song'?'audio/*,.mp3,.wav,.aac,.m4a,.ogg,.flac':which==='object'?'image/png,image/webp,image/*':which==='replace'?'video/*,image/*':which==='video'?'video/*,image/*':'video/*,image/*,audio/*,.mp3,.wav,.m4a,.ogg,.flac';
 dom('files').value='';dom('files').click()
}
async function inspectFile(file){
 const type=file.type.startsWith('audio/')||/\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(file.name)?'song':file.type.startsWith('image/')?'image':'video';
 const item={id:'local'+uid(),type,file,name:file.name.replace(/\.[^./]+$/,'')||file.name};
 let el=type==='image'?new Image():document.createElement(type==='video'?'video':'audio');
 const url=URL.createObjectURL(file);
 try{
 if(type==='image'){const wait=once(el,'load');el.src=url;await wait;item.duration=4}
 else {el.preload='auto';el.muted=true;el.playsInline=true;const wait=once(el,type==='song'?'loadedmetadata':'loadeddata');el.src=url;await wait;
 if(!Number.isFinite(el.duration)||el.duration<.15)throw Error('Missing length');item.duration=el.duration}
 if(type!=='song'){
 const c=document.createElement('canvas');c.width=290;c.height=170;
 const iw=el.videoWidth||el.naturalWidth,ih=el.videoHeight||el.naturalHeight,r=Math.max(c.width/iw,c.height/ih);
 if(!iw||!ih)throw Error('No preview');
 c.getContext('2d').drawImage(el,(c.width-r*iw)/2,(c.height-r*ih)/2,r*iw,r*ih);item.thumb=c.toDataURL('image/jpeg',.78);
 }
 return item
 }finally{el.removeAttribute('src');URL.revokeObjectURL(url)}
}
function thumb(a){
 if(!a||a.stripImage||!a.thumb)return;
 let img=new Image();img.onload=paintClips;a.stripImage=img;img.src=a.thumb;
}
async function makeStrip(a){
 if(a.type!=='video'||!a.file||a.tiling||!a.url)return;
 a.tiling=true;
 const v=document.createElement('video');v.playsInline=true;v.muted=true;v.preload='auto';
 try{
 const ready=once(v,'loadeddata');v.src=a.url;await ready;
 const count=Math.min(24,Math.max(3,Math.ceil(a.duration))),w=74,h=104,can=document.createElement('canvas');can.width=count*w;can.height=h;
 const g=can.getContext('2d'),r=Math.max(w/v.videoWidth,h/v.videoHeight),sw=w/r,sh=h/r;
 for(let i=0;i<count;i++){
 if(rendering)break;
 const p=once(v,'seeked',4000);v.currentTime=(i+.5)*a.duration/count;await p;
 g.drawImage(v,(v.videoWidth-sw)/2,(v.videoHeight-sh)/2,sw,sh,i*w,0,w,h);
 if(i===count-1){const img=new Image();img.onload=()=>{a.tileCount=count;a.stripImage=img;paintClips()};img.src=can.toDataURL('image/jpeg',.78)}
 }
 }catch(e){}finally{v.removeAttribute('src');v.load();a.tiling=false}
}
function newClip(id){const a=assets.get(id);return cut(id,0,a.duration)}
async function handleFiles(list){
 if(!list.length||importing||rendering)return;
 stop();endListen();importing=true;
 const songIDs=[],videoIDs=[],bad=[];toast('Reading '+list.length+' file'+(list.length===1?'':'s')+'…');
 try{
 for(const f of list){
 try{
 const item=await inspectFile(f);registerFile(item);
 if(item.type==='song')songIDs.push(item.id);
 else{videoIDs.push(item.id);thumb(assets.get(item.id))}
 if(db)try{await done(op('files','readwrite').put(item))}catch(e){storageIssue()}
 }catch(e){bad.push(f.name)}
 }
 if(songIDs.length||videoIDs.length){
 function apply(mode){
 commit(()=>{
 if(videoIDs.length){
 const start=mode==='append'?duration():0;
 if(mode!=='append'){state.clips=[];state.titles=[];state.name=assets.get(videoIDs[0]).name;state.ambient=80;state.look='Original';state.intensity=state.brightness=state.contrast=state.saturation=100}
 const newClips=videoIDs.map(newClip);state.clips.push(...newClips);selected=newClips[0].id;kind='clip';pos=start;tab='Media';zoom=1;
 }
 if(songIDs.length){state.music=songIDs[0];state.offset=state.delay=0;state.repeat=false;kind='song';sub='Imported';query='';tab='Music'}
 });
 if(mobile.matches)closeTools();
 toast(bad.length?'Imported available files. '+bad.length+' unsupported.':persistError?'Imported for this session only.':('Added '+(songIDs.length+videoIDs.length)+' file'+(songIDs.length+videoIDs.length===1?'':'s')+'.'));
 (async()=>{for(const id of videoIDs)await makeStrip(assets.get(id))})();
 }
 if(videoIDs.length&&state.clips.length){
 showDialog('Add your footage','<p>Your files are in Media. Use the new clips by themselves or place them at the end of the current edit.</p>'+action('replaceFiles','Use new footage','film','button primary')+action('appendFiles','Append to timeline','plus'));
 $('[data-act=replaceFiles]').onclick=()=>{modal.close();apply('replace')};$('[data-act=appendFiles]').onclick=()=>{modal.close();apply('append')};panels()
 }else apply('append')
 }else toast('No playable media. Try an MP4 video, a photo or an MP3 file.')
 }finally{importing=false}
}
dom('files').onchange=e=>{const list=[...e.target.files];
 const which=dom('files').dataset.which;if(which==='object'){handleObjectFiles(list)}else if(which==='replace'){handleReplaceFiles(list)}else handleFiles(list)};
async function handleObjectFiles(list){
 if(!list.length||importing)return;importing=true;
 try{for(const f of list){try{const item=await inspectFile(f);if(item.type!=='image')continue;
  registerFile(item);if(db)try{await done(op('files','readwrite').put(item))}catch(e){storageIssue()}
  const start=clamp(pos,0,Math.max(0,duration()-.5));
  commit(()=>{const o={id:uid(),assetId:item.id,name:item.name,a:start,b:Math.min(duration(),start+4.2),x:50,y:55,size:30,kf:makeKf('float')};
   state.objects.push(o);objectId=o.id;kind='object';tab='Motion';pos=start});
  toast('Cutout object added. Choose a keyframe preset.')}catch(e){toast('Could not read that image.')}}}
 finally{importing=false}
}
window.addEventListener('dragover',e=>{e.preventDefault();if(!modal.open)dom('drop').hidden=false});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)dom('drop').hidden=true});
window.addEventListener('drop',e=>{e.preventDefault();dom('drop').hidden=true;if(!modal.open)handleFiles([...e.dataTransfer.files])});
function splitClip(){
 const t=frame(pos),{c,local,start,end}=at(t);
 if(!c||t-start<.1||end-t<.1){toast('Place the playhead inside a clip to split it.');return}
 commit(()=>{const second={...c,a:local,id:uid()};c.b=local;state.clips.splice(state.clips.indexOf(c)+1,0,second);selected=second.id;kind='clip';pos=t;if(!compact.matches)tab='Edit'})
}
function duplicate(){
 const c=at().c;if(!c)return;
 commit(()=>{const n={...c,id:uid()};state.clips.splice(state.clips.indexOf(c)+1,0,n);selected=n.id;kind='clip';pos=startOf(n.id);if(!compact.matches)tab='Edit'})
}
function delClip(c){
 if(!c)return;
 commit(()=>{pos=startOf(c.id);state.clips.splice(state.clips.indexOf(c),1);selected=at().c?.id;kind='clip';if(!state.clips.length)tab='Media'})
}
function moveClip(delta){
 const c=currentClip();let i=state.clips.indexOf(c);
 if(i<0||i+delta<0||i+delta>=state.clips.length){toast('Already at the edge.');return}
 commit(()=>{state.clips.splice(i,1);state.clips.splice(i+delta,0,c);pos=startOf(c.id)})
}
function addTitle(){
 if(!duration()){toast('Add a video or photo first.');return}
 const start=pos>=duration()-.1?0:pos;
 commit(()=>{const t={id:uid(),a:start,b:Math.min(duration(),start+4),text:'YOUR TEXT',sub:'your style',subColor:'#ffd60a',color:'#ffffff',style:'MyStyle',size:38,y:67,kf:makeKf('rise')};pos=start;titleId=t.id;state.titles.push(t);kind='text';tab='Text'});
 if(mobile.matches)openTab('Text');
 dom('captionEdit')?.focus();dom('captionEdit')?.select()
}
function removeTitle(id){if(id)commit(()=>{state.titles=state.titles.filter(t=>t.id!==id);titleId=state.titles.at(-1)?.id})}
function setSong(id){
 if(state.music===id){endListen();openTab(compact.matches?'Mix':'Music');if(!compact.matches)dom('songWindow')?.focus();return}
 const resume=running;
 commit(()=>{kind='song';state.music=id;state.offset=state.delay=0;state.repeat=false;if(state.level===0)state.level=80;tab='Music'});
 if(mobile.matches)closeTools();if(resume)play();else toast('Added '+getSong(id).name)
}
function zoomTimeline(z){
 const f=pos/(duration()||1);zoom=clamp(z,1,6);timeline();scroller.scrollLeft=dom('strip').clientWidth*f-scroller.clientWidth/2
}
function owner(o){if(o==='clipadj'){const c=currentClip();if(c&&!c.adj)c.adj={b:100,c:100,s:100};return c?.adj}return o==='title'?currentTitle():o==='clip'?currentClip():o==='object'?currentObject():state}
let changing;
document.addEventListener('input',e=>{
 const x=e.target;
 if(x.id==='songSearch'){query=x.value;fillMusicList();return}
 if(x.id==='zoom'){zoomTimeline(+x.value);return}
 if(x.id==='captionEdit'||x.id==='captionSub'){
 if(changing!==x){stop();trackUndo();changing=x}if(x.id==='captionEdit')currentTitle().text=x.value;else currentTitle().sub=x.value;draw();textLane();const name=dom('tools').querySelector('.chosenRow strong');if(name)name.textContent=currentTitle().text||'Text';saveSoon();return
 }
 if(x.dataset.kf){const o=currentObject();if(!o)return;if(changing!==x){trackUndo();changing=x}
  const [part,prop]=x.dataset.kf.split('.');o.kf[part][prop]=Number(x.value);o.kf.preset='custom';
  styleRange(x);x.parentElement.querySelector('output').textContent=x.value+(prop==='r'?'°':'%');draw();saveSoon();return}
 if(!x.dataset.key)return;
 if(changing!==x){trackUndo();changing=x}
 styleRange(x);const v=Number(x.value),obj=owner(x.dataset.owner);obj[x.dataset.key]=v;
 x.parentElement.querySelector('output').textContent=v.toFixed(Number(x.step)<1?1:0)+x.dataset.unit;
 volume(pos);draw();saveSoon()
});
document.addEventListener('change',e=>{
 const x=e.target;changing=null;
 if(x.id==='captionEdit'||x.id==='captionSub'){return}
 if(!x.dataset.field)return;
 const o=owner(x.dataset.owner),v=Number(x.value);
 if(!o||!isFinite(v)||!x.value)return panels();
 commit(()=>{o[x.dataset.field]=clamp(v,+x.min,+x.max);
 if(x.dataset.owner==='clip'){pos=startOf(o.id);if(x.dataset.field==='b')pos+=Math.max(0,o.b-o.a-.18)}
 if(x.dataset.owner==='title')pos=o.a
 if(x.dataset.owner==='object')pos=o.a
 })
});
function songOffset(value,partial=false){
 const s=getSong(state.music);if(!s)return;
 const maxOffset=partial?Math.max(0,s.duration-.1):Math.max(0,s.duration-(duration()-state.delay));
 state.offset=clamp(value,0,maxOffset);drawSongWindow();audioLane();saveSoon();
 const f=$('[data-field=offset]');if(f)f.value=state.offset.toFixed(2)
}
document.addEventListener('pointerdown',e=>{
 const sw=e.target.closest('#songWindow');if(!sw)return;
 const s=getSong(state.music);if(!s)return;
 const rect=sw.getBoundingClientRect(),time=x=>s.duration*(x-rect.left)/rect.width;
 const start=time(e.clientX),grab=start>=state.offset&&start<=state.offset+musicLength()?start-state.offset:musicLength()/2;
 e.preventDefault();stop();endListen();trackUndo();try{sw.setPointerCapture(e.pointerId)}catch(err){}
 function move(e){songOffset(time(e.clientX)-grab)}
 sw.onpointermove=move;sw.onlostpointercapture=()=>{sw.onpointermove=null;moveTo(state.delay)};move(e)
});
function moveHead(e,followSnap){
 const r=dom('strip').getBoundingClientRect(),d=duration();let t=clamp((e.clientX-r.left)/r.width*d,0,d);
 if(snap&&followSnap){let p=0;for(const c of state.clips){p+=clipDur(c);if(Math.abs(p-t)/d*r.width<6){t=p;break}}}
 pos=clamp(frame(t),0,d);readTime();updateMedia(true)
}
dom('strip').addEventListener('pointerdown',e=>{
 if(!duration()||rendering||e.target.closest('button')||e.button!==0)return;
 stop();endListen();const startX=e.clientX,el=dom('strip');let drag=false;
 const clip=e.target.closest('.segment'),song=e.target.closest('.wavebar'),text=e.target.closest('.textbar'),vfx=e.target.closest('.vfxbar'),obj=e.target.closest('.objbar');
 if(!e.target.closest('#playhead'))moveHead(e,false);
 try{el.setPointerCapture(e.pointerId)}catch(err){}
 el.onpointermove=m=>{if(Math.abs(m.clientX-startX)>3)drag=true;if(drag)moveHead(m,true)};
 el.onpointerup=()=>{
 el.onpointermove=null;el.onpointerup=null;
 if(drag||(!clip&&!song&&!text&&!vfx&&!obj)){if(kind==='clip'){selected=at().c?.id;panels();timeline()}return}
 if(vfx){kind='vfx';vfxId=vfx.dataset.id;timeline();openTool('vfx');return}
 if(obj){kind='object';objectId=obj.dataset.id;timeline();openTool('keyframe');return}
 if(song){kind='song';if(compact.matches)openTab('Mix');else{tab='Music';panels();timeline()}}
 if(clip){selected=clip.dataset.id;kind='clip';if(compact.matches)openTab('Edit');else{if(['Looks','Text','Mix'].includes(tab))tab='Edit';panels();timeline()}}
 if(text){kind='text';titleId=text.dataset.id;openTab('Text')}
 };
 el.onpointercancel=()=>{el.onpointermove=el.onpointerup=null}
});
canvas.addEventListener('click',play);
function showDialog(title,content,canClose=true){
 modal.innerHTML='<div class="panelhead"><h2>'+clean(title)+'</h2><div class="spacer"></div>'+(canClose?btn('close','close','Close'):'')+'</div><div class="dialogBody">'+content+'</div>';
 if(!modal.open)modal.showModal()
}
function projectMenu(){
 showDialog('Project','<label class="field"><span>Project name</span><input type="text" maxlength="70" class="inputText" id="projectInput" value="'+clean(state.name)+'"></label>'+
 action('rename','Save name','check','button primary')+'<small>'+(db&&!persistError?'One draft is saved automatically in this browser.':'This edit is stored for this session only.')+'</small><hr>'+action('new','New project','plus')+action('demo','Open lyric template','film')+action('help','Editor help','help'));
 dom('projectInput').onkeydown=e=>{if(e.key==='Enter')$('[data-act=rename]').click()}
}
function newProject(demo=false,src=''){
 function apply(){modal.close();closeTools();commit(()=>{state=initial();zoom=1;pos=0;query='';sub='All tracks';
 if(!demo){state.objects=[];state.clips=src?[newClip(src)]:[];state.name=src?assets.get(src).name:'Untitled Reel';state.music=null;state.ambient=85}
 tab=demo?'Music':'Media';kind=demo?'song':'clip';selected=state.clips[0]?.id})}
 if(!duration())return apply();
 showDialog(demo?'Open lyric template?':'Start a new edit?','<p>This replaces your current timeline. Your imported files stay in the library. You can undo this change before leaving the editor.</p>'+action('confirmProject',demo?'Open demo':'Start new edit','','button primary')+action('close','Cancel'));
 $('[data-act=confirmProject]').onclick=apply
}
function showHelp(){
 showDialog('Using Tamil Lyric Studio','<p><b>Music</b> has playable original + free-licence Tamil tracks with licence labels. Tap a cover to listen or + to use a track. Import your own audio for more music; film songs can be added from the Instagram/Edits library when posting.</p><p><b>Text</b> edits each lyric scene and its script sub-line. <b>Media</b> imports videos and photos and syncs them on the timeline.</p><p><b>Motion</b> adds background-removed characters/objects with keyframe presets (Slide, Zoom, Float, Pulse, Rotate, Drift), easing and start/end sliders; black-bar centre scene or full screen. Movement is included in export. <b>Mix</b> lets you slide the highlighted region of a song. <b>Export</b> downloads a real MP4/WebM video. Keep this window visible until it finishes.</p><small>Space to play · S to split · F to expand · Ctrl or ⌘ Z to undo. Your imports stay in this browser.</small>'+action('close','Got it','','button primary'))
}
function ratioModal(){
 showDialog('Canvas size','<div class="cardGrid">'+Object.keys(ratios).map(r=>action('setratio',r+(r==='9:16'?'  Reel':''),'ratio','button '+(r===state.ratio?'primary':''),r)).join('')+'</div><p>Use Fit or Fill under Edit to adjust individual shots.</p>')
}


let recorder,recordStream,resultURL,resultFile,wasPos=0,exportNo=0;
function recordFormats(){
 if(typeof MediaRecorder==='undefined'||!canvas.captureStream)return [];
 const options=[['MP4',['video/mp4;codecs=avc1.42E028,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4;codecs=avc1.420028,opus','video/mp4']],['WebM',['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']]];
 return options.map(([name,list])=>[name,list.find(v=>MediaRecorder.isTypeSupported(v))]).filter(e=>e[1])
}
function settingsMenu(){
 showDialog('Settings','<strong class="heading">Export quality</strong><div class="actions">'
 +[1080,720].map(s=>action('sethd',s===1080?'HD 1080p':'720p','','button '+((state.hd||1080)===s?'selected':''),String(s))).join('')+'</div>'
 +'<strong class="heading">Canvas</strong><div class="actions">'+Object.keys(ratios).map(r=>action('setratio',r,'','button '+(state.ratio===r?'selected':''),r)).join('')+'</div>'
 +'<strong class="heading">Layout</strong><div class="actions">'
 +action('layout','Black bars · centre','','button '+(state.layout==='band'?'selected':''),'band')
 +action('layout','Full screen','','button '+(state.layout==='full'?'selected':''),'full')+'</div>'
 +'<p class="note">Free studio — no watermark except TAMIL AI REELS. ★ My Style = your signature: character down→up rise, caps behind character, cursive front, black bars.</p>'
 +action('close','Done','','button primary'))}
function exportMenu(){
 if(!duration())return;stop();endListen();
 const formats=recordFormats();
 if(!formats.length){showDialog('Video export','<p>This browser cannot record the canvas. Open the studio in a current full browser such as Chrome and try again.</p>'+action('close','Close'));return}
 const sz=[720,1080].map(s=>{const [w,h]=ratios[state.ratio];return '<option value="'+s+'" '+(s===(state.hd||1080)?'selected':'')+'>'+s+'p · '+Math.round(w*s/Math.min(w,h))+' × '+Math.round(h*s/Math.min(w,h))+'</option>'}).reverse().join('');
 showDialog('Export video','<div class="chosen"><div class="cover"><img src="'+clean(assets.get(state.clips[0].src).thumb||demoThumb)+'" alt=""></div><div class="info"><strong>'+clean(state.name)+'</strong><small>'+tc(duration(),true)+' · '+state.ratio+' · 30 fps target</small></div></div><label class="field"><span>Resolution</span><select id="res">'+sz+'</select></label><label class="field"><span>Format</span><select id="format">'+formats.map(([name,f])=>'<option value="'+f+'">'+name+'</option>').join('')+'</select></label><small id="recordNote">Keep this page visible until your video is ready. For imported footage, 720p works best on slower devices.</small><div class="small">Music · '+clean(getSong(state.music)?.name||'None')+(getSong(state.music)?.licence?' · '+clean(getSong(state.music).licence):'')+'</div>'+action('record','Export video','export','button primary'))
}
function resetAfterExport(){
 stop();rendering=false;
 if(exportDest){try{outputNode.disconnect(exportDest)}catch(e){}exportDest=null}
 recordStream?.getTracks().forEach(t=>t.stop());recordStream=null;
 if(monitor)monitor.gain.value=muted?0:1;
 recorder=null;pos=wasPos;sizePicture();updateMedia(true);readTime()
}
function cancelExport(reason){
 if(!rendering)return;
 ++exportNo;
 if(recorder&&recorder.state!=='inactive'){recorder.onstop=null;recorder.stop()}
 resetAfterExport();modal.close();toast(reason||'Export canceled.')
}
function finishExport(){
 pos=duration();stop();if(recorder?.state==='recording')recorder.stop()
}
function updateProgress(){
 if(!dom('progress'))return;
 const pct=Math.floor(100*pos/duration());dom('progress').value=pct;
 dom('progressValue').textContent=pct+'%';dom('remaining').textContent=Math.ceil(duration()-pos)+'s remaining'
}
function originalDemo(){return false}
function canWriteMovie(){
 if(state.audioFx&&state.audioFx!=='none'||state.voiceEnhance)return false;
 let total=0;
 for(const id of new Set(state.clips.map(c=>c.src))){
  const item=assets.get(id);
  if(!item.user||item.type==='image')continue;
  if(!window.VideoDecoder||!window.VideoEncoder||item.duration>180)return false;
  total+=item.file.size
 }
 return duration()<=120&&total<=96*1024*1024&&(!state.music||window.AudioEncoder)
}
async function renderMovie(token,res){
 const alive=()=>token===exportNo&&rendering;
 function progress(r,label){
  if(!alive())throw Error('Canceled');
  const pct=Math.min(99,Math.round(r*100));dom('progress').value=pct;dom('progressValue').textContent=pct+'%';dom('remaining').textContent=label
 }
 const pass=res===1080&&originalDemo();
 progress(.02,'Reading clips…');
 const sources=new Map(),clipsWithSound=[];
 for(const id of new Set(state.clips.map(c=>c.src))){
  if(!alive())throw Error('Canceled');
  const a=assets.get(id);
  if(a.type==='image')await a.el.decode();
  else sources.set(id,await indexedSource(a,audioCtx,state.ambient>0))
 }
 for(const c of state.clips){
  const audio=sources.get(c.src)?.audio;
  if(audio)clipsWithSound.push({audio,start:startOf(c.id),a:c.a,b:c.b})
 }
 progress(.05,'Mixing audio…');
 const audio=await movieWriter.soundtrack(buffers.get(state.music),{...state,length:musicLength(),clipsWithSound},duration(),alive);
 progress(.14,pass?'Keeping the original frames…':'Preparing frames…');
 if(!alive())throw Error('Canceled');
 let video=sources.get('demo');
 if(!pass){
  const jobs=[];
  for(let i=0;i<Math.round(duration()*30);i++){
   const {c,local}=at(i/30),source=sources.get(c.src);
   jobs.push({c,source,frame:source?.frameAt?source.frameAt(local):0,image:source?null:assets.get(c.src).el})
  }
  video=await movieWriter.compose(canvas,jobs,(image,job,t)=>{
   paintSource(image,job.c,t,image.displayWidth||image.naturalWidth,image.displayHeight||image.naturalHeight,job.source?.rotation)
  },r=>progress(.15+.83*r,'Rendering video…'),alive);
 }
 progress(.99,'Finishing MP4…');return movieWriter.mux(video,audio,duration())
}
async function makeExport(){
 const token=++exportNo,format=dom('format').value,res=+dom('res').value;
 const ext=format.startsWith('video/mp4')?'mp4':'webm';
 stop();endListen();rendering=true;wasPos=pos;pos=0;
 showDialog('Exporting your edit','<div class="row"><span class="small" id="remaining">Preparing video…</span><strong id="progressValue">0%</strong></div><progress id="progress" max="100" value="0"></progress><p>Keep this page open while the video renders.</p>'+action('cancelExport','Cancel'),false);
 try{
 const ac=newAudio();await ac.resume();await document.fonts.ready;
 if(state.music)await decode(state.music);
 if(token!==exportNo)return;
 sizePicture(res);
 if(ext==='mp4'&&canWriteMovie()){
  try{
   const blob=await renderMovie(token,res);
   if(token===exportNo)exportReady(blob,ext,res);
   return
  }catch(e){
   if(token!==exportNo)return;
   console.warn('Using real-time recording',e.name,e.message);
   dom('progress').value=0;dom('progressValue').textContent='0%';dom('remaining').textContent='Starting real-time recording…'
  }
 }
 updateMedia(true);
 const unique=[...new Set(state.clips.map(c=>c.src))].map(id=>assets.get(id));
 for(const a of unique){connectClip(a);if(a.type==='image'){await a.el.decode()}else {a.el.preload='auto';if(a.el.seeking)await once(a.el,'seeked',12000);if(a.el.readyState<2)await once(a.el,'canplay',14000)}}
 if(activeMedia?.seeking)await once(activeMedia,'seeked',10000);
 if(token!==exportNo)return;
 draw();
 exportDest=ac.createMediaStreamDestination();outputNode.connect(exportDest);monitor.gain.value=0;
 recordStream=canvas.captureStream(30);
 for(const t of exportDest.stream.getAudioTracks())recordStream.addTrack(t);
 recorder=new MediaRecorder(recordStream,{mimeType:format,videoBitsPerSecond:res===1080?9000000:4800000,audioBitsPerSecond:192000});
 const chunks=[];
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 recorder.onerror=e=>cancelExport('The browser stopped recording. Try 720p or a different format.');
 recorder.onstop=()=>{
 if(exportNo!==token)return;
 const blob=new Blob(chunks,{type:ext==='mp4'?'video/mp4':'video/webm'});exportReady(blob,ext,res);
 };
 recorder.start();draw();startClock()
 }catch(e){console.error('Video export error',e.name,e.message);if(exportNo===token)cancelExport('Cannot render this media or format. Try a different format or a shorter clip.')}
}
function exportReady(blob,ext,res){
 resetAfterExport();
 if(!blob.size){modal.close();toast('No video output. Try another format.');return}
 if(resultURL)URL.revokeObjectURL(resultURL);resultURL=URL.createObjectURL(blob);
 const filename=(state.name.trim().replace(/[\\/:*?"<>|]/g,'_')||'Tamil Lyric Studio edit')+'.'+ext;
 resultFile=new File([blob],filename,{type:blob.type});
 let share=false;try{share=navigator.canShare?.({files:[resultFile]})}catch(e){}
 showDialog('Your video is ready','<video id="resultVideo" playsinline controls preload="metadata" src="'+resultURL+'"></video><div class="row"><span class="small">'+res+'p · '+ext.toUpperCase()+' · '+(blob.size/1048576).toFixed(1)+' MB</span><span class="small">'+tc(duration(),true)+'</span></div><a class="button primary" id="download" download="'+clean(filename)+'" href="'+resultURL+'">'+I('save')+'Save video</a>'+(share?action('share','Share video','export'):'')+action('close','Back to editor','','link'));
}
modal.addEventListener('cancel',e=>{if(rendering){e.preventDefault();cancelExport()}});
modal.addEventListener('click',e=>{if(e.target===modal&&!rendering){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
modal.addEventListener('close',()=>{if(!modal.open){const v=dom('resultVideo');if(v)v.pause()}});
function previous(){let t=0,last=0;for(const c of state.clips){if(t<pos-.09)last=t;t+=clipDur(c)}moveTo(last)}
function next(){moveTo(at().end||0)}
function expand(){studio.classList.toggle('expanded');requestAnimationFrame(fitBox)}
function initAction(a,id){
 if(rendering&&a!=='cancelExport')return;
 switch(a){
 case 'tab':openTab(id);break;
 case 'closepanel':closeTools();break;
 case 'project':stop();endListen();projectMenu();break;
 case 'rename':{const n=dom('projectInput').value.trim();if(n)commit(()=>state.name=n);modal.close();break}
 case 'demo':newProject(true);break;
 case 'new':newProject();break;
 case 'close':modal.close();break;
 case 'help':stop();endListen();showHelp();break;
 case 'undo':restore(true);break;
 case 'redo':restore(false);break;
 case 'import':chooseFiles('all');break;
 case 'pickaudio':chooseFiles('song');break;
 case 'pickvideo':chooseFiles('video');break;
 case 'use':newProject(false,id);break;
 case 'append':commit(()=>{pos=duration();const c=newClip(id);state.clips.push(c);selected=c.id;kind='clip'});if(mobile.matches)closeTools();break;
 case 'sub':sub=id;query='';endListen();panels();break;
 case 'listen':previewSong(id);break;
 case 'heart':liked.has(id)?liked.delete(id):liked.add(id);fillMusicList();saveSoon();break;
 case 'song':setSong(id);break;
 case 'browse':openTab('Music');break;
 case 'repeat':commit(()=>state.repeat=!state.repeat);break;
 case 'mix':openTab('Mix');break;
 case 'resetMix':commit(()=>{state.level=80;state.offset=state.delay=state.ambient=0;state.repeat=false;state.fadeIn=.3;state.fadeOut=1});break;
 case 'removeMusic':commit(()=>{state.music=null;state.offset=0;state.delay=0;tab='Music'});break;
 case 'play':play();break;
 case 'previous':previous();break;
 case 'next':next();break;
 case 'ratio':stop();ratioModal();break;
 case 'setratio':commit(()=>state.ratio=id);modal.close();break;
 case 'expand':expand();break;
 case 'loop':replay=!replay;timeline();toast('Loop '+(replay?'on':'off'));break;
 case 'mute':muted=!muted;if(monitor)monitor.gain.value=muted?0:1;timeline();toast(muted?'Preview muted. Export sound is unchanged.':'Preview sound on');break;
 case 'snap':snap=!snap;timeline();toast('Snap to cuts '+(snap?'on':'off'));break;
 case 'smaller':zoomTimeline(zoom-.5);break;
 case 'larger':zoomTimeline(zoom+.5);break;
 case 'fit':zoomTimeline(1);break;
 case 'videoaudio':openTab('Mix');dom('f-ambient')?.scrollIntoView({block:'nearest'});break;
 case 'clip':moveTo(startOf(id));selected=id;kind='clip';panels();timeline();break;
 case 'split':splitClip();break;
 case 'duplicate':duplicate();break;
 case 'earlier':moveClip(-1);break;
 case 'later':moveClip(1);break;
 case 'removeById':delClip(state.clips.find(c=>c.id===id));break;
 case 'removeClip':delClip(currentClip());break;
 case 'delete':if(kind==='text'&&currentTitle())removeTitle(currentTitle().id);else if(kind==='song'&&state.music)initAction('removeMusic');else delClip(at().c);break;
 case 'fitclip':if(currentClip())commit(()=>currentClip().fit=id);break;
 case 'title':titleId=id;moveTo(currentTitle().a);kind='text';panels();timeline();break;
 case 'addtext':addTitle();break;
 case 'texttab':openTab('Text');break;
 case 'vfxtab':openTool('vfx');break;
 case 'motiontab':openTab('Motion');break;
 case 'subcolor':commit(()=>{currentTitle().subColor=id;pos=clamp(pos,currentTitle().a,Math.max(currentTitle().a,currentTitle().b-.01))});break;
 case 'settings':settingsMenu();break;
 case 'sethd':commit(()=>state.hd=+id);modal.close();toast('Export quality '+(+id===1080?'HD 1080p':'720p'));break;
 case 'delTitle':removeTitle(id);break;
 case 'removeText':removeTitle(currentTitle()?.id);break;
 case 'color':commit(()=>{currentTitle().color=id;pos=clamp(pos,currentTitle().a,currentTitle().b-.01)});break;
 case 'textstyle':commit(()=>{const t=currentTitle();t.style=id;if(id==='MyStyle')applyCharacterRise(t);pos=t.a});break;
 case 'preset':commit(()=>{state.look=id;state.intensity=100});break;
 case 'resetLook':commit(()=>{state.look='Original';state.brightness=state.contrast=state.saturation=state.intensity=100});break;
 case 'layout':commit(()=>state.layout=id);break;
 case 'addsticker':{const st=(typeof STICKERS!=='undefined'?STICKERS:[]).find(x=>x.id===id);if(!st)break;
  const start=clamp(pos,0,Math.max(0,duration()-.5));
  commit(()=>{const o={id:uid(),sticker:st.id,name:st.name,a:start,b:Math.min(duration(),start+4.2),x:50,y:55,size:(st.id==='boy'||st.id==='girl')?34:18,kf:(st.id==='boy'||st.id==='girl')?makeKf('riseup','out'):makeKf(st.id==='heart'?'pulse':'float')};
   state.objects.push(o);objectId=o.id;kind='object';pos=start});break}
 case 'pickobject':chooseFiles('object');break;
 case 'object':{const o=state.objects.find(x=>x.id===id);if(o){objectId=id;kind='object';pos=clamp(pos,o.a,Math.max(o.a,o.b-.01));panels();draw()}break}
 case 'delObject':commit(()=>{state.objects=state.objects.filter(x=>x.id!==id);objectId=state.objects[0]?.id||''});break;
 case 'objkf':{const o=currentObject();if(o)commit(()=>{o.kf=makeKf(id,o.kf?.ease||'ease');pos=o.a});break}
 case 'objease':{const o=currentObject();if(o)commit(()=>{o.kf.ease=id;pos=o.a});break}
 case 'textkf':{const t=currentTitle();if(t)commit(()=>{t.kf=makeKf(id,t.kf?.ease||'ease');pos=t.a});break}
 case 'textease':{const t=currentTitle();if(t)commit(()=>{t.kf.ease=id;pos=t.a});break}
 case 'export':exportMenu();break;
 case 'record':makeExport();break;
 case 'cancelExport':cancelExport();break;
 case 'share':navigator.share({files:[resultFile]}).catch(()=>{});break;
 case 'v8tool':openTool(id);break;
 case 'v8':v8Action(id);break;
 case 'toolsearch':toolSearch();break;
 case 'hd':commit(()=>state.hd=state.hd===1080?720:1080);toast('Export quality '+(state.hd===1080?'HD 1080p':'720p'));break;
 case 'stickerheart':initAction('addsticker','heart');toast('Heart sticker added — Motion tab for keyframes');break
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)initAction(b.dataset.act,b.dataset.id)});
document.addEventListener('keydown',e=>{
 if(modal.open||rendering||e.target.matches('input,textarea,select'))return;
 if(e.key==='Escape'){studio.classList.remove('expanded');closeTools();return}
 if(e.target.id==='songWindow'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();stop();trackUndo();songOffset(state.offset+(e.key==='ArrowRight'?.1:-.1),true);return}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restore(!e.shiftKey);return}
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 const a={' ':'play',s:'split',f:'expand',Delete:'delete',Backspace:'delete',m:'mute'}[e.key];
 if(a){e.preventDefault();initAction(a)}
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();moveTo(pos+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?1:1/30))}
});
async function init(){
 const demo={id:'demo',name:'Lyric template scenes',type:'image',url:demoThumb,duration:SCENE*LYRIC_LINES.length,thumb:demoThumb,tileCount:LYRIC_LINES.length};
 assets.set('demo',demo);bindMedia(demo);
 try{await openLocal()}catch(e){persistError=true}
 for(const a of assets.values())if(a.user)thumb(a);document.fonts.load('bold 35px "Noto Sans Tamil"','வழி').then(draw).catch(()=>{});
 hasLoaded=true;refresh();document.fonts.ready.then(draw);
 new ResizeObserver(()=>{fitBox();if(!rendering)timeline()}).observe(dom('workspace'));
 for(const q of [mobile,compact])q.addEventListener('change',()=>{if(rendering)return;closeTools();panels();timeline()});
 if(persistError)toast('Temporary edit. Download your video before leaving.');
}

/* ===== v8 Edits-style toolbar + tools ===== */
const V8_TOOLS=[
 ['split','Split','split'],['volume','Volume','volume'],['speed','Speed','speed'],['effects','Effects','effects'],
 ['delete','Delete','trash'],['adjust','Adjust','adjust'],['filters','Filters','filters'],['blocks','Blocks','blocks'],
 ['cutout','Cutout','cutout'],['voice','Voice enhance','voice'],['crop','Crop','crop'],['transform','Transform','transform'],
 ['mirror','Mirror','mirror'],['overlay','Overlay','overlay'],['mask','Mask','mask'],['opacity','Opacity','opacity'],
 ['replace','Replace','replace'],['copy','Copy','copy'],['duplicate','Duplicate','duplicate'],['slip','Slip','slip'],
 ['extract','Extract audio','extract'],['audiofx','Audio FX','audiofx'],['fade','Fade audio','fade'],['freeze','Freeze','freeze'],
 ['reverse','Reverse','reverse'],['restyle','Restyle','restyle'],['green','Green screen','green'],['cutsilence','Cut silences','silence'],
 ['fx','FX','fx'],['vfx','VFX','effects'],['keyframe','Keyframe','fx'],['motion','Motion','adjust'],['music','Music','music'],['media','Media','media'],['text','Text','text']];
let activeTool='',copiedClip=null,lastSlip=0,barMode='main';
const MAIN_BAR=[['editclip','Edit clip','split'],['text','Text','text'],['audio','Audio','music'],['vfx','VFX','effects'],['overlay','Overlay','overlay'],['keyframe','Keyframe','fx'],['adjust','Adjust','adjust'],['filters','Filters','filters'],['more','More tools','blocks']];
function updateHd(){const b=$('[data-act=hd]');if(b)b.textContent=(state.hd||1080)===1080?'HD':'720'}
function renderEditsBar(){
 const bar=dom('editsBar');if(!bar)return;
 if(barMode==='all'){
  bar.innerHTML='<button class="toolBack" data-act="v8" data-id="mainbar" aria-label="Back to main tools">'+I('left')+'</button>'
  +V8_TOOLS.map(([id,label,icon])=>'<button class="toolBtn '+(activeTool===id?'on':'')+'" data-act="v8tool" data-id="'+id+'" title="'+label+'">'+I(icon)+'<span>'+label+'</span></button>').join('');
  return}
 bar.innerHTML=MAIN_BAR.map(([id,label,icon])=>'<button class="toolBtn mainTool '+(activeTool===id?'on':'')+'" data-act="v8tool" data-id="'+id+'" title="'+label+'">'+I(icon)+'<span>'+label+'</span></button>').join('');
}
function toolBtns(list){return '<div class="actions wrap">'+list.map(([id,label,sel])=>action('v8',label,'','button '+(sel?'selected':''),id)).join('')+'</div>'}
function stickerGrid(){return '<div class="cardGrid smallCards">'+(typeof STICKERS!=='undefined'?STICKERS:[]).map(st=>'<button class="tone" data-act="addsticker" data-id="'+st.id+'"><img alt="" src="'+st.src+'" style="width:100%;height:52px;object-fit:contain">'+st.name+'</button>').join('')+'</div>'+action('pickobject','Upload transparent PNG','upload')}
function openTool(id){
 if(id==='editclip'||id==='more'){barMode='all';selected=at().c?.id;kind='clip';renderEditsBar();toast('All tools — ‹ back to main bar');return}
 if(id==='audio'){activeTool='';renderEditsBar();closeToolSheet();openTab(compact.matches?'Mix':'Music');return}
 if(id==='motion'){activeTool='';renderEditsBar();closeToolSheet();openTab('Motion');return}
 if(id==='music'||id==='media'||id==='text'){activeTool='';renderEditsBar();closeToolSheet();openTab(id[0].toUpperCase()+id.slice(1));return}
 if(activeTool===id){closeToolSheet();activeTool='';renderEditsBar();return}
 activeTool=id;lastSlip=0;renderEditsBar();renderToolSheet();
}
function closeToolSheet(){const sh=dom('toolSheet');if(sh){sh.hidden=true;sh.innerHTML=''}}
function renderToolSheet(){
 const sh=dom('toolSheet');if(!sh||!activeTool)return;
 const c=currentClip()||at().c,o=currentObject(),t=currentTitle();
 const label=(V8_TOOLS.find(x=>x[0]===activeTool)||[])[1]||activeTool;
 let body='';
 const note=x=>'<p class="note">'+x+'</p>';
 switch(activeTool){
 case 'split':body=toolBtns([['dosplit','Split at playhead']])+note('Splits the scene at the white playhead line.');break;
 case 'volume':body=slider('Music volume','level',0,100,state.level)+slider('Clip volume','ambient',0,100,state.ambient);break;
 case 'speed':body=toolBtns([.5,.75,1,1.25,1.5,2].map(v=>['speed:'+v,v+'x',Math.abs((c?.speed||1)-v)<.01]))+(c?slider('Scene speed','speed',.5,2,c.speed||1,.05,'x','clip'):'')+note('Changes this scene duration. Export included.');break;
 case 'effects':body=toolBtns([['fx:petals','Petals '+(state.fx.petals?'ON':'OFF'),state.fx.petals],['fx:bokeh','Bokeh '+(state.fx.bokeh?'ON':'OFF'),state.fx.bokeh],['fx:sparkle','Sparkle '+(state.fx.sparkle?'ON':'OFF'),state.fx.sparkle]])+note('Reduced, soft effects over the scene. Export included.');break;
 case 'delete':body=toolBtns([['delscene','Delete scene'],['deltext','Delete text'],['delobj','Delete object']]);break;
 case 'adjust':{const a=c?.adj||{b:100,c:100,s:100};body=slider('Brightness','b',60,145,a.b,1,'%','clipadj')+slider('Contrast','c',60,145,a.c,1,'%','clipadj')+slider('Saturation','s',0,180,a.s,1,'%','clipadj')+toolBtns([['adjreset','Reset adjust']]);break}
 case 'filters':body='<div class="cardGrid smallCards">'+Object.keys(filters).map(f=>'<button class="tone '+(state.look===f?'selected':'')+'" data-act="preset" data-id="'+f+'"><div class="toneArt" style="filter:'+filters[f](1)+'"></div>'+f+'</button>').join('')+'</div>'+slider('Filter strength','intensity',0,100,state.intensity);break;
 case 'blocks':body=toolBtns(['MyStyle','Lyric','Block','Pill','Outline','Box','Bold','Serif'].map(f=>['block:'+f,f==='MyStyle'?'★ My Style':f,t?.style===f]))+toolBtns([['addtext2','Add text block']])+note('★ My Style = your signature: cutout character rises down→up, big caps behind character, coloured cursive front, black bars.');break;
 case 'cutout':body=stickerGrid()+note('Background-removed characters/objects with keyframes (Motion tab).');break;
 case 'overlay':body=stickerGrid()+(state.objects?.length?'<strong class="heading">Overlays</strong><div class="songlist">'+state.objects.map(x=>'<div class="song '+(o===x?'chosenRow':'')+'">'+I('overlay')+'<button class="info" data-act="object" data-id="'+x.id+'"><strong>'+clean(x.name)+'</strong><small>'+tc(x.a,true)+' – '+tc(x.b,true)+'</small></button>'+btn('delObject','trash','Remove object','',x.id)+'</div>').join('')+'</div>':'');break;
 case 'voice':body=toolBtns([['voicetoggle','Voice enhance '+(state.voiceEnhance?'ON':'OFF'),state.voiceEnhance]])+note('EQ + compressor on the music/voice track. Export uses real-time render so it is included.');break;
 case 'crop':body=(c?slider('Crop zoom','zoom',100,220,c.zoom,1,'%','clip'):'')+toolBtns([['fit:fill','Fill',c?.fit==='fill'],['fit:fit','Fit',c?.fit==='fit']])+toolBtns(Object.keys(ratios).map(r=>['ratio:'+r,r,state.ratio===r]));break;
 case 'transform':body=(c?slider('Move X','tx',-40,40,c.tx||0,1,'%','clip')+slider('Move Y','ty',-40,40,c.ty||0,1,'%','clip')+slider('Scale','zoom',60,220,c.zoom,1,'%','clip'):'')+toolBtns([['mirrortoggle','Mirror '+(c?.mirror?'ON':'OFF'),c?.mirror],['transformreset','Reset transform']]);break;
 case 'mirror':body=toolBtns([['mirrortoggle','Mirror scene '+(c?.mirror?'ON':'OFF'),c?.mirror],['mirrorobj','Mirror object '+(o?.mirror?'ON':'OFF'),o?.mirror]]);break;
 case 'mask':body=toolBtns(['none','circle','rounded','heart','diamond'].map(m=>['mask:'+m,m[0].toUpperCase()+m.slice(1),(c?.mask||'none')===m]))+note('Mask shape clips the scene. Export included.');break;
 case 'opacity':body=(c?slider('Scene opacity','opacity',10,100,c.opacity??100,1,'%','clip'):'')+(o?'<div class="control"><div class="row"><label>Object opacity</label><output>'+(o.opacity??100)+'%</output></div><input type="range" data-v8="objopacity" min="10" max="100" value="'+(o.opacity??100)+'"></div>':'');break;
 case 'replace':body=toolBtns([['replaceupload','Replace scene image/video']])+note('Keeps scene timing, text and motion.');break;
 case 'copy':body=toolBtns([['copyclip','Copy scene'],['pasteclip','Paste scene'+(copiedClip?'':' (copy first)')]]);break;
 case 'duplicate':body=toolBtns([['doduplicate','Duplicate scene']]);break;
 case 'slip':body='<div class="control"><div class="row"><label>Slip content</label><output>0.0s</output></div><input type="range" data-v8="slip" min="-2" max="2" step="0.1" value="0"></div>'+note('Shifts what plays inside this scene without moving the scene.');break;
 case 'extract':body=toolBtns([['extractaudio','Download song audio (WAV)']])+note('Extracts the current song section used in the timeline. Only use audio you have rights to.');break;
 case 'audiofx':body=toolBtns([['none','None'],['echo','Echo'],['hall','Hall'],['bass','Bass'],['bright','Bright'],['phone','Telephone']].map(([v,l])=>['audiofx:'+v,l,state.audioFx===v]))+note('Export uses real-time render so FX is included.');break;
 case 'fade':body=slider('Fade in','fadeIn',0,5,state.fadeIn,.1,'s')+slider('Fade out','fadeOut',0,5,state.fadeOut,.1,'s');break;
 case 'freeze':body=toolBtns([['freezetoggle','Freeze frame '+(c?.freeze?'ON':'OFF'),c?.freeze]])+note('Holds this scene frame for its full duration.');break;
 case 'reverse':body=toolBtns([['reversetoggle','Reverse scene '+(c?.reverse?'ON':'OFF'),c?.reverse],['reverseorder','Reverse scene order']])+note('Reverse plays this scene backwards (demo animation / video frames).');break;
 case 'restyle':body=toolBtns([['restyle:romantic','Romantic pink'],['restyle:cinema','Cinema'],['restyle:golden','Golden'],['restyle:cool','Cool blue'],['restyle:mono','Mono'],['restyle:original','Original']]);break;
 case 'green':body=o?toolBtns([['greentoggle','Green screen '+(o.chroma?.on?'ON':'OFF'),o.chroma?.on]])
   +'<div class="row"><label>Key colour</label><input type="color" data-v8="chromacolor" value="'+(o.chroma?.color||'#00b140')+'"></div>'
   +'<div class="control"><div class="row"><label>Tolerance</label><output>'+(o.chroma?.tol??40)+'</output></div><input type="range" data-v8="chromatol" min="5" max="90" value="'+(o.chroma?.tol??40)+'"></div>'
   +note('Applies to object: '+clean(o.name)+'. Upload a green-screen photo via Overlay, select it, then key it out.')
   :note('Add an overlay object first (Overlay tool), then green-screen it.')+toolBtns([['gotooverlay','Open Overlay']]);break;
 case 'cutsilence':body=toolBtns([['cutsilences','Trim silent start/end']])+note('Analyses the current song and trims silence at both ends.');break;
 case 'fx':body=toolBtns([['none','None'],['fade','Fade'],['slide','Slide'],['zoom','Zoom'],['rise','Rise']].map(([v,l])=>['transition:'+v,l,state.transition===v]))+note('Transition at each scene start. Export included.');break;
 case 'vfx':{const v=currentVfx();
  body='<strong class="heading">Add VFX clip at playhead</strong>'+toolBtns(Object.entries(VFX_TYPES).map(([k,l])=>['addvfx:'+k,'✦ '+l]))
  +(v?'<strong class="heading">Selected: '+clean(VFX_TYPES[v.type]||v.type)+' · '+tc(v.a,true)+' – '+tc(v.b,true)+'</strong>'
   +toolBtns(Object.entries(VFX_TYPES).map(([k,l])=>['vfxType:'+k,l,v.type===k]))
   +'<div class="control"><div class="row"><label>Start</label><output>'+v.a.toFixed(1)+'s</output></div><input type="range" data-v8="vfxa" min="0" max="'+Math.max(.1,duration()-.2)+'" step="0.1" value="'+v.a+'"></div>'
   +'<div class="control"><div class="row"><label>End</label><output>'+v.b.toFixed(1)+'s</output></div><input type="range" data-v8="vfxb" min="0.2" max="'+duration()+'" step="0.1" value="'+v.b+'"></div>'
   +toolBtns([['dupvfx','Duplicate clip'],['delvfx','Delete VFX clip']])
   :note('No VFX clip yet — add one above.'))
  +note('Purple VFX clips play only in their time range. Preview + MP4 export included.');break}
 case 'keyframe':body=keyframePanel();break;
 default:body=note('Tool ready.');
 }
 sh.innerHTML='<div class="toolSheetHead"><strong>'+label+'</strong><div class="spacer"></div><button class="mini" data-act="v8" data-id="closetool" aria-label="Close">'+I('close')+'</button></div><div class="toolSheetBody">'+body+'</div>';
 sh.hidden=false;$$('#toolSheet input[type=range]').forEach(styleRange);
}
function v8Action(id){
 const [cmd,arg]=String(id).split(':');const c=currentClip()||at().c,o=currentObject(),t=currentTitle();
 const again=()=>{renderToolSheet();draw()};
 switch(cmd){
 case 'closetool':activeTool='';closeToolSheet();renderEditsBar();break;
 case 'mainbar':barMode='main';activeTool='';closeToolSheet();renderEditsBar();break;
 case 'addvfx':{const start=clamp(pos,0,Math.max(0,duration()-.5));
  commit(()=>{const v={id:uid(),type:arg,a:start,b:Math.min(duration(),start+SCENE*2)};state.vfxClips.push(v);vfxId=v.id;kind='vfx'});again();break}
 case 'vfxType':{const v=currentVfx();if(v)commit(()=>{v.type=arg;vfxId=v.id;kind='vfx'});again();break}
 case 'dupvfx':{const v=currentVfx();if(v)commit(()=>{const n={...v,id:uid()};state.vfxClips.push(n);vfxId=n.id;kind='vfx'});again();break}
 case 'delvfx':{const v=currentVfx();if(v)commit(()=>{state.vfxClips=state.vfxClips.filter(x=>x.id!==v.id);vfxId=state.vfxClips[0]?.id||''});again();break}
 case 'nudgeL':case 'nudgeR':case 'nudgeU':case 'nudgeD':{const tg=kfTarget();if(tg){const pt=kfPoint(tg);
  commit(()=>{if(cmd==='nudgeL')pt.x=(pt.x||0)-2;if(cmd==='nudgeR')pt.x=(pt.x||0)+2;
   if(cmd==='nudgeU')pt.y=(pt.y||0)-2;if(cmd==='nudgeD')pt.y=(pt.y||0)+2;tg.kf.preset='custom'});again()}break}
 case 'kfpreset':{const tg=kfTarget();if(tg)commit(()=>{tg.kf=makeKf(arg,arg==='riseup'?'out':'ease');pos=tg.a});again();break}
 case 'addkfmid':{const tg=kfTarget();if(tg)commit(()=>{const cur=kfAt(tg.kf,tg.a,tg.b,pos);
  tg.kf.mid={x:cur.x,y:cur.y,s:cur.s,r:cur.r,rx:cur.rx,ry:cur.ry,o:cur.o};tg.kf.preset='custom'});again();break}
 case 'delkfmid':{const tg=kfTarget();if(tg)commit(()=>{tg.kf.mid=null;tg.kf.preset='custom'});again();break}
 case 'kftargetObj':kind='object';if(!objectId&&state.objects?.length)objectId=state.objects[0].id;again();break;
 case 'kftargetText':kind='text';if(currentTitle())titleId=currentTitle().id;again();break;
 case 'dosplit':splitClip();again();break;
 case 'doduplicate':duplicate();again();break;
 case 'delscene':delClip(at().c);again();break;
 case 'deltext':if(t)removeTitle(t.id);again();break;
 case 'delobj':if(o)initAction('delObject',o.id);again();break;
 case 'speed':if(c)commit(()=>{c.speed=+arg;selected=c.id});again();break;
 case 'fx':commit(()=>state.fx[arg]=!state.fx[arg]);again();break;
 case 'adjreset':if(c)commit(()=>c.adj={b:100,c:100,s:100});again();break;
 case 'block':if(t)commit(()=>{t.style=arg;if(arg==='MyStyle')applyCharacterRise(t);pos=t.a});again();break;
 case 'addtext2':addTitle();break;
 case 'voicetoggle':commit(()=>state.voiceEnhance=!state.voiceEnhance);rebuildAudioFx();again();break;
 case 'fit':if(c)commit(()=>c.fit=arg);again();break;
 case 'ratio':commit(()=>state.ratio=arg);again();break;
 case 'mirrortoggle':if(c)commit(()=>c.mirror=!c.mirror);again();break;
 case 'mirrorobj':if(o)commit(()=>o.mirror=!o.mirror);again();break;
 case 'transformreset':if(c)commit(()=>{c.tx=0;c.ty=0;c.zoom=100;c.mirror=false});again();break;
 case 'mask':if(c)commit(()=>c.mask=arg);again();break;
 case 'replaceupload':chooseFiles('replace');break;
 case 'copyclip':if(c){copiedClip=copy(c);toast('Scene copied')}again();break;
 case 'pasteclip':if(copiedClip)commit(()=>{const n=copy(copiedClip);n.id=uid();const i=state.clips.indexOf(at().c);state.clips.splice(i+1,0,n);selected=n.id;kind='clip';pos=startOf(n.id)});else toast('Copy a scene first');again();break;
 case 'extractaudio':extractAudio();break;
 case 'audiofx':commit(()=>state.audioFx=arg);rebuildAudioFx();again();break;
 case 'freezetoggle':if(c)commit(()=>c.freeze=!c.freeze);again();break;
 case 'reversetoggle':if(c)commit(()=>c.reverse=!c.reverse);again();break;
 case 'reverseorder':commit(()=>state.clips.reverse());again();break;
 case 'restyle':{const presets={romantic:['Sunset',{b:104,c:102,s:118}],cinema:['Cinema',{b:98,c:112,s:92}],golden:['Sunset',{b:106,c:104,s:122}],cool:['Frost',{b:102,c:104,s:96}],mono:['Mono',{b:100,c:116,s:100}],original:['Original',{b:100,c:100,s:100}]};
  const pr=presets[arg];if(pr)commit(()=>{state.look=pr[0];state.intensity=100;if(c)c.adj={...pr[1]}});again();break}
 case 'greentoggle':if(o)commit(()=>{o.chroma=o.chroma||{color:'#00b140',tol:40};o.chroma.on=!o.chroma.on});again();break;
 case 'gotooverlay':openTool('overlay');break;
 case 'cutsilences':cutSilences();break;
 case 'transition':commit(()=>state.transition=arg);again();break;
 }
}
document.addEventListener('input',e=>{
 const x=e.target;if(!x.dataset?.v8&&!x.dataset?.kfp)return;const o=currentObject(),c=currentClip()||at().c;
 if(x.dataset.v8==='objopacity'&&o){o.opacity=+x.value;x.parentElement.querySelector('output').textContent=x.value+'%';styleRange(x);draw();saveSoon()}
 if(x.dataset.v8==='chromacolor'&&o){o.chroma=o.chroma||{tol:40};o.chroma.color=x.value;o.chroma.on=true;chromaCache.clear();draw();saveSoon()}
 if(x.dataset.v8==='chromatol'&&o){o.chroma=o.chroma||{color:'#00b140'};o.chroma.tol=+x.value;o.chroma.on=true;x.parentElement.querySelector('output').textContent=x.value;styleRange(x);chromaCache.clear();draw();saveSoon()}
 if(x.dataset.kfp){const tg=kfTarget();if(!tg)return;if(changing!==x){trackUndo();changing=x}
  const pt=kfPoint(tg);pt[x.dataset.kfp]=+x.value;tg.kf.preset='custom';
  styleRange(x);const out=x.closest('.rulerRow')?.querySelector('output');if(out)out.textContent=x.value+(x.dataset.unit||'');
  draw();saveSoon();return}
 if(x.dataset.v8==='vfxa'||x.dataset.v8==='vfxb'){const v=currentVfx();if(!v)return;
  if(changing!==x){trackUndo();changing=x}
  if(x.dataset.v8==='vfxa')v.a=clamp(+x.value,0,v.b-.2);else v.b=clamp(+x.value,v.a+.2,duration());
  vfxId=v.id;kind='vfx';styleRange(x);
  const out=x.parentElement.querySelector('output');if(out)out.textContent=(+x.value).toFixed(1)+'s';
  vfxLane();draw();saveSoon();return}
 if(x.dataset.v8==='slip'&&c){const v=+x.value,delta=v-lastSlip;lastSlip=v;x.parentElement.querySelector('output').textContent=v.toFixed(1)+'s';styleRange(x);
  const a=assets.get(c.src),maxA=a&&a.type!=='image'?Math.max(0,a.duration-(c.b-c.a)):Infinity;
  const shift=clamp(delta,-c.a,Math.max(0,maxA-c.a));if(c.src==='demo'){c.slip=(c.slip||0)+delta}else{c.a+=shift;c.b+=shift}
  draw();saveSoon()}
});
function toolSearch(){
 showDialog('Search tools','<label class="search">'+I('search')+'<input id="toolQ" type="search" placeholder="Search tools — split, mask, speed…" autocomplete="off"></label><div id="toolResults" class="songlist"></div>');
 const render=q=>{dom('toolResults').innerHTML=V8_TOOLS.filter(x=>x[1].toLowerCase().includes(q.toLowerCase())).map(x=>'<div class="song">'+I(x[2])+'<button class="info" data-toolpick="'+x[0]+'"><strong>'+x[1]+'</strong></button></div>').join('')||'<p class="note">No tool found.</p>';
  $$('#toolResults [data-toolpick]').forEach(b=>b.onclick=()=>{modal.close();openTool(b.dataset.toolpick)})};
 render('');dom('toolQ').oninput=e=>render(e.target.value);dom('toolQ').focus();
}
async function handleReplaceFiles(list){
 if(!list.length||importing)return;importing=true;
 try{const item=await inspectFile(list[0]);if(item.type==='song'){toast('Choose an image or video to replace the scene.');return}
  registerFile(item);if(db)try{await done(op('files','readwrite').put(item))}catch(e){storageIssue()}
  const c=at().c;if(!c)return;const keepDur=clipDur(c)*(c.speed||1);
  commit(()=>{c.src=item.id;c.a=0;c.b=item.type==='image'?keepDur:Math.min(item.duration,keepDur);selected=c.id;kind='clip';pos=startOf(c.id)});
  thumb(assets.get(item.id));makeStrip(assets.get(item.id));toast('Scene replaced. Timing kept.');renderToolSheet();
 }catch(e){toast('Could not read that file.')}finally{importing=false}
}
/* audio fx chain */
let fxNodes=[];
function rebuildAudioFx(){
 if(!audioCtx||!musicGain)return;
 try{musicGain.disconnect()}catch(e){}
 fxNodes.forEach(n=>{try{n.disconnect()}catch(e){}});fxNodes=[];
 let node=musicGain;const chain=n=>{node.connect(n);fxNodes.push(n);node=n;return n};
 if(state.voiceEnhance){
  const hp=audioCtx.createBiquadFilter();hp.type='highpass';hp.frequency.value=80;chain(hp);
  const pk=audioCtx.createBiquadFilter();pk.type='peaking';pk.frequency.value=3200;pk.gain.value=5;chain(pk);
  const comp=audioCtx.createDynamicsCompressor();comp.threshold.value=-20;comp.ratio.value=5;chain(comp);
 }
 const fx=state.audioFx||'none';
 if(fx==='echo'||fx==='hall'){
  const dry=audioCtx.createGain();dry.gain.value=.85;node.connect(dry);dry.connect(outputNode);fxNodes.push(dry);
  const delay=audioCtx.createDelay(1);delay.delayTime.value=fx==='echo'?.28:.13;
  const fb=audioCtx.createGain();fb.gain.value=fx==='echo'?.34:.52;
  const wet=audioCtx.createGain();wet.gain.value=fx==='echo'?.3:.34;
  const lp=audioCtx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=fx==='echo'?5200:3400;
  node.connect(delay);delay.connect(lp);lp.connect(fb);fb.connect(delay);lp.connect(wet);wet.connect(outputNode);
  fxNodes.push(delay,fb,wet,lp);return;
 }
 if(fx==='bass'){const f=audioCtx.createBiquadFilter();f.type='lowshelf';f.frequency.value=160;f.gain.value=9;chain(f)}
 else if(fx==='bright'){const f=audioCtx.createBiquadFilter();f.type='highshelf';f.frequency.value=5200;f.gain.value=7;chain(f)}
 else if(fx==='phone'){const f=audioCtx.createBiquadFilter();f.type='bandpass';f.frequency.value=1250;f.Q.value=.75;chain(f)}
 node.connect(outputNode);
}
async function extractAudio(){
 if(!state.music){toast('Choose a song first.');return}
 try{toast('Extracting audio…');const buf=await decode(state.music);const len=Math.max(.1,musicLength()),sr=buf.sampleRate;
  const frames=Math.floor(len*sr),out=new Int16Array(frames*2);
  const L=buf.getChannelData(0),R=buf.numberOfChannels>1?buf.getChannelData(1):L;
  for(let i=0;i<frames;i++){const t=i/sr;let fade=1;
   if(state.fadeIn>0)fade=Math.min(fade,t/state.fadeIn);
   if(state.fadeOut>0)fade=Math.min(fade,(len-t)/state.fadeOut);
   const idx=Math.floor(((state.offset+t)%buf.duration)*sr),g=state.level/100*clamp(fade,0,1);
   out[i*2]=clamp(L[idx]*g,-1,1)*32767;out[i*2+1]=clamp(R[idx]*g,-1,1)*32767}
  const wav=new ArrayBuffer(44+out.length*2),v=new DataView(wav);
  const wstr=(off,str)=>{for(let i=0;i<str.length;i++)v.setUint8(off+i,str.charCodeAt(i))};
  wstr(0,'RIFF');v.setUint32(4,36+out.length*2,true);wstr(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);
  v.setUint32(24,sr,true);v.setUint32(28,sr*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);wstr(36,'data');v.setUint32(40,out.length*2,true);
  new Int16Array(wav,44).set(out);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));
  a.download=(getSong(state.music)?.name||'song').replace(/[\\/:*?"<>|]/g,'_')+'.wav';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast('Audio extracted (WAV).');
 }catch(e){toast('Could not extract this audio.')}
}
async function cutSilences(){
 if(!state.music){toast('Choose a song first.');return}
 try{toast('Checking silence…');const buf=await decode(state.music),data=buf.getChannelData(0),sr=buf.sampleRate,win=Math.floor(sr*.01);
  let peak=0;for(let i=0;i<data.length;i+=win)peak=Math.max(peak,Math.abs(data[i]));
  const th=Math.max(.015,peak*.04);let first=0,last=data.length;
  outer1:for(let i=0;i<data.length;i+=win){for(let j=i;j<Math.min(i+win,data.length);j+=8)if(Math.abs(data[j])>th){first=i;break outer1}}
  outer2:for(let i=data.length-win;i>0;i-=win){for(let j=i;j<Math.min(i+win,data.length);j+=8)if(Math.abs(data[j])>th){last=i+win;break outer2}}
  const start=first/sr,end=last/sr;
  if(end-start<.3){toast('No clear audio found to trim.');return}
  commit(()=>{state.offset=start;state.songEnd=end;state.delay=0});
  toast('Silence trimmed: '+start.toFixed(1)+'s start, '+(buf.duration-end).toFixed(1)+'s end removed.');
  renderToolSheet();
 }catch(e){toast('Could not analyse this audio.')}
}
/* canvas helpers */
const chromaCache=new Map();
function chromaCanvas(o,img){
 const key=o.id+'|'+o.chroma.color+'|'+o.chroma.tol+'|'+(img.naturalWidth||img.videoWidth);
 if(chromaCache.has(key))return chromaCache.get(key);
 const iw=img.naturalWidth||img.videoWidth,ih=img.naturalHeight||img.videoHeight;
 const scale=Math.min(1,540/iw),cv=document.createElement('canvas');
 cv.width=Math.max(1,Math.round(iw*scale));cv.height=Math.max(1,Math.round(ih*scale));
 const g=cv.getContext('2d');g.drawImage(img,0,0,cv.width,cv.height);
 try{const d=g.getImageData(0,0,cv.width,cv.height),px=d.data;
  const hex=o.chroma.color,kr=parseInt(hex.slice(1,3),16),kg=parseInt(hex.slice(3,5),16),kb=parseInt(hex.slice(5,7),16);
  const tol=(o.chroma.tol||40)*2.6;
  for(let i=0;i<px.length;i+=4){const dist=Math.hypot(px[i]-kr,px[i+1]-kg,px[i+2]-kb);
   if(dist<tol)px[i+3]=0;else if(dist<tol*1.6)px[i+3]=Math.round(px[i+3]*(dist-tol)/(tol*.6))}
  g.putImageData(d,0,0);
 }catch(e){}
 if(chromaCache.size>12)chromaCache.clear();
 chromaCache.set(key,cv);return cv;
}
function maskPath(shape,w,h){
 ctx.beginPath();
 if(shape==='circle')ctx.ellipse(w/2,h/2,w*.46,h*.34,0,0,Math.PI*2);
 else if(shape==='rounded')ctx.roundRect(w*.05,h*.14,w*.9,h*.72,Math.min(w,h)*.09);
 else if(shape==='diamond'){ctx.moveTo(w/2,h*.06);ctx.lineTo(w*.95,h/2);ctx.lineTo(w/2,h*.94);ctx.lineTo(w*.05,h/2);ctx.closePath()}
 else if(shape==='heart'){const cx=w/2,cy=h*.42,s=Math.min(w,h)*.42;
  ctx.moveTo(cx,cy+s*.85);ctx.bezierCurveTo(cx-s*1.25,cy+s*.1,cx-s*.95,cy-s*.95,cx,cy-s*.35);
  ctx.bezierCurveTo(cx+s*.95,cy-s*.95,cx+s*1.25,cy+s*.1,cx,cy+s*.85);ctx.closePath()}
 ctx.clip();
}
function drawVfxClip(type,t,w,h){
 if(type==='float'){for(let i=0;i<12;i++){const x=((i*173.3+Math.sin(t*1.1+i)*26)%(w+40))-20,
   y=h-(((i*211.7+t*(34+i%4*9))%(h+70))-35),r=6+(i%4)*4;
   ctx.fillStyle='hsla('+(330+i*8)+',90%,80%,.75)';ctx.beginPath();
   ctx.moveTo(x,y+r*.9);ctx.bezierCurveTo(x-r*1.3,y-r*.2,x-r*.7,y-r*1.2,x,y-r*.35);
   ctx.bezierCurveTo(x+r*.7,y-r*1.2,x+r*1.3,y-r*.2,x,y+r*.9);ctx.fill()}}
 else if(type==='butterfly'){for(let i=0;i<5;i++){
   const x=w*(.18+.16*i)+Math.sin(t*1.3+i*1.9)*w*.05,
   y=h*(.34+.09*(i%3))+Math.cos(t*1.7+i*2.3)*h*.035,
   flap=.35+.65*Math.abs(Math.sin(t*9+i*1.4)),s=Math.min(w,h)*.045;
   ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(t*1.3+i)*.35);
   ctx.fillStyle='hsla('+(275+i*22)+',85%,72%,.9)';
   for(const dir of [-1,1]){ctx.beginPath();ctx.ellipse(dir*s*.85*flap,-s*.35,s*.95*flap,s*.55,dir*-.6,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(dir*s*.7*flap,s*.45,s*.7*flap,s*.42,dir*.6,0,Math.PI*2);ctx.fill()}
   ctx.fillStyle='#2a1030';ctx.beginPath();ctx.ellipse(0,0,s*.16,s*.85,0,0,Math.PI*2);ctx.fill();ctx.restore()}}
 else if(type==='sparkle'){for(let i=0;i<26;i++){const x=(i*167.9+t*14)%w,y=(i*211.3)%h,
   tw=.3+.7*Math.abs(Math.sin(t*2.6+i*1.7)),r=(3+(i%3)*2.4)*tw;
   ctx.fillStyle='rgba(255,236,170,'+(.85*tw)+')';ctx.beginPath();
   ctx.moveTo(x,y-r*2);ctx.lineTo(x+r*.55,y-r*.55);ctx.lineTo(x+r*2,y);ctx.lineTo(x+r*.55,y+r*.55);
   ctx.lineTo(x,y+r*2);ctx.lineTo(x-r*.55,y+r*.55);ctx.lineTo(x-r*2,y);ctx.lineTo(x-r*.55,y-r*.55);ctx.closePath();ctx.fill()}}
 else if(type==='petals'){for(let i=0;i<30;i++){const x=((i*131.7+Math.sin(t*.9+i)*30)%(w+40))-20,
   y=((i*173.3+t*(38+i%5*9))%(h+60))-30,r=5+(i%4)*3.4;
   ctx.fillStyle='hsla(338,88%,74%,.7)';ctx.beginPath();ctx.ellipse(x,y,r*1.5,r,t*.8+i,0,Math.PI*2);ctx.fill()}}
 else if(type==='bokeh'){for(let i=0;i<20;i++){const x=((i*197.3+t*(9+i%4*4))%(w+90))-45,
   y=((i*149.7+t*(6+i%3*3))%(h+90))-45,r=12+(i%5)*10;
   ctx.fillStyle='hsla('+(320+i*9)+',88%,78%,.16)';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}}
}
function drawEffects(t,w,h,now=pos){
 const fx=state.fx||{};ctx.save();if(state.layout==='band'){ctx.beginPath();ctx.rect(0,h*.26,w,h*.48);ctx.clip()}
 for(const v of state.vfxClips||[])if(now>=v.a&&now<v.b)drawVfxClip(v.type,t,w,h);
 if(fx.bokeh)for(let i=0;i<14;i++){const x=((i*197.3+t*(6+i%4*3))%(w+90))-45,y=((i*149.7+t*(4+i%3*2))%(h+90))-45,r=10+(i%5)*8;
  ctx.fillStyle='hsla('+(320+i*9)+',85%,78%,.10)';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
 if(fx.petals)for(let i=0;i<18;i++){const x=((i*131.7+Math.sin(t*.8+i)*22)%(w+40))-20,y=((i*173.3+t*(26+i%5*7))%(h+60))-30,r=5+(i%4)*3;
  ctx.fillStyle='hsla(338,85%,76%,.55)';ctx.beginPath();ctx.ellipse(x,y,r*1.5,r,t*.7+i,0,Math.PI*2);ctx.fill()}
 if(fx.sparkle)for(let i=0;i<16;i++){const x=(i*167.9)%w,y=(i*211.3)%h,tw=.35+.65*Math.abs(Math.sin(t*2.2+i*1.7)),r=(3+(i%3)*2)*tw;
  ctx.fillStyle='rgba(255,236,170,'+(.75*tw)+')';ctx.beginPath();
  ctx.moveTo(x,y-r*2);ctx.lineTo(x+r*.55,y-r*.55);ctx.lineTo(x+r*2,y);ctx.lineTo(x+r*.55,y+r*.55);ctx.lineTo(x,y+r*2);ctx.lineTo(x-r*.55,y+r*.55);ctx.lineTo(x-r*2,y);ctx.lineTo(x-r*.55,y-r*.55);ctx.closePath();ctx.fill()}
 ctx.restore();
}

/* ===== v9 keyframe panel ===== */
function applyCharacterRise(t){
 const inScene=(state.objects||[]).filter(o=>o.b>t.a&&o.a<t.b);
 const chars=inScene.filter(o=>o.sticker==='boy'||o.sticker==='girl');
 for(const o of (chars.length?chars:inScene))o.kf=makeKf('riseup','out')}
function kfTarget(){
 if(kind==='text'&&currentTitle())return currentTitle();
 const o=currentObject();if(o)return o;
 return currentTitle()||null}
function kfPoint(tg){
 if(!tg.kf)tg.kf=makeKf('float');ensureKfPoints(tg.kf);
 const span=Math.max(.01,tg.b-tg.a),f=clamp((pos-tg.a)/span,0,1);
 if(f<.25)return tg.kf.from;
 if(f>.75)return tg.kf.end;
 if(!tg.kf.mid){const cur=kfAt(tg.kf,tg.a,tg.b,pos);
  tg.kf.mid={x:cur.x,y:cur.y,s:cur.s,r:cur.r,rx:cur.rx,ry:cur.ry,o:cur.o}}
 return tg.kf.mid}
function kfPointName(tg){const span=Math.max(.01,tg.b-tg.a),f=clamp((pos-tg.a)/span,0,1);
 return f<.25?'Start':f>.75?'End':'Mid'}
function rulerRow(label,prop,val,min,max,unit){
 return '<div class="rulerRow"><span>'+label+'</span><input type="range" class="rulerSlider" data-kfp="'+prop+'" data-unit="'+unit+'" aria-label="'+label+'" min="'+min+'" max="'+max+'" step="1" value="'+Math.round(val||0)+'"><output>'+Math.round(val||0)+unit+'</output></div>'}
function keyframePanel(){
 const tg=kfTarget();
 if(!tg)return '<p class="note">Add a cutout object (Overlay) or text first, then keyframe it here.</p>';
 const isText=state.titles.includes(tg),pt=kfPoint(tg),name=isText?(tg.text||'Text'):tg.name;
 return '<div class="kfHead"><span class="kfChip"><i class="kfDiamond inline"></i>Position</span>'
  +'<span class="small">'+clean(name)+' · '+kfPointName(tg)+' keyframe @ '+tc(pos,true)+'</span></div>'
  +toolBtns([['kftargetObj','Object',!isText],['kftargetText','Text',isText]])
  +'<div class="nudgeRow"><button class="nudge" data-act="v8" data-id="nudgeL" aria-label="Move left">←</button>'
  +'<button class="nudge" data-act="v8" data-id="nudgeU" aria-label="Move up">↑</button>'
  +'<button class="nudge" data-act="v8" data-id="nudgeD" aria-label="Move down">↓</button>'
  +'<button class="nudge" data-act="v8" data-id="nudgeR" aria-label="Move right">→</button></div>'
  +rulerRow('X Rotation','rx',pt.rx,-90,90,'°')
  +rulerRow('Y Rotation','ry',pt.ry,-90,90,'°')
  +rulerRow('Z Rotation','r',pt.r,-90,90,'°')
  +rulerRow('Scale','s',pt.s,20,200,'%')
  +rulerRow('Opacity','o',pt.o,0,100,'%')
  +toolBtns([['kfpreset:riseup','★ My Style Rise (down → up)'],['kfpreset:float','Float'],['kfpreset:slide','Slide In'],['kfpreset:zoom','Zoom']])
  +toolBtns([['addkfmid','◆ Add keyframe at playhead'],['delkfmid','Remove mid keyframe']])
  +'<p class="note">Move the playhead to Start / Mid / End of the clip, then set values — diamonds on the track show keyframes. X/Y rotation is a 2.5D tilt in preview + export.</p>'}
window.TLS={
 ready:()=>hasLoaded,
 getState:()=>copy(state),
 getLiked:()=>[...liked],
 getSongs:()=>songs.map(s=>({id:s.id,name:s.name,genre:s.genre,licence:s.licence||'',duration:s.duration})),
 duration:()=>duration(),
 initial:()=>initial(),
 snapshot(){try{draw();const c=document.createElement('canvas');c.width=270;c.height=480;c.getContext('2d').drawImage(canvas,0,0,270,480);return c.toDataURL('image/jpeg',.72)}catch(e){return ''}},
 loadState(s,likedArr){stop();endListen();state=copy(s);ensureV6();if(Array.isArray(likedArr))liked=new Set(likedArr);pos=0;past=[];future=[];selected=state.clips[0]?.id;kind=state.music?'song':'clip';tab='Music';constrain();refresh();saveSoon()},
 toast};
init().catch(()=>toast('Could not start. Refresh to try again.'));

