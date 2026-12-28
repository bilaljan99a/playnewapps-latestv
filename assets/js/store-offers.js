/* PlayNewApps store offers — renders this store's offers from admin data
 * (data/coupons.json) Rabatigo-style: logo left, title, expiry, description,
 * normal-size Show Code / Get Deal button on the right (desktop); joined
 * full-width control on mobile. Filter tabs All/Coupons/Offers + sort.
 * Expired offers go below in an "Expired Coupons & Offers" section.
 * Static cards in the page are a no-JS/SEO fallback, replaced in browser. */
(function () {
  var script = document.currentScript;
  var storeId = script && script.getAttribute('data-store');
  if (!storeId) return;
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Expiry may live in expiryDate (ISO) or expiry ("Aug 7, 2026", "Dec 31, 2026").
  function parseExpiry(c) {
    var raw = c.expiryDate || c.expiry || '';
    if (!raw) return null;
    var d = new Date(String(raw).length <= 10 ? raw + 'T00:00:00' : raw);
    return isNaN(d) ? null : d;
  }
  function heroText(discount) {
    var d = String(discount || '').trim();
    if (!d) return 'DEAL';
    if (/free\s*(shipping|delivery)/i.test(d)) return 'FREE SHIPPING';
    if (/best\s*price/i.test(d)) return 'BEST PRICE';
    if (/low\s*price|lowest/i.test(d)) return 'LOW PRICE';
    var m = d.match(/(\d+(?:\.\d+)?%|\d+(?:\.\d+)?\s*(?:SAR|SR|AED|USD)|\$\d+(?:\.\d+)?|BOGO)/i);
    if (m) return m[1].toUpperCase();
    if (/sale/i.test(d)) return 'SALE';
    if (/free/i.test(d)) return 'FREE';
    return 'DEAL';
  }
  // Discount tile font auto-fit: long words (FREE SHIPPING) shrink so text
  // never breaks mid-word (FREE / SHIP / PING).
  function moveBanner(){var f=document.querySelector('.pna-content-banner');if(!f)return;var g=document.querySelector('.pna-guide');if(g){var h=g.querySelector('h2');if(h){g.insertBefore(f,h);return;}g.appendChild(f);return;}var o=document.getElementById('pna-admin-offers');if(o&&o.parentNode)o.parentNode.insertBefore(f,o.nextSibling);} if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',moveBanner);else moveBanner(); 
    function tileFont(text) { var longest = Math.max.apply(null, text.split(/\s+/).map(function (w) { return w.length; }).concat([1]));
    if (longest <= 4) return 24;
    if (longest <= 6) return 19;
    if (longest <= 8) return 15;
    return 12;
  }
  function injectCSS() {
    if (document.getElementById('pna-offer-css')) return;
    var st = document.createElement('style');
    st.id = 'pna-offer-css';
    st.textContent =
      '.pna-store-top{padding:14px 18px!important;margin-bottom:14px!important;gap:16px!important}'+
      '.pna-store-top h1{font-size:clamp(20px,3vw,27px)!important;line-height:1.25!important}'+
      '.pna-store-top img{max-height:48px!important}.pna-content-banner{width:100%!important;aspect-ratio:1600/533!important;overflow:hidden!important;border-radius:12px!important;margin:12px auto!important}.pna-content-banner img{width:100%!important;height:100%!important;max-height:none!important;object-fit:cover!important}'+
      '@media(max-width:640px){.pna-store-top{flex-direction:row!important;text-align:left!important;padding:12px 14px!important}.pna-store-top h1{font-size:19px!important}}'+
      '.pna-offer{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:20px 24px;margin-bottom:16px;box-shadow:0 1px 2px rgba(15,23,42,.05)}' +
      '.pna-offer-main{display:flex;align-items:center;gap:20px}' +
      '.pna-offer-logo{width:128px;min-height:76px;flex-shrink:0;border:1px solid #eef2f7;border-radius:10px;display:flex;align-items:center;justify-content:center;padding:10px;box-sizing:border-box;background:#fff}' +
      '.pna-offer-logo img{max-width:100%;max-height:56px;object-fit:contain}' +
      '.pna-offer-tile{width:112px;min-width:112px;min-height:84px;flex-shrink:0;background:#14213d;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center;padding:10px 6px;box-sizing:border-box;overflow:visible}' +
      '.pna-offer-tile b{font-weight:800;line-height:1.2;letter-spacing:.2px;word-break:keep-all;overflow-wrap:normal;hyphens:none}' +
      '.pna-offer-body{flex:1;min-width:0}' +
      '.pna-offer-title{font-size:18px;font-weight:600;color:#0f172a;line-height:1.35;margin:0 0 4px}' +
      '.pna-offer-title a{color:inherit;text-decoration:none}' +
      '.pna-offer-meta{font-size:13px;color:#94a3b8;margin:0 0 6px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}' +
      '.pna-offer-pill{padding:2px 10px;border-radius:999px;background:#fff3e8;color:#c2410c;font-weight:600;font-size:12px}' +
      '.pna-offer-type{padding:2px 10px;border-radius:999px;background:#f4f1ea;color:#4b5565;font-weight:600;font-size:12px;letter-spacing:.5px}' +
      '.pna-offer-desc{font-size:14px;color:#64748b;margin:0;line-height:1.55}' +
      '.pna-offer-action{flex-shrink:0;display:flex;align-items:stretch}' +
      '.pna-offer-action .code-reveal-wrapper{display:flex;align-items:stretch}' +
      '.pna-offer-action .hidden-code-mask{border:2px dashed rgba(22,163,74,.45);background:#f0fdf4;color:#14532d;font-family:ui-monospace,monospace;font-weight:700;padding:12px 14px;border-radius:8px 0 0 8px;display:flex;align-items:center;justify-content:center;font-size:14px;letter-spacing:2px}' +
      '.pna-offer-action .pna-show-code{background:#16a34a!important;color:#fff;border:0;padding:13px 22px;border-radius:0 8px 8px 0;font-weight:700;cursor:pointer;white-space:nowrap;font-size:15px}' +
      '.pna-offer-action .pna-get-deal{background:#1d4ed8!important;color:#fff;font-weight:700;padding:13px 26px;border-radius:8px;text-align:center;text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center;font-size:15px}' +
      '.pna-offer-tabs{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 16px}' +
      '.pna-offer-tab{border:1px solid #e2e8f0;background:#fff;color:#334155;border-radius:8px;padding:10px 16px;font-weight:700;cursor:pointer;font-size:15px;line-height:1.2}' +
      '.pna-offer-tab.active{background:#14213d;color:#fff;border-color:#14213d}' +
      '.pna-offer-tab .n{background:#ea580c;color:#fff;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;margin-inline-start:6px}' +
      '.pna-offer-tab.pna-tab-empty{opacity:.45;cursor:default}.pna-offer-tab.pna-tab-empty .n{background:#94a3b8}' +
      '.pna-recommended{margin:36px 0 8px}.pna-rec-head{font-size:22px;font-weight:800;color:#0f172a;margin:0 0 16px}' +
      '.pna-rec-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}' +
      '.pna-rec-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 14px;text-align:center;text-decoration:none;display:flex;flex-direction:column;align-items:center;gap:8px}' +
      '.pna-rec-logo{height:52px;display:flex;align-items:center;justify-content:center}.pna-rec-logo img{max-height:52px;max-width:140px;object-fit:contain}' +
      '.pna-rec-name{font-size:16px;font-weight:700;color:#0f172a}.pna-rec-offer{font-size:13px;color:#64748b;line-height:1.45}' +
      '.pna-rec-all{display:inline-block;margin-top:16px;background:#14213d;color:#fff;font-weight:700;font-size:15px;padding:12px 22px;border-radius:8px;text-decoration:none}' +
      '@media(max-width:640px){.pna-rec-grid{grid-template-columns:repeat(2,1fr)}}' +
      'footer{padding-bottom:120px!important}.pna-launcher-tooltip{display:none!important}' +
      '.pna-offer-sort{margin-inline-start:auto;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;font-size:14px;background:#fff;color:#334155}' +
      '.pna-offer-details{display:none;margin-top:10px;border-top:1px solid #f1f5f9;padding-top:10px}' +
      '.pna-offer-details.open{display:block}' +
      '.pna-see-details{background:none;border:0;color:#1d4ed8;font-weight:600;font-size:13px;cursor:pointer;padding:6px 0 0;display:inline-flex;align-items:center;gap:4px}' +
      '.pna-offer{box-sizing:border-box;max-width:100%}.pna-offer-title{overflow-wrap:break-word}' +
      '@media(max-width:640px){html,body{overflow-x:hidden}img,table{max-width:100%}.pna-offer-main{gap:12px}.pna-offer-title{font-size:16px}}' +
      '.pna-expired-head{font-size:20px;font-weight:600;color:#4b5565;margin:32px 0 16px}' +
      '.pna-expired{opacity:.55;filter:grayscale(.4)}' +
      '@media(max-width:640px){.pna-offer{padding:16px}.pna-offer-main{flex-wrap:wrap}.pna-offer-logo{width:96px;min-height:60px}.pna-offer-tile{width:98px;min-width:98px;min-height:76px;padding:8px 5px}' +
      '.pna-offer-action{width:100%;margin-top:14px}.pna-offer-action .code-reveal-wrapper{width:100%}.pna-offer-action .hidden-code-mask{flex:1}' +
      '.pna-offer-action .pna-get-deal{width:100%;justify-content:center;box-sizing:border-box}.pna-offer-sort{margin-inline-start:0}}';
    document.head.appendChild(st);
  }
  var storeLogo = ''; var storeLink = '';
  function cleanPrice(s) {
    return String(s || '').replace(/\s*\(\.\d+\/mo\)/g, '').replace(/\s+for \.\d+\/mo/g, '')
      .replace(/Billed [\d.]+ (?:for the first \d+ months|annually) \(\.\d+\/mo\)\.?\s*/g, '').trim();
  }
  function cardHTML(c) {
    var link = c.link || c.affiliateUrl || c.affiliateLink || c.url || storeLink || '#';
    var code = String(c.code || '').trim();
    if (/^no code/i.test(code)) code = '';
    var exp = parseExpiry(c);
    var expiry = exp ? 'Expires: ' + exp.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
    var action = code
      ? '<div class="code-reveal-wrapper" data-code="' + esc(code) + '" data-link="' + esc(link) + '">' +
          '<span class="hidden-code-mask">••••••••</span>' +
          '<button type="button" class="btn show-code-btn pna-show-code">Show Code</button></div>'
      : '<a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer nofollow sponsored" class="pna-get-deal">Get Deal</a>';
    var hero = heroText((c.discount||'')+' '+(c.title||'')+' '+(c.type||''));
    var left = false && storeLogo
      ? '<div class="pna-offer-logo"><img src="' + esc(storeLogo) + '" alt="" loading="lazy"></div>'
      : '<div class="pna-offer-tile"><b style="font-size:' + tileFont(hero) + 'px">' + esc(hero).replace(/ /g,'<br>') + '</b>' +
          (/OFF/i.test(c.discount || '') && !/OFF/i.test(hero) ? '<span style="font-size:11px;font-weight:600;letter-spacing:1px">OFF</span>' : '') + '</div>';
    return '<article class="deal-card pna-admin-offer pna-offer">' +
      '<div class="pna-offer-main">' + left +
        '<div class="pna-offer-body">' +
          '<h2 class="pna-offer-title"><a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer nofollow sponsored">' + esc(cleanPrice(c.title || '')) + '</a></h2>' +
          (expiry ? '<p class="pna-offer-meta"><span>' + esc(expiry) + '</span></p>' : '') +
          ((c.description || c.terms)
            ? '<button type="button" class="pna-see-details" aria-expanded="false">See Details <span aria-hidden="true">+</span></button>' +
              '<div class="pna-offer-details">' +
              (c.description ? '<p class="pna-offer-desc">' + esc(cleanPrice(c.description)) + '</p>' : '') +
              (c.terms ? '<p class="pna-offer-desc" style="font-size:12px;color:#94a3b8;margin-top:6px">' + esc(cleanPrice(c.terms)) + '</p>' : '') +
              '</div>'
            : '') +
        '</div>' +
        '<div class="pna-offer-action">' + action + '</div>' +
      '</div></article>';
  }
  function renderRecommended(coupons, stores) {
    var box = document.querySelector('[data-pna-recommended]');
    if (!box || !Array.isArray(stores)) return;
    var SAUDI = ['namshi','trendyol','shein','amazon-sa','temu','iherb','noon','nice-one','eyewa','reebok','dkny','nazih','ounass'];
    var byId = {}; stores.forEach(function (s) { byId[String(s.id).toLowerCase()] = s; });
    var cur = byId[String(storeId).toLowerCase()] || {};
    var ids;
    if (cur.region === 'Saudi Arabia' || (cur.categories || []).indexOf('Saudi Arabia') !== -1) {
      ids = SAUDI.filter(function (x) { return x !== String(storeId).toLowerCase(); }).slice(0, 6);
    } else {
      var cats = (cur.categories || []).filter(function (c) { return c !== 'Saudi Arabia'; });
      ids = stores.filter(function (s) { return String(s.id).toLowerCase() !== String(storeId).toLowerCase(); })
        .map(function (s) { return { id: String(s.id).toLowerCase(), score: (s.categories || []).filter(function (c) { return cats.indexOf(c) !== -1; }).length }; })
        .filter(function (x) { return x.score > 0; })
        .sort(function (a, b) { return b.score - a.score || a.id.localeCompare(b.id); })
        .slice(0, 6).map(function (x) { return x.id; });
      SAUDI.forEach(function (x) { if (ids.length < 6 && ids.indexOf(x) === -1) ids.push(x); });
    }
    var today = new Date(); today.setHours(0,0,0,0);
    function best(sid) {
      var mine = coupons.filter(function (c) {
        var id = c.storeId || (c.store && c.store.id);
        var d = parseExpiry(c);
        return id && String(id).toLowerCase() === sid && c.status !== 'inactive' && c.status !== 'expired' && !(d && d < today);
      }).sort(function (a,b) { return (a.position == null ? 9999 : a.position) - (b.position == null ? 9999 : b.position); });
      return mine.length ? cleanPrice(mine[0].title || '') : 'Current offers and deals';
    }
    box.innerHTML = '<h2 class="pna-rec-head">Recommended Stores</h2><div class="pna-rec-grid">' +
      ids.map(function (sid) {
        var s = byId[sid]; if (!s) return '';
        return '<a class="pna-rec-card" href="' + esc(s.storeUrl || ('/' + sid + '-coupons')) + '">' +
          '<span class="pna-rec-logo"><img src="' + esc(s.logo || '') + '" alt="' + esc(s.name) + ' logo" loading="lazy"></span>' +
          '<span class="pna-rec-name">' + esc(s.name) + '</span>' +
          '<span class="pna-rec-offer">' + esc(best(sid)) + '</span></a>';
      }).join('') + '</div>' + ((cur.region === 'Saudi Arabia' || (cur.categories || []).indexOf('Saudi Arabia') !== -1)
        ? '<a class="pna-rec-all" href="/stores?category=Arab%20Stores">View All Arab Stores</a>'
        : '<a class="pna-rec-all" href="/stores">View All Stores</a>');
  }
  function render(coupons, stores) {
    var mine = coupons.filter(function (c) {
      var sid = c.storeId || (c.store && c.store.id);
      return sid && String(sid).toLowerCase() === String(storeId).toLowerCase() && c.status !== 'inactive';
    });
    if (!mine.length) return;
    var st = (stores || []).filter(function (s) { return String(s.id).toLowerCase() === String(storeId).toLowerCase(); })[0];
    storeLogo = (st && st.logo) || (mine[0].store && mine[0].store.logo) || '';
    storeLink = (st && (st.affiliateUrl || st.affiliateLink)) || '';
    // Single source of truth: admin store logo also drives the page header,
    // so changing the logo in admin updates header + offers together.
    if (storeLogo) {
      var seen = [];
      var mark = function (img) {
        if (img && seen.indexOf(img) === -1) { seen.push(img); img.src = storeLogo; }
      };
      document.querySelectorAll('[data-store-logo], .store-logo-box img, .store-top-header-card img, .store-hero-logo').forEach(mark);
      // Logo sirf store-top header mein: content banner/figure image ko
      // kabhi logo se replace na karo (Bilal, 24 Dec 2026).
      var heroSec = document.querySelector('.pna-store-top, .store-top-header-card, .store-logo-box');
      if (!heroSec) { var hh = document.querySelector('h1'); heroSec = hh && hh.closest('section'); }
      if (heroSec && !heroSec.querySelector('.pna-guide, article')) {
        var himg = heroSec.querySelector('img:not(.dropdown-item-logo):not(.logo-img)');
        if (himg && !/PlayNewApps/.test(himg.alt || '') && !himg.closest('figure')) mark(himg);
      }
      document.querySelectorAll('img').forEach(function (img) {
        var alt = (img.alt || '').toLowerCase();
        if (img.classList.contains('dropdown-item-logo') || img.classList.contains('logo-img')) return;
        if (img.closest('figure') || img.closest('.pna-content-banner') || img.closest('.pna-guide')) return;
        if (st && alt && alt.indexOf(String(st.name || '').toLowerCase()) !== -1 && alt.indexOf('logo') !== -1 &&
            img.getBoundingClientRect().top < 900) mark(img);
      });
    }
    if (!storeLogo) {
      var pageLogo = document.querySelector('.store-logo-box img, .store-top-header-card img');
      if (pageLogo) storeLogo = pageLogo.getAttribute('src') || '';
    }
    var cards = Array.prototype.slice.call(document.querySelectorAll('.coupon-card, .deal-card'))
      .filter(function (el) {
        if (el.classList.contains('pna-admin-offer')) return false;
        // Guide/content article (Saudi pages) is not an offer card: it holds
        // headings/long prose and no Show Code / Get Deal button. Removing
        // it hid the whole noon/SHEIN guide below the offers.
        var hasBtn = /Show Code|Get Deal|إظهار الكود|احصل على العرض/.test(el.textContent || '');
        if (!hasBtn && (el.querySelector('h2,h3') || (el.textContent || '').length > 500)) return false;
        return true;
      });
    if (!cards.length) {
      var seen = [];
      Array.prototype.forEach.call(document.querySelectorAll('button, a'), function (b) {
        var bt = (b.textContent || '').trim();
        if (!/^(Show Code|Get Deal|Get Free|إظهار الكود|احصل على العرض)/.test(bt)) return;
        var el = b.closest('article') || b.parentElement;
        while (el && el !== document.body && !/rounded|card|border/.test(el.className || '')) el = el.parentElement;
        if (el && el !== document.body && seen.indexOf(el) === -1 && !el.querySelector('h1')) seen.push(el);
      });
      cards = seen;
    }
    injectCSS();
    var today = new Date(); today.setHours(0, 0, 0, 0);
    function isExp(c) { var d = parseExpiry(c); return c.status === 'expired' || (d && d < today); }
    function hasCode(c) { var code = String(c.code || '').trim(); return code && !/^no code/i.test(code); }
    var active = mine.filter(function (c) { return !isExp(c); });
    var expired = mine.filter(isExp);
    var state = { filter: 'all', sort: 'position' };
    var container = document.createElement('div');
    container.id = 'pna-admin-offers';
    function sorted(list) {
      var l = list.slice();
      if (state.sort === 'ending') {
        l.sort(function (a, b) {
          var da = parseExpiry(a), db = parseExpiry(b);
          if (!da && !db) return 0; if (!da) return 1; if (!db) return -1;
          return da - db;
        });
      } else if (state.sort === 'discount') {
        var num = function (c) { var m = String(c.discount || '').match(/(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; };
        l.sort(function (a, b) { return num(b) - num(a); });
      } else {
        l.sort(function (a, b) { return (a.position == null ? 9999 : a.position) - (b.position == null ? 9999 : b.position); });
      }
      return l;
    }
    function draw() {
      var shown = active.filter(function (c) {
        return state.filter === 'all' || (state.filter === 'coupons' ? hasCode(c) : !hasCode(c));
      });
      var nCode = active.filter(hasCode).length;
      var tab = function (key, label, n) {
        var empty = n === 0;
        return '<button type="button" class="pna-offer-tab' + (state.filter === key ? ' active' : '') + (empty ? ' pna-tab-empty' : '') + '" data-filter="' + key + '"' + (empty ? ' disabled aria-disabled="true"' : '') + '>' + label + '<span class="n">' + n + '</span></button>';
      };
      container.innerHTML =
        '<div class="pna-offer-tabs">' + tab('all', 'All', active.length) + tab('coupons', 'Coupons', nCode) + tab('offers', 'Offers', active.length - nCode) + '</div>' +
        (shown.length ? sorted(shown).map(cardHTML).join('') : '<p style="color:#64748b;padding:8px 0 20px">No offers in this filter.</p>') +
        (expired.length
          ? '<h2 class="pna-expired-head">Expired Coupons &amp; Offers (' + expired.length + ')</h2><div class="pna-expired">' + sorted(expired).map(cardHTML).join('') + '</div>'
          : '');
      Array.prototype.forEach.call(container.querySelectorAll('.pna-offer-tab'), function (b) {
        b.addEventListener('click', function () { state.filter = b.getAttribute('data-filter'); draw(); });
      });
      Array.prototype.forEach.call(container.querySelectorAll('.pna-see-details'), function (b) {
        b.addEventListener('click', function () {
          var d = b.nextElementSibling; var open = d.classList.toggle('open');
          b.setAttribute('aria-expanded', open ? 'true' : 'false');
          b.innerHTML = open ? 'Hide Details <span aria-hidden="true">−</span>' : 'See Details <span aria-hidden="true">+</span>';
        });
      });
      var sel = container.querySelector('.pna-offer-sort');
      if (sel) sel.addEventListener('change', function () { state.sort = sel.value; draw(); });
    }
    draw();
    if (cards.length) {
      cards[0].parentNode.insertBefore(container, cards[0]);
      cards.forEach(function (el) { el.remove(); });
    } else {
      var guide = document.querySelector('.pna-guide');
      if (guide) {
        var anchor = guide.closest('section') || guide;
        anchor.parentNode.insertBefore(container, anchor);
      } else {
        var h1 = document.querySelector('h1');
        var hero = h1 && h1.closest('section');
        if (hero && hero.parentNode) hero.parentNode.insertBefore(container, hero.nextSibling);
      }
    }
    renderRecommended(coupons, stores);
  }
  function cleanStoreTop() {
    // Bilal rule (20 Dec): store top = logo + name only, then tabs, then
    // offers. No breadcrumb, badge row, intro paragraph or review links
    // above the offers; content stays below.
    injectCSS();
    document.querySelectorAll('nav[aria-label="Breadcrumb"],nav[aria-label="breadcrumb"]').forEach(function (el) { el.remove(); });
    var h1 = document.querySelector('h1');
    var hero = h1 && h1.closest('section');
    if (hero) {
      hero.classList.add('pna-store-top');
      var node = hero.nextElementSibling, guard = 0;
      while (node && guard++ < 8) {
        if (node.querySelector && node.querySelector('.coupon-card,.deal-card,#pna-admin-offers')) break;
        if (/^(H2|H3)$/.test(node.tagName)) break;
        var txt = (node.textContent || '').trim();
        var next = node.nextElementSibling;
        // Never remove the guide/content article: its long text can match
        // the strip phrases below (e.g. "compare ... pricing"), which hid
        // the whole guide and left offers with nowhere to render (27 Dec).
        if (node.classList && node.classList.contains('pna-guide')) break;
        if (txt.length < 600 && (/updated today|exclusive deals|verified .*partner|read full .*review|compare .*pricing|offers available today/i.test(txt) ||
            ((node.tagName === 'P' || node.tagName === 'DIV') && !(node.querySelector && node.querySelector('h2,h3,article'))))) {
          node.remove();
        } else break;
        node = next;
      }
    }
  }
  function removeStatusBar() {
    // Bilal rule: no strip under the store title, ever. Title, then tabs, then offers.
    document.querySelectorAll('.store-live-status-bar').forEach(function (el) { el.remove(); });
    document.querySelectorAll('span,div,h2').forEach(function (el) {
      var txt = el.textContent.trim();
      if (txt === 'Offers Available Today' || txt.indexOf('Store guide, current offers') === 0) {
        var node = el;
        while (node.parentElement && node.parentElement.textContent.length < 300 && !node.parentElement.querySelector('article') && !node.parentElement.querySelector('h1')) node = node.parentElement;
        node.remove();
      }
    });
  }
  function start() {
    cleanStoreTop();
    removeStatusBar();
    Promise.all([
      fetch('/data/coupons.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch('/data/stores.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
    ]).then(function (d) { if (Array.isArray(d[0])) render(d[0], d[1]); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
