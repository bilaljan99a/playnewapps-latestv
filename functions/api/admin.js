// Cloudflare Pages Function for /api/admin
// PlayNewApps custom admin backend (Rabatigo/PromoGraal style panel).
// Secrets live ONLY in Cloudflare Pages environment variables, never in code:
//   ADMIN_USERNAME         - optional main admin username (default: bilaljan99a@gmail.com)
//   ADMIN_PASSWORD_SHA256  - hex SHA-256 of the main admin password
//   ADMIN_SESSION_SECRET   - any long random string (signs sessions)
//   GITHUB_TOKEN           - fine-grained token, Contents read/write, this repo only
//   GITHUB_REPO            - optional, default bilaljan99a/playnewapps-latestv
//   GITHUB_BRANCH          - optional, default main
//
// Added users are stored in data/users.json in the repo as
// { username, salt, hash, role, created } — hashes only, never plain
// passwords. That path is blocked from public serving by
// functions/_middleware.js (returns 404). The main admin always works via
// the env vars above, so Bilal can never be locked out by the users file.

const DATA_FILES = new Set([
  'data/stores.json', 'data/coupons.json', 'data/categories.json',
  'data/blogs.json', 'data/products.json', 'data/homepage.json', 'data/coupon-types.json',
  'data/settings.json', 'data/networks.json'
]);
const UPLOAD_RE = /^(assets\/images\/(brands|blog|products|categories|banners|site)|assets\/stores\/[a-z0-9][a-z0-9-]*)\/[a-z0-9][a-z0-9._-]*\.(png|jpg|jpeg|webp|svg|gif|ico)$/;
const STORE_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
const PAGE_RE = /^(blog\/)?[a-z0-9][a-z0-9-]*\.html$/;
const USERS_PATH = 'data/users.json';
const ACTIVITY_PATH = 'data/activity.json';
// Files whose records get created/updated stamps + activity events on save.
const TRACKED = {
  'data/stores.json': 'store', 'data/coupons.json': 'offer',
  'data/blogs.json': 'blog', 'data/products.json': 'product',
  'data/categories.json': 'category', 'data/networks.json': 'network'
};
const ACTIVITY_CAP = 10000;
const SESSION_DAYS = 7;

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

async function sha256hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function b64urlEncode(text) {
  return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(text) {
  const s = text.replace(/-/g, '+').replace(/_/g, '/');
  return decodeURIComponent(escape(atob(s + '='.repeat((4 - s.length % 4) % 4))));
}
async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function missing(env) {
  return ['ADMIN_PASSWORD_SHA256', 'ADMIN_SESSION_SECRET', 'GITHUB_TOKEN'].filter(k => !env[k]);
}
function mainUsername(env) {
  return String(env.ADMIN_USERNAME || 'bilaljan99a@gmail.com').trim().toLowerCase();
}
async function makeToken(env, username, role) {
  const payload = b64urlEncode(JSON.stringify({
    u: username, role, exp: Date.now() + SESSION_DAYS * 86400000
  }));
  return payload + '.' + await hmacHex(env.ADMIN_SESSION_SECRET, payload);
}
async function verifyToken(request, env) {
  const h = request.headers.get('Authorization') || '';
  if (!h.startsWith('Bearer ')) return null;
  const token = h.slice(7);
  const dot = token.lastIndexOf('.');
  if (dot < 1) return null;
  const payload = token.slice(0, dot), sig = token.slice(dot + 1);
  const want = await hmacHex(env.ADMIN_SESSION_SECRET, payload);
  if (!timingSafeEqual(sig, want)) return null;
  try {
    const data = JSON.parse(b64urlDecode(payload));
    if (!data.u || !data.exp || data.exp < Date.now()) return null;
    return { username: data.u, role: data.role === 'admin' ? 'admin' : 'user' };
  } catch { return null; }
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
async function ghGetFile(env, path) {
  const branch = env.GITHUB_BRANCH || 'main';
  const r = await gh(env, `${path}?ref=${branch}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('GitHub read failed: ' + r.status);
  const data = await r.json();
  if (data.content) {
    return { sha: data.sha, text: decodeURIComponent(escape(atob(data.content.replace(/\n/g, '')))) };
  }
  // GitHub Contents API returns empty content (encoding "none") for files
  // over 1 MB — data/coupons.json crossed that on 28 Dec 2026, so admin
  // JSON.parse('') failed with "Unexpected end of JSON input" and showed
  // Offers/Categories 0. Fetch the raw file via download_url instead.
  if (!data.download_url) throw new Error('GitHub read failed: no content for ' + path);
  const raw = await fetch(data.download_url, {
    headers: { 'Authorization': 'Bearer ' + env.GITHUB_TOKEN, 'User-Agent': 'playnewapps-admin' }
  });
  if (!raw.ok) throw new Error('GitHub raw read failed: ' + raw.status);
  return { sha: data.sha, text: await raw.text() };
}
async function ghGetSha(env, path) {
  // SHA only, never decode the body: decoding a binary image as UTF-8 text
  // throws, which used to make an existing logo look missing, so the upload
  // PUT went out without a sha and GitHub rejected it (admin showed 502).
  const branch = env.GITHUB_BRANCH || 'main';
  const r = await gh(env, `${path}?ref=${branch}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('GitHub check failed: ' + r.status);
  const data = await r.json();
  return data.sha || null;
}
async function ghPutFile(env, path, text, sha, message) {
  const r = await gh(env, path, {
    method: 'PUT',
    body: JSON.stringify({
      message: message || ('Admin update ' + path),
      content: btoa(unescape(encodeURIComponent(text))),
      ...(sha ? { sha } : {}),
      branch: env.GITHUB_BRANCH || 'main'
    })
  });
  if (!r.ok) throw new Error('GitHub write failed: ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const data = await r.json();
  return { sha: data.content.sha, commit: data.commit.sha };
}

async function ghPutBinary(env, path, base64, sha, message) {
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await gh(env, path, {
        method: 'PUT',
        body: JSON.stringify({
          message: message || ('Admin upload ' + path),
          content: base64,
          ...(sha ? { sha } : {}),
          branch: env.GITHUB_BRANCH || 'main'
        })
      });
      if (r.ok) {
        const data = await r.json();
        return { sha: data.content.sha, commit: data.commit.sha };
      }
      const detail = (await r.text()).slice(0, 200);
      // 409/422 usually means the file exists and the sha was stale/missing:
      // re-read the current sha and retry once instead of failing the upload.
      if ((r.status === 409 || r.status === 422) && attempt === 0) {
        sha = await ghGetSha(env, path).catch(() => sha);
        continue;
      }
      lastErr = new Error('Upload failed (GitHub ' + r.status + '). Purana logo mehfooz hai, dobara try karen. ' + detail);
      if (r.status < 500) break;
    } catch (e) {
      lastErr = e;
      // A network/5xx failure may still have committed; check before retrying.
      const nowSha = await ghGetSha(env, path).catch(() => null);
      if (nowSha && nowSha !== sha) return { sha: nowSha, commit: '' };
      sha = nowSha || sha;
    }
  }
  throw lastErr || new Error('Upload failed. Purana logo mehfooz hai, dobara try karen.');
}
function parsePage(html) {
  const title = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
  const meta = (html.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1] || '';
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const h1 = (html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '';
  return { title: title.trim(), metaDescription: meta, h1: h1.replace(/<[^>]+>/g, '').trim(), mainHtml: main ? main[1] : null };
}
function splicePage(html, fields) {
  let out = html;
  if (typeof fields.title === 'string' && fields.title.trim()) {
    const escT = fields.title.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;');
    out = out.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escT + '</title>');
    out = out.replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/i, '$1' + escT.replace(/"/g, '&quot;') + '$2');
  }
  if (typeof fields.metaDescription === 'string') {
    const escM = fields.metaDescription.trim().replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    if (/<meta\s+name="description"/i.test(out)) {
      out = out.replace(/(<meta\s+name="description"\s+content=")[^"]*(")/i, '$1' + escM + '$2');
    }
    out = out.replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/i, '$1' + escM + '$2');
  }
  if (typeof fields.mainHtml === 'string') {
    if (!/<main\b[^>]*>[\s\S]*?<\/main>/i.test(out)) throw new Error('Page has no <main> section to edit');
    out = out.replace(/(<main\b[^>]*>)[\s\S]*?(<\/main>)/i, (m, open, close) => open + fields.mainHtml + close);
  }
  return out;
}

/* ---------- Activity tracking: date + user on every add/update/delete ----------
   On each tracked data save the server diffs old vs new records by id:
   new records get createdAt/createdBy, changed records get
   updatedAt/updatedBy (created stamps are preserved), and every
   add/update/delete is appended to data/activity.json so deletes stay
   countable in user reports. Old records without stamps keep none —
   the panel shows "Date not recorded" instead of inventing a date. */
function recordKey(r) {
  if (!r || typeof r !== 'object') return null;
  const k = r.id || r.slug || r.name;
  return k ? String(k) : null;
}
function recordName(type, r) {
  return String((r && (r.name || r.title || r.id || r.slug)) || '').slice(0, 160);
}
function comparable(r) {
  const c = { ...r };
  delete c.createdAt; delete c.createdBy; delete c.updatedAt; delete c.updatedBy;
  delete c.position; // reordering alone is not an "update"
  return JSON.stringify(c);
}
function stampAndDiff(type, oldArr, newArr, username, nowIso) {
  const events = [];
  const oldMap = new Map();
  for (const r of oldArr) { const k = recordKey(r); if (k && !oldMap.has(k)) oldMap.set(k, r); }
  const seen = new Set();
  for (const r of newArr) {
    if (!r || typeof r !== 'object') continue;
    const k = recordKey(r);
    if (!k) continue;
    seen.add(k);
    const old = oldMap.get(k);
    if (!old) {
      if (!r.createdAt) { r.createdAt = nowIso; r.createdBy = username; }
      events.push({ at: nowIso, user: username, action: 'add', type, id: k, name: recordName(type, r) });
    } else {
      if (old.createdAt && !r.createdAt) { r.createdAt = old.createdAt; r.createdBy = old.createdBy || ''; }
      if (old.updatedAt && !r.updatedAt) { r.updatedAt = old.updatedAt; r.updatedBy = old.updatedBy || ''; }
      if (comparable(old) !== comparable(r)) {
        r.updatedAt = nowIso; r.updatedBy = username;
        events.push({ at: nowIso, user: username, action: 'update', type, id: k, name: recordName(type, r) });
      }
    }
  }
  for (const [k, old] of oldMap) {
    if (!seen.has(k)) events.push({ at: nowIso, user: username, action: 'delete', type, id: k, name: recordName(type, old) });
  }
  return events;
}
async function appendActivity(env, events) {
  if (!events.length) return true;
  try {
    const f = await ghGetFile(env, ACTIVITY_PATH).catch(() => null);
    let log = [];
    if (f) { try { const p = JSON.parse(f.text); if (Array.isArray(p)) log = p; } catch {} }
    log.push(...events);
    if (log.length > ACTIVITY_CAP) log = log.slice(log.length - ACTIVITY_CAP);
    await ghPutFile(env, ACTIVITY_PATH, JSON.stringify(log, null, 1) + '\n',
      f ? f.sha : null, 'Admin: activity log (' + events.length + ' event' + (events.length === 1 ? '' : 's') + ')');
    return true;
  } catch { return false; }
}

async function loadUsers(env) {
  try {
    const f = await ghGetFile(env, USERS_PATH);
    if (!f) return { users: [], sha: null };
    const parsed = JSON.parse(f.text);
    return { users: Array.isArray(parsed) ? parsed : [], sha: f.sha };
  } catch {
    return { users: [], sha: null };
  }
}
async function saveUsers(env, users, sha, message) {
  return ghPutFile(env, USERS_PATH, JSON.stringify(users, null, 2) + '\n', sha, message);
}
function publicUser(u) {
  return { username: u.username, email: u.email || '', firstName: u.firstName || '', lastName: u.lastName || '', role: u.role === 'admin' ? 'admin' : 'user', created: u.created || null };
}
async function hashPassword(password) {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = [...saltBytes].map(b => b.toString(16).padStart(2, '0')).join('');
  return { salt, hash: await sha256hex(salt + ':' + password) };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const miss = missing(env);
  if (miss.length) return json({ ok: false, setup_needed: true, missing: miss }, 503);
  const body = await request.json().catch(() => ({}));

  if (body.action === 'login') {
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    // Main admin via env vars — always works, never locked out.
    if (username === mainUsername(env)) {
      const hash = await sha256hex(password);
      if (timingSafeEqual(hash, env.ADMIN_PASSWORD_SHA256.toLowerCase())) {
        return json({ ok: true, token: await makeToken(env, username, 'admin'), username, role: 'admin' });
      }
      return json({ ok: false, error: 'Wrong username or password' }, 401);
    }
    const { users } = await loadUsers(env);
    const user = users.find(u => String(u.username || '').toLowerCase() === username);
    if (user && user.salt && user.hash) {
      const hash = await sha256hex(user.salt + ':' + password);
      if (timingSafeEqual(hash, String(user.hash).toLowerCase())) {
        const role = user.role === 'admin' ? 'admin' : 'user';
        return json({ ok: true, token: await makeToken(env, username, role), username, role });
      }
    }
    return json({ ok: false, error: 'Wrong username or password' }, 401);
  }

  const me = await verifyToken(request, env);
  if (!me) return json({ ok: false, error: 'Not signed in' }, 401);
  const isAdmin = me.role === 'admin';

  try {
    if (body.action === 'whoami') {
      return json({ ok: true, username: me.username, role: me.role, mainAdmin: me.username === mainUsername(env) });
    }

    if (body.action === 'get') {
      if (body.path === '_redirects') {
        const f = await ghGetFile(env, '_redirects');
        if (!f) return json({ ok: false, error: '_redirects not found' }, 404);
        return json({ ok: true, path: body.path, sha: f.sha, content: f.text });
      }
      if (!DATA_FILES.has(body.path)) return json({ ok: false, error: 'File not allowed' }, 400);
      const f = await ghGetFile(env, body.path);
      if (!f) return json({ ok: false, error: 'File not found' }, 404);
      return json({ ok: true, path: body.path, sha: f.sha, content: f.text });
    }

    if (body.action === 'put') {
      if (body.path === '_redirects') {
        if (!isAdmin) return json({ ok: false, error: 'Only admin can edit redirects' }, 403);
        const text = String(body.content || '');
        if (text.length > 200000) return json({ ok: false, error: 'Redirects file too large' }, 400);
        const bad = text.split('\n').find(line => {
          const t = line.trim();
          return t && !t.startsWith('#') && !/^\/\S+\s+\/\S*\s+(301|302|307|308)$/.test(t) && !/^\/\S+\s+https?:\/\/\S+\s+(301|302|307|308)$/.test(t);
        });
        if (bad) return json({ ok: false, error: 'Bad redirect line: ' + bad.slice(0, 80) }, 400);
        const res = await ghPutFile(env, '_redirects', text, body.sha, (body.message || 'Admin: update redirects') + ' (by ' + me.username + ')');
        return json({ ok: true, ...res });
      }
      if (!DATA_FILES.has(body.path)) return json({ ok: false, error: 'File not allowed' }, 400);
      let parsed;
      try { parsed = JSON.parse(body.content); } catch { return json({ ok: false, error: 'Content is not valid JSON' }, 400); }
      let content = body.content, events = [];
      const trackType = TRACKED[body.path];
      if (trackType && Array.isArray(parsed)) {
        try {
          const oldFile = await ghGetFile(env, body.path).catch(() => null);
          const oldArr = oldFile ? JSON.parse(oldFile.text) : [];
          if (Array.isArray(oldArr)) {
            events = stampAndDiff(trackType, oldArr, parsed, me.username, new Date().toISOString());
            content = JSON.stringify(parsed, null, 2) + '\n';
          }
        } catch { events = []; content = body.content; }
      }
      const res = await ghPutFile(env, body.path, content, body.sha, (body.message || 'Admin: update ' + body.path) + ' (by ' + me.username + ')');
      const activitySaved = await appendActivity(env, events);
      return json({ ok: true, ...res, events: events.length, activitySaved });
    }

    if (body.action === 'upload') {
      const path = String(body.path || '').toLowerCase();
      if (!UPLOAD_RE.test(path)) return json({ ok: false, error: 'Upload path not allowed. Use assets/stores/<store>/name.png or assets/images/blog|products|categories|banners|site/name.png' }, 400);
      const b64 = String(body.contentBase64 || '');
      if (!b64 || b64.length > 2800000) return json({ ok: false, error: 'Image missing or too large (max about 2 MB)' }, 400);
      if (!/^[A-Za-z0-9+/=\s]+$/.test(b64)) return json({ ok: false, error: 'Image data is not valid base64' }, 400);
      const existingSha = await ghGetSha(env, path).catch(() => null);
      const res = await ghPutBinary(env, path, b64.replace(/\s/g, ''), existingSha,
        'Admin: upload ' + path + ' (by ' + me.username + ')');
      return json({ ok: true, path: '/' + path, ...res });
    }

    if (body.action === 'ensure_store_folder') {
      const slug = String(body.slug || '').trim().toLowerCase();
      if (!STORE_SLUG_RE.test(slug)) return json({ ok: false, error: 'Store slug sahi nahi hai.' }, 400);
      const keepPath = 'assets/stores/' + slug + '/.gitkeep';
      const existingSha = await ghGetSha(env, keepPath).catch(() => null);
      if (existingSha) return json({ ok: true, path: '/assets/stores/' + slug + '/', created: false });
      const res = await ghPutFile(env, keepPath,
        'Store images for ' + slug + ' live in this folder (logo, offer and page images).\n',
        null, 'Admin: create assets folder for store ' + slug + ' (by ' + me.username + ')');
      return json({ ok: true, path: '/assets/stores/' + slug + '/', created: true, ...res });
    }

    if (body.action === 'page_get') {
      const path = String(body.path || '');
      if (!PAGE_RE.test(path)) return json({ ok: false, error: 'Page path not allowed' }, 400);
      const f = await ghGetFile(env, path);
      if (!f) return json({ ok: false, error: 'Page not found: ' + path }, 404);
      return json({ ok: true, path, sha: f.sha, ...parsePage(f.text) });
    }

    if (body.action === 'page_put') {
      const path = String(body.path || '');
      if (!PAGE_RE.test(path)) return json({ ok: false, error: 'Page path not allowed' }, 400);
      if (path === 'admin.html') return json({ ok: false, error: 'Admin page cannot be edited from the panel' }, 400);
      const f = await ghGetFile(env, path);
      if (!f) return json({ ok: false, error: 'Page not found: ' + path }, 404);
      if (body.sha && body.sha !== f.sha) return json({ ok: false, error: 'Page changed since you opened it. Reload the editor and try again.' }, 409);
      const html = splicePage(f.text, body);
      if (html.length > 900000) return json({ ok: false, error: 'Page too large after edit' }, 400);
      const res = await ghPutFile(env, path, html, f.sha,
        (body.message || 'Admin: edit page ' + path) + ' (by ' + me.username + ')');
      await appendActivity(env, [{ at: new Date().toISOString(), user: me.username, action: 'update', type: path.startsWith('blog/') ? 'blog' : 'page', id: path, name: path }]);
      return json({ ok: true, path, ...res });
    }

    if (body.action === 'page_create') {
      const path = String(body.path || '');
      if (!PAGE_RE.test(path) || path === 'admin.html') return json({ ok: false, error: 'Page path not allowed' }, 400);
      const existing = await ghGetFile(env, path).catch(() => null);
      if (existing) return json({ ok: false, error: 'Page already exists: ' + path }, 409);
      const title = String(body.title || 'New Page').trim();
      const escT = title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const meta = String(body.metaDescription || '').trim().replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      const slug = path.replace(/\.html$/, ''); const storeSlug = slug.replace(/-coupons$/, ''); const storeName = storeSlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      const html = '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="UTF-8">\n' +
        '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
        '<title>' + escT + '</title>\n<meta name="description" content="' + meta + '">\n' +
        '<link rel="canonical" href="https://www.playnewapps.store/' + slug + '">\n' +
        '<link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">\n' +
        '<link rel="stylesheet" href="/assets/css/style.min.css">\n<script src="https://cdn.tailwindcss.com"></script>\n<link rel="stylesheet" href="/assets/css/coupon-theme.css?v=20261220-1">\n<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">\n<link rel="stylesheet" href="/assets/css/i18n-rtl.css?v=20261219-6">\n<link rel="icon" type="image/png" href="/assets/images/favicon.png">\n<link rel="apple-touch-icon" href="/assets/images/favicon.png">\n</head>\n<body>\n' +
        '<header class="bg-white border-b border-slate-200 sticky top-0 z-50"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="flex items-center justify-between h-16"><a href="/" class="flex items-center gap-3"><img src="/assets/images/logo.svg" alt="PlayNewApps Logo" class="h-9 w-auto"><span class="font-extrabold text-xl text-slate-900">PlayNewApps</span></a><nav class="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-700"><a href="/">Home</a><a href="/stores">Stores</a><a href="/products">Products</a><a href="/coupons">Coupons</a><a href="/reviews">Reviews</a><a href="/blog">Blog</a></nav></div></div></header>\n' +
        '<main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 main-content" id="main-content"><section class="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6 text-center"><img src="/assets/stores/' + storeSlug + '/logo.png" alt="' + storeName + '" class="h-20 w-auto mx-auto object-contain" onerror="this.remove()"><h1 class="text-3xl font-extrabold text-slate-900 mt-3">' + storeName + '</h1></section><article class="pna-guide bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-8">\n' + String(body.mainHtml || '<h1>' + escT + '</h1>') + '\n</article></main>\n' +
        '<footer class="bg-slate-900 text-slate-400 py-12 border-t border-slate-800"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><p class="text-xs text-slate-500 text-center">&copy; 2026 PlayNewApps. All rights reserved.</p></div></footer>\n' +
        '<script src="/assets/js/i18n.js?v=20261219-3"></script>\n<script src="/assets/js/store-offers.js?v=20261220-2" data-store="' + slug.replace(/-coupons$/, '') + '" defer></script>\n<script src="/assets/js/script.min.js?v=20261219-4" defer></script>\n<script src="/assets/js/site-settings.js?v=20261219-5" defer></script>\n</body>\n</html>\n';
      const res = await ghPutFile(env, path, html, null,
        (body.message || 'Admin: create page ' + path) + ' (by ' + me.username + ')');
      await appendActivity(env, [{ at: new Date().toISOString(), user: me.username, action: 'add', type: path.startsWith('blog/') ? 'blog' : 'page', id: path, name: title.slice(0, 160) }]);
      return json({ ok: true, path, ...res });
    }

    if (body.action === 'activity_log') {
      const f = await ghGetFile(env, ACTIVITY_PATH).catch(() => null);
      let events = [];
      if (f) { try { const p = JSON.parse(f.text); if (Array.isArray(p)) events = p; } catch {} }
      return json({ ok: true, events });
    }

    if (body.action === 'activity') {
      const repo = env.GITHUB_REPO || 'bilaljan99a/playnewapps-latestv';
      const branch = env.GITHUB_BRANCH || 'main';
      const r = await fetch(`https://api.github.com/repos/${repo}/commits?sha=${branch}&per_page=25`, {
        headers: {
          'Authorization': 'Bearer ' + env.GITHUB_TOKEN,
          'Accept': 'application/vnd.github+json',
          'User-Agent': 'playnewapps-admin'
        }
      });
      if (!r.ok) return json({ ok: false, error: 'GitHub commits failed: ' + r.status }, 502);
      const commits = await r.json();
      return json({
        ok: true,
        commits: commits.map(c => ({
          sha: (c.sha || '').slice(0, 7),
          message: ((c.commit && c.commit.message) || '').split('\n')[0],
          author: (c.commit && c.commit.author && c.commit.author.name) || '',
          date: (c.commit && c.commit.author && c.commit.author.date) || ''
        }))
      });
    }

    // ---- Users & Access (admin only, except changing own password) ----
    if (body.action === 'users_list') {
      if (!isAdmin) return json({ ok: false, error: 'Only admin can manage users' }, 403);
      const { users } = await loadUsers(env);
      return json({
        ok: true,
        mainAdmin: { username: mainUsername(env), email: mainUsername(env), firstName: '', lastName: '', role: 'admin', created: null, main: true },
        users: users.map(publicUser)
      });
    }
    if (body.action === 'users_add') {
      if (!isAdmin) return json({ ok: false, error: 'Only admin can manage users' }, 403);
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      const role = body.role === 'admin' ? 'admin' : 'user';
      if (!/^[a-z0-9._@-]{3,64}$/.test(username)) return json({ ok: false, error: 'Username must be 3-64 characters: letters, numbers, dot, dash, underscore, or an email address' }, 400);
      if (username === mainUsername(env)) return json({ ok: false, error: 'That is the main admin username' }, 400);
      if (password.length < 6) return json({ ok: false, error: 'Password must be at least 6 characters' }, 400);
      const { users, sha } = await loadUsers(env);
      if (users.some(u => String(u.username || '').toLowerCase() === username)) {
        return json({ ok: false, error: 'Username already exists' }, 400);
      }
      const { salt, hash } = await hashPassword(password);
      users.push({ username, email: String(body.email || '').trim(), firstName: String(body.firstName || '').trim(), lastName: String(body.lastName || '').trim(), salt, hash, role, created: new Date().toISOString() });
      await saveUsers(env, users, sha, 'Admin: add user ' + username);
      return json({ ok: true, user: publicUser(users[users.length - 1]) });
    }

    if (body.action === 'users_update') {
      if (!isAdmin) return json({ ok: false, error: 'Only admin can manage users' }, 403);
      const username = String(body.currentUsername || body.username || '').trim().toLowerCase();
      if (username === mainUsername(env)) return json({ ok: false, error: 'Main admin is set in Cloudflare, not here' }, 400);
      const { users, sha } = await loadUsers(env);
      const user = users.find(u => String(u.username || '').toLowerCase() === username);
      if (!user) return json({ ok: false, error: 'User not found' }, 404);
      user.email = String(body.email || '').trim();
      user.firstName = String(body.firstName || '').trim();
      user.lastName = String(body.lastName || '').trim();
      if (username !== me.username) user.role = body.role === 'admin' ? 'admin' : 'user';
      await saveUsers(env, users, sha, 'Admin: update user ' + username);
      return json({ ok: true, user: publicUser(user) });
    }
    if (body.action === 'users_delete') {
      if (!isAdmin) return json({ ok: false, error: 'Only admin can manage users' }, 403);
      const username = String(body.username || '').trim().toLowerCase();
      if (username === mainUsername(env)) return json({ ok: false, error: 'Main admin cannot be deleted' }, 400);
      if (username === me.username) return json({ ok: false, error: 'You cannot delete your own account' }, 400);
      const { users, sha } = await loadUsers(env);
      const next = users.filter(u => String(u.username || '').toLowerCase() !== username);
      if (next.length === users.length) return json({ ok: false, error: 'User not found' }, 404);
      await saveUsers(env, next, sha, 'Admin: delete user ' + username);
      return json({ ok: true });
    }
    if (body.action === 'users_set_password') {
      const username = String(body.username || me.username).trim().toLowerCase();
      const password = String(body.password || '');
      if (password.length < 6) return json({ ok: false, error: 'Password must be at least 6 characters' }, 400);
      if (username === mainUsername(env)) {
        return json({ ok: false, error: 'Main admin password is set in Cloudflare (ADMIN_PASSWORD_SHA256), not here' }, 400);
      }
      if (!isAdmin && username !== me.username) return json({ ok: false, error: 'Only admin can change other users' }, 403);
      const { users, sha } = await loadUsers(env);
      const user = users.find(u => String(u.username || '').toLowerCase() === username);
      if (!user) return json({ ok: false, error: 'User not found' }, 404);
      const { salt, hash } = await hashPassword(password);
      user.salt = salt; user.hash = hash;
      await saveUsers(env, users, sha, 'Admin: password change ' + username);
      return json({ ok: true });
    }
    if (body.action === 'users_set_role') {
      if (!isAdmin) return json({ ok: false, error: 'Only admin can manage users' }, 403);
      const username = String(body.username || '').trim().toLowerCase();
      if (username === me.username) return json({ ok: false, error: 'You cannot change your own role' }, 400);
      const { users, sha } = await loadUsers(env);
      const user = users.find(u => String(u.username || '').toLowerCase() === username);
      if (!user) return json({ ok: false, error: 'User not found' }, 404);
      user.role = body.role === 'admin' ? 'admin' : 'user';
      await saveUsers(env, users, sha, 'Admin: role change ' + username);
      return json({ ok: true, user: publicUser(user) });
    }
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) }, 502);
  }

  return json({ ok: false, error: 'Unknown action' }, 400);
}

export async function onRequestGet(context) {
  const miss = missing(context.env);
  return json({ ok: miss.length === 0, setup_needed: miss.length > 0, missing: miss });
}
