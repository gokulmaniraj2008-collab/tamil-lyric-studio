'use strict';
/* Vercel direct media proxy — Supabase Storage bucket `studio-media`.
   Key server-side only. Note: Vercel serverless request body limit ~4.5 MB,
   so large files fall back to local-only (client handles gracefully). */
const DEFAULT_URL = 'https://bgklyojukodfovlxityq.supabase.co';
const MAX_BODY = 4 * 1024 * 1024;
function send(res, status, obj) {
  res.statusCode = status; res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj));
}
function validPath(p) {
  return typeof p === 'string' && p.length > 0 && p.length <= 300
    && !p.includes('..') && /^[\w.\/-]+$/.test(p) && p.includes('/');
}
module.exports = async (req, res) => {
  const key = (process.env.SUPABASE_ANON_KEY || '').trim();
  const base = (process.env.SUPABASE_URL || DEFAULT_URL).replace(/\/+$/, '');
  if (!key) return send(res, 501, { error: 'direct_not_configured', message: 'Set SUPABASE_ANON_KEY in Vercel Environment Variables' });
  const path = new URL(req.url, 'http://x').searchParams.get('path') || '';
  if (!validPath(path)) return send(res, 400, { error: 'bad_path', message: 'Invalid media path' });
  const url = base + '/storage/v1/object/studio-media/' + path.split('/').map(encodeURIComponent).join('/');
  const auth = { apikey: key, Authorization: 'Bearer ' + key };
  try {
    if (req.method === 'GET') {
      const r = await fetch(url, { headers: auth });
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Media download failed (' + r.status + ')' });
      const buf = Buffer.from(await r.arrayBuffer());
      res.statusCode = 200;
      res.setHeader('Content-Type', r.headers.get('content-type') || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      return res.end(buf);
    }
    if (req.method === 'POST') {
      const chunks = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > MAX_BODY) return send(res, 413, { error: 'too_large', message: 'Media over 4 MB — kept local only' }); chunks.push(c); }
      const r = await fetch(url, { method: 'POST',
        headers: { ...auth, 'x-upsert': 'true', 'Content-Type': req.headers['content-type'] || 'application/octet-stream' },
        body: Buffer.concat(chunks) });
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Media upload failed (' + r.status + ')' });
      return send(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'method', message: 'Method not allowed' });
  } catch (e) { return send(res, 502, { error: 'upstream', message: 'Cloud unreachable' }); }
};
module.exports.config = { api: { bodyParser: false } };
