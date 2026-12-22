// Code-hide sanitiser: coupon code values must never appear in visible text
// (offer title/description, store text/FAQ/meta, page HTML). The code itself
// stays only in the coupon's `code` field, revealed by the Show Code button.
const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..');
const couponsPath = path.join(rootDir, 'data', 'coupons.json');
const storesPath = path.join(rootDir, 'data', 'stores.json');
const coupons = JSON.parse(fs.readFileSync(couponsPath, 'utf8'));

// Codes that are ordinary words / product or brand names: removing every
// occurrence would mangle normal text (e.g. "First app order", "Lenovo").
// For these, only explicit "code XXX" phrasing is cleaned.
const GENERIC_CODES = new Set([
  'FIRST', 'SAVE', 'DEAL', 'SALE', 'FREE', 'TRUST', 'WELCOME', 'NEWUSER',
  'LENOVO', 'MICROFIBER', 'DEEPNOSTALGIA', 'LIVEMEMORY', 'NO CODE NEEDED',
]);

function sanitizeCurrency(str) {
  if (!str) return str;
  return str
    .replace(/US\s*\$/gi, '$')
    .replace(/USD\s*\$/gi, '$')
    .replace(/US\s*(\$\d+)/gi, '$1')
    .replace(/\bUSD\s+(\d+)/gi, '$$$1')
    .replace(/(\$\d+)\s*USD\b/gi, '$1');
}

function cleanCodeInText(text, code) {
  if (!text || typeof text !== 'string') return text;
  let res = sanitizeCurrency(text);
  if (!code || typeof code !== 'string' || code.trim().length < 2) return res;
  const trimmed = code.trim();
  const esc = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  res = res.replace(new RegExp(`(?:use\\s+)?(?:promo\\s+|coupon\\s+)?code\\s*[:=-]?\\s*${esc}\\b\\s*(?:at\\s+checkout)?`, 'gi'), 'the coupon code');
  res = res.replace(new RegExp(`with\\s+(?:promo\\s+|coupon\\s+)?code\\s*[:=-]?\\s*${esc}\\b`, 'gi'), 'with the coupon code');
  if (!GENERIC_CODES.has(trimmed.toUpperCase())) {
    res = res.replace(new RegExp(`\\b${esc}\\b`, 'g'), 'the coupon code');
  }
  return res.replace(/\s{2,}/g, ' ').replace(/\s+([,;:!?])/g, '$1').trim();
}

// Fix awkward leftovers from earlier replacements ("coupon code the code").
function cleanAwkward(text) {
  if (!text || typeof text !== 'string') return text;
  return text
    .replace(/coupon code the code/gi, 'the coupon code')
    .replace(/promo code the code/gi, 'the promo code')
    .replace(/\bcode the code\b/gi, 'the coupon code')
    .replace(/the the code for your money/gi, 'the best value for your money')
    .replace(/is the coupon code for/gi, 'is available for')
    .replace(/is the code for/gi, 'is available for')
    .replace(/the coupon code(or|during|for|at|to)\b/gi, 'the coupon code $1')
    .replace(/with discount,/gi, 'with a discount,')
    .replace(/with, and/gi, 'and');
}

function storeIdOf(c) {
  if (c.store && typeof c.store === 'object') return c.store.id;
  return c.storeId || c.storeSlug || null;
}

// 1) Coupons: title / description / terms / badges
let modifiedCoupons = 0;
for (const c of coupons) {
  const before = JSON.stringify([c.title, c.description, c.terms, c.badges]);
  c.title = cleanAwkward(cleanCodeInText(c.title, c.code));
  c.description = cleanAwkward(cleanCodeInText(c.description, c.code));
  if (c.terms) c.terms = cleanAwkward(cleanCodeInText(c.terms, c.code));
  if (Array.isArray(c.badges)) c.badges = c.badges.map(b => cleanCodeInText(b, c.code));
  if (c.discount) c.discount = sanitizeCurrency(c.discount);
  if (JSON.stringify([c.title, c.description, c.terms, c.badges]) !== before) modifiedCoupons++;
}
fs.writeFileSync(couponsPath, JSON.stringify(coupons, null, 2), 'utf8');

const codesByStore = new Map();
const allCodes = new Set();
for (const c of coupons) {
  if (!c.code || !String(c.code).trim()) continue;
  allCodes.add(String(c.code).trim());
  const sid = storeIdOf(c);
  if (sid) {
    if (!codesByStore.has(sid)) codesByStore.set(sid, new Set());
    codesByStore.get(sid).add(String(c.code).trim());
  }
}

// 2) Stores: visible text fields (never embedded coupon `code`, ids, URLs).
const SKIP_KEYS = new Set(['id', 'code', 'logo', 'website', 'storeUrl', 'affiliateLink', 'affiliateUrl', 'icon', 'image', 'banner', 'slug']);
let modifiedStores = 0;
if (fs.existsSync(storesPath)) {
  const stores = JSON.parse(fs.readFileSync(storesPath, 'utf8'));
  const walk = (obj, codes) => {
    let changed = false;
    for (const [k, v] of Object.entries(obj)) {
      if (SKIP_KEYS.has(k)) continue;
      if (typeof v === 'string') {
        let nv = v;
        for (const code of codes) nv = cleanCodeInText(nv, code);
        nv = cleanAwkward(nv);
        if (nv !== v) { obj[k] = nv; changed = true; }
      } else if (v && typeof v === 'object') {
        if (walk(v, codes)) changed = true;
      }
    }
    return changed;
  };
  for (const s of stores) {
    const codes = [...(codesByStore.get(s.id) || [])];
    if (Array.isArray(s.coupons)) for (const c of s.coupons) if (c && c.code) codes.push(String(c.code).trim());
    if (walk(s, [...new Set(codes)])) modifiedStores++;
  }
  fs.writeFileSync(storesPath, JSON.stringify(stores, null, 2), 'utf8');
}

// Codes embedded only in stores.json also count for HTML cleaning.
if (fs.existsSync(storesPath)) {
  for (const s of JSON.parse(fs.readFileSync(storesPath, 'utf8'))) {
    if (Array.isArray(s.coupons)) for (const c of s.coupons) if (c && c.code) allCodes.add(String(c.code).trim());
  }
}

// 3) Root HTML pages: visible text only (skip tags/attributes, script, style).
let modifiedHtml = 0;
const sortedCodes = [...allCodes].filter(c => c.length >= 3 && !GENERIC_CODES.has(c.toUpperCase()))
  .sort((a, b) => b.length - a.length);
for (const file of fs.readdirSync(rootDir)) {
  if (!file.endsWith('.html')) continue;
  const filePath = path.join(rootDir, file);
  const original = fs.readFileSync(filePath, 'utf8');
  let inScriptOrStyle = false;
  const parts = original.split(/(<[^>]+>)/g);
  const cleaned = parts.map(part => {
    if (part.startsWith('<')) {
      if (/^<(script|style)[\s>]/i.test(part)) inScriptOrStyle = true;
      if (/^<\/(script|style)>/i.test(part)) inScriptOrStyle = false;
      if (/^<meta\b/i.test(part) && /(description|og:|twitter:)/i.test(part)) {
        let tag = part;
        for (const code of sortedCodes) if (tag.includes(code)) tag = tag.split(code).join('the coupon code');
        return cleanAwkward(tag);
      }
      return part;
    }
    if (inScriptOrStyle || !part.trim()) return part;
    let t = part;
    const lead = t.match(/^\s*/)[0], trail = t.match(/\s*$/)[0];
    for (const code of sortedCodes) {
      if (t.includes(code)) t = cleanCodeInText(t, code);
    }
    t = cleanAwkward(t);
    return lead + t.trim() + trail;
  }).join('');
  if (cleaned !== original) {
    fs.writeFileSync(filePath, cleaned, 'utf8');
    modifiedHtml++;
  }
}

console.log(`Sanitized coupons: ${modifiedCoupons}, stores: ${modifiedStores}, html pages: ${modifiedHtml}`);
