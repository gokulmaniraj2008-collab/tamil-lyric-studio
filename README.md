# Tamil Lyric Studio

Free Tamil lyric video editor — mobile + desktop responsive.
Live: https://tamil-lyric-studio.vercel.app
Repo: https://github.com/gokulmaniraj2008-collab/tamil-lyric-studio

## v11.5 — Delete still failing in database: identity/divergence fix
- Live evidence after v11.4: UI delete of Test Project held after reload + 2 syncs (Nila + Nee in UI, cloud-badged), but Supabase `studio_projects` held Nee Adhikaalai + TWO "Test Project" rows (updated during/after the syncs) and NO Nila row. Identity is by project id (table PK), so two Test rows = two different ids, and a missing Nila row with a cloud-badged Nila in UI = diverged identity, not a failed DELETE of the tapped id.
- Root causes found in code (high certainty as mechanisms; exact live sequence needs the ids from Insights diagnostics): (1) editor state had NO project id — `persistCurrent` wrote whatever the editor held into `currentId`, delete left the editor titled "Test Project", and init auto-assigned `currentId` to the newest remaining project, so autosave could overwrite that project (e.g. Nila) with Test state/name and push it, renaming its database row to "Test Project" — producing a second Test row and erasing the Nila row while the other device/UI still showed Nila. (2) Merge treated equal-timestamp name/state divergence as "synced" and never re-pushed, so UI and database could disagree permanently. (3) Sync never verified pushes: no re-list confirming each cloud project's row exists with its name. (4) Weak ids (`Date.now` + 6 random chars) could collide across devices; duplicate-name projects (phone + browser each creating "Test Project") are distinct ids, so deleting one correctly leaves the other row. (5) An old cached client on another device could re-push a deleted project and its watermark/cleanup could delete live rows; the API had no client-version or stale-write guard. (6) Automatic cleanup/watermark could delete a row/project whose name matched a live local project under a different id.
- Fix: editor↔project binding (`projectId` in editor + `last` store; autosave writes only to the bound id; delete/sign-out/watermark-delete clear the editor; init never auto-assigns `currentId`; unbound legacy editor state writes nowhere until a project is opened). Strong UUID ids. Merge dedupes by id only, heals equal-timestamp divergence by re-pushing local, never cleanup/watermark-deletes when a same-name row/project exists under a different (non-local) id, and returns duplicate-name/duplicate-id warnings. Sync push verification re-lists the database, re-pushes missing/name-diverged rows once (newer row wins instead), and fails the sync (no watermark advance, no "synced" toast) if a cloud project's row still isn't confirmed. `removeVerified` always re-lists and counts ALL rows with the exact id, retrying once. API version guard: `X-TLS-Client-Version` required ≥ 11.5 for POST/DELETE on `/api/projects` + `/api/media` (426 "refresh" for old clients; GET stays open), plus stale-write guard (409 when pushing an older `updated_at` over a newer row; equal-timestamp heal writes still allowed). Insights diagnostics: per-project short id + cloud/local + updated, cloud row count, last sync, client version, duplicate-name warning; creating a duplicate name warns immediately.
- Recovery for the current live rows (do NOT blind-delete): deploy v11.5, refresh BOTH phone + browser (old clients can no longer write/delete), open Insights and note the short ids, Sync now once — Nila's row should heal/reappear via verification push. The two Test rows are two ids: delete each "Test Project" card explicitly in the UI (duplicate-name warning shows their ids); each delete is verified against all rows with that exact id. If a Test row has no card on either device after sync, it is an orphan duplicate — delete that single row in Supabase by its exact id only after confirming the id is not shown in Insights on either device.

## v11.4 — Delete/sync race fix (urgent)
- Root cause of the 2026-12-28 live failure: sync, delete, cloud push and autosave ran concurrently with no serialization. A sync whose list/merge/toPush straddled a delete re-put the deleted project into IndexedDB and re-pushed its cloud row after the DELETE landed (Test Project came back, row "updated during delete"); autosave `persistCurrent` also fabricated a missing project entry and bumped `updated` on every no-change save (open/visibility/pagehide), churning rows and defeating the watermark; and a stale IndexedDB handle ("database connection is closing") was never reopened, failing every later sync. The watermark merge then dropped Untitled Reel when it was missing from that sync's cloud list.
- Fix: one FIFO queue serializes sync/delete/push/autosave/create/duplicate/rename/save-toggle; delete snapshots its stable id at sheet-open, marks the id dead + removes it from the list immediately, and its queued verified delete runs after any in-flight sync (final word). Cloud delete is verified via deleted count + re-list with one retry (`removeVerified`); unconfirmed deletes stay queued and are not toasted as deleted. Autosave never fabricates a project, captures the project id at call time, and skips no-change saves. IndexedDB reopens + retries once on closing/invalid-state. Auto sync pauses instead of merging an empty cloud list over confirmed local projects (manual Sync now overrides). Watermark deletions stash a local safety copy in `tls_trash` (last 5, no thumb) for manual restore; intentional deletes remain direct with no stash.
- Recovery note: a project already watermark-deleted before v11.4 has no cloud row to restore from; possible remnants are the editor's `tamil_lyric_studio_6` "last" state (only if it was the last opened/edited project in that browser), orphaned `studio-media` objects under `<user_id>/<project_id>/`, a local copy on another device (do not sync that device before exporting a backup), or a previously downloaded backup JSON.

## v11.3 — Direct database delete (storage maintenance)
- Delete now hard-deletes directly: cloud media objects in `studio-media` first, then the `studio_projects` database row via `DELETE /api/projects?id=` (owner-scoped; legacy `user_id null` rows deletable too — re-run the ☁ sheet SQL once so the delete RLS policy allows null). No tombstone row is left in the database taking space; toast: "Deleted everywhere + database ☁". Insights shows the cloud projects (database) count.
- No resurrection without a tombstone: each project records `cloudSyncedAt` on confirmed push/pull and the device records `tls_last_sync_at` after each successful sync. A previously-synced local project (no edit since sync) that is older than the watermark and missing from the cloud list was deleted on another device — its local copy + media are dropped, not re-pushed. Brand-new never-synced projects still push; synced projects edited since last sync still push (newer edit wins); first sync on a device never deletes local copies, so legacy claim/migration (v11.1) still works. Leftover v11.2 tombstone rows are hard-deleted (media + row) on the next sync.
- Offline/failed database deletes stay in the retry queue (`tls_cloud_deletes`) and retry on every sync, as in v11.2.

## v11.2 — Delete everywhere + own-thumbnail fix
- Delete = everywhere (user rule): local IndexedDB project + local media files (only ids no other project uses) + cloud media objects (`api/media.js` DELETE, owner-folder scoped) + cloud row replaced by a tiny `{__deleted:true}` tombstone. Offline/failed cloud deletes stay in a retry queue (`tls_cloud_deletes`, entries keep media paths) and retry on every sync; a local tombstone list (`tls_deleted_ids`) + cancelling pending autosave timers stops resurrection. Other devices seeing the tombstone drop their local copy + media on next sync. Only the deleted project id is touched.
- Shared-thumbnail bug fixed: `draw()` returned early for an empty project, leaving the previous project's frame on canvas, and the new-project delayed snapshot captured it onto the new card. Now empty draw clears the canvas, `snapshot()` returns blank with no clips, new projects get a unique id + deep-copied empty state + blank thumb with no delayed snapshot, and existing empty projects with a stale thumb are healed (cleared + re-synced) on load.

## v11.1 — Cloud sync pull fix (phone empty Projects)
- Root cause: projects synced pre-login (v10) have `user_id = null`; the v11 per-user list (`user_id = me`) + owner RLS made them invisible, and local copies already flagged `cloud:true` were never re-pushed to claim them — so a fresh phone login showed an empty clean studio with "Saved to cloud". Also, login-from-form ran sync before IndexedDB was opened.
- Fix: API list includes legacy `user_id is null` rows; merge pulls them and pushes back once to stamp the account as owner; local projects missing from the cloud list re-push regardless of the local cloud flag; login loads local DB before sync; Sync now = pull + push. Empty local list never deletes cloud projects.
- **Action required once:** re-run the updated SQL from the ☁ sheet in Supabase → SQL Editor (owner select/update policies now allow `user_id is null` so legacy rows can be claimed; after claim they are owner-only). Then deploy and tap Sync now on phone.

## v11 — Login (Supabase Auth via Vercel, no guest mode)
- Login required to use the studio (no guest/continue-without-login — removed per user, compact UI): dark Edits-style sign-in screen, email+password Sign in / Create account, Continue with Google. Session tokens live in httpOnly cookies set by `api/auth.js`; passwords/keys never in code, repo or client storage. Projects header avatar shows the account initial; tap it for account sheet + Sign out.
- Per-user cloud: `api/projects.js` + `api/media.js` return 401 when signed out and scope everything to the signed-in user (`studio_projects.user_id`, media under `<user_id>/...` in bucket `studio-media`); the user's token is forwarded to Supabase so RLS owner policies apply. Existing local projects migrate into the account on first login (sync merge pushes them; legacy cloud rows with no owner are claimed by the first saver). Manual anon-key fallback removed (stored keys wiped on load).
- One-time setup: (1) run the v11 SQL from the ☁ sheet in Supabase → SQL Editor (adds `user_id`, index, authenticated owner RLS + storage policies, drops old anon policies); (2) Supabase → Authentication → Providers: Email is on by default (turn off "Confirm email" for instant signup, or keep it and confirm via the email link); (3) Google (optional): Authentication → Providers → Google → enable with a Google Cloud OAuth client ID/secret, and Authentication → URL Configuration: Site URL `https://tamil-lyric-studio.vercel.app`, Redirect URLs add `https://tamil-lyric-studio.vercel.app/**`. Until Google is enabled the button explains this and email sign-in works. Vercel env vars `SUPABASE_URL` + `SUPABASE_ANON_KEY` still required (v10.1).

## v10.1 — Vercel direct connection (no key paste)
- Default cloud mode is now **direct via Vercel**: same-origin serverless `api/projects.js` + `api/media.js` proxy to Supabase; the anon key lives only in Vercel env vars (`SUPABASE_URL`, `SUPABASE_ANON_KEY` — Project → Settings → Environment Variables), never in code/repo/client. Phone + browser sync automatically, status shows "Saved to cloud · Vercel". Manual anon-key paste remains as fallback in ☁ settings. Media via direct mode capped at 4 MB/file (Vercel body limit); larger files stay local. If env vars are missing the API returns 501 and the studio falls back to local save.

## v10 — Cloud save + clean studio (no inbuilt materials)
- Cloud save via free Supabase (project `tamil-lyric-studio`): tap ☁ on Projects (or the cloud pill in the editor), paste the anon public key once — it is stored in that browser's localStorage only, never in code/repo. Project JSON + thumbnail sync to table `studio_projects`; autosave debounce, sync status (Saving / Saved to cloud / Offline), latest `updated_at` wins, offline falls back to IndexedDB and syncs when back online; cloud projects show a ☁ badge. One-time SQL is in the cloud settings sheet (Copy SQL) — run it once in Supabase SQL Editor. Keep the anon key private: anyone with it can read/write these projects.
- Media: uploaded MP3/images also sync if a private Storage bucket `studio-media` exists (SQL adds its policies); otherwise project/lyrics/style sync and media is re-imported on the other device (studio tells you).
- Clean studio: ALL inbuilt materials removed — no butterfly/VFX/effects presets, no sticker/cutout library (`stickers.js` deleted), no song catalogue, no demo scenes, no seeded project. Studio starts empty; upload your own song, images/videos and transparent PNG cutouts. Tools remain: multi-track timeline (04 cutout / 03 text / 02 video / 01 audio), keyframes + ★ My Style Rise, text styles, filters/adjust, transitions, export. Older projects are sanitized on load (inbuilt demo clips/stickers/VFX/catalogue music stripped; your uploads/text kept).

## v9 — Multi-track timeline (VivaCut-style)
- Numbered layer tracks 05–01: purple VFX clips (Float F2, Butterfly, Sparkle, Petals, Bokeh — timed clips, tap to change type/start/end/duplicate/delete), cutout/object track, green lyric text clips, video/photo thumbnail strip with duration labels, magenta audio track; white playhead, time ruler, zoom/scroll, selected clip white border + handles
- Keyframe panel: Position chip with diamond, ←↑↓→ nudge, X/Y/Z Rotation ruler sliders with degrees + Scale/Opacity, add/remove mid keyframe at playhead; diamond markers on text/object clips; X/Y rotation is a 2.5D tilt (preview + export)
- Bottom main bar: Edit clip (all 33+ tools), Text, Audio, VFX, Overlay, Keyframe, Adjust, Filters, More tools; purple EXPORT top-right, ✕ close, settings gear (export quality/canvas/layout); no trial/watermark branding (TAMIL AI REELS only)
- "★ My Style" — the user's signature lyric style (first/default choice in Text + Blocks, default for Add Text): big white condensed caps behind the cutout character + coloured cursive sub-line front bottom-right (yellow/red/magenta/white), black bars top+bottom with character/lyric/cursive clipped inside the centre band only (rises from band bottom edge, never over black bars); seeded template scenes keep small–medium Lyric style
- "★ My Style Rise" keyframe preset (one tap in Motion/Keyframe panel): background-removed character starts DOWN below the frame, rises UP into place with ease-out + slight settle; default entrance for boy/girl cutouts and auto-applied to characters in a scene when ★ My Style is chosen (caps behind character, cursive in front)
- VFX clips + keyframe rotation render in preview and MP4 export (same frame painter)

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
- `cloud.js` — Supabase cloud save (key entered in-app, localStorage only)
- `mp4.js` — MP4 writer/composer, `source.js` — local MP4 indexer
- No build step, no inbuilt media/materials — user uploads only
- Supabase cloud save: anon key pasted in the studio cloud sheet, stored in browser localStorage, never in code/repo

Deploy: push to GitHub `main` → Vercel auto-deploys.
