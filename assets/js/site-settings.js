/* Site settings controlled from /admin (Settings).
   Source: /data/settings.json. Applies site title, logo, favicon,
   contact email, social links and affiliate disclosure where the page
   has matching elements / data-setting attributes. Static HTML stays
   as fallback if the fetch fails. */
(function () {
  fetch('/data/settings.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
    if (!s) return;
    if (s.siteTitle) {
      document.querySelectorAll('[data-setting="siteTitle"]').forEach(function (el) { el.textContent = s.siteTitle; });
    }
    if (s.logo) {
      document.querySelectorAll('img[src$="assets/images/logo.svg"], [data-setting="logo"]').forEach(function (img) {
        if (img.getAttribute('src') !== s.logo) img.setAttribute('src', s.logo);
      });
    }
    if (s.favicon) {
      document.querySelectorAll('link[rel~="icon"]').forEach(function (l) { l.setAttribute('href', s.favicon); });
    }
    if (s.contactEmail) {
      document.querySelectorAll('a[href^="mailto:"], [data-setting="contactEmail"]').forEach(function (a) {
        a.setAttribute('href', 'mailto:' + s.contactEmail);
        if (a.textContent.indexOf('@') > -1) a.textContent = s.contactEmail;
      });
    }
    ['facebook', 'twitter', 'instagram', 'youtube'].forEach(function (k) {
      if (!s[k]) return;
      document.querySelectorAll('[data-setting="' + k + '"], a[aria-label="' + k.charAt(0).toUpperCase() + k.slice(1) + '"]').forEach(function (a) {
        a.setAttribute('href', s[k]);
      });
    });
    if (s.disclosure) {
      document.querySelectorAll('[data-setting="disclosure"]').forEach(function (el) { el.textContent = s.disclosure; });
    }
  }).catch(function () {});
})();
