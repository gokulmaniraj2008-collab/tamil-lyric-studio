'use strict';
/* Studio v13 auto lyric timing — free, in-browser, no server/credits.
   Paste lyric lines + uploaded song -> each line gets start/end.
   Method 1 (default, offline): WebAudio decode -> frame energy/onset
   segmentation. Sung phrases are separated by breath/silence gaps;
   line boundaries snap to the lowest-energy point near the position
   expected from line lengths. Good phrase timing, NOT word-perfect.
   Method 2 (optional, online): Whisper tiny via CDN lazy-load; any
   failure falls back to Method 1. Honest labels in UI. */
(function(global){
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function parseLines(text){return String(text||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)}
/* Frame RMS energy, mono mix. hop seconds per frame. */
function frameEnergy(channels,sampleRate,hop=0.02){
 const n=channels[0].length,step=Math.max(1,Math.round(sampleRate*hop));
 const frames=Math.floor(n/step),out=new Float32Array(frames);
 for(let i=0;i<frames;i++){let sum=0;const base=i*step;
  for(const ch of channels)for(let j=0;j<step;j+=4){const v=ch[base+j]||0;sum+=v*v}
  out[i]=Math.sqrt(sum/Math.max(1,(step/4)*channels.length))}
 return {energy:out,hop:step/sampleRate,duration:n/sampleRate};
}
function smooth(a,r=3){const out=new Float32Array(a.length);
 for(let i=0;i<a.length;i++){let s=0,c=0;for(let j=-r;j<=r;j++){const k=i+j;if(k>=0&&k<a.length){s+=a[k];c++}}out[i]=s/c}return out}
function percentile(sorted,p){return sorted.length?sorted[clamp(Math.floor(p*sorted.length),0,sorted.length-1)]:0}
/* Align N lines to audio. channels: array of Float32Array. */
function alignEnergy(channels,sampleRate,lines,opts={}){
 const {energy,hop,duration}=frameEnergy(channels,sampleRate,opts.hop||0.02);
 const sm=smooth(energy,3);
 const sorted=[...sm].sort((a,b)=>a-b);
 const floor=percentile(sorted,.25),peak=percentile(sorted,.97)||1;
 const thresh=floor+(peak-floor)*0.16;
 /* sung region: first/last frame above threshold sustained */
 let first=0,last=sm.length-1;
 while(first<sm.length&&sm[first]<thresh)first++;
 while(last>first&&sm[last]<thresh)last--;
 const startT=Math.max(0,first*hop-0.08),endT=Math.min(duration,(last+1)*hop+0.15);
 const N=lines.length;if(!N)return {lines:[],duration,method:'energy'};
 /* expected boundary by cumulative line weight (chars, min 6) */
 const weights=lines.map(l=>Math.max(6,l.replace(/\s/g,'').length));
 const totalW=weights.reduce((a,b)=>a+b,0);
 const bounds=[startT];let cum=0;
 for(let i=0;i<N-1;i++){
  cum+=weights[i];
  const expected=startT+(endT-startT)*cum/totalW;
  const span=(endT-startT)*weights[i]/totalW;
  const lo=Math.max(bounds[i]+0.7,expected-span*0.45),hi=Math.min(endT-0.7*(N-1-i),expected+span*0.45);
  /* snap to lowest energy in window; bonus for silence gap length */
  let best=expected,bestScore=Infinity;
  const f0=Math.max(0,Math.floor(lo/hop)),f1=Math.min(sm.length-1,Math.ceil(hi/hop));
  for(let f=f0;f<=f1;f++){
   let gap=0;for(let g=f;g<Math.min(sm.length,f+25)&&sm[g]<thresh;g++)gap++;
   const score=sm[f]/peak-gap*0.012+Math.abs(f*hop-expected)*0.02;
   if(score<bestScore){bestScore=score;best=f*hop}
  }
  bounds.push(clamp(best,bounds[i]+0.5,endT-0.5*(N-1-i)));
 }
 bounds.push(endT);
 const out=lines.map((text,i)=>({text,a:+bounds[i].toFixed(2),b:+bounds[i+1].toFixed(2)}));
 return {lines:out,duration,start:startT,end:endT,method:'energy',
  note:'Phrase timing from sung gaps — check with play, nudge ±0.1s if needed.'};
}
/* Optional Whisper tiny (online CDN, ~40MB first load). Guarded:
   throws on any failure so caller falls back to energy align. */
async function alignWhisper(audioBuffer,lines,onProgress){
 if(!navigator.onLine)throw Error('offline');
 onProgress&&onProgress('Whisper loading (online, first time large)…');
 const mod=await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2');
 const pipe=await mod.pipeline('automatic-speech-recognition','Xenova/whisper-tiny',{quantized:true});
 const sr=audioBuffer.sampleRate,ch=audioBuffer.getChannelData(0);
 const ratio=sr/16000,len=Math.floor(ch.length/ratio),mono=new Float32Array(len);
 for(let i=0;i<len;i++)mono[i]=ch[Math.floor(i*ratio)];
 onProgress&&onProgress('Whisper listening…');
 const res=await pipe(mono,{return_timestamps:true,language:'tamil',task:'transcribe',chunk_length_s:30});
 const chunks=(res.chunks||[]).filter(c=>c.timestamp&&c.timestamp[0]!=null);
 if(chunks.length<2)throw Error('no timestamps');
 /* map pasted lines onto whisper chunk times by word proportion */
 const words=chunks.map(c=>({a:c.timestamp[0],b:c.timestamp[1]??c.timestamp[0]+1,
  w:Math.max(1,String(c.text||'').trim().split(/\s+/).length)}));
 const totalW=words.reduce((a,c)=>a+c.w,0);
 const lw=lines.map(l=>Math.max(1,l.split(/\s+/).length)),lt=lw.reduce((a,b)=>a+b,0);
 let cum=0;const bounds=[words[0].a];
 for(let i=0;i<lines.length-1;i++){cum+=lw[i];const target=totalW*cum/lt;let acc=0,t=words.at(-1).b;
  for(const c of words){acc+=c.w;if(acc>=target){t=c.b;break}}bounds.push(t)}
 bounds.push(words.at(-1).b);
 for(let i=1;i<bounds.length;i++)bounds[i]=Math.max(bounds[i],bounds[i-1]+0.5);
 return {lines:lines.map((text,i)=>({text,a:+bounds[i].toFixed(2),b:+bounds[i+1].toFixed(2)})),
  duration:audioBuffer.duration,method:'whisper',
  note:'Whisper word timing mapped to your lines — still check with play.'};
}
const api={parseLines,frameEnergy,alignEnergy,alignWhisper};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
global.TLSAutoSync=api;
})(typeof window!=='undefined'?window:globalThis);
