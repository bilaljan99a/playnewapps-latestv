#!/usr/bin/env python3
"""Replace logo/icon content banners with real wide banners.
Sources only: Apple App Store screenshots (official app) or the store's own
official website hero/og images. No AI images, no logo repeats, no blur fill.
Output: assets/stores/<slug>/banner.jpg 1600x533 + figure in content below offers.
"""
import io, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, quote_plus
import urllib.request
from PIL import Image

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}

_proxy = os.environ.get('https_proxy') or os.environ.get('HTTPS_PROXY')
_opener = urllib.request.build_opener(
    urllib.request.ProxyHandler({'https': _proxy, 'http': _proxy}) if _proxy else urllib.request.ProxyHandler({}))

def fetch(url, timeout=25):
    req = urllib.request.Request(url, headers=UA)
    with _opener.open(req, timeout=timeout) as r:
        return r.read()

def crop_wide(im, top_frac=0.0):
    im = im.convert('RGB')
    w, h = im.size
    ch = int(w * 533 / 1600)
    if ch >= h:  # already wide: crop width instead
        cw = int(h * 1600 / 533)
        x = max(0, (w - cw) // 2)
        return im.crop((x, 0, x + cw, h)).resize((1600, 533))
    top = min(int(h * top_frac), h - ch)
    return im.crop((0, top, w, top + ch)).resize((1600, 533))

def appstore(slug, term, shot_idx, top_frac):
    data = json.loads(fetch('https://itunes.apple.com/search?term=%s&entity=software&limit=5' % quote_plus(term)))
    first = term.lower().split()[0]
    r = next(x for x in data['results'] if x['trackName'].lower().startswith(first))
    shots = r.get('ipadScreenshotUrls') or r.get('screenshotUrls')
    url = shots[min(shot_idx, len(shots) - 1)]
    url = re.sub(r'/\d+x\d+bb\.(jpg|png)$', r'/1200x1200bb.\1', url)
    im = Image.open(io.BytesIO(fetch(url)))
    return crop_wide(im, top_frac), 'app-store:' + r['trackName']

def hero_candidates(site):
    html = fetch(site).decode('utf-8', 'ignore')
    urls = []
    for m in re.finditer(r'https?://[^"\'\s)]+\.(?:jpg|jpeg|png|webp)(?:\?[^"\'\s)]*)?', html, re.I):
        u = m.group(0).replace('&amp;', '&')
        if any(k in u.lower() for k in ['logo', 'icon', 'favicon', 'sprite', 'avatar', 'payment', 'flag', 'badge', '_lined', 'wordmark', 'text-logo']):
            continue
        if u not in urls:
            urls.append(u)
    return urls[:90]

def score_candidate(u):
    try:
        data = fetch(u, timeout=15)
        if len(data) < 20000:
            return None
        im = Image.open(io.BytesIO(data)); w, h = im.size
        if w < 700 or h < 240:
            return None
        ar = w / h
        if ar < 1.15 or ar > 5:
            return None
        small = im.convert('RGB').resize((80, 40)); px = list(small.getdata())
        nw = sum(1 for r, g, b in px if r < 235 or g < 235 or b < 235) / len(px)
        if nw < 0.25:  # mostly white = logo/product on white
            return None
        return (min(ar, 3.0) * nw * (1.0 if w >= 1400 else 0.7), u, im)
    except Exception:
        return None

def official_hero(slug, site):
    urls = hero_candidates(site)
    with ThreadPoolExecutor(16) as ex:
        scored = [s for s in ex.map(score_candidate, urls) if s]
    if not scored:
        raise RuntimeError('no official hero candidate')
    scored.sort(key=lambda s: s[0], reverse=True)
    _, u, im = scored[0]
    return crop_wide(im, 0.0), 'official:' + u[:140]

def official_url(slug, url, top_frac=0.0):
    im = Image.open(io.BytesIO(fetch(url)))
    return crop_wide(im, top_frac), 'official:' + url[:140]

# slug, page file, name, source fn
TARGETS = [
    ('shein', 'shein-coupons.html', 'SHEIN', lambda: appstore('shein', 'SHEIN', 0, 0.34)),
    ('namshi', 'namshi-coupons.html', 'Namshi', lambda: appstore('namshi', 'Namshi', 0, 0.06)),
    ('canva', 'canva-coupons.html', 'Canva', lambda: appstore('canva', 'Canva', 2, 0.28)),
    ('elevenlabs', 'elevenlabs-coupons.html', 'ElevenLabs', lambda: appstore('elevenlabs', 'ElevenLabs', 1, 0.30)),
    ('planner5d', 'planner5d-coupons.html', 'Planner 5D', lambda: appstore('planner5d', 'Planner 5D', 1, 0.16)),
    ('sunsky-online', 'sunsky-online-coupons.html', 'SUNSKY', lambda: appstore('sunsky', 'SUNSKY', 1, 0.06)),
    ('fiverr', 'fiverr.html', 'Fiverr', lambda: appstore('fiverr', 'Fiverr', 0, 0.16)),
    ('alibaba', 'alibaba.html', 'Alibaba', lambda: appstore('alibaba', 'Alibaba', 0, 0.30)),
    ('jetpac', 'jetpac.html', 'Jetpac eSIM', lambda: appstore('jetpac', 'Jetpac', 1, 0.04)),
    ('the-luxury-closet', 'the-luxury-closet-coupons.html', 'The Luxury Closet', lambda: appstore('tlc', 'The Luxury Closet', 0, 0.06)),
    ('way', 'way.html', 'Way.com', lambda: appstore('way', 'Way', 0, 0.16)),
    ('lef-cosmetics', 'lef-cosmetics-coupons.html', 'LEF Cosmetics',
     lambda: official_url('lef', 'https://www.lefcosmetics.com/cdn/shop/files/LEF_03.png?crop=center&height=696&v=1690377877&width=1512')),
    ('forcedrop', 'forcedrop-coupons.html', 'ForceDrop',
     lambda: official_url('forcedrop', 'https://images.steamcdn.io/forcedrop/meta/og_image.png', 0.18)),
    ('dkny', 'dkny-coupons.html', 'DKNY', lambda: official_hero('dkny', 'https://dkny.sa/ar')),
    ('applicantally', 'applicantally-coupons.html', 'ApplicantAlly', lambda: official_hero('applicantally', 'https://applicantally.com')),
    ('adheart', 'adheart.html', 'Adheart', lambda: official_hero('adheart', 'https://adheart.me/')),
    ('aovica', 'aovica-coupons.html', 'Aovica', lambda: official_hero('aovica', 'https://aovica.top')),
    ('woodestic', 'woodestic-coupons.html', 'Woodestic', lambda: official_hero('woodestic', 'https://woodestic.com')),
    ('appygamer', 'appygamer-coupons.html', 'Appy Gamer', lambda: official_hero('appygamer', 'https://appygamer.com')),
    ('planet-of-hotels', 'planet-of-hotels-coupons.html', 'Planet of Hotels', lambda: official_hero('poh', 'https://planetofhotels.com/')),
]

def fix_html(slug, page, name):
    path = os.path.join(ROOT, page)
    if not os.path.exists(path):
        return 'page missing'
    html = open(path, encoding='utf-8', errors='ignore').read()
    fig = ('<figure class="pna-content-banner"><img src="/assets/stores/%s/banner.jpg" '
           'alt="عروض وكوبونات خصم %s في السعودية" width="1600" height="533" loading="lazy"></figure>') % (slug, name)
    if 'pna-content-banner' in html:
        new = re.sub(r'<figure class="pna-content-banner">.*?</figure>', fig, html, count=1, flags=re.S)
        action = 'figure replaced'
    elif 'max-width:900px' in html:
        new = re.sub(r'(<section class="container" style="max-width:900px[^>]*>)', r'\1' + fig, html, count=1)
        action = 'figure inserted in guide section'
    elif 'pna-guide' in html:
        new = re.sub(r'(<article class="pna-guide[^>]*>)', r'\1' + fig, html, count=1)
        action = 'figure inserted in guide article'
    else:
        return 'no insertion point'
    if new != html:
        open(path, 'w', encoding='utf-8').write(new)
    return action

report = {'done': [], 'failed': []}
for slug, page, name, fn in TARGETS:
    try:
        im, source = fn()
        out = os.path.join(ROOT, 'assets', 'stores', slug, 'banner.jpg')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        im.save(out, quality=86)
        action = fix_html(slug, page, name)
        report['done'].append({'store': slug, 'source': source, 'html': action})
        print('OK', slug, source, action)
    except Exception as e:
        report['failed'].append({'store': slug, 'error': str(e)[:200]})
        print('FAIL', slug, e)
os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
json.dump(report, open(os.path.join(ROOT, 'data', 'banner-fix-report.json'), 'w'), ensure_ascii=False, indent=2)
print(json.dumps(report, ensure_ascii=False))
