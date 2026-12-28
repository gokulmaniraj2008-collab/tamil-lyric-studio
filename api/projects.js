'use strict';
/* Vercel direct connection — server-side proxy to Supabase studio_projects.
   Env (Vercel Project > Settings > Environment Variables):
     SUPABASE_URL, SUPABASE_ANON_KEY
   The key stays on the server and is never returned to the client. */
const DEFAULT_URL = 'https://bgklyojukodfovlxityq.supabase.co';
const MAX_BODY = 4 * 1024 * 1024;

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > MAX_BODY) { reject(Object.assign(new Error('Project too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function validRow(r) {
  return isObj(r) && typeof r.id === 'string' && r.id.length > 0 && r.id.length <= 200
    && typeof r.name === 'string' && r.name.length <= 300 && isObj(r.state)
    && (r.liked === undefined || Array.isArray(r.liked))
    && (r.media === undefined || Array.isArray(r.media))
    && (r.thumb === undefined || r.thumb === null || typeof r.thumb === 'string');
}

module.exports = async (req, res) => {
  const key = (process.env.SUPABASE_ANON_KEY || '').trim();
  const base = (process.env.SUPABASE_URL || DEFAULT_URL).replace(/\/+$/, '');
  if (!key) return send(res, 501, { error: 'direct_not_configured', message: 'Set SUPABASE_ANON_KEY in Vercel Environment Variables' });
  const headers = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  try {
    if (req.method === 'GET') {
      const ping = /[?&]ping=1/.test(req.url || '');
      const path = ping ? '/rest/v1/studio_projects?select=id&limit=1'
                        : '/rest/v1/studio_projects?select=*&order=updated_at.desc';
      const r = await fetch(base + path, { headers });
      const text = await r.text();
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Cloud read failed (' + r.status + ')' });
      return send(res, 200, ping ? { ok: true, direct: true } : JSON.parse(text || '[]'));
    }
    if (req.method === 'POST') {
      let row; try { row = JSON.parse(await readBody(req)); } catch (e) {
        return send(res, e.status || 400, { error: 'bad_body', message: e.message || 'Invalid JSON' }); }
      if (!validRow(row)) return send(res, 400, { error: 'bad_row', message: 'Invalid project' });
      const clean = { id: row.id, name: row.name, state: row.state, liked: row.liked || [],
        saved: !!row.saved, thumb: row.thumb || null, media: row.media || [],
        updated_at: row.updated_at || new Date().toISOString() };
      const r = await fetch(base + '/rest/v1/studio_projects', { method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(clean) });
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Cloud save failed (' + r.status + ')' });
      return send(res, 200, { ok: true });
    }
    if (req.method === 'DELETE') {
      const id = new URL(req.url, 'http://x').searchParams.get('id') || '';
      if (!id || id.length > 200) return send(res, 400, { error: 'bad_id', message: 'Missing project id' });
      const r = await fetch(base + '/rest/v1/studio_projects?id=eq.' + encodeURIComponent(id),
        { method: 'DELETE', headers: { ...headers, Prefer: 'return=minimal' } });
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Cloud delete failed (' + r.status + ')' });
      return send(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return send(res, 405, { error: 'method', message: 'Method not allowed' });
  } catch (e) {
    return send(res, 502, { error: 'upstream', message: 'Cloud unreachable' });
  }
};
