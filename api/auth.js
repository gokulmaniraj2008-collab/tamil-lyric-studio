'use strict';
/* Login — Supabase Auth via Vercel direct connection (no key paste).
   POST {action:'signup'|'signin', email, password}
   POST {action:'session', access_token, refresh_token}  (Google/email-link callback)
   POST {action:'signout'}
   GET  ?me=1        -> {user:{id,email}} or 401
   GET  ?providers=1 -> {email:bool, google:bool}
   GET  ?google=1    -> {url} Supabase OAuth authorize URL (redirect back to studio)
   Tokens are stored in httpOnly cookies; never returned in JSON. */
const { config, send, readBody, setSession, clearSession, supa, fetchUser, getUser, cookies, AT } = require('./_lib');

const emailOk = e => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;

module.exports = async (req, res) => {
  const cfg = config();
  if (!cfg.key) return send(res, 501, { error: 'direct_not_configured', message: 'Set SUPABASE_ANON_KEY in Vercel Environment Variables' });
  const q = new URL(req.url, 'http://x').searchParams;
  try {
    if (req.method === 'GET' && q.get('me')) {
      const auth = await getUser(req, res, cfg);
      if (!auth) return send(res, 401, { error: 'not_logged_in', message: 'Not logged in' });
      return send(res, 200, { user: auth.user });
    }
    if (req.method === 'GET' && q.get('providers')) {
      const r = await supa(cfg, '/auth/v1/settings', { method: 'GET' });
      if (!r.ok) return send(res, 502, { error: 'upstream', message: 'Auth settings unavailable' });
      const s = await r.json();
      return send(res, 200, { email: !!(s.external && s.external.email), google: !!(s.external && s.external.google) });
    }
    if (req.method === 'GET' && q.get('google')) {
      const host = req.headers['x-forwarded-host'] || req.headers.host || '';
      const proto = req.headers['x-forwarded-proto'] || 'https';
      const back = proto + '://' + host + '/';
      const url = cfg.base + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(back);
      return send(res, 200, { url });
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return send(res, 405, { error: 'method', message: 'Method not allowed' });
    }
    let body;
    try { body = JSON.parse(await readBody(req, 16384)); }
    catch (e) { return send(res, e.status || 400, { error: 'bad_body', message: 'Invalid request' }); }

    if (body.action === 'signout') {
      const token = cookies(req)[AT];
      if (token) { try { await supa(cfg, '/auth/v1/logout', { method: 'POST', body: '{}' }, token); } catch (e) {} }
      clearSession(res, req);
      return send(res, 200, { ok: true });
    }
    if (body.action === 'session') {
      /* Tokens arrived in the URL fragment from Supabase (Google / email
         confirm link). Verify before trusting, then move to httpOnly cookies. */
      if (typeof body.access_token !== 'string' || body.access_token.length > 4096)
        return send(res, 400, { error: 'bad_token', message: 'Invalid session' });
      const user = await fetchUser(cfg, body.access_token);
      if (!user) return send(res, 401, { error: 'bad_token', message: 'Session not valid — sign in again' });
      setSession(res, req, {
        access_token: body.access_token,
        refresh_token: typeof body.refresh_token === 'string' ? body.refresh_token : '',
        expires_in: Math.min(Math.max(parseInt(body.expires_in, 10) || 3600, 60), 86400),
      });
      return send(res, 200, { ok: true, user });
    }
    if (body.action === 'signup' || body.action === 'signin') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!emailOk(email)) return send(res, 400, { error: 'bad_email', message: 'Enter a valid email' });
      if (password.length < 6 || password.length > 200)
        return send(res, 400, { error: 'bad_password', message: 'Password must be at least 6 characters' });
      const path = body.action === 'signup' ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password';
      const r = await supa(cfg, path, { method: 'POST', body: JSON.stringify({ email, password }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        const msg = data.msg || data.message || data.error_description || 'Sign in failed';
        return send(res, r.status === 400 || r.status === 422 ? 400 : r.status,
          { error: 'auth', message: /invalid login credentials/i.test(msg) ? 'Wrong email or password' : msg });
      }
      if (data.access_token) {
        setSession(res, req, data);
        const user = data.user && data.user.id ? { id: data.user.id, email: data.user.email || email }
          : await fetchUser(cfg, data.access_token);
        return send(res, 200, { ok: true, user });
      }
      /* Signup with email confirmation on: no session yet. */
      return send(res, 200, { ok: true, needsConfirm: true,
        message: 'Account created — check your email to confirm, then sign in' });
    }
    return send(res, 400, { error: 'bad_action', message: 'Unknown action' });
  } catch (e) {
    return send(res, 502, { error: 'upstream', message: 'Login service unreachable' });
  }
};
