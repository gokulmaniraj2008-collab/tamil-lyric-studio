'use strict';
/* Shared server helpers for Tamil Lyric Studio API routes (Vercel).
   Supabase key + user tokens stay server-side: tokens live in httpOnly
   cookies, the anon key only in Vercel env vars. Never returned to client. */
const DEFAULT_URL = 'https://bgklyojukodfovlxityq.supabase.co';
const AT = 'tls_at', RT = 'tls_rt';

function config() {
  return {
    key: (process.env.SUPABASE_ANON_KEY || '').trim(),
    base: (process.env.SUPABASE_URL || DEFAULT_URL).replace(/\/+$/, ''),
  };
}
function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > max) { reject(Object.assign(new Error('Too large'), { status: 413 })); req.destroy(); }
      else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function isHttps(req) {
  return req.headers['x-forwarded-proto'] === 'https' || (req.socket && req.socket.encrypted);
}
function setCookie(res, req, name, value, maxAge) {
  const parts = [name + '=' + encodeURIComponent(value), 'Path=/', 'HttpOnly',
    'SameSite=Lax', 'Max-Age=' + maxAge];
  if (isHttps(req)) parts.push('Secure');
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', (Array.isArray(prev) ? prev : prev ? [prev] : []).concat(parts.join('; ')));
}
function setSession(res, req, session) {
  if (!session || !session.access_token) return;
  setCookie(res, req, AT, session.access_token, session.expires_in || 3600);
  if (session.refresh_token) setCookie(res, req, RT, session.refresh_token, 30 * 24 * 3600);
}
function clearSession(res, req) {
  setCookie(res, req, AT, '', 0);
  setCookie(res, req, RT, '', 0);
}
async function supa(cfg, path, opts, token) {
  return fetch(cfg.base + path, {
    ...opts,
    headers: {
      apikey: cfg.key,
      Authorization: 'Bearer ' + (token || cfg.key),
      'Content-Type': 'application/json',
      ...((opts && opts.headers) || {}),
    },
  });
}
async function fetchUser(cfg, token) {
  if (!token) return null;
  try {
    const r = await supa(cfg, '/auth/v1/user', { method: 'GET' }, token);
    if (!r.ok) return null;
    const u = await r.json();
    return u && u.id ? { id: u.id, email: u.email || '' } : null;
  } catch (e) { return null; }
}
/* Resolve logged-in user from cookies; silently refresh expired access
   token with the refresh cookie (rotates both cookies). Returns
   { user, token } or null. */
async function getUser(req, res, cfg) {
  const c = cookies(req);
  let user = await fetchUser(cfg, c[AT]);
  if (user) return { user, token: c[AT] };
  if (!c[RT]) return null;
  try {
    const r = await supa(cfg, '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', body: JSON.stringify({ refresh_token: c[RT] }),
    });
    if (!r.ok) { clearSession(res, req); return null; }
    const s = await r.json();
    if (!s.access_token) { clearSession(res, req); return null; }
    setSession(res, req, s);
    user = s.user && s.user.id ? { id: s.user.id, email: s.user.email || '' }
      : await fetchUser(cfg, s.access_token);
    return user ? { user, token: s.access_token } : null;
  } catch (e) { return null; }
}
/* Client version guard (v11.5): old cached clients (pre-11.5) must not
   write or delete cloud rows — an old phone re-pushing a deleted
   project and watermark/cleanup-deleting a live row was a live
   failure mode. Reads stay open so old clients can still load and
   then refresh. Header: X-TLS-Client-Version: 11.5 */
const MIN_WRITE_VERSION = [11, 5];
function clientVersionOk(req) {
  const v = String((req.headers && req.headers['x-tls-client-version']) || '');
  const m = v.match(/^(\d+)\.(\d+)/);
  if (!m) return false;
  const major = +m[1], minor = +m[2];
  return major > MIN_WRITE_VERSION[0]
    || (major === MIN_WRITE_VERSION[0] && minor >= MIN_WRITE_VERSION[1]);
}
function requireCurrentClient(req, res) {
  if (clientVersionOk(req)) return true;
  send(res, 426, { error: 'upgrade_required',
    message: 'Studio updated — refresh this page to continue syncing' });
  return false;
}
module.exports = { config, send, readBody, cookies, setSession, clearSession, supa, fetchUser, getUser, AT, RT, clientVersionOk, requireCurrentClient };
