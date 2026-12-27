# Tamil Lyric Studio

Free Tamil lyric video studio. No build step — static `index.html`, deploys on Vercel instantly.

## Features (v1)
- Tamil-first UI, free-licence catalogue search/filter with licence + credit labels
  (Wikimedia CC Tamil devotional, Pixabay Music, Jamendo — check per-track licence)
- Upload own audio, local preview, trim start/end
- Lyric lines editor (one line = one scene, seconds per line)
- Reference-style 9:16 preview: centre band, black bars, cream/blossom, big white caps, script sub-line, petals
- Caption + hashtags + music credit generator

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
