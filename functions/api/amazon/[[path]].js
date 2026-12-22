// Cloudflare Pages Function: /api/amazon/*
// Amazon Auto-List tool backend, INSIDE the password-protected admin.
// Every endpoint requires the same admin session token as /api/admin
// (Authorization: Bearer <token> from admin login). No token = 401.
// Secrets (Cloudflare Pages env, same as admin): ADMIN_SESSION_SECRET,
// GITHUB_TOKEN, optional GITHUB_REPO / GITHUB_BRANCH,
// optional AMAZON_ASSOCIATE_TAG (default playnewapps-20).
// Products are saved into data/products.json in the repo (persistent,
// same file the admin Products section and public site read).

const PRODUCTS_PATH = 'data/products.json';
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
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
async function verifyToken(request, env) {
  if (!env.ADMIN_SESSION_SECRET) return null;
  const h = request.headers.get('Authorization') || '';
  if (!h.startsWith('Bearer ')) return null;
  const token = h.slice(7);
  const dot = token.lastIndexOf('.');
  if (dot < 1) return null;
  const payload = token.slice(0, dot), sig = token.slice(dot + 1);
  if (!timingSafeEqual(sig, await hmacHex(env.ADMIN_SESSION_SECRET, payload))) return null;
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
async function loadProducts(env) {
  const branch = env.GITHUB_BRANCH || 'main';
  const r = await gh(env, `${PRODUCTS_PATH}?ref=${branch}`);
  if (!r.ok) throw new Error('GitHub read failed: ' + r.status);
  const data = await r.json();
  const text = decodeURIComponent(escape(atob(data.content.replace(/\n/g, ''))));
  const parsed = JSON.parse(text);
  return { products: Array.isArray(parsed) ? parsed : [], sha: data.sha };
}
async function saveProducts(env, products, sha, message) {
  const r = await gh(env, PRODUCTS_PATH, {
    method: 'PUT',
    body: JSON.stringify({
      message,
      content: btoa(unescape(encodeURIComponent(JSON.stringify(products, null, 2) + '\n'))),
      sha, branch: env.GITHUB_BRANCH || 'main'
    })
  });
  if (!r.ok) throw new Error('GitHub write failed: ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const data = await r.json();
  return { sha: data.content.sha, commit: data.commit.sha };
}
function extractAsin(input) {
  const s = String(input || '').trim();
  if (/^[A-Z0-9]{10}$/i.test(s)) return s.toUpperCase();
  const m = s.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i) || s.match(/[?&]asin=([A-Z0-9]{10})/i);
  return m ? m[1].toUpperCase() : null;
}
function marketplaceOf(input, fallback) {
  try {
    const host = new URL(String(input)).hostname.toLowerCase();
    const m = host.match(/amazon\.([a-z.]+)$/);
    if (m) return m[1];
  } catch {}
  return fallback || 'com';
}
function decodeEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).trim();
}
function meta(html, prop) {
  const re = new RegExp('<meta[^>]+(?:property|name)=["\']' + prop + '["\'][^>]+content=["\']([^"\']*)["\']', 'i');
  const re2 = new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]+(?:property|name)=["\']' + prop + '["\']', 'i');
  const m = html.match(re) || html.match(re2);
  return m ? decodeEntities(m[1]) : '';
}
async function fetchWithTimeout(url, ms = 9000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,ar;q=0.8',
        'Upgrade-Insecure-Requests': '1'
      },
      redirect: 'follow',
      signal: ctl.signal
    });
  } finally { clearTimeout(timer); }
}
function parseAmazonHtml(html, asin, market, tag, url) {
  if (/captcha|Enter the characters you see below|Type the characters you see/i.test(html) && !meta(html, 'og:title')) return null;
  let title = meta(html, 'og:title');
  if (!title) {
    const t = html.match(/<span[^>]+id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i);
    if (t) title = decodeEntities(t[1].replace(/<[^>]+>/g, ''));
  }
  if (!title) {
    const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (t) title = decodeEntities(t[1].replace(/<[^>]+>/g, ''));
    title = title
      .replace(/\s*:\s*Buy Online.*$/i, '')
      .replace(/\s*[-|:]\s*Amazon\.[a-z.]+.*$/i, '')
      .replace(/\s*:\s*Amazon\.[a-z.]+.*$/i, '').trim();
    if (/^amazon(\.[a-z.]+)?$/i.test(title)) title = '';
  }
  title = title.replace(/\s*:\s*Amazon\.[a-z.]+.*$/i, '').trim();
  if (!title) return null;
  let image = meta(html, 'og:image');
  if (!image) {
    const im = html.match(/"hiRes"\s*:\s*"(https:[^"]+)"/) || html.match(/"large"\s*:\s*"(https:[^"]+)"/);
    if (im) image = im[1];
  }
  let price = '';
  const pm = html.match(/class=["'][^"']*a-price-whole["'][^>]*>([\d,]+)/i)
    || html.match(/"priceAmount"\s*:\s*([\d.]+)/)
    || html.match(/id=["']priceblock_ourprice["'][^>]*>([^<]+)</i);
  if (pm) price = decodeEntities(pm[1]).replace(/[^0-9.,]/g, '');
  const cur = market === 'sa' ? 'SAR ' : market === 'ae' ? 'AED ' : '$';
  const ratingM = html.match(/([\d.]+) out of 5 stars/i);
  return {
    asin, title,
    image: image || '',
    salePrice: price ? cur + price : '',
    rating: ratingM ? ratingM[1] : '',
    marketplace: market,
    affiliateUrl: url + '?tag=' + encodeURIComponent(tag),
    productUrl: url
  };
}
async function fetchAmazon(env, input) {
  let asin = extractAsin(input);
  // Short links (a.co / amzn.*) pehle resolve karen
  if (!asin && /^https?:\/\//i.test(String(input || '').trim())) {
    try {
      const r = await fetchWithTimeout(String(input).trim(), 8000);
      asin = extractAsin(r.url || '');
      if (asin && !marketplaceOf(input, '')) input = r.url;
    } catch {}
  }
  if (!asin) {
    const e = new Error('Amazon link ya ASIN samajh nahi aaya. Product page ka link paste karen (…/dp/XXXXXXXXXX).');
    e.statusCode = 400; throw e;
  }
  const market = marketplaceOf(input, env.AMAZON_MARKETPLACE || 'sa');
  const tag = env.AMAZON_ASSOCIATE_TAG || 'playnewapps-20';
  const url = `https://www.amazon.${market}/dp/${asin}`;
  // Amazon aksar server IP par captcha/block lagata hai ya jawab latka deta hai —
  // timeout ke saath 3 mukhtalif URL try karen, phir bhi na mile to 502 ki jagah
  // manual draft wapas karen taake admin title/price likh kar save kar sake.
  const tries = [
    `https://www.amazon.${market}/-/en/dp/${asin}?language=en_AE`,
    url,
    `https://www.amazon.${market}/gp/product/${asin}`
  ];
  let lastErr = '';
  for (const u of tries) {
    try {
      const r = await fetchWithTimeout(u, 9000);
      if (!r.ok) { lastErr = 'HTTP ' + r.status; continue; }
      const html = await r.text();
      const product = parseAmazonHtml(html, asin, market, tag, url);
      if (product) return product;
      lastErr = 'captcha/block';
    } catch (err) {
      lastErr = err && err.name === 'AbortError' ? 'timeout' : String(err && err.message || err);
    }
  }
  return {
    asin, title: '', image: '', salePrice: '', rating: '',
    marketplace: market,
    affiliateUrl: url + '?tag=' + encodeURIComponent(tag),
    productUrl: url,
    warning: 'Amazon ne server ko block/captcha diya (' + lastErr + '), is liye title/price auto nahi aaya. Neeche title, price aur image khud likh kar Save kar den — ASIN aur affiliate link tayyar hai.'
  };
}
function slugify(s) {
  return String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}
function normaliseProduct(env, p) {
  const asin = extractAsin(p.asin || p.affiliateUrl || p.productUrl || '');
  const title = String(p.title || '').trim();
  if (!title) throw new Error('Product title zaroori hai.');
  const market = marketplaceOf(p.affiliateUrl || p.productUrl || '', env.AMAZON_MARKETPLACE || 'com');
  const tag = env.AMAZON_ASSOCIATE_TAG || 'playnewapps-20';
  const category = String(p.category || 'Amazon Products').trim();
  return {
    id: String(p.id || ('amazon-' + (asin ? asin.toLowerCase() : slugify(title) + '-' + Date.now()))),
    title,
    description: String(p.description || '').trim(),
    category, categorySlug: slugify(category),
    store: 'Amazon', merchantName: 'Amazon',
    salePrice: String(p.salePrice || '').trim(),
    originalPrice: String(p.originalPrice || '').trim(),
    discount: String(p.discount || '').trim(),
    image: String(p.image || '').trim(),
    affiliateUrl: asin
      ? `https://www.amazon.${market}/dp/${asin}?tag=${encodeURIComponent(tag)}`
      : String(p.affiliateUrl || '').trim(),
    status: p.status === 'inactive' ? 'inactive' : 'active',
    featured: !!p.featured, isFeatured: !!p.featured,
    asin: asin || '', source: 'amazon',
    rating: String(p.rating || '').trim(),
    updatedAt: new Date().toISOString()
  };
}

export async function onRequest(context) {
  const { request, env } = context;
  const me = await verifyToken(request, env);
  if (!me) return json({ ok: false, error: 'Not signed in — pehle admin login karen.' }, 401);
  if (!env.GITHUB_TOKEN) return json({ ok: false, error: 'GITHUB_TOKEN Cloudflare mein set nahi hai.' }, 503);
  const path = new URL(request.url).pathname.replace(/^\/api\/amazon\/?/, '');
  try {
    if (request.method === 'GET' && (path === 'config' || path === '')) {
      return json({ ok: true, associateTag: env.AMAZON_ASSOCIATE_TAG || 'playnewapps-20', marketplace: env.AMAZON_MARKETPLACE || 'com', user: me.username });
    }
    if (request.method === 'GET' && path === 'list') {
      const { products } = await loadProducts(env);
      return json({ ok: true, products: products.filter(p => p.source === 'amazon' || p.asin) });
    }
    const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
    if (path === 'fetch') {
      const product = await fetchAmazon(env, body.url || body.asin || '');
      return json({ ok: true, product });
    }
    if (path === 'refetch-image') {
      const product = await fetchAmazon(env, body.url || body.asin || '');
      return json({ ok: true, image: product.image, product });
    }
    if (path === 'save' || path === 'bulk-save') {
      const incoming = path === 'save' ? [body.product || body] : (body.products || []);
      if (!Array.isArray(incoming) || !incoming.length) return json({ ok: false, error: 'Koi product nahi bheja.' }, 400);
      const { products, sha } = await loadProducts(env);
      const saved = [];
      for (const raw of incoming) {
        const rec = normaliseProduct(env, raw);
        const i = products.findIndex(x => (rec.asin && x.asin === rec.asin) || x.id === rec.id);
        if (i > -1) { rec.position = products[i].position; products[i] = { ...products[i], ...rec }; }
        else { rec.position = 1; products.unshift(rec); }
        saved.push(rec);
      }
      const res = await saveProducts(env, products, sha,
        'Admin: Amazon auto-list save ' + saved.map(s => s.asin || s.id).join(', ') + ' (by ' + me.username + ')');
      return json({ ok: true, products: saved, ...res });
    }
    if (path === 'delete') {
      const asin = extractAsin(body.asin || '');
      const id = String(body.id || '');
      const { products, sha } = await loadProducts(env);
      const next = products.filter(x => !(asin && x.asin === asin) && x.id !== id);
      if (next.length === products.length) return json({ ok: false, error: 'Product nahi mila.' }, 404);
      const res = await saveProducts(env, next, sha, 'Admin: Amazon product delete ' + (asin || id) + ' (by ' + me.username + ')');
      return json({ ok: true, ...res });
    }
    return json({ ok: false, error: 'Unknown Amazon action: ' + path }, 404);
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) }, err && err.statusCode ? err.statusCode : 502);
  }
}
