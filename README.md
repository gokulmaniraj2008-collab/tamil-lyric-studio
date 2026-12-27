# Tamil Lyric Studio

Free Tamil lyric video studio. No build step — static `index.html`, deploys on Vercel instantly.

## Features (v2 — editor UI)
- Dark editor layout: top bar (Import / pink Export), left icon rail
  (Media, Music, Edit, Text, Looks), contextual panel, centre 9:16 preview,
  right inspector (audio mix / clip / text), bottom timeline
- Timeline: ruler, labelled scene clips per lyric line, pink audio waveform,
  playhead, Split / Duplicate / Delete / Add text, zoom, snap
- Free-licence catalogue search/filter/saved with licence + credit labels
  (Wikimedia CC Tamil devotional, Pixabay Music, Jamendo — check per-track licence)
- Upload own audio/media (stays on device), trim start/end, volume, fades
- Lyric lines editor (one line = one scene), text presets, caption + credit generator
- Edit: speed, motion, brightness/contrast/saturation; Looks: colour grades;
  Media: original gradient scene backgrounds
- Reference-style preview: centre band, black bars, cream/blossom, big white
  caps, script sub-line, petals. Larger text / higher contrast, mobile collapse
- Export: project JSON + caption for HyperFrames/FFmpeg render
- v1 kept as `index-v1.html`

## Legal
No film-song downloading. Film songs: add free from Instagram/Edits music library when posting,
trim to first singing line. Catalogue is free-licence only; always keep credit.

## Stack (free)
- GitHub: this repo
- Vercel: https://tamil-lyric-studio.vercel.app (auto-deploy from `main`)
- Supabase: project `tamil-lyric-studio` (Mumbai). Set in Vercel env, never in code:
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Render final MP4: HyperFrames template + FFmpeg, 1080×1920, -14 LUFS

## Run locally
Open `index.html` in a browser, or `python3 -m http.server` in this folder.
