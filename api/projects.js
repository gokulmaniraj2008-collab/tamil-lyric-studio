'use strict';
/* Vercel direct connection — server-side proxy to Supabase studio_projects.
   Login required: projects are scoped to the signed-in user (user_id).
   The user's own access token is forwarded to Supabase so Row Level
   Security (auth.uid() = user_id) also applies. Key/tokens server-side only.
   SQL migration: see README v11 / cloud settings sheet. */
const { config, send, readBody, supa, getUser, requireCurrentClient } = require('./_lib');
const MAX_BODY = 4 * 1024 * 1024;
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function validRow(r) {
  return isObj(r) && typeof r.id === 'string' && r.id.length > 0 && r.id.length <= 200
    && typeof r.name === 'string' && r.name.length <= 300 && isObj(r.state)
    && (r.liked === undefined || Array.isArray(r.liked))
    && (r.media === undefined || Array.isArray(r.media))
    && (r.thumb === undefined || r.thumb === null || typeof r.thumb === 'string');
}

module.exports = async (req, res) => {
  const cfg = config();
  if (!cfg.key) return send(res, 501, { error: 'direct_not_configured', message: 'Set SUPABASE_ANON_KEY in Vercel Environment Variables' });
  const auth = await getUser(req, res, cfg);
  if (!auth) return send(res, 401, { error: 'not_logged_in', message: 'Sign in to use cloud save' });
  const uid = auth.user.id;
  const headers = { 'Content-Type': 'application/json' };
  try {
    if (req.method === 'GET') {
      const ping = /[?&]ping=1/.test(req.url || '');
      /* v19.2 single-row lookup for ?openProject=<id> deep links
         (TLSCloud.fetchProject): same owner/null scope, returns an
         array of 0 or 1 rows so the client never downloads every
         project (state+thumbs) just to open one Muse direct project,
         and never has to wait behind a full sync/cleanup queue. */
      const wantId = new URL(req.url, 'http://x').searchParams.get('id') || '';
      if (wantId && wantId.length > 200)
        return send(res, 400, { error: 'bad_id', message: 'Missing project id' });
      /* Include legacy pre-login rows (user_id null) so first signed-in
         sync can pull + claim them; RLS select policy must allow null
         (see v11.1 SQL in cloud.js). Owned rows stay owner-only. */
      const path = '/rest/v1/studio_projects?or=(user_id.eq.' + encodeURIComponent(uid) + ',user_id.is.null)'
        + (wantId ? '&id=eq.' + encodeURIComponent(wantId) : '')
        + (ping ? '&select=id&limit=1' : '&select=*&order=updated_at.desc');
      const r = await supa(cfg, path, { headers }, auth.token);
      const text = await r.text();
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Cloud read failed (' + r.status + ')' });
      return send(res, 200, ping ? { ok: true, direct: true, user: auth.user } : JSON.parse(text || '[]'));
    }
    if (req.method === 'POST') {
      if (!requireCurrentClient(req, res)) return;
      let row; try { row = JSON.parse(await readBody(req, MAX_BODY)); } catch (e) {
        return send(res, e.status || 400, { error: 'bad_body', message: e.message || 'Invalid JSON' }); }
      if (!validRow(row)) return send(res, 400, { error: 'bad_row', message: 'Invalid project' });
      /* Never overwrite another user's project with the same id.
         Legacy rows with user_id null are claimed by the first saver. */
      const chk = await supa(cfg, '/rest/v1/studio_projects?id=eq.' + encodeURIComponent(row.id)
        + '&select=user_id,updated_at,name', { headers }, auth.token);
      if (chk.ok) {
        const found = await chk.json().catch(() => []);
        if (found.length && found[0].user_id && found[0].user_id !== uid)
          return send(res, 403, { error: 'not_owner', message: 'This project belongs to another account' });
        /* Stale-write guard: a device pushing an older updated_at must
           not overwrite a newer row (old phone re-pushing a renamed/
           deleted-era copy). Equal timestamps with different content
           still write — that is the v11.5 heal path for diverged rows. */
        const existingAt = found.length ? Date.parse(found[0].updated_at) : NaN;
        const incomingAt = Date.parse(row.updated_at || '');
        if (found.length && Number.isFinite(existingAt) && Number.isFinite(incomingAt)
            && incomingAt < existingAt)
          return send(res, 409, { error: 'stale_write',
            message: 'A newer version is already in the cloud — sync to refresh' });
      }
      const clean = { id: row.id, user_id: uid, name: row.name, state: row.state, liked: row.liked || [],
        saved: !!row.saved, thumb: row.thumb || null, media: row.media || [],
        updated_at: row.updated_at || new Date().toISOString() };
      const r = await supa(cfg, '/rest/v1/studio_projects', { method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(clean) }, auth.token);
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Cloud save failed (' + r.status + ')' });
      return send(res, 200, { ok: true });
    }
    if (req.method === 'DELETE') {
      if (!requireCurrentClient(req, res)) return;
      /* v11.3 direct database delete (storage maintenance): hard-delete
         the row, no tombstone left behind. Owner-scoped; legacy
         pre-login rows (user_id null) are deletable by the signed-in
         user too (RLS delete policy must allow null — see SQL). */
      const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
      if (!id || id.length > 200) return send(res, 400, { error: 'bad_id', message: 'Missing project id' });
      const scope = '&or=(user_id.eq.' + encodeURIComponent(uid) + ',user_id.is.null)';
      const r = await supa(cfg, '/rest/v1/studio_projects?id=eq.' + encodeURIComponent(id) + scope,
        { method: 'DELETE', headers: { ...headers, Prefer: 'return=representation' } }, auth.token);
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Cloud delete failed (' + r.status + ')' });
      const gone = await r.json().catch(() => []);
      const deleted = Array.isArray(gone) ? gone.length : 0;
      /* v11.6 server-side verification: re-SELECT by exact id (same
         owner/null scope). An RLS-blocked DELETE returns 200 with
         deleted=0 in PostgREST — previously reported as success
         while the row stayed in the database. If a row is still
         visible after the delete, answer 409 with deleted+remaining
         so the client queues it and surfaces the failure instead of
         toasting "deleted". */
      const chk = await supa(cfg, '/rest/v1/studio_projects?id=eq.' + encodeURIComponent(id)
        + scope + '&select=id,name,user_id', { headers }, auth.token);
      if (!chk.ok) return send(res, 502, { error: 'delete_verify_failed', deleted,
        message: 'Cloud delete could not be verified (' + chk.status + ')' });
      const left = await chk.json().catch(() => []);
      const remaining = Array.isArray(left) ? left.length : 0;
      if (remaining > 0) return send(res, 409, { error: 'delete_unverified', deleted, remaining,
        message: 'Database row still present after delete (deleted ' + deleted
          + ', remaining ' + remaining + ') — check the delete RLS policy allows owner/null rows' });
      return send(res, 200, { ok: true, deleted, remaining: 0 });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return send(res, 405, { error: 'method', message: 'Method not allowed' });
  } catch (e) {
    return send(res, 502, { error: 'upstream', message: 'Cloud unreachable' });
  }
};
