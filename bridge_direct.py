#!/usr/bin/env python3
"""Direct Muse -> Studio connection (no manual file select).

Usage: bridge_direct.py <packdir> [packId]
  packdir = bridge_pack.py output (bridge.json + song.mp3 + clip-*.mp4)
Writes bridge-inbox/<packId>/ in this repo folder: bridge.json (packId
added, media file names -> <file>.b64) + each media file base64-encoded
as UTF-8 text, so the GitHub connector push-files (UTF-8 only) can push
the whole pack direct. Then prints the one direct link + the exact
repo-relative paths to push. User taps the link, logs in (secure login
unchanged, link carries no credentials), studio auto-imports the pack
onto the timeline. Delete bridge-inbox/<packId>/ from the repo after
import (pack media is in the public repo until then — original/Pexels
media intended for publishing only).
"""
import base64, json, pathlib, secrets, sys, time

pack = pathlib.Path(sys.argv[1])
studio = pathlib.Path(__file__).resolve().parent
pack_id = sys.argv[2] if len(sys.argv) > 2 else (
    time.strftime("%Y%m%d") + "-" + secrets.token_hex(6))
data = json.loads((pack / "bridge.json").read_text())
out = studio / "bridge-inbox" / pack_id
out.mkdir(parents=True, exist_ok=True)
paths = []

def encode(spec):
    if not spec or not spec.get("file"):
        return
    src = pack / spec["file"]
    dst = out / (spec["file"] + ".b64")
    dst.write_text(base64.b64encode(src.read_bytes()).decode())
    spec["file"] = spec["file"] + ".b64"
    paths.append(f"bridge-inbox/{pack_id}/{dst.name}")

encode(data.get("song"))
for clip in data.get("clips", []):
    encode(clip)
for obj in data.get("objects", []):
    encode(obj)
data["packId"] = pack_id
data["direct"] = True
(out / "bridge.json").write_text(json.dumps(data, indent=2))
paths.append(f"bridge-inbox/{pack_id}/bridge.json")
print(f"packId={pack_id}")
print(f"link=https://tamil-lyric-studio.vercel.app/?bridgeInbox={pack_id}")
print("push paths:")
for p in paths:
    print(p)
