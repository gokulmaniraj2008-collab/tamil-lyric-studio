'use strict';
/* Vercel direct media proxy — Supabase Storage bucket `studio-media`.
   Login required; paths are scoped under the user's id folder
   (<user_id>/<project_id>/...). User token forwarded for Storage RLS.
   Note: Vercel serverless request body limit ~4.5 MB, so large files
   fall back to local-only (client handles gracefully). */
const { config, send, supa, getUser, requireCurrentClient } = require('./_lib');
const MAX_BODY = 4 * 1024 * 1024;
function validPath(p) {
  return typeof p === 'string' && p.length > 0 && p.length <= 300
    && !p.includes('..') && /^[\w.\/-]+$/.test(p) && p.includes('/');
}
module.exports = async (req, res) => {
  const cfg = config();
  if (!cfg.key) return send(res, 501, { error: 'direct_not_configured', message: 'Set SUPABASE_ANON_KEY in Vercel Environment Variables' });
  const auth = await getUser(req, res, cfg);
  if (!auth) return send(res, 401, { error: 'not_logged_in', message: 'Sign in to use cloud save' });
  const path = new URL(req.url, 'http://x').searchParams.get('path') || '';
  if (!validPath(path)) return send(res, 400, { error: 'bad_path', message: 'Invalid media path' });
  if (!path.startsWith(auth.user.id + '/'))
    return send(res, 403, { error: 'not_owner', message: 'Media path is outside your account folder' });
  const url = '/storage/v1/object/studio-media/' + path.split('/').map(encodeURIComponent).join('/');
  try {
    if (req.method === 'GET') {
      const r = await supa(cfg, url, { method: 'GET' }, auth.token);
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Media download failed (' + r.status + ')' });
      const buf = Buffer.from(await r.arrayBuffer());
      res.statusCode = 200;
      res.setHeader('Content-Type', r.headers.get('content-type') || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      return res.end(buf);
    }
    if (req.method === 'POST') {
      if (!requireCurrentClient(req, res)) return;
      const chunks = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > MAX_BODY) return send(res, 413, { error: 'too_large', message: 'Media over 4 MB — kept local only' }); chunks.push(c); }
      const r = await supa(cfg, url, { method: 'POST',
        headers: { 'x-upsert': 'true', 'Content-Type': req.headers['content-type'] || 'application/octet-stream' },
        body: Buffer.concat(chunks) }, auth.token);
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Media upload failed (' + r.status + ')' });
      return send(res, 200, { ok: true });
    }
    if (req.method === 'DELETE') {
      if (!requireCurrentClient(req, res)) return;
      /* Delete one media object (project delete = local + cloud + media).
         Path already validated + scoped to the signed-in user's folder. */
      const r = await supa(cfg, url, { method: 'DELETE' }, auth.token);
      if (!r.ok && r.status !== 404) {
        /* Surface the exact storage error (status + Supabase code/
           message, never keys) so client diagnostics can show WHY
           media cleanup is pending instead of a bare failure. */
        let supabaseError = '';
        try { const j = await r.json();
          supabaseError = String(j.code || j.error || j.message || '').slice(0, 200);
        } catch (e) { /* non-JSON storage error body */ }
        return send(res, r.status, { error: 'media_delete_failed',
          supabaseStatus: r.status, supabaseError,
          message: 'Media delete failed (' + r.status
            + (supabaseError ? ': ' + supabaseError : '') + ')' });
      }
      return send(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return send(res, 405, { error: 'method', message: 'Method not allowed' });
  } catch (e) { return send(res, 502, { error: 'upstream', message: 'Cloud unreachable' }); }
};
module.exports.config = { api: { bodyParser: false } };
