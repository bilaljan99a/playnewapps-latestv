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
    fetch('/data/stores.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
    fetch('/data/coupons.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
    fetch('/data/categories.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
  ]).then(function (res) {
    var home = res[0], stores = res[1], coupons = res[2], categories = res[3];
    if (!home) return;

    var sections = home.sections || {};
    [['slider','brand-banners'],['saudi','saudi-stores'],['featured','stores'],
     ['mostPopular','deals'],['popularCategories','popular-categories']].forEach(function (pair) {
      var el = document.getElementById(pair[1]);
      if (el && sections[pair[0]] === false) el.style.display = 'none';
    });
    var catGrid = document.querySelector('.popular-categories-grid');
    if (catGrid && Array.isArray(home.popularCategories) && home.popularCategories.length) {
      var catByName = {};
      if (Array.isArray(categories)) categories.forEach(function (c) { catByName[c.name] = c; });
      var catHtml = home.popularCategories.map(function (name) {
        var c = catByName[name] || {};
        var icon = c.icon || 'category';
        return '<a href="/stores?category=' + encodeURIComponent(name) + '" class="category-pill-card" aria-label="' + esc(name) + ' Category">' +
          (c.image ? '<img src="' + esc(c.image) + '" alt="" width="28" height="28" loading="lazy" style="object-fit:contain">' :
            '<span class="material-icons-round category-pill-icon" aria-hidden="true">' + esc(icon) + '</span>') +
          '<span class="category-pill-text">' + esc(name) + '</span></a>';
      }).join('');
      if (catHtml) catGrid.innerHTML = catHtml;
    }
    var grid = document.querySelector('.brand-banners-grid');
    if (grid && Array.isArray(home.banners)) {
      var active = home.banners.filter(function (b) { return b && b.active !== false && b.image; });
      if (active.length) grid.innerHTML = active.map(bannerCard).join('');
    }
    var byId = {};
    if (Array.isArray(stores)) {
      stores.forEach(function (s) { byId[s.id] = s; });
      var saudiLimit = (home.counts && home.counts.saudiStores) || 12;
      renderGrid('saudi-stores-grid', (home.saudiStoreIds || []).slice(0, saudiLimit), byId);
      renderGrid('stores-grid', home.featuredStoreIds, byId);
    }
    var deals = document.getElementById('most-popular-grid');
    if (deals && Array.isArray(coupons) && Array.isArray(home.mostPopularOfferIds) && home.mostPopularOfferIds.length) {
      var byCoupon = {};
      coupons.forEach(function (c) { byCoupon[c.id] = c; });
      var cards = home.mostPopularOfferIds.map(function (id) {
        var c = byCoupon[id];
        if (!c || c.status === 'inactive' || c.status === 'expired' || (c.expiryDate && c.expiryDate < new Date().toISOString().slice(0,10))) return '';
        var stRec = byId[c.storeId || (c.store && c.store.id)] || {};
        var logo = stRec.logo || (c.store && c.store.logo) || '/assets/images/brands/default-store.svg';
        var link = c.link || c.affiliateUrl || c.url || '#';
        return '<article class="home-deal-card"><div class="home-deal-logo-box">' +
          '<img src="' + esc(logo) + '" alt="' + esc((c.store && c.store.name) || '') + ' Logo" width="140" height="48" loading="lazy" class="home-deal-logo-img" onerror="this.src=\'/assets/images/brands/default-store.svg\'"></div>' +
          '<div class="home-deal-store-name" style="padding:8px 16px 0;font-weight:600;font-size:14px"><a href="/' + esc(c.storeId || (c.store && c.store.id) || '') + '-coupons" style="color:#14213d;text-decoration:none">' + esc((c.store && c.store.name) || c.storeId || 'Store') + '</a></div>' +
          '<div class="home-deal-body"><div class="home-deal-badge-row">' +
          (c.discount ? '<span class="home-deal-discount-tag">' + esc(c.discount) + '</span>' : '') +
          '<span class="home-deal-verified-tag">Offer</span></div>' +
          '<h3 class="home-deal-title"><a href="' + esc(link) + '" target="_blank" rel="noopener sponsored">' + esc(String(c.title || '').replace(/\s*\(\.\d+\/mo\)/g,'')) + '</a></h3>' +
          (c.expiryDate ? '<div class="home-deal-expiry">Expires ' + esc(c.expiryDate) + '</div>' : '') +
          '</div></article>';
      }).join('');
      if (cards) deals.innerHTML = cards;
    }
  });
})();

/* pna-home-config: ALL homepage sections manageable from /admin (Homepage):
   show/hide, order, titles, hero/newsletter text, counts, manual
   Trending Stores / Top Offers / Trending Products / Latest Reviews.
   Empty manual list = existing automatic behaviour stays. */
(function(){
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function secEl(key){
    var byId={saudi:'saudi-stores',brandBanners:'brand-banners',reviews:'reviews',featured:'stores',trendingProducts:'trending-products',mostPopular:'deals',popularCategories:'popular-categories',guide:'about-guide'};
    if(key==='hero')return document.querySelector('.pna-hero');
    if(key==='slider')return document.querySelector('.pna-banner-wrap');
    if(key==='trendingStores'){var g=document.getElementById('pna-trending-grid');return g?g.closest('section'):null}
    if(key==='topOffers'){var g2=document.getElementById('pna-top-grid');return g2?g2.closest('section'):null}
    if(key==='newsletter'){var n=document.querySelector('.newsletter-box');return n?n.closest('section'):null}
    return byId[key]?document.getElementById(byId[key]):null;
  }
  Promise.all([
    fetch('/data/homepage.json').then(function(r){return r.ok?r.json():null}).catch(function(){return null}),
    fetch('/data/stores.json').then(function(r){return r.ok?r.json():null}).catch(function(){return null}),
    fetch('/data/coupons.json').then(function(r){return r.ok?r.json():null}).catch(function(){return null}),
    fetch('/data/products.json').then(function(r){return r.ok?r.json():null}).catch(function(){return null})
  ]).then(function(res){
    var home=res[0],stores=res[1]||[],coupons=res[2]||[],products=res[3]||[];
    if(!home)return;
    var sections=home.sections||{},titles=home.titles||{},counts=home.counts||{};
    var order=Array.isArray(home.sectionOrder)&&home.sectionOrder.length?home.sectionOrder:
      ['hero','slider','trendingStores','saudi','brandBanners','reviews','topOffers','featured','trendingProducts','mostPopular','popularCategories','guide','newsletter'];
    // order + show/hide
    var main=document.querySelector('main');
    if(main){order.forEach(function(k){var el=secEl(k);if(el&&el.parentNode===main)main.appendChild(el)});
      var sr=document.getElementById('search-results-section'),hero=secEl('hero');
      if(sr&&hero&&hero.parentNode===main)main.insertBefore(sr,hero.nextSibling);}
    order.forEach(function(k){var el=secEl(k);if(el&&sections[k]===false)el.style.display='none'});
    // hero + newsletter text
    if(home.hero){var t=document.querySelector('.hero-title'),st=document.querySelector('.hero-subtitle'),si=document.getElementById('search-input');
      if(t&&home.hero.title)t.textContent=home.hero.title;
      if(st&&home.hero.subtitle)st.textContent=home.hero.subtitle;
      if(si&&home.hero.searchPlaceholder)si.placeholder=home.hero.searchPlaceholder;}
    if(home.newsletter){var np=document.querySelector('.newsletter-text p'),nb=document.querySelector('#newsletter-form button[type="submit"]');
      if(np&&home.newsletter.text)np.textContent=home.newsletter.text;
      if(nb&&home.newsletter.button)nb.textContent=home.newsletter.button;}
    // section titles
    Object.keys(titles).forEach(function(k){var el=secEl(k);if(!el||!titles[k])return;
      var h=el.querySelector('h2');if(h)h.textContent=titles[k]});
    var byStore={},byCoupon={},byProduct={};
    stores.forEach(function(x){byStore[x.id]=x});coupons.forEach(function(x){byCoupon[x.id]=x});products.forEach(function(x){byProduct[x.id]=x});
    var offerCounts={};coupons.forEach(function(c){if(c.status!=='expired')offerCounts[c.storeId]=(offerCounts[c.storeId]||0)+1});
    function applyManual(){
      // Trending Stores manual list
      var tg=document.getElementById('pna-trending-grid');
      if(tg&&Array.isArray(home.trendingStoreIds)&&home.trendingStoreIds.length&&tg.dataset.pnaManual!=='1'){
        var html=home.trendingStoreIds.map(function(id){var s=byStore[id];if(!s)return'';
          return '<a class="pna-store" href="'+esc(s.storeUrl||('/'+s.id+'-coupons'))+'"><img src="'+esc(s.logo||'')+'" alt="'+esc(s.name)+' logo" loading="lazy" onerror="this.src=\'/assets/images/brands/default-store.svg\'"><b>'+esc(s.name)+'</b><small>'+(offerCounts[s.id]||0)+' offers</small></a>'}).join('');
        if(html){tg.innerHTML=html;tg.dataset.pnaManual='1';var tabs=document.getElementById('pna-tabs');if(tabs)tabs.style.display='none';}
      }
      // Top Coupon Offers manual list
      var og=document.getElementById('pna-top-grid');
      if(og&&Array.isArray(home.topOfferIds)&&home.topOfferIds.length&&og.dataset.pnaManual!=='1'){
        var today=new Date().toISOString().slice(0,10);
        var html2=home.topOfferIds.map(function(id){var c=byCoupon[id];if(!c||c.status==='inactive'||c.status==='expired'||(c.expiryDate&&c.expiryDate<today))return'';
          var s=byStore[c.storeId]||{};var has=!!c.code;
          return '<article class="pna-offer"><img src="'+esc(s.logo||'')+'" alt="'+esc(s.name||'')+' logo" loading="lazy"><span class="disc">'+esc(c.discount||'')+'</span><b>'+esc(String(c.title||'').replace(/\s*\(\.\d+\/mo\)/g,''))+'</b><a class="'+(has?'':'deal')+'" href="'+esc(s.storeUrl||'/coupon')+'">'+(has?'Show Code':'Get Deal')+'</a></article>'}).join('');
        if(html2){og.innerHTML=html2;og.dataset.pnaManual='1';}
      }
      // Latest Reviews manual order/filter by slug (e.g. canva-review)
      var rev=document.getElementById('reviews');
      if(rev&&Array.isArray(home.reviewSlugs)&&home.reviewSlugs.length){
        var cards=[].slice.call(rev.querySelectorAll('.review-card'));
        if(cards.length&&rev.dataset.pnaManual!=='1'){
          var grid=cards[0].parentNode,used={};
          home.reviewSlugs.forEach(function(slug){cards.forEach(function(card){
            var a=card.querySelector('a[href]');if(a&&a.getAttribute('href')==='/'+slug&&!used[slug]){used[slug]=1;grid.appendChild(card);card.style.display=''}})});
          cards.forEach(function(card){var a=card.querySelector('a[href]');
            if(!a||!used[a.getAttribute('href').slice(1)])card.style.display='none'});
          rev.dataset.pnaManual='1';
        }
      }
      // Trending Products manual order/filter (match rendered card by link/title)
      var pg=document.getElementById('products-grid');
      if(pg&&Array.isArray(home.trendingProductIds)&&home.trendingProductIds.length&&pg.children.length&&pg.dataset.pnaManual!=='1'){
        var pcards=[].slice.call(pg.children),matched=[];
        home.trendingProductIds.forEach(function(id){var pr=byProduct[id];if(!pr)return;
          var card=pcards.filter(function(c){return matched.indexOf(c)<0&&
            ((pr.affiliateUrl&&c.innerHTML.indexOf(pr.affiliateUrl)>-1)||
             (pr.title&&c.textContent.indexOf(String(pr.title).slice(0,40))>-1))})[0];
          if(card)matched.push(card)});
        if(matched.length){pcards.forEach(function(c){c.style.display=matched.indexOf(c)>-1?'':'none'});
          matched.forEach(function(c){pg.appendChild(c)});pg.dataset.pnaManual='1';}
      }
      // counts (only where no manual list)
      function cap(gridSel,n){var g=document.querySelector(gridSel);if(!g||!n)return;
        [].slice.call(g.children).forEach(function(c,i){if(i>=n)c.style.display='none'})}
      if(!(home.trendingStoreIds||[]).length)cap('#pna-trending-grid',counts.trendingStores);
      if(!(home.topOfferIds||[]).length)cap('#pna-top-grid',counts.topOffers);
      if(!(home.trendingProductIds||[]).length)cap('#products-grid',counts.trendingProducts);
      if(!(home.reviewSlugs||[]).length&&counts.reviews){
        var rc=document.querySelectorAll('#reviews .review-card');
        [].slice.call(rc).forEach(function(c,i){if(i>=counts.reviews)c.style.display='none'})}
    }
    // Trending tabs from admin (automatic mode)
    var tabsEl=document.getElementById('pna-tabs'),tgEl=document.getElementById('pna-trending-grid');
    if(tabsEl&&tgEl&&Array.isArray(home.trendingTabs)&&home.trendingTabs.length&&!(home.trendingStoreIds||[]).length){
      tabsEl.innerHTML='';
      home.trendingTabs.forEach(function(cat,k){
        var b=document.createElement('button');b.textContent=cat;if(k===0)b.className='on';
        b.onclick=function(){[].slice.call(tabsEl.children).forEach(function(x){x.classList.remove('on')});b.classList.add('on');
          var list=stores.filter(function(x){return cat==='All'||(x.categories||[]).indexOf(cat)>-1})
            .sort(function(a,b2){return (offerCounts[b2.id]||0)-(offerCounts[a.id]||0)})
            .slice(0,counts.trendingStores||12);
          tgEl.innerHTML=list.map(function(x){return '<a class="pna-store" href="'+esc(x.storeUrl||('/'+x.id+'-coupons'))+'"><img src="'+esc(x.logo||'')+'" alt="'+esc(x.name)+' logo" loading="lazy" onerror="this.src=\'/assets/images/brands/default-store.svg\'"><b>'+esc(x.name)+'</b><small>'+(offerCounts[x.id]||0)+' offers</small></a>'}).join('')};
        tabsEl.appendChild(b)});
    }
    applyManual();
    var tries=0,timer=setInterval(function(){applyManual();if(++tries>=20)clearInterval(timer)},500);
  });
})();
