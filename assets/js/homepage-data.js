/* Homepage data-driven sections, controlled from /admin (Homepage).
   Source: /data/homepage.json + /data/stores.json.
   If the fetch fails or data is empty, the static HTML already on the
   page stays as the fallback. */
(function () {
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function storeCard(s, tagline) {
    var url = s.storeUrl || ('/' + s.id + '-coupons');
    var logo = s.logo || '/assets/images/brands/default-store.svg';
    var meta = tagline || (Array.isArray(s.categories) && s.categories[0]) || 'Coupons & deals';
    return '<a href="' + esc(url) + '" class="store-card-item" data-store-id="' + esc(s.id) + '">' +
      '<div class="store-card-logo-wrap"><img src="' + esc(logo) + '" alt="' + esc(s.name) + ' Logo" width="68" height="68" loading="lazy" onerror="this.src=\'/assets/images/brands/default-store.svg\'"></div>' +
      '<div class="store-card-info"><h3 class="store-card-name" title="' + esc(s.name) + '">' + esc(s.name) + '</h3>' +
      '<div class="store-card-meta"><span class="store-card-deals-count">' + esc(meta) + '</span></div></div>' +
      '<span class="material-icons-round store-card-arrow" aria-hidden="true">arrow_forward</span></a>';
  }
  function bannerCard(b) {
    return '<a href="' + esc(b.link || '#') + '" class="brand-banner-card" aria-label="' + esc(b.headline || b.tag || 'Offer') + '">' +
      '<img src="' + esc(b.image) + '" alt="' + esc(b.headline || '') + '" width="600" height="338" loading="lazy" decoding="async" class="brand-banner-bg">' +
      '<div class="brand-banner-overlay"><div class="brand-banner-top-bar">' +
      (b.logo ? '<div class="brand-banner-logo-pill"><img src="' + esc(b.logo) + '" alt="" width="70" height="18" loading="lazy"></div>' : '') +
      (b.tag ? '<span class="brand-banner-tag deal-official">' + esc(b.tag) + '</span>' : '') +
      '</div><div class="brand-banner-body">' +
      (b.headline ? '<div class="brand-banner-headline">' + esc(b.headline) + '</div>' : '') +
      (b.sub ? '<div class="brand-banner-sub">' + esc(b.sub) + '</div>' : '') +
      '<div class="brand-banner-footer"><span class="brand-banner-cta-btn">' + esc(b.cta || 'Shop Deals') +
      ' <span class="material-icons-round" aria-hidden="true">arrow_forward</span></span></div>' +
      '</div></div></a>';
  }
  function renderGrid(id, ids, byId) {
    var el = document.getElementById(id);
    if (!el || !Array.isArray(ids) || !ids.length) return;
    var html = ids.map(function (sid) {
      var s = byId[sid];
      return s ? storeCard(s, s.homeTagline) : '';
    }).join('');
    if (html) el.innerHTML = html;
  }
  Promise.all([
    fetch('/data/homepage.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
    fetch('/data/stores.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
  ]).then(function (res) {
    var home = res[0], stores = res[1];
    if (!home) return;
    var grid = document.querySelector('.brand-banners-grid');
    if (grid && Array.isArray(home.banners)) {
      var active = home.banners.filter(function (b) { return b && b.active !== false && b.image; });
      if (active.length) grid.innerHTML = active.map(bannerCard).join('');
    }
    if (Array.isArray(stores)) {
      var byId = {};
      stores.forEach(function (s) { byId[s.id] = s; });
      renderGrid('saudi-stores-grid', home.saudiStoreIds, byId);
      renderGrid('stores-grid', home.featuredStoreIds, byId);
    }
  });
})();
