const fs = require('fs');
const path = require('path');

const CANONICAL_HOST = 'https://www.playnewapps.store';

// Thin-content pages set to noindex (AdSense review, Dec 2026) — excluded from
// the sitemap until they are expanded to substantial, original content.
// Keep in sync with the noindex robots meta on these pages.
const NOINDEX_SLUGS = new Set([
  '/hacoo-coupons', '/envato-coupons', '/flyfi-coupons', '/notta-ai-coupons',
  '/temu-coupons', '/war-thunder-coupons', '/wondershare-filmora-coupons',
  '/grammarly-coupons', '/adobe-coupons', '/hostinger-coupons',
  '/kinemaster-review', '/grammarly-review', '/nordvpn-review',
  '/genshin-impact-review', '/cod-mobile-review', '/procreate-review',
  '/capcut-pro-review', '/lumafusion-pro-review'
]);

function getFileLastmod(filepath) {
  try {
    const fullPath = path.join(__dirname, filepath);
    if (fs.existsSync(fullPath)) {
      const stats = fs.statSync(fullPath);
      return stats.mtime.toISOString().split('T')[0];
    }
  } catch (err) {
    // ignore
  }
  return null;
}

function loadJSON(filepath) {
  try {
    const fullPath = path.join(__dirname, filepath);
    if (fs.existsSync(fullPath)) {
      return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    }
  } catch (err) {
    console.error(`Error loading JSON ${filepath}:`, err.message);
  }
  return [];
}

function escapeXML(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function generateSitemapXML() {
  const urlsMap = new Map();

  function addURL(loc, lastmod = null, changefreq = null, priority = '0.8') {
    if (!loc) return;

    // Normalize protocol and canonical host
    let url = loc.trim();
    if (url.startsWith('/')) {
      url = CANONICAL_HOST + url;
    } else if (url.startswith ? url.startswith('http') : url.indexOf('http') === 0) {
      url = url.replace(/^https?:\/\/(www\.)?playnewapps\.store/i, CANONICAL_HOST);
    } else {
      url = CANONICAL_HOST + '/' + url.replace(/^\/+/, '');
    }

    // Strip trailing slash except root
    if (url.endsWith('/') && url !== CANONICAL_HOST + '/') {
      url = url.slice(0, -1);
    }

    // Reject non-canonical domains, affiliate links, asset files, admin routes
    if (!url.startsWith(CANONICAL_HOST)) return;
    if (url.includes('dhwnh.com') || url.includes('rcpsj.com') || url.includes('bednari.com')) return;
    if (/\.(png|jpg|jpeg|gif|css|js|json|ico|svg|zip)$/i.test(url)) return;
    if (url.includes('?')) return; // Ensure zero query-parameter URLs enter sitemap.xml

    // Standardize to clean, extensionless canonical URLs (remove .html to prevent 308 redirect in sitemap)
    try {
      const parsed = new URL(url);
      if (parsed.pathname.endsWith('.html')) {
        parsed.pathname = parsed.pathname.slice(0, -5);
      }
      url = parsed.toString();
    } catch (e) {
      // ignore
    }

    // Exclude noindexed thin-content pages from the sitemap
    try {
      if (NOINDEX_SLUGS.has(new URL(url).pathname)) return;
    } catch (e) {
      // ignore
    }

    const key = url;
    const existing = urlsMap.get(key);

    if (!existing) {
      urlsMap.set(key, {
        loc: url,
        lastmod: lastmod || null,
        changefreq: changefreq || null,
        priority: priority ? String(priority) : '0.8'
      });
    } else {
      if (lastmod && !existing.lastmod) existing.lastmod = lastmod;
      if (changefreq && !existing.changefreq) existing.changefreq = changefreq;
      if (priority && parseFloat(priority) > parseFloat(existing.priority)) {
        existing.priority = String(priority);
      }
    }
  }

  // 1. Static Core Pages
  const staticPages = [
    { path: '/', file: 'index.html', cf: 'daily', pr: '1.0' },
    { path: '/coupon', file: 'coupon.html', cf: 'daily', pr: '0.9' },
    { path: '/stores', file: 'stores.html', cf: 'daily', pr: '0.9' },
    { path: '/reviews', file: 'reviews.html', cf: 'daily', pr: '0.9' },
    { path: '/blog', file: 'blog.html', cf: 'daily', pr: '0.9' },
    { path: '/about', file: 'about.html', cf: 'monthly', pr: '0.7' },
    { path: '/contact', file: 'contact.html', cf: 'monthly', pr: '0.7' },
    { path: '/privacy', file: 'privacy.html', cf: 'monthly', pr: '0.6' },
    { path: '/terms', file: 'terms.html', cf: 'monthly', pr: '0.6' },
    { path: '/affiliate', file: 'affiliate.html', cf: 'monthly', pr: '0.6' },
    { path: '/category', file: 'category.html', cf: 'weekly', pr: '0.7' }
  ];

  for (const page of staticPages) {
    const mtime = getFileLastmod(page.file);
    addURL(page.path, mtime, page.cf, page.pr);
  }

  // 2. Stores from data/stores.json (Add canonical clean URLs only, no ?id= query params)
  const stores = loadJSON('data/stores.json');
  for (const s of stores) {
    if (s) {
      if (s.storeUrl && !s.storeUrl.includes('?')) {
        addURL(s.storeUrl, null, 'daily', '0.95');
      } else if (s.id) {
        const couponFile = `${s.id}-coupons.html`;
        const reviewFile = `${s.id}-review.html`;
        const directFile = `${s.id}.html`;
        if (fs.existsSync(path.join(__dirname, couponFile))) {
          addURL(`/${s.id}-coupons`, getFileLastmod(couponFile), 'daily', '0.95');
        } else if (fs.existsSync(path.join(__dirname, reviewFile))) {
          addURL(`/${s.id}-review`, getFileLastmod(reviewFile), 'weekly', '0.9');
        } else if (fs.existsSync(path.join(__dirname, directFile))) {
          addURL(`/${s.id}`, getFileLastmod(directFile), 'daily', '0.9');
        }
      }
    }
  }

  // 3. Dynamic reviews (Only if dedicated clean review pages exist)
  const software = loadJSON('data/software.json');
  for (const item of software) {
    if (item && item.id) {
      const reviewFile = `${item.id}-review.html`;
      if (fs.existsSync(path.join(__dirname, reviewFile))) {
        addURL(`/${item.id}-review`, getFileLastmod(reviewFile), 'weekly', '0.85');
      }
    }
  }

  // 5. Standalone HTML files on disk
  const excludeHtml = new Set([
    'index.html', 'coupon.html', 'stores.html', 'reviews.html',
    'about.html', 'contact.html', 'privacy.html', 'terms.html',
    'affiliate.html', 'category.html', 'author.html', 'store.html',
    'review.html', 'deal.html', '404.html', '410.html',
    'adguard.html', 'adheart-me.html', 'hidemyname.html', 'italki.html',
    'movavi.html', 'pdfelement.html', 'recoverit.html', 'wondershare-recoverit.html',
    'uniconverter.html', 'wondershare-uniconverter.html', 'retouch4me.html',
    'jetpac-esim.html', 'way-com.html', 'hide-expert-vpn.html', 'wps-office.html',
    'tools.html', 'amazon-auto-list.html'
  ]);

  try {
    const files = fs.readdirSync(__dirname);
    for (const file of files) {
      if (file.endsWith('.html') && !excludeHtml.has(file)) {
        const fullPath = path.join(__dirname, file);
        try {
          const content = fs.readFileSync(fullPath, 'utf8');

          // Skip refresh redirects or cookie check stub pages
          if (/http-equiv=["']?refresh["']?/i.test(content)) continue;
          if (/cookie check/i.test(content) && content.length < 15000) continue;

          const mtime = getFileLastmod(file);
          const cleanSlug = file.replace(/\.html$/, '');
          if (file === 'apk-files-coupons.html') {
            addURL(`/blog/apk-files-coupons`, mtime, 'daily', '0.9');
          } else if (file.endsWith('-coupons.html')) {
            addURL(`/${cleanSlug}`, mtime, 'daily', '0.95');
          } else if (file.endsWith('-review.html') || file.endsWith('-pricing.html')) {
            addURL(`/${cleanSlug}`, mtime, 'weekly', '0.9');
          } else {
            addURL(`/${cleanSlug}`, mtime, 'daily', '0.95');
          }
        } catch (err) {
          // ignore unreadable file
        }
      }
    }
  } catch (err) {
    console.error('Error reading directory files:', err.message);
  }

  // Build XML output
  const urlEntries = Array.from(urlsMap.values());

  // Sort URLs deterministically for clean output
  urlEntries.sort((a, b) => a.loc.localeCompare(b.loc));

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  for (const entry of urlEntries) {
    xml += '  <url>\n';
    xml += `    <loc>${escapeXML(entry.loc)}</loc>\n`;
    if (entry.lastmod) {
      xml += `    <lastmod>${escapeXML(entry.lastmod)}</lastmod>\n`;
    }
    if (entry.changefreq) {
      xml += `    <changefreq>${escapeXML(entry.changefreq)}</changefreq>\n`;
    }
    if (entry.priority) {
      xml += `    <priority>${escapeXML(entry.priority)}</priority>\n`;
    }
    xml += '  </url>\n';
  }

  xml += '</urlset>\n';
  return { xml, urlCount: urlEntries.length, urlsMap };
}

function writeSitemapFile() {
  const { xml, urlCount } = generateSitemapXML();
  const filePath = path.join(__dirname, 'sitemap.xml');
  fs.writeFileSync(filePath, xml, 'utf8');
  console.log(`[SITEMAP] Generated sitemap.xml with ${urlCount} URLs at ${filePath}`);
  return { xml, urlCount };
}

if (require.main === module) {
  writeSitemapFile();
}

module.exports = {
  generateSitemapXML,
  writeSitemapFile
};
