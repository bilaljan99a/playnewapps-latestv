/* PlayNewApps site search — binds immediately (independent of app init),
 * live dropdown of matching stores + offers, Search renders results.
 * English source text; i18n translator handles Arabic. Brand names plain. */
(function () {
  var form = document.getElementById('search-form');
  var input = document.getElementById('search-input');
  if (!form || !input || form.dataset.pnaSearchBound) return;
  form.dataset.pnaSearchBound = '1';
  var box = document.getElementById('search-suggestions');
  var clearBtn = document.getElementById('search-clear-btn');
  var section = document.getElementById('search-results-section');
  var grid = document.getElementById('search-results-grid');
  var countEl = document.getElementById('search-count-display');
  var queryEl = document.getElementById('search-query-display');
  var emptyEl = document.getElementById('search-empty-state');
  var stores = null, coupons = null, loading = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function load() {
    if (stores && coupons) return Promise.resolve();
    if (loading) return loading;
    loading = Promise.all([
      fetch('/data/stores.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
      fetch('/data/coupons.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
    ]).then(function (d) {
      stores = Array.isArray(d[0]) ? d[0] : [];
      coupons = Array.isArray(d[1]) ? d[1] : [];
    });
    return loading;
  }
  function storeUrl(s) { return s.storeUrl || s.url || ('/' + s.id + '-coupons'); }
  function match(q) {
    q = q.toLowerCase().trim();
    if (!q) return { stores: [], offers: [] };
    var ms = (stores || []).filter(function (s) {
      return (s.name || '').toLowerCase().indexOf(q) !== -1 ||
        (s.id || '').toLowerCase().indexOf(q) !== -1 ||
        (s.categories || []).join(' ').toLowerCase().indexOf(q) !== -1;
    });
    // Exact / prefix name matches first.
    ms.sort(function (a, b) {
      var an = (a.name || '').toLowerCase(), bn = (b.name || '').toLowerCase();
      return (an.indexOf(q) === 0 ? 0 : 1) - (bn.indexOf(q) === 0 ? 0 : 1);
    });
    var byId = {};
    (stores || []).forEach(function (s) { byId[String(s.id).toLowerCase()] = s; });
    var mo = (coupons || []).filter(function (c) {
      if (c.status === 'inactive') return false;
      var sid = String(c.storeId || (c.store && c.store.id) || '').toLowerCase();
      var sname = (byId[sid] && byId[sid].name) || (c.store && c.store.name) || '';
      return (c.title || '').toLowerCase().indexOf(q) !== -1 ||
        sname.toLowerCase().indexOf(q) !== -1 || sid.indexOf(q) !== -1;
    });
    return { stores: ms, offers: mo, byId: byId };
  }
  function hideBox() { if (box) { box.innerHTML = ''; box.classList.remove('active'); box.style.display = 'none'; } }
  function showSuggestions(q) {
    if (!box) return;
    if (!q.trim()) { hideBox(); return; }
    load().then(function () {
      if (input.value.trim() !== q.trim()) return;
      var r = match(q);
      if (!r.stores.length && !r.offers.length) {
        box.innerHTML = '<div style="padding:16px;text-align:center;color:#64748b">No stores or offers found for "' + esc(q) + '"</div>';
      } else {
        var html = '';
        if (r.stores.length) {
          html += '<div style="padding:10px 16px 4px;font-size:12px;font-weight:700;color:#64748b">Stores (' + r.stores.length + ')</div>';
          html += r.stores.slice(0, 5).map(function (s) {
            return '<a href="' + esc(storeUrl(s)) + '" class="suggestion-item" style="display:flex;align-items:center;gap:12px;padding:10px 16px;text-decoration:none;color:#0f172a">' +
              (s.logo ? '<img src="' + esc(s.logo) + '" alt="" style="width:44px;height:32px;object-fit:contain;background:#fff;border:1px solid #e2e8f0;border-radius:6px;padding:2px" loading="lazy">' : '') +
              '<span><strong>' + esc(s.name) + '</strong><br><small style="color:#64748b">Coupons &amp; offers</small></span></a>';
          }).join('');
        }
        if (r.offers.length) {
          html += '<div style="padding:10px 16px 4px;font-size:12px;font-weight:700;color:#64748b">Offers (' + r.offers.length + ')</div>';
          html += r.offers.slice(0, 5).map(function (c) {
            var sid = String(c.storeId || (c.store && c.store.id) || '').toLowerCase();
            var s = r.byId[sid];
            var href = s ? storeUrl(s) : (c.link || c.affiliateUrl || '#');
            return '<a href="' + esc(href) + '" class="suggestion-item" style="display:flex;align-items:center;gap:12px;padding:10px 16px;text-decoration:none;color:#0f172a">' +
              (s && s.logo ? '<img src="' + esc(s.logo) + '" alt="" style="width:44px;height:32px;object-fit:contain;background:#fff;border:1px solid #e2e8f0;border-radius:6px;padding:2px" loading="lazy">' : '') +
              '<span><strong>' + esc(c.title || '') + '</strong><br><small style="color:#64748b">' + esc(s ? s.name : '') + (c.discount ? ' · ' + esc(c.discount) : '') + '</small></span></a>';
          }).join('');
        }
        box.innerHTML = html;
      }
      box.classList.add('active');
      box.style.display = 'block';
    });
  }
  function renderResults(q) {
    hideBox();
    if (!section || !grid) {
      // No results section on this page: go to homepage search.
      if (location.pathname !== '/' && !/index\.html$/.test(location.pathname)) {
        location.href = '/?q=' + encodeURIComponent(q);
      }
      return;
    }
    load().then(function () {
      var r = match(q);
      var total = r.stores.length + r.offers.length;
      if (countEl) countEl.textContent = total;
      if (queryEl) queryEl.textContent = '"' + q + '"';
      if (emptyEl) emptyEl.style.display = total ? 'none' : 'block';
      var html = '';
      if (r.stores.length) {
        html += '<div style="grid-column:1/-1"><h3 style="margin:0 0 12px">Stores (' + r.stores.length + ')</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px">' +
          r.stores.slice(0, 24).map(function (s) {
            return '<a href="' + esc(storeUrl(s)) + '" style="display:flex;align-items:center;gap:14px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px;text-decoration:none;color:#0f172a">' +
              (s.logo ? '<img src="' + esc(s.logo) + '" alt="" style="width:64px;height:44px;object-fit:contain" loading="lazy">' : '') +
              '<span><strong>' + esc(s.name) + '</strong><br><small style="color:#64748b">Coupons &amp; offers</small></span></a>';
          }).join('') + '</div></div>';
      }
      if (r.offers.length) {
        html += '<div style="grid-column:1/-1"><h3 style="margin:8px 0 12px">Offers (' + r.offers.length + ')</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px">' +
          r.offers.slice(0, 24).map(function (c) {
            var sid = String(c.storeId || (c.store && c.store.id) || '').toLowerCase();
            var s = r.byId[sid];
            var href = s ? storeUrl(s) : (c.link || c.affiliateUrl || '#');
            return '<a href="' + esc(href) + '" style="display:block;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px;text-decoration:none;color:#0f172a">' +
              (s && s.logo ? '<img src="' + esc(s.logo) + '" alt="" style="width:64px;height:36px;object-fit:contain;margin-bottom:8px" loading="lazy">' : '') +
              '<div><strong>' + esc(c.title || '') + '</strong></div>' +
              '<small style="color:#64748b">' + esc(s ? s.name : '') + (c.discount ? ' · ' + esc(c.discount) : '') + '</small></a>';
          }).join('') + '</div></div>';
      }
      grid.innerHTML = html;
      section.style.display = 'block';
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      try {
        var u = new URL(location.href);
        u.searchParams.set('q', q);
        history.replaceState({}, '', u);
      } catch (e) {}
    });
  }
  var timer = null;
  input.addEventListener('input', function () {
    if (clearBtn) clearBtn.style.display = input.value ? 'flex' : 'none';
    clearTimeout(timer);
    var q = input.value;
    timer = setTimeout(function () { showSuggestions(q); }, 120);
  });
  input.addEventListener('focus', function () { if (input.value.trim()) showSuggestions(input.value); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (q) renderResults(q);
  });
  if (clearBtn) clearBtn.addEventListener('click', function () {
    input.value = ''; clearBtn.style.display = 'none'; hideBox();
    if (section) section.style.display = 'none';
    input.focus();
  });
  document.addEventListener('click', function (e) {
    if (box && !form.contains(e.target) && !box.contains(e.target)) hideBox();
  });
  // Preload data quietly so first typing feels instant.
  if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 2500 });
  else setTimeout(load, 800);
  // Arriving with ?q= runs the search.
  try {
    var q0 = new URLSearchParams(location.search).get('q');
    if (q0 && q0.trim()) { input.value = q0.trim(); renderResults(q0.trim()); }
  } catch (e) {}
})();
