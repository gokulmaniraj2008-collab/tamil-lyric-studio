'use strict';
// Build a fast-start MP4 from the original AVC samples or WebCodecs output.
// Generated lyric scenes and local movies are composed/indexed on demand.
const movieWriter=(()=>{
 const bytes=(...xs)=>Uint8Array.from(xs), ascii=s=>new TextEncoder().encode(s);
 function join(...parts){
  const buf=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let off=0;
  for(const p of parts){buf.set(p,off);off+=p.length}return buf
 }
 const u16=(...xs)=>bytes(...xs.flatMap(x=>[x>>8,x])),u32=(...xs)=>{
  const buf=new Uint8Array(xs.length*4),d=new DataView(buf.buffer);
  xs.forEach((x,i)=>d.setUint32(i*4,x));return buf
 };
 const box=(name,...parts)=>join(u32(8+parts.reduce((n,p)=>n+p.length,0)),ascii(name),...parts);
 const full=(name,flags,...parts)=>box(name,u32(flags),...parts);
 const zero=n=>new Uint8Array(n);
 const matrix=u32(65536,0,0,0,65536,0,0,0,1073741824);
 function audioEntry(t){
  const head=join(zero(6),u16(1),zero(8),u16(2,16,0,0),u32(48000*65536));
  if(t.codec==='opus')return box('Opus',head,box('dOps',bytes(0,2),u16(t.skip),u32(48000),u16(0),bytes(0)));
  const asc=t.description||bytes(0x11,0x90);
  const desc=(id,...parts)=>{const b=join(...parts);return join(bytes(id,b.length),b)};
  const decoder=desc(4,bytes(0x40,0x15,0,8,0),u32(256000,192000),desc(5,asc));
  return box('mp4a',head,full('esds',0,desc(3,u16(2),bytes(0),decoder,desc(6,bytes(2)))))
 }
 function videoEntry(t){
  const head=join(zero(6),u16(1),zero(16),u16(t.width,t.height),u32(0x480000,0x480000,0),u16(1),zero(32),u16(24,65535));
  if(t.codec.startsWith('avc'))return box('avc1',head,box('avcC',t.description));
  return box('vp09',head,full('vpcC',1<<24,bytes(0,40,0x82,1,1,1,0,0)))
 }
 function track(t,offset,ms){
  const audio=!!t.audio,id=audio?2:1,scale=audio?48000:30000;
  const tkhd=full('tkhd',7,u32(0,0,id,0,ms,0,0),u16(0,0,audio?256:0,0),matrix,u32((t.width||0)*65536,(t.height||0)*65536));
  const edit=box('edts',full('elst',0,u32(1,ms,t.skip||0),u16(1,0)));
  const mdhd=full('mdhd',0,u32(0,0,scale,t.sizes.length*t.step),u16(0x55c4,0));
  const hdlr=full('hdlr',0,u32(0),ascii(audio?'soun':'vide'),zero(12),ascii(audio?'Sound\0':'Video\0'));
  const mediaHead=audio?full('smhd',0,u32(0)):full('vmhd',1,u32(0,0));
  const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)));
  const count=t.sizes.length;
  const stbl=box('stbl',
   full('stsd',0,u32(1),audio?audioEntry(t):videoEntry(t)),
   full('stts',0,u32(1,count,t.step)),
   t.ctts?full('ctts',0,u32(count,...t.ctts.flatMap(n=>[1,n]))):zero(0),
   audio?zero(0):full('stss',0,u32(t.keys.length,...t.keys)),
   full('stsc',0,u32(1,1,count,1)),full('stsz',0,u32(0,count,...t.sizes)),full('stco',0,u32(1,offset)));
  return box('trak',tkhd,edit,box('mdia',mdhd,hdlr,box('minf',mediaHead,dinf,stbl)))
 }
 function mux(v,a,seconds){
  const ms=Math.round(seconds*1000);
  const ftyp=box('ftyp',ascii('isom'),u32(512),ascii('isomiso2mp41'+(v.codec.startsWith('avc')?'avc1':'vp09')));
  const mvhd=full('mvhd',0,u32(0,0,1000,ms,65536),u16(256,0),zero(8),matrix,zero(24),u32(3));
  const vid=new Blob(v.parts),sound=new Blob(a?.parts||[]);
  function header(off){return box('moov',mvhd,track(v,off,ms),a?track(a,off+vid.size,ms):zero(0))}
  const moov=header(ftyp.length+header(0).length+8);
  return new Blob([ftyp,moov,u32(8+vid.size+sound.size),ascii('mdat'),vid,sound],{type:'video/mp4'})
 }
 function copyChunk(t,ch,meta){
  if(meta.decoderConfig?.description)t.description=new Uint8Array(meta.decoderConfig.description);
  const part=zero(ch.byteLength);ch.copyTo(part);t.parts.push(part);t.sizes.push(part.length);
  if(!t.audio&&ch.type==='key')t.keys.push(t.sizes.length)
 }
 async function soundtrack(buf,options,seconds,alive){
  const music=!!buf&&options.length>0&&options.level>0;
  if(!music&&!options.clipsWithSound.length)return null;
  const ctx=new OfflineAudioContext(2,Math.ceil(seconds*48000),48000),src=ctx.createBufferSource(),gain=ctx.createGain();
  for(const clip of options.clipsWithSound){
   const sound=ctx.createBufferSource(),level=ctx.createGain();
   sound.buffer=clip.audio;sound.connect(level);level.gain.value=options.ambient*.01;level.connect(ctx.destination);
   sound.start(clip.start,clip.a,clip.b-clip.a)
  }
  if(music){
  const l=options.length,d=options.delay;
  src.buffer=buf;src.loop=options.repeat;src.connect(gain);gain.connect(ctx.destination);
  const envelope=new Float32Array(Math.max(2,Math.ceil(l*100)+1));
  for(let i=0;i<envelope.length;i++){
   const time=i*l/(envelope.length-1);
   envelope[i]=options.level*.01*Math.max(0,Math.min(1,options.fadeIn?time/options.fadeIn:1,options.fadeOut?(l-time)/options.fadeOut:1))
  }
  gain.gain.setValueCurveAtTime(envelope,d,l);src.start(d,options.offset,l);
  }
  const mix=await ctx.startRendering();
  for(const codec of ['mp4a.40.2','opus']){
   const isOpus=codec==='opus',step=isOpus?960:1024;
   const config={codec,sampleRate:48000,numberOfChannels:2,bitrate:192000};
   if(!await AudioEncoder.isConfigSupported(config).then(s=>s.supported).catch(()=>false))continue;
   let error;
   const t={codec,step,audio:true,sizes:[],parts:[],skip:isOpus?312:1024};
   const encoder=new AudioEncoder({output:(c,m)=>{if(!t.sizes.length&&c.timestamp<0)t.skip=Math.round(-c.timestamp*.048);copyChunk(t,c,m)},error:e=>{error=e}});
   try{
    encoder.configure(config);
    const samples=new Float32Array(step*2);
    for(let i=0;i<mix.length+t.skip;i+=step){
     if(!alive()||error)throw error||Error('Canceled');
     samples.fill(0);for(let c=0;c<2;c++)samples.set(mix.getChannelData(c).subarray(i,i+step),c*step);
     const frame=new AudioData({format:'f32-planar',sampleRate:48000,numberOfChannels:2,numberOfFrames:step,timestamp:Math.round(i*1000/48),data:samples});
     encoder.encode(frame);frame.close();
     while(encoder.encodeQueueSize>48&&!error&&alive())await new Promise(r=>setTimeout(r,4))
    }
    await encoder.flush();
    if(!error&&t.sizes.length)return t
   }finally{if(encoder.state!=='closed')encoder.close()}
  }
  throw Error('No MP4 audio encoder')
 }
 async function demo(){throw Error('Generated lyric scenes render via compose')}
 // Decode each continuous part once, in presentation order.
 async function compose(canvas,jobs,paint,progress,alive){
  const {width,height}=canvas;
  let config;
  for(const codec of ['avc1.420028','avc1.4d0028','vp09.00.40.08']){
   const candidate={codec,width,height,framerate:30,bitrate:Math.min(width,height)>720?8500000:5000000,latencyMode:'realtime'};
   if(codec.startsWith('avc'))candidate.avc={format:'avc'};
   if(await VideoEncoder.isConfigSupported(candidate).then(s=>s.supported).catch(()=>false)){config=candidate;break}
  }
  if(!config)throw Error('No native encoder');
  const track={width,height,codec:config.codec,step:1000,keys:[],sizes:[],parts:[]};
  let error,cursor=0;
  const encoder=new VideoEncoder({error:e=>{error=e},output:(chunk,meta)=>copyChunk(track,chunk,meta)});
  function check(){if(error||!alive())throw error||Error('Canceled')}
  async function idle(){await new Promise(r=>setTimeout(r,8));check()}
  const time=n=>Math.round(n*1e6/30);
  function output(image){
   check();const n=cursor;
   paint(image,jobs[n],n/30);
   const frame=new VideoFrame(canvas,{timestamp:time(n),duration:time(n+1)-time(n)});
   try{encoder.encode(frame,{keyFrame:n%60===0})}finally{frame.close()}
   cursor++;if(cursor%5===0)progress(cursor/jobs.length)
  }
  try{
   encoder.configure(config);
   while(cursor<jobs.length){
    check();
    if(jobs[cursor].image){
     while(encoder.encodeQueueSize>5)await idle();
     output(jobs[cursor].image);continue
    }
    const {source,frame:start}=jobs[cursor];
    let end=cursor+1;
    while(end<jobs.length&&jobs[end].source===source&&jobs[end].frame>=jobs[end-1].frame&&jobs[end].frame<=jobs[end-1].frame+2)end++;
    const last=jobs[end-1].frame;
    const isKey=source.keySet??=new Set(source.keys);
    const from=source.keys.filter(k=>source.times[k-1]<=start).at(-1)-1;
    const to=(source.keys.find(k=>source.times[k-1]>last)||source.parts.length+1)-1;
    const decoder=new VideoDecoder({error:e=>{error=e},output:frame=>{
     try{
      const n=Math.round(frame.timestamp*.00003);
      while(cursor<end&&jobs[cursor].frame===n)output(frame)
     }catch(e){error=e}finally{frame.close()}
    }});
    try{
     decoder.configure({codec:source.codec,description:source.description,codedWidth:source.width,codedHeight:source.height});
     for(let i=from;i<to&&cursor<end;i++){
      while(decoder.decodeQueueSize>4||encoder.encodeQueueSize>5)await idle();
      check();
      decoder.decode(new EncodedVideoChunk({data:source.parts[i],type:isKey.has(i+1)?'key':'delta',timestamp:time(source.times[i])}))
     }
     await decoder.flush();check();if(cursor!==end)throw Error('Frame unavailable')
    }finally{if(decoder.state!=='closed')decoder.close()}
   }
   await encoder.flush();check();
   if(track.sizes.length!==jobs.length||!track.keys.length||(config.avc&&!track.description))throw Error('Encoder incomplete');
   return track
  }finally{if(encoder.state!=='closed')encoder.close()}
 }
 return {mux,demo,soundtrack,compose}
})();
