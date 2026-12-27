'use strict';
// Read sample boundaries and display timing for local, non-fragmented AVC MP4 clips.
// The media itself is decoded only by the browser. Other layouts use real-time recording.
async function indexedSource(asset,ac,withSound) {
 const input=await asset.file.arrayBuffer(), view=new DataView(input);
 const invalid=()=>{throw Error('Use the browser player for this clip')};
 const get=(pos)=>view.getUint32(pos);
 const str=(pos)=>String.fromCharCode(...new Uint8Array(input,pos,4));
 const slice=(pos,len)=>new Uint8Array(input,pos,len);
 function children(start,end){
  const out=[];
  for(let p=start;p+8<=end;){
   let length=get(p)||end-p,n=8;
   if(length===1){if(get(p+8)!==0)invalid();length=get(p+12);n=16}
   if(length<n||p+length>end||out.length>8192)invalid();
   const box={name:str(p+4),start:p+n,end:p+length};out.push(box);p+=length
  }
  return out
 }
 const all=b=>children(b.start,b.end),find=(b,name)=>all(b).find(x=>x.name===name);
 const need=(b,name)=>find(b,name)||invalid();
 const root={start:0,end:input.byteLength},moov=need(root,'moov');
 if(find(moov,'mvex')||find(root,'moof'))invalid();
 const tracks=all(moov).filter(b=>b.name==='trak');
 const kind=b=>str(need(need(b,'mdia'),'hdlr').start+8);
 const trak=tracks.find(t=>kind(t)==='vide')||invalid();
 const mdia=need(trak,'mdia'),mdhd=need(mdia,'mdhd'),tkhd=need(trak,'tkhd');
 const edts=find(trak,'edts');
 if(edts){const edit=find(edts,'elst');if(edit&&(get(edit.start+4)!==1||view.getUint8(edit.start)!==0||view.getInt32(edit.start+12)<0))invalid()}
 const timescale=get(mdhd.start+(view.getUint8(mdhd.start)?20:12));
 const mat=tkhd.start+(view.getUint8(tkhd.start)?52:40);
 const a=view.getInt32(mat)/65536,b=view.getInt32(mat+4)/65536,c=view.getInt32(mat+12)/65536,d=view.getInt32(mat+16)/65536;
 if(!timescale||!Number.isInteger(a)||!Number.isInteger(b)||a*a+b*b!==1||a!==d||b!==-c)invalid();
 const rotation=Math.atan2(b,a);
 const stbl=need(need(mdia,'minf'),'stbl'),stsd=need(stbl,'stsd');
 const entry=children(stsd.start+8,stsd.end)[0];
 if(!entry||!['avc1','avc3'].includes(entry.name)||get(stsd.start+4)!==1)invalid();
 const avcc=children(entry.start+78,entry.end).find(x=>x.name==='avcC')||invalid();
 const description=slice(avcc.start,avcc.end-avcc.start);
 const codec='avc1.'+[...description.slice(1,4)].map(n=>n.toString(16).padStart(2,'0')).join('');
 const width=view.getUint16(entry.start+24),height=view.getUint16(entry.start+26);
 if(!width||!height||width*height>4096*2304)invalid();
 const sizesBox=need(stbl,'stsz'),count=get(sizesBox.start+8),constantSize=get(sizesBox.start+4);
 if(count<1||count>48000||(!constantSize&&sizesBox.start+12+4*count>sizesBox.end))invalid();
 function table(box,cols){
  const n=get(box.start+4);
  if(n>count||box.start+8+4*cols*n>box.end)invalid();
  return Array.from({length:n},(_,i)=>Array.from({length:cols},(_,j)=>get(box.start+8+4*(cols*i+j))))
 }
 const keysBox=find(stbl,'stss'),keys=keysBox?table(keysBox,1).flat():Array.from({length:count},(_,i)=>i+1);
 if(keys[0]!==1||keys.some((k,i)=>k>count||i>0&&k<=keys[i-1]))invalid();
 const chunks=table(need(stbl,'stco'),1).flat(),rules=table(need(stbl,'stsc'),3);
 let rule=0;
 const parts=[];
 for(let i=0;i<chunks.length;i++){
  let p=chunks[i];
  while(rule+1<rules.length&&rules[rule+1][0]<=i+1)rule++;
  if(!rules[rule]||rules[rule][0]>i+1||rules[rule][2]!==1)invalid();
  for(let j=0;j<rules[rule][1];j++){
   if(parts.length>=count)invalid();
   const n=constantSize||get(sizesBox.start+12+4*parts.length);
   if(!n||n>input.byteLength-p)invalid();
   parts.push(slice(p,n));p+=n
  }
 }
 if(parts.length!==count)invalid();
 let clock=0;
 const pts=[];
 for(const [n,delta] of table(need(stbl,'stts'),2)){
  if(n+pts.length>count||!delta)invalid();
  for(let i=0;i<n;i++){pts.push(clock);clock+=delta}
 }
 if(pts.length!==count||Math.abs(clock/timescale-asset.duration)>.15)invalid();
 const ctts=find(stbl,'ctts');
 if(ctts){
  let j=0;
  for(const [n,offset] of table(ctts,2)){
   if(n+j>count)invalid();
   const diff=view.getUint8(ctts.start)===1?offset|0:offset;
   for(let i=0;i<n;i++)pts[j++]+=diff
  }
  if(j!==count)invalid()
 }
 const order=pts.map((_,i)=>i).sort((i,j)=>pts[i]-pts[j]);
 const times=[],seconds=order.map((v,i)=>{times[v]=i;return (pts[v]-pts[order[0]])/timescale});
 if(times[0]!==0||Math.abs(seconds.at(-1)-asset.duration)>.3)invalid();
 function frameAt(t){
  let l=0,r=count;
  while(l+1<r){const m=(l+r)>>1;if(seconds[m]<=t+.00001)l=m;else r=m}
  return l
 }
 const cfg={codec,codedWidth:width,codedHeight:height,description};
 if(!(await VideoDecoder.isConfigSupported(cfg)).supported)invalid();
 const audio=withSound&&tracks.some(t=>kind(t)==='soun')?await ac.decodeAudioData(input.slice(0)):null;
 return {codec,width,height,description,times,keys,parts,frameAt,rotation,audio}
}
