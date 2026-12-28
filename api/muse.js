'use strict';
/* v19 Muse ⇄ Studio DIRECT website API (no GitHub pack).
   Muse (custom connector, API key in Muse secure storage) calls this
   same-origin endpoint; the website talks to Supabase server-side.
   Auth: header X-Muse-API-Key == Vercel env MUSE_BRIDGE_API_KEY
   (timing-safe compare, key never returned/logged).
   Server env (Vercel only, never in repo/client):
     MUSE_BRIDGE_API_KEY       long random key, same value saved in
                               Muse via credentials.request_api_access
     SUPABASE_SERVICE_ROLE_KEY Supabase service-role key (server only)
     MUSE_BRIDGE_USER_EMAIL    studio account email that owns projects
     SUPABASE_URL              optional, defaults in _lib
   Actions:
     GET  ?ping=1                          -> {ok,version,user}
     POST ?action=chunk&project=&media=&part=&parts=   raw binary body
          -> Supabase Storage studio-media/<uid>/<project>/<media>.partN
             (chunked so no file hits the ~4.5MB Vercel body limit;
              cloud.js downloadMedia reassembles parts in order)
     POST ?action=project                  JSON project row (media refs
          with parts) -> upsert studio_projects owned by uid + verify
     GET  ?action=project&id=              -> row summary (verify)
   Free: Vercel Hobby + Supabase free tier only. */
const crypto = require('crypto');
const { config, send, readBody } = require('./_lib');

const VERSION = '19.0';
const MAX_CHUNK = 3.5 * 1024 * 1024;
const ID_RE = /^[A-Za-z0-9_-]{4,80}$/;

function museConfig() {
  const base = config();
  return {
    base: base.base,
    serviceKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    apiKey: (process.env.MUSE_BRIDGE_API_KEY || '').trim(),
    email: (process.env.MUSE_BRIDGE_USER_EMAIL || '').trim().toLowerCase(),
  };
}
function keyOk(req, expected) {
  const got = String(req.headers['x-muse-api-key'] || '');
  if (!expected || !got) return false;
  const a = Buffer.from(got), b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
async function supaAdmin(cfg, path, opts) {
  return fetch(cfg.base + path, {
    ...opts,
    headers: {
      apikey: cfg.serviceKey,
      Authorization: 'Bearer ' + cfg.serviceKey,
      'Content-Type': 'application/json',
      ...((opts && opts.headers) || {}),
    },
  });
}
let ownerCache = null; /* {email,id,at} — small, per warm instance */
async function owner(cfg) {
  if (ownerCache && ownerCache.email === cfg.email
      && Date.now() - ownerCache.at < 10 * 60 * 1000) return ownerCache;
  const r = await supaAdmin(cfg, '/auth/v1/admin/users?page=1&per_page=200', { method: 'GET' });
  if (!r.ok) throw Object.assign(new Error('Supabase admin lookup failed (' + r.status + ')'), { status: 502 });
  const data = await r.json().catch(() => ({}));
  const user = (data.users || []).find(u => String(u.email || '').toLowerCase() === cfg.email);
  if (!user) throw Object.assign(new Error('MUSE_BRIDGE_USER_EMAIL account not found in Supabase Auth'), { status: 502 });
  ownerCache = { email: cfg.email, id: user.id, at: Date.now() };
  return ownerCache;
}
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
function validRow(r) {
  return isObj(r) && typeof r.id === 'string' && ID_RE.test(r.id)
    && typeof r.name === 'string' && r.name.length <= 300 && isObj(r.state)
    && (r.liked === undefined || Array.isArray(r.liked))
    && (r.media === undefined || (Array.isArray(r.media) && r.media.length <= 64
        && r.media.every(m => isObj(m) && typeof m.id === 'string'
          && typeof m.path === 'string' && !m.path.includes('..')
          && (m.parts === undefined || (Number.isInteger(m.parts) && m.parts >= 1 && m.parts <= 64)))))
    && (r.thumb === undefined || r.thumb === null || typeof r.thumb === 'string');
}

module.exports = async (req, res) => {
  const cfg = museConfig();
  if (!cfg.apiKey || !cfg.serviceKey || !cfg.email)
    return send(res, 501, { error: 'muse_not_configured',
      message: 'Set MUSE_BRIDGE_API_KEY, SUPABASE_SERVICE_ROLE_KEY and MUSE_BRIDGE_USER_EMAIL in Vercel Environment Variables' });
  if (!keyOk(req, cfg.apiKey))
    return send(res, 401, { error: 'bad_api_key', message: 'Muse API key missing or wrong' });
  const q = new URL(req.url, 'http://x').searchParams;
  try {
    const user = await owner(cfg);
    if (req.method === 'GET' && q.get('ping'))
      return send(res, 200, { ok: true, directApi: true, version: VERSION,
        user: { id: user.id, email: user.email }, bucket: 'studio-media' });

    if (req.method === 'POST' && q.get('action') === 'chunk') {
      const project = q.get('project') || '', media = q.get('media') || '';
      const part = Number(q.get('part')), parts = Number(q.get('parts'));
      if (!ID_RE.test(project) || !ID_RE.test(media)
          || !Number.isInteger(part) || !Number.isInteger(parts)
          || parts < 1 || parts > 64 || part < 0 || part >= parts)
        return send(res, 400, { error: 'bad_chunk', message: 'Invalid chunk parameters' });
      const chunks = []; let size = 0;
      for await (const c of req) {
        size += c.length;
        if (size > MAX_CHUNK)
          return send(res, 413, { error: 'chunk_too_large', message: 'Chunk over 3.5 MB' });
        chunks.push(c);
      }
      const path = user.id + '/' + project + '/' + media + '.part' + part;
      const url = '/storage/v1/object/studio-media/'
        + path.split('/').map(encodeURIComponent).join('/');
      const r = await supaAdmin(cfg, url, { method: 'POST',
        headers: { 'x-upsert': 'true', 'Content-Type': 'application/octet-stream' },
        body: Buffer.concat(chunks) });
      if (!r.ok) return send(res, r.status, { error: 'supabase',
        message: 'Media chunk upload failed (' + r.status + ')' });
      return send(res, 200, { ok: true, path, part, parts, bytes: size });
    }

    if (req.method === 'POST' && q.get('action') === 'project') {
      let row;
      try { row = JSON.parse(await readBody(req, 4 * 1024 * 1024)); }
      catch (e) { return send(res, e.status || 400, { error: 'bad_body', message: e.message || 'Invalid JSON' }); }
      if (!validRow(row)) return send(res, 400, { error: 'bad_row', message: 'Invalid project' });
      /* Media refs must live under the owner's folder (same rule as
         the studio-media RLS policies the signed-in studio uses). */
      if ((row.media || []).some(m => !m.path.startsWith(user.id + '/' + row.id + '/')))
        return send(res, 403, { error: 'not_owner', message: 'Media path outside owner project folder' });
      const clean = { id: row.id, user_id: user.id, name: row.name, state: row.state,
        liked: row.liked || [], saved: !!row.saved, thumb: row.thumb || null,
        media: row.media || [], updated_at: row.updated_at || new Date().toISOString() };
      const r = await supaAdmin(cfg, '/rest/v1/studio_projects', { method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(clean) });
      if (!r.ok) return send(res, r.status, { error: 'supabase',
        message: 'Project save failed (' + r.status + ')' });
      const chk = await supaAdmin(cfg, '/rest/v1/studio_projects?id=eq.'
        + encodeURIComponent(row.id) + '&user_id=eq.' + encodeURIComponent(user.id)
        + '&select=id,name,updated_at', { method: 'GET' });
      const found = chk.ok ? await chk.json().catch(() => []) : [];
      if (!found.length)
        return send(res, 502, { error: 'verify_failed', message: 'Project row not found after save' });
      return send(res, 200, { ok: true, project: found[0],
        openUrl: '/?openProject=' + encodeURIComponent(row.id) });
    }

    if (req.method === 'GET' && q.get('action') === 'project') {
      const id = q.get('id') || '';
      if (!ID_RE.test(id)) return send(res, 400, { error: 'bad_id', message: 'Missing project id' });
      const r = await supaAdmin(cfg, '/rest/v1/studio_projects?id=eq.'
        + encodeURIComponent(id) + '&user_id=eq.' + encodeURIComponent(user.id)
        + '&select=id,name,updated_at,media', { method: 'GET' });
      if (!r.ok) return send(res, r.status, { error: 'supabase', message: 'Project read failed (' + r.status + ')' });
      const rows = await r.json().catch(() => []);
      if (!rows.length) return send(res, 404, { error: 'not_found', message: 'Project not found' });
      const row = rows[0];
      return send(res, 200, { ok: true, project: { id: row.id, name: row.name,
        updated_at: row.updated_at, mediaCount: (row.media || []).length } });
    }

    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'method', message: 'Unknown Muse API action' });
  } catch (e) {
    return send(res, e.status || 502, { error: 'upstream', message: e.message || 'Muse API unreachable' });
  }
};
module.exports.config = { api: { bodyParser: false } };
module.exports._test = { keyOk, validRow, museConfig };
