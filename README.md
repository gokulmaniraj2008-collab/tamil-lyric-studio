# Tamil Lyric Studio

Free Tamil lyric video editor — mobile + desktop responsive.
Live: https://tamil-lyric-studio.vercel.app
Repo: https://github.com/gokulmaniraj2008-collab/tamil-lyric-studio

## v8.1 — Projects page UI/UX polish
- Bottom-sheet project menu (Rename with inline input, Duplicate, Save, Delete in red with confirm sheet) — no browser prompt/confirm dialogs
- Clean 2-column mobile grid (3–4 desktop), 9:16 cards, name + "time · size" meta, visible ⋯ button, saved badge
- Search collapsed behind icon, expands smoothly, close clears; empty/no-results states with actions; loading skeletons
- Sticky header, bottom nav Projects / Saved / Insights (no Templates), + button clear of cards, tap feedback + transitions
- Seeded project renamed "Nee Adhikaalai" (old "– Lyric Template" suffix migrated automatically)

## v8 — Edits-style editor UI + full tool toolbar
- Editor like Edits screenshots: ✕ back to Projects, project name ⌄, tool search, HD quality toggle, white Export button
- 9:16 preview with yellow selection border, black bars + centre scene default; play row (play, sticker, 00:00/total, undo/redo)
- Timeline: magenta audio waveform track with song name above video thumbnails, yellow trim handles on selected scene, white playhead, speaker icons
- Bottom horizontal scroll toolbar (33 tools, all working, no dead buttons): Split, Volume, Speed (0.5–2x), Effects (petals/bokeh/sparkle), Delete, Adjust, Filters, Blocks (text block styles), Cutout, Voice enhance (EQ+compressor), Crop, Transform, Mirror, Overlay, Mask (circle/rounded/heart/diamond), Opacity, Replace scene, Copy/Paste, Duplicate, Slip, Extract audio (WAV download), Audio FX (echo/hall/bass/bright/telephone), Fade audio, Freeze, Reverse scene/order, Restyle grades, Green screen (chroma key colour + tolerance on overlay), Cut silences (auto-trim song), FX transitions (fade/slide/zoom/rise), Motion keyframes, Music, Media, Text
- Visual tools render in preview and MP4 export; Audio FX / Voice enhance export via real-time render so they are included
- Projects home: user's own projects only (Templates removed 2026-12-28); bottom nav Projects / Saved / Insights

## v7 — Projects home (Edits-style)
- Dark Projects page first: "Projects ⌄" header, search, cloud status, backup download, peacock avatar
- 9:16 project cards with real canvas thumbnail, "Now · size" meta; multiple projects in IndexedDB, autosaved from editor
- Big white + new project; tap project opens editor; ⋯ rename / duplicate / save / delete
- Watermark TAMIL AI REELS

## v6 — Keyframe Motion
- Motion tab: background-removed character/object layers (built-in boy, girl, heart, rose, sunflower, peacock feather, Saturn, bus, love letter, tree) + upload transparent PNG
- Keyframes per object and per lyric text: start → mid → end position X/Y, scale, rotation, opacity; easing (linear/ease/in/out/bounce); presets Slide In/Right, Zoom, Float, Pulse, Rotate, Drift, Rise; start/end sliders to fine-tune
- Layout toggle: black bars + centre scene (default) or full screen
- Small–medium lyric text default (max ~60% frame width)
- Preview animates live; MP4 export renders movement frame-by-frame (verified locally: 1080p MP4, no page errors)
- v5 projects migrate automatically (IndexedDB v5 → v6)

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
- `projects.js` — Projects home page
- `stickers.js` — built-in transparent cutout stickers (embedded)
- `mp4.js` — MP4 writer/composer, `source.js` — local MP4 indexer
- No build step, no media folder needed (generated scenes/tracks, inline logo)
- Supabase (optional later): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` env placeholders only, no keys in code

Deploy: push to GitHub `main` → Vercel auto-deploys.
