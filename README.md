# Tamil Lyric Studio

Free Tamil lyric video editor — mobile + desktop responsive.
Live: https://tamil-lyric-studio.vercel.app
Repo: https://github.com/gokulmaniraj2008-collab/tamil-lyric-studio

## v5
Built on the user-provided Isai Studio source base, rebranded and Tamil-first:
- Real editor: Media / Music / Edit / Text / Looks / Mix, timeline, inspector, undo/redo, autosave (IndexedDB)
- Playable catalogue: original generated Tamil tracks (free to use) + Kurai Ondum Illai (CC BY 3.0, credit Saregama Carnatic Classical, via Wikimedia Commons), licence labels shown
- Lyric template: 9 reference-style scenes (black bars, cream/blossom band, big white caps, script sub-line, petals), editable text + sub-line
- Import own audio/video/image, trim/split/duplicate, song-start waveform, fades, looks/adjust
- Real Export: MP4/WebM download in browser (WebCodecs compose + MP4 mux, MediaRecorder fallback), 720p/1080p
- No film-song downloads; add film songs from Instagram/Edits music library when posting, or import your own file

## Files
- `index.html`, `studio.css`, `studio.js` — editor UI/logic
- `mp4.js` — MP4 writer/composer, `source.js` — local MP4 indexer
- No build step, no media folder needed (generated scenes/tracks, inline logo)
- Supabase (optional later): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` env placeholders only, no keys in code

Deploy: push to GitHub `main` → Vercel auto-deploys.
