// Cloudflare Pages Function for /api/admin
// PlayNewApps custom admin backend. Secrets live ONLY in Cloudflare Pages
// environment variables (Settings > Environment variables), never in code:
//   ADMIN_PASSWORD_SHA256  - hex SHA-256 of the admin password
//   ADMIN_SESSION_SECRET   - any long random string
//   GITHUB_TOKEN           - fine-grained token, Contents read/write, this repo only
//   GITHUB_REPO            - optional, default bilaljan99a/playnewapps-latestv
//   GITHUB_BRANCH          - optional, default main
const ALLOWED = new Set(['data/stores.json', 'data/coupons.json', 'data/categories.json']);
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
async function sha256hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function missing(env) {
  return ['ADMIN_PASSWORD_SHA256', 'ADMIN_SESSION_SECRET', 'GITHUB_TOKEN'].filter(k => !env[k]);
}
async function sessionToken(env) {
  return sha256hex(env.ADMIN_PASSWORD_SHA256 + ':' + env.ADMIN_SESSION_SECRET);
}
async function authed(request, env) {
  const h = request.headers.get('Authorization') || '';
  return h === 'Bearer ' + (await sessionToken(env));
}
function gh(env, path, opts = {}) {
  const repo = env.GITHUB_REPO || 'bilaljan99a/playnewapps-latestv';
  return fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    ...opts,
    headers: {
      'Authorization': 'Bearer ' + env.GITHUB_TOKEN,
      'Accept': 'application/vnd.github+json',
      'User-Agent': 'playnewapps-admin',
      ...(opts.headers || {})
    }
  });
}
export async function onRequestPost(context) {
  const { request, env } = context;
  const miss = missing(env);
  if (miss.length) return json({ ok: false, setup_needed: true, missing: miss }, 503);
  const body = await request.json().catch(() => ({}));
  if (body.action === 'login') {
    const hash = await sha256hex(String(body.password || ''));
    if (hash !== env.ADMIN_PASSWORD_SHA256.toLowerCase()) return json({ ok: false, error: 'Wrong password' }, 401);
    return json({ ok: true, token: await sessionToken(env) });
  }
  if (!(await authed(request, env))) return json({ ok: false, error: 'Not signed in' }, 401);
  if (body.action === 'get') {
    if (!ALLOWED.has(body.path)) return json({ ok: false, error: 'File not allowed' }, 400);
    const branch = env.GITHUB_BRANCH || 'main';
    const r = await gh(env, `${body.path}?ref=${branch}`);
    if (!r.ok) return json({ ok: false, error: 'GitHub read failed: ' + r.status }, 502);
    const data = await r.json();
    const text = decodeURIComponent(escape(atob(data.content.replace(/\n/g, ''))));
    return json({ ok: true, path: body.path, sha: data.sha, content: text });
  }
  if (body.action === 'put') {
    if (!ALLOWED.has(body.path)) return json({ ok: false, error: 'File not allowed' }, 400);
    try { JSON.parse(body.content); } catch { return json({ ok: false, error: 'Content is not valid JSON' }, 400); }
    const r = await gh(env, body.path, {
      method: 'PUT',
      body: JSON.stringify({
        message: body.message || ('Admin update ' + body.path),
        content: btoa(unescape(encodeURIComponent(body.content))),
        sha: body.sha,
        branch: env.GITHUB_BRANCH || 'main'
      })
    });
    if (!r.ok) return json({ ok: false, error: 'GitHub write failed: ' + r.status + ' ' + (await r.text()).slice(0, 200) }, 502);
    const data = await r.json();
    return json({ ok: true, sha: data.content.sha, commit: data.commit.sha });
  }
  return json({ ok: false, error: 'Unknown action' }, 400);
}
export async function onRequestGet(context) {
  const miss = missing(context.env);
  return json({ ok: miss.length === 0, setup_needed: miss.length > 0, missing: miss });
}
