const fs = require('fs');
const path = require('path');

const CACHE_FILE = path.join(__dirname, '..', 'data', 'i18n-ar-cache.json');
const MAX_MYMEMORY_CHARS = 420;
const MAX_GOOGLE_CHARS = 3000;
const REQUEST_TIMEOUT_MS = 8000;
const ARABIC_RE = /[\u0600-\u06FF]/;

const cache = new Map();
let saveTimer = null;

function hasArabic(str) {
  return typeof str === 'string' && ARABIC_RE.test(str);
}

function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (hasArabic(v)) {
            cache.set(k, v);
          }
        }
      }
      console.log(`[i18n] Loaded ${cache.size} cached Arabic translations.`);
    }
  } catch (err) {
    console.warn('[i18n] Failed to load translation cache:', err.message);
  }
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const dir = path.dirname(CACHE_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const obj = Object.create(null);
      for (const [k, v] of cache.entries()) {
        if (hasArabic(v)) obj[k] = v;
      }
      const tmp = CACHE_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(obj), 'utf-8');
      fs.renameSync(tmp, CACHE_FILE);
    } catch (err) {
      console.warn('[i18n] Failed to persist translation cache:', err.message);
    }
  }, 1000);
}

loadCache();

function sanitizeArabicOutput(src, translated) {
  if (!hasArabic(translated)) return src;
  let out = translated.trim();
  // Keep currency clean (no US$ / USD$)
  out = out.replace(/US\s*\$/gi, '$').replace(/USD\s*\$/gi, '$');
  // Append LRM after percentages so RTL renders "خصم 30%" cleanly
  out = out.replace(/(\d+%)(?!\u200E)/g, '$1\u200E');
  return out || src;
}

function splitLongText(text, maxLen) {
  if (text.length <= maxLen) return [text];
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
  const parts = [];
  let buf = '';
  for (const s of sentences) {
    if (buf.length > 0 && buf.length + s.length > maxLen) {
      parts.push(buf.trim());
      buf = s;
    } else if (s.length > maxLen) {
      if (buf.trim()) {
        parts.push(buf.trim());
        buf = '';
      }
      for (let i = 0; i < s.length; i += maxLen) {
        parts.push(s.slice(i, i + maxLen).trim());
      }
    } else {
      buf += s;
    }
  }
  if (buf.trim()) parts.push(buf.trim());
  return parts;
}

async function fetchMyMemory(text, target = 'ar') {
  const url =
    'https://api.mymemory.translated.net/get?q=' +
    encodeURIComponent(text) +
    '&langpair=en|' +
    encodeURIComponent(target);

  const res = await fetch(url, {
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = await res.json();
  if (!data || Number(data.responseStatus) !== 200 || !data.responseData) {
    throw new Error(`MyMemory status ${data && data.responseStatus}`);
  }
  const translated = data.responseData.translatedText;
  if (!hasArabic(translated)) throw new Error('MyMemory non-Arabic response');
  return translated;
}

async function fetchGoogleTranslate(text, target = 'ar') {
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' +
    encodeURIComponent(target) +
    '&dt=t&q=' +
    encodeURIComponent(text);

  const res = await fetch(url, {
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  if (!res.ok) throw new Error(`Google HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('Unexpected Google payload');
  }
  const out = data[0].map((part) => (Array.isArray(part) && part[0] ? part[0] : '')).join('');
  if (!hasArabic(out)) throw new Error('Google non-Arabic response');
  return out;
}

async function translateSingle(text, target = 'ar') {
  // Handle long paragraphs (> 420 chars) cleanly via sentence splitting
  if (text.length > MAX_MYMEMORY_CHARS) {
    // First try Google gtx if available for long paragraphs
    if (text.length <= MAX_GOOGLE_CHARS) {
      try {
        const g = await fetchGoogleTranslate(text, target);
        return sanitizeArabicOutput(text, g);
      } catch (e) {}
    }
    const segs = splitLongText(text, MAX_MYMEMORY_CHARS);
    const outSegs = [];
    for (const seg of segs) {
      outSegs.push(await translateSingle(seg, target));
    }
    const joined = outSegs.join(' ').trim();
    return hasArabic(joined) ? joined : text;
  }

  try {
    const m = await fetchMyMemory(text, target);
    return sanitizeArabicOutput(text, m);
  } catch (err) {
    try {
      const g = await fetchGoogleTranslate(text, target);
      return sanitizeArabicOutput(text, g);
    } catch (err2) {
      return text;
    }
  }
}

async function translateChunkMyMemory(items, target = 'ar') {
  if (items.length === 1) {
    return [await translateSingle(items[0], target)];
  }
  const joined = items.join('\n');
  try {
    const raw = await fetchMyMemory(joined, target);
    const parts = raw.split(/\r?\n/);
    if (parts.length === items.length && parts.every((p) => hasArabic(p))) {
      return parts.map((p, idx) => sanitizeArabicOutput(items[idx], p));
    }
  } catch (err) {
    // Fall through to Google or per-item
  }
  // Try Google gtx once for the chunk
  try {
    const gRaw = await fetchGoogleTranslate(joined, target);
    const gParts = gRaw.split(/\r?\n/);
    if (gParts.length === items.length && gParts.every((p) => hasArabic(p))) {
      return gParts.map((p, idx) => sanitizeArabicOutput(items[idx], p));
    }
  } catch (err) {}
  // Fallback: translate items individually (parallel capped to 2)
  const out = new Array(items.length);
  for (let i = 0; i < items.length; i++) {
    out[i] = await translateSingle(items[i], target);
  }
  return out;
}

async function translateBatch(texts, target = 'ar') {
  const safeTarget = target === 'ar' ? 'ar' : 'en';
  const results = new Array(texts.length);
  const misses = [];
  const missIndexMap = new Map();

  for (let i = 0; i < texts.length; i++) {
    const raw = typeof texts[i] === 'string' ? texts[i] : '';
    const key = raw.replace(/\s+/g, ' ').trim();
    if (!key || safeTarget !== 'ar') {
      results[i] = raw;
      continue;
    }
    if (cache.has(key)) {
      results[i] = cache.get(key);
      continue;
    }
    if (!missIndexMap.has(key)) {
      missIndexMap.set(key, []);
      misses.push(key);
    }
    missIndexMap.get(key).push(i);
  }

  if (misses.length > 0) {
    // Pack misses into ≤ 420 char chunks so MyMemory accepts every chunk cleanly
    const chunks = [];
    let current = [];
    let currentLen = 0;
    for (const key of misses) {
      if (key.length > MAX_MYMEMORY_CHARS) {
        if (current.length > 0) {
          chunks.push(current);
          current = [];
          currentLen = 0;
        }
        chunks.push([key]);
        continue;
      }
      const addLen = key.length + (current.length > 0 ? 1 : 0);
      if (current.length > 0 && currentLen + addLen > MAX_MYMEMORY_CHARS) {
        chunks.push(current);
        current = [];
        currentLen = 0;
      }
      current.push(key);
      currentLen += addLen;
    }
    if (current.length > 0) chunks.push(current);

    let cacheDirty = false;
    const concurrency = 3;
    for (let i = 0; i < chunks.length; i += concurrency) {
      const slice = chunks.slice(i, i + concurrency);
      await Promise.all(
        slice.map(async (chunk) => {
          const translated = await translateChunkMyMemory(chunk, safeTarget);
          for (let j = 0; j < chunk.length; j++) {
            const k = chunk[j];
            const val = translated[j] || k;
            if (hasArabic(val)) {
              cache.set(k, val);
              cacheDirty = true;
            }
            const indices = missIndexMap.get(k) || [];
            for (const idx of indices) {
              results[idx] = val;
            }
          }
        })
      );
    }
    if (cacheDirty) scheduleSave();
  }

  return results;
}

module.exports = { translateBatch };
