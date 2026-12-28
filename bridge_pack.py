#!/usr/bin/env python3
"""Full-merge pack: script media -> studio bridge pack (real files, no placeholders).
Usage: bridge_pack.py spec.json outdir
spec: {name,song:{path,offset,duration},clips:[{path,name,sourceIn,duration}],lyrics:[...],style,commentEnd}
Trims clips/song exact (fast re-encode) so studio import+export is fast/perfect."""
import json,subprocess,sys,pathlib,time
from concurrent.futures import ThreadPoolExecutor
spec=json.load(open(sys.argv[1])); out=pathlib.Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
t0=time.time(); jobs=[]
CMDS=[]
def run(cmd): CMDS.append(cmd)
song=spec["song"]; sname="song.mp3"
run(["ffmpeg","-y","-v","error","-ss",str(song.get("offset",0)),"-t",str(song["duration"]),"-i",song["path"],
 "-af","loudnorm=I=-14:TP=-1.5,afade=t=out:st=%.2f:d=1.2"%(song["duration"]-1.2),"-c:a","libmp3lame","-b:a","192k",str(out/sname)])
clips=[]
for i,c in enumerate(spec["clips"],1):
 fn=f"clip-{i:02d}.mp4"
 run(["ffmpeg","-y","-v","error","-ss",str(c.get("sourceIn",0)),"-t",str(c["duration"]),"-i",c["path"],
  "-vf","scale=1080:900:force_original_aspect_ratio=increase,crop=1080:900,eq=brightness=-0.18:saturation=0.95,fps=30,format=yuv420p",
  "-an","-c:v","libx264","-profile:v","baseline","-level","3.1","-crf","20","-preset","veryfast","-movflags","+faststart",str(out/fn)])
 clips.append({"name":c.get("name",fn),"file":fn,"duration":c["duration"],"sourceIn":0,"credit":c.get("credit","")})
with ThreadPoolExecutor(max_workers=4) as ex: list(ex.map(lambda c:subprocess.run(c,check=True,capture_output=True),CMDS))
bridge={"schema":"tls-bridge/1","strict":True,"name":spec["name"],"layout":"band",
 "style":spec.get("style",{"blackBars":True,"titleStyle":"lyric","caps":True,"cursive":True,"size":34,"bandTop":0.20,"bandHeight":0.60,"subOverlap":True}),
 "song":{"name":song.get("name","song"),"file":sname,"offset":0,"delay":0,"level":80,"ambient":0},
 "clips":clips,"lyrics":spec["lyrics"],"commentEnd":spec.get("commentEnd",{"text":"COMMENT PANNUNGA","duration":2.2})}
(out/"bridge.json").write_text(json.dumps(bridge,indent=2))
print(f"pack ready {out} files={len(clips)+2} sec={time.time()-t0:.1f}")
