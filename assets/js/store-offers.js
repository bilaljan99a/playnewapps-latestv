/* PlayNewApps store offers — renders this store's offers from admin data
 * (data/coupons.json) in the standard card pattern, so editing an offer
 * in the admin panel changes the live store page after deploy.
 * Static cards already in the page are kept as a no-JS/SEO fallback and
 * are replaced in the browser by the admin-data cards. */
(function () {
  var script = document.currentScript;
  var storeId = script && script.getAttribute('data-store');
  if (!storeId) return;
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function heroText(discount) {
    var d = String(discount || '').trim();
    if (!d) return 'DEAL';
    var m = d.match(/(\d+(?:\.\d+)?%|\$\d+(?:\.\d+)?|FREE(?:\s+[A-Z]+)?|BOGO)/i);
    return m ? m[1].toUpperCase() : d.slice(0, 14).toUpperCase();
  }
  function cardHTML(c) {
    var link = c.link || c.affiliateUrl || c.url || '#';
    var code = String(c.code || '').trim();
    if (/^no code/i.test(code)) code = '';
    var typeLabel = code ? 'CODE' : 'DEAL';
    var expiry = '';
    if (c.expiryDate) {
      var d = new Date(c.expiryDate + 'T00:00:00');
      if (!isNaN(d)) expiry = 'Expires: ' + d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    }
    var action = code
      ? '<div class="code-reveal-wrapper" data-code="' + esc(code) + '" data-link="' + esc(link) + '" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' +
          '<span class="hidden-code-mask" style="border:2px dashed rgba(20,33,61,.35);background:#fbf9f5;color:#14213d;font-family:ui-monospace,monospace;font-weight:700;padding:12px 16px;border-radius:12px;font-size:14px;letter-spacing:2px;text-align:center">••••••••</span>' +
          '<button type="button" class="btn show-code-btn pna-show-code" style="background:#ea580c;color:#fff;border:0;padding:13px 24px;border-radius:12px;font-weight:700;cursor:pointer;white-space:nowrap">Show Code</button></div>'
      : '<a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer nofollow sponsored" class="pna-get-deal" style="background:#14213d;color:#fff;font-weight:700;padding:13px 28px;border-radius:12px;text-decoration:none;white-space:nowrap;display:inline-block">Get Deal</a>';
    return '<article class="deal-card pna-admin-offer" style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:20px 24px;margin-bottom:20px;box-shadow:0 1px 2px rgba(15,23,42,.05)">' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding-bottom:12px;margin-bottom:16px;border-bottom:1px solid #f1f5f9;font-size:12px;font-weight:600">' +
        '<span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
          '<span style="padding:2px 10px;border-radius:999px;background:#f4f1ea;color:#4b5565;font-weight:600;letter-spacing:.5px">' + typeLabel + '</span>' +
          (c.discount ? '<span style="padding:2px 10px;border-radius:999px;background:#fff3e8;color:#c2410c;font-weight:600">' + esc(c.discount) + '</span>' : '') +
        '</span>' +
        (expiry ? '<span style="color:#94a3b8">' + esc(expiry) + '</span>' : '') +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px">' +
        '<div style="display:flex;align-items:flex-start;gap:20px;flex:1;min-width:260px">' +
          '<div style="width:104px;min-height:88px;background:#14213d;border-radius:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;flex-shrink:0;text-align:center;padding:8px">' +
            '<span style="font-size:24px;font-weight:900;line-height:1.1">' + esc(heroText(c.discount)) + '</span>' +
            (/OFF/i.test(c.discount || '') && !/OFF/i.test(heroText(c.discount)) ? '<span style="font-size:11px;font-weight:600;letter-spacing:1px">OFF</span>' : '') +
          '</div>' +
          '<div>' +
            '<h2 style="font-size:19px;font-weight:600;color:#0f172a;line-height:1.35;margin:0 0 6px"><a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer nofollow sponsored" style="color:inherit;text-decoration:none">' + esc(c.title || '') + '</a></h2>' +
            (c.description ? '<p style="font-size:14px;color:#64748b;margin:0;line-height:1.55">' + esc(c.description) + '</p>' : '') +
          '</div>' +
        '</div>' +
        '<div style="flex-shrink:0">' + action + '</div>' +
      '</div>' +
      (c.terms ? '<p style="font-size:12px;color:#94a3b8;margin:14px 0 0">' + esc(c.terms) + '</p>' : '') +
    '</article>';
  }
  function render(coupons) {
    var mine = coupons.filter(function (c) {
      var sid = c.storeId || (c.store && c.store.id);
      return sid === storeId && c.status !== 'inactive';
    });
    if (!mine.length) return; // keep static fallback cards
    mine.sort(function (a, b) { return (a.position == null ? 9999 : a.position) - (b.position == null ? 9999 : b.position); });
    var cards = Array.prototype.slice.call(document.querySelectorAll('.coupon-card, .deal-card'))
      .filter(function (el) { return !el.classList.contains('pna-admin-offer'); });
    // Only replace real offer cards (with a Show Code / Get Deal action).
    cards = cards.filter(function (el) {
      var t = el.textContent || '';
      return t.indexOf('Show Code') !== -1 || t.indexOf('Get Deal') !== -1 || t.indexOf('Get Free') !== -1 || t.indexOf('احصل على العرض') !== -1 || el.querySelector('a[href]') ||
        t.indexOf('إظهار الكود') !== -1 || el.querySelector('[data-code], .pna-show-code, .show-code-btn, .btn-show-code, [onclick*="Modal"], [onclick*="ShowCode"], [onclick*="CouponClick"]');
    });
    if (!cards.length) return;
    var container = document.createElement('div');
    container.id = 'pna-admin-offers';
    container.innerHTML = mine.map(cardHTML).join('');
    cards[0].parentNode.insertBefore(container, cards[0]);
    cards.forEach(function (el) { el.remove(); });
  }
  function start() {
    fetch('/data/coupons.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) { if (Array.isArray(data)) render(data); })
      .catch(function () { /* static fallback stays */ });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
