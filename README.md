# Tamil Lyric Studio

Free Tamil lyric video studio. No build step — static `index.html`, deploys on Vercel instantly.

## Features (v3 — Edits-style, mobile + desktop)
- Edits-style UI (original code/design): dark near-black, top bar
  (✕ / New project ▾ / search / HD / white Export pill), centre 9:16 preview
  (black bars, cream blossom band, big white caps lyric, script sub-line, petals),
  play + time + undo/redo, timeline with centre playhead, magenta audio track
  with waveform + song name, labelled video scene clips + white + add button
- Bottom tool bar: Audio / Text / Voice / Links / Captions / Blocks /
  Doodles / Adjust (scrollable on mobile)
- Responsive: desktop = left tool panel + preview + right inspector + timeline;
  tablet ≤1100px inspector overlay; mobile ≤760px stacked like the Edits
  screenshot, tool panel as bottom sheet, fixed bottom tools, scrollable timeline
- Audio: free-licence Tamil catalogue search/mood/saved with licence + credit
  labels (Wikimedia CC Tamil devotional, Pixabay Music, Jamendo — check
  per-track licence); import own audio/video/image (stays on device), trim, volume
- Text/Captions: lyric lines editor (one line = one scene), caption styles
- Voice: mic recording (permission) with playback; Blocks: scene templates;
  Doodles: draw overlay on preview; Adjust: brightness/contrast/saturation,
  speed, motion, looks
- Timeline Split / Duplicate / Delete / Add text, snap, zoom; autosave
  (localStorage); keyboard: Space play, S split, F fullscreen, Ctrl/⌘+Z undo
- Export dialog: caption + hashtags + music credit, project JSON download
- v2 kept as `index-v2.html`, v1 as `index-v1.html`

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
