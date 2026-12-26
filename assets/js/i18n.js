/* PlayNewApps Site-Wide A-to-Z Arabic (RTL) / English (LTR) Engine
 * Default language: Arabic ('ar', dir='rtl')
 * Supported languages: 'ar' (العربية) | 'en' (English)
 * - Instant 0ms curated dictionary for UI chrome, nav, badges, buttons, and footer.
 * - Full A-to-Z Arabic translation for ALL page content (titles, subtitles, coupon cards,
 *   editorial guides, FAQs, tables, sidebars, reviews, dynamic cards) via batched, cached
 *   POST /api/translate + localStorage cache.
 * - Lossless restoration of exact original English copy when switching to English.
 * - Strictly preserves promo codes (••••, data-code), Show Code reveal hooks, URLs, and icons.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'pna_lang';
  var CACHE_KEY = 'pna_ar_cache_v2';
  var DEFAULT_LANG = 'ar';
  var MAX_LOCAL_CACHE = 2500;
  var BATCH_SIZE = 40;
  var BATCH_MAX_CHARS = 2800;
  var MAX_CONCURRENT = 3;

  function getInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var q = (params.get('lang') || '').toLowerCase();
      if (q === 'ar' || q === 'en') {
        try { localStorage.setItem(STORAGE_KEY, q); } catch (e) {}
        return q;
      }
    } catch (e) {}
    try {
      var saved = (localStorage.getItem(STORAGE_KEY) || '').toLowerCase();
      if (saved === 'ar' || saved === 'en') return saved;
    } catch (e) {}
    return DEFAULT_LANG;
  }

  function applyDocDir(lang) {
    var html = document.documentElement;
    var isAr = lang === 'ar';
    html.setAttribute('lang', isAr ? 'ar' : 'en');
    html.setAttribute('dir', isAr ? 'rtl' : 'ltr');
    html.classList.toggle('pna-rtl', isAr);
    html.classList.toggle('pna-ltr', !isAr);
    if (document.body) {
      document.body.setAttribute('dir', isAr ? 'rtl' : 'ltr');
    }
  }

  var currentLang = getInitialLang();
  applyDocDir(currentLang);

  // --- Browser Translation Cache (localStorage + in-memory) ---
  var arCache = new Map();
  var cacheSaveTimer = null;

  (function loadLocalCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        var keys = Object.keys(parsed);
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          var v = parsed[k];
          if (typeof v === 'string' && v.trim()) arCache.set(k, v);
        }
      }
    } catch (e) {}
  })();

  function scheduleLocalCacheSave() {
    if (cacheSaveTimer) return;
    cacheSaveTimer = setTimeout(function () {
      cacheSaveTimer = null;
      try {
        // Trim oldest entries if cache grows too large
        if (arCache.size > MAX_LOCAL_CACHE) {
          var excess = arCache.size - MAX_LOCAL_CACHE;
          var it = arCache.keys();
          for (var i = 0; i < excess; i++) {
            var next = it.next();
            if (next.done) break;
            arCache.delete(next.value);
          }
        }
        var obj = {};
        arCache.forEach(function (v, k) {
          obj[k] = v;
        });
        localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
      } catch (e) {
        // Ignore quota errors cleanly
      }
    }, 800);
  }

  // --- Curated Instant Dictionary (0ms zero-flicker for core UI) ---
  var EXACT_MAP = {
    'Home': 'الرئيسية',
    'home Home': 'الرئيسية',
    'Stores': 'المتاجر',
    'All Stores': 'جميع المتاجر',
    'View All Stores →': 'عرض جميع المتاجر ←',
    'View All Stores': 'عرض جميع المتاجر',
    'View All Arab Stores': 'عرض جميع المتاجر العربية',
    'Arab Stores': 'المتاجر العربية',
    'Popular Stores': 'المتاجر الشائعة',
    'Popular Related Stores': 'متاجر مشابهة شائعة',
    'Related Stores': 'متاجر ذات صلة',
    'Products': 'المنتجات',
    'Coupons': 'الكوبونات',
    'Deals': 'العروض',
    'Reviews': 'المراجعات',
    'Software Reviews': 'مراجعات البرامج',
    'All Reviews': 'جميع المراجعات',
    'Blog': 'المدونة',
    'Guides': 'الأدلة',
    'Blog & Guides': 'المدونة والأدلة',
    'Tools': 'الأدوات',
    'Categories': 'الفئات',
    'Search': 'بحث',
    'Clear Search': 'مسح البحث',
    'Live Search': 'بحث فوري',
    'Loading...': 'جارٍ التحميل...',
    'Loading stores...': 'جارٍ تحميل المتاجر...',
    'Skip to main content': 'انتقل إلى المحتوى الرئيسي',
    'Discover': 'اكتشف',

    // Categories & Filters
    'All': 'الكل',
    'All Categories': 'جميع الفئات',
    'Software': 'البرامج',
    'Apps & Software': 'التطبيقات والبرامج',
    'Deals & Coupons': 'العروض والكوبونات',
    'Deals & Coupons': 'العروض والكوبونات',
    'Gaming': 'الألعاب',
    'Games': 'الألعاب',
    'Apps': 'التطبيقات',
    'Android Apps': 'تطبيقات أندرويد',
    'iOS Apps': 'تطبيقات iOS',
    'PC Software': 'برامج الكمبيوتر',
    'PC Tools': 'أدوات الكمبيوتر',
    'AI Tools': 'أدوات الذكاء الاصطناعي',
    'Productivity': 'الإنتاجية',
    'Security & VPN': 'الأمان و VPN',
    'VPN Services': 'خدمات VPN',
    'Video Editors': 'برامج تحرير الفيديو',
    'Home & Garden': 'المنزل والحديقة',
    'Fashion & Apparel': 'الأزياء والملابس',
    'Health & Beauty': 'الصحة والجمال',
    'Electronics': 'الإلكترونيات',
    'Computers & Technology': 'الكمبيوتر والتقنية',
    'Travel & Flights': 'السفر والرحلات',
    'Travel': 'السفر',
    'Education': 'التعليم',
    'Hosting': 'الاستضافة',
    'Finance': 'المالية',
    'Shopping': 'التسوق',
    'Design': 'التصميم',
    'Creative': 'الإبداع',
    'Sort:': 'ترتيب:',
    'Newest': 'الأحدث',
    'Top Rated': 'الأعلى تقييماً',
    'A-Z': 'أ - ي',
    'Popular:': 'الأكثر بحثاً:',

    // Hero & Home Headings
    'Discover Coupons, Software Deals & Hot Products': 'اكتشف كوبونات وعروض برامج ومنتجات مميزة',
    'All Stores & Promo Codes': 'جميع المتاجر وأكواد الخصم',
    'All App & Software Reviews': 'جميع مراجعات التطبيقات والبرامج',
    'Available Stores': 'المتاجر المتاحة',
    'Featured Stores': 'المتاجر المميزة',
    'Featured Deals': 'العروض المميزة',
    'Top Coupons': 'أفضل الكوبونات',
    'Top Coupons & Deals': 'أفضل الكوبونات والعروض',
    'Latest Reviews': 'أحدث المراجعات',
    'Latest Guides': 'أحدث الأدلة',
    'Latest Blog Posts': 'أحدث مقالات المدونة',
    'Hot Products': 'المنتجات الرائجة',
    'Trending Products': 'المنتجات الأكثر رواجاً',
    'Trending Deals': 'العروض الرائجة',
    'Editor Picks': 'اختيارات المحرر',
    'Browse by Category': 'تصفح حسب الفئة',
    'Why Choose PlayNewApps?': 'لماذا تختار PlayNewApps؟',
    'Search Results for': 'نتائج البحث عن',
    'No results found for "': 'لم يتم العثور على نتائج لـ "',
    'View All': 'عرض الكل',
    'View Deals': 'عرض العروض',
    'Explore Deals': 'تصفح العروض',
    'Explore Stores': 'تصفح المتاجر',

    // Coupon Badges, Status & Actions
    'Verified': 'عرض',
    'OFFER': 'عرض',
    'Offer': 'عرض',
    'OFFER OFFER': 'عرض',
    'Verified Coupon': 'كوبون',
    'COUPON': 'كوبون',
    'Offers Available Today': 'عروض متاحة اليوم',
    'Updated Today': 'محدّث اليوم',
    'Updated regularly': 'محدّث باستمرار',
    'Updated regularly': 'محدّث باستمرار',
    'No Code Required • Instant Price Drop': 'لا يحتاج كود • خصم فوري',
    'Direct Instant Deal • No Code Required': 'عرض فوري مباشر • لا يحتاج كود',
    'Direct Instant Deal · No Code Required': 'عرض فوري مباشر · لا يحتاج كود',
    'NO CODE NEEDED': 'بدون كود',
    'No Code Needed': 'بدون كود',
    'No Code Required': 'لا يحتاج كود',
    'PROMO CODE': 'كود خصم',
    'Promo Code': 'كود خصم',
    'COUPON CODE': 'كود كوبون',
    'Coupon Code': 'كود كوبون',
    'DISCOUNT CODE': 'كود خصم',
    'Discount Code': 'كود خصم',
    'CODE': 'كود',
    'Code': 'كود',
    'PROMO': 'خصم',
    'Promo': 'خصم',
    'SALE': 'تخفيض',
    'Sale': 'تخفيض',
    'DEAL': 'عرض',
    'Deal': 'عرض',
    'ROLLBACK': 'تخفيض خاص',
    'Rollback': 'تخفيض خاص',
    'MEMBERSHIP': 'عضوية',
    'Membership': 'عضوية',
    'HOT DEAL': 'عرض ساخن',
    'TOP PICK': 'أفضل اختيار',
    'EXCLUSIVE': 'حصري',
    'Exclusive': 'حصري',
    'ACTIVE': 'نشط',
    'Active': 'نشط',
    'Status: Active': 'الحالة: نشط',
    'Expired': 'منتهي',
    'EXPIRED': 'منتهي',
    'OFF': 'خصم',
    'FREE': 'مجاني',
    'FREE TRIAL': 'تجربة مجانية',
    'Free Trial': 'تجربة مجانية',
    'FREE SHIPPING': 'شحن مجاني',
    'Free Shipping': 'شحن مجاني',
    'Show Code': 'إظهار الكود',
    'SHOW CODE': 'إظهار الكود',
    'Get Code': 'احصل على الكود',
    'GET CODE': 'احصل على الكود',
    'Get Deal': 'احصل على العرض',
    'GET DEAL': 'احصل على العرض',
    'Claim Deal': 'فعّل العرض',
    'Claim Bundle Deal': 'احصل على عرض الباقة',
    'Shop Now': 'تسوق الآن',
    'Visit Store': 'زيارة المتجر',
    'Visit Official Store': 'زيارة المتجر الرسمي',
    'Go to Store': 'الانتقال إلى المتجر',
    'Continue to store': 'الانتقال إلى المتجر',
    'Copy': 'نسخ',
    'COPY': 'نسخ',
    'Copied!': 'تم النسخ!',
    'COPIED': 'تم النسخ',
    'Show Details': 'عرض التفاصيل',
    'Hide Details': 'إخفاء التفاصيل',
    'Show Details (+)': 'عرض التفاصيل (+)',
    'Hide Details (-)': 'إخفاء التفاصيل (-)',
    'Show Details +': 'عرض التفاصيل +',
    'Hide Details -': 'إخفاء التفاصيل -',
    'Terms & Details': 'الشروط والتفاصيل',
    'Offer Terms:': 'شروط العرض:',
    'Offer Details & Redemption Terms:': 'تفاصيل العرض وشروط الاستخدام:',
    'Offer Details': 'تفاصيل العرض',
    'Redemption Terms': 'شروط الاستخدام',
    'Read Review': 'اقرأ المراجعة',
    'Read Review →': 'اقرأ المراجعة ←',
    'Read Guide': 'اقرأ الدليل',
    'Read Guide →': 'اقرأ الدليل ←',
    'Check Price': 'تحقق من السعر',
    'Editorial Guide': 'دليل تحريري',
    'Guide': 'دليل',

    // Store Sidebar / Quick Facts
    'Quick Facts': 'معلومات سريعة',
    'Founded': 'سنة التأسيس',
    'Retail Stores': 'عدد المتاجر',
    'Standard Returns': 'سياسة الإرجاع',
    'Return Policy': 'سياسة الإرجاع',
    'Returns': 'الإرجاع',
    'Warranty': 'الضمان',
    'Support': 'الدعم الفني',
    'Customer Support': 'دعم العملاء',
    'Starting Price': 'يبدأ السعر من',
    'Pricing': 'الأسعار',
    'Plans': 'الخطط',
    'Platforms': 'المنصات',
    'Platform': 'المنصة',
    'Developer': 'المطوّر',
    'Company': 'الشركة',
    'Headquarters': 'المقر الرئيسي',
    'Website': 'الموقع الرسمي',
    'Official Website': 'الموقع الرسمي',
    'Payment Methods': 'طرق الدفع',
    'Student Discount': 'خصم الطلاب',
    'Money-Back Guarantee': 'ضمان استرداد الأموال',
    'None': 'لا يوجد',
    'Yes': 'نعم',
    'No': 'لا',
    'Apply': 'تطبيق',
    'Click': 'انقر',

    // Common Editorial Sections & FAQs
    'Frequently Asked Questions': 'الأسئلة الشائعة',
    'Frequently Asked Questions (FAQ)': 'الأسئلة الشائعة',
    'FAQs': 'الأسئلة الشائعة',
    'FAQ': 'الأسئلة الشائعة',
    'Table of Contents': 'فهرس المحتوى',
    'Pros': 'المميزات',
    'Cons': 'العيوب',
    'Pros & Cons': 'المميزات والعيوب',
    'Final Verdict': 'الحكم النهائي',
    'Our Verdict': 'رأينا النهائي',
    "Editor's Verdict": 'رأي المحرر',
    'Rating Breakdown': 'تفصيل التقييم',
    'Ease of Use': 'سهولة الاستخدام',
    'Features': 'الميزات',
    'Value': 'القيمة مقابل السعر',
    'Value for Money': 'القيمة مقابل السعر',
    'Performance': 'الأداء',
    'Security': 'الأمان',
    'Key Features': 'الميزات الرئيسية',
    'Pricing & Plans': 'الأسعار والخطط',
    'How to Save': 'كيف توفّر أكثر',
    'Shopping & Savings Tips': 'نصائح التسوق والتوفير',
    'Insider Tips': 'نصائح الخبراء',
    'How to Apply a Promo Code': 'طريقة استخدام كود الخصم',
    'Popular Coupons': 'الكوبونات الشائعة',
    'Expired Coupons': 'الكوبونات المنتهية',
    'Active Offers': 'العروض النشطة',
    'Available Coupons': 'الكوبونات المتاحة',
    'About the Brand': 'نبذة عن العلامة التجارية',
    'Conclusion': 'الخلاصة',
    'Overview': 'نظرة عامة',
    'Comparison': 'المقارنة',
    'Feature': 'الميزة',
    'Plan': 'الخطة',
    'Price': 'السعر',
    'Best For': 'الأفضل لـ',

    // Footer & Legal
    'About': 'من نحن',
    'About Us': 'من نحن',
    'Contact': 'اتصل بنا',
    'Contact Us': 'اتصل بنا',
    'Privacy': 'الخصوصية',
    'Privacy Policy': 'سياسة الخصوصية',
    'Terms': 'الشروط',
    'Terms of Service': 'شروط الاستخدام',
    'Terms & Conditions': 'الشروط والأحكام',
    'Affiliate Disclosure': 'إفصاح الشراكة والتسويق بالعمولة',
    'Disclaimer': 'إخلاء المسؤولية',
    'Author': 'الكاتب',
    'Quick Links': 'روابط سريعة',
    'Company & Legal': 'الشركة والسياسات',
    'Legal': 'القانونية',
    'Resources': 'المصادر',
    'Popular': 'الشائع',
    'Subscribe': 'اشترك',
    'Subscribed!': 'تم الاشتراك!',
    'Newsletter': 'النشرة البريدية',
    'Accept': 'موافق',
    'Accept All': 'قبول الكل',
    'Decline': 'رفض',
    'Close': 'إغلاق',
    'Back to Top': 'العودة إلى الأعلى',
    'Your coupon code': 'كود الخصم الخاص بك',
    'Copy and paste this code at checkout.': 'انسخ هذا الكود والصقه عند إتمام الشراء.',
    'Promo Code Copied!': 'تم نسخ كود الخصم!',
    'Paste this code at checkout to apply your savings.': 'الصق هذا الكود عند إتمام الشراء لتفعيل الخصم.',
    'Opening store in a new tab...': 'جارٍ فتح المتجر في علامة تبويب جديدة...',
    'Coupon copied!': 'تم نسخ الكوبون!',
    'Page Not Found': 'الصفحة غير موجودة',
    '404 Not Found': '404 — الصفحة غير موجودة',
    'The page you are looking for does not exist on PlayNewApps.': 'الصفحة التي تبحث عنها غير موجودة على PlayNewApps.',
    'Go to Homepage': 'العودة إلى الصفحة الرئيسية',
    'Status 404 Not Found': 'الحالة 404 — غير موجودة',
    'Go Home': 'العودة للرئيسية',
    'Back to Home': 'العودة للرئيسية',
    'By PlayNewApps Editorial Team': 'بواسطة فريق تحرير PlayNewApps',
    'By PlayNewApps Lab': 'بواسطة مختبر PlayNewApps',
    'By Reviewer': 'بواسطة المراجع',
    'PlayNewApps Editorial Team': 'فريق تحرير PlayNewApps',
    'Tech Security Editorial Team': 'فريق تحرير الأمان التقني',
    'All rights reserved.': 'جميع الحقوق محفوظة.',
    'Offers': 'عروض',
    'Full (Desktop & Mobile)': 'كامل (سطح المكتب والجوال)',
    'or': 'أو',
    'and': 'و',
    'Need a product or deal? Ask AI': 'تحتاج منتجاً أو عرضاً؟ اسأل المساعد'
  };

  var ATTR_MAP = {
    'Search': 'بحث',
    'Search stores, coupons, deals...': 'ابحث عن المتاجر والكوبونات والعروض...',
    'Search stores, coupons, apps...': 'ابحث عن المتاجر والكوبونات والتطبيقات...',
    'Search stores...': 'ابحث عن المتاجر...',
    'Search reviews...': 'ابحث عن المراجعات...',
    'Search products...': 'ابحث عن المنتجات...',
    'Search coupons or stores...': 'ابحث عن كوبونات أو متاجر...',
    'Search PlayNewApps...': 'ابحث في PlayNewApps...',
    'Enter your email': 'أدخل بريدك الإلكتروني',
    'Enter your email address': 'أدخل بريدك الإلكتروني',
    'Your email address': 'بريدك الإلكتروني',
    'Toggle Dark Mode': 'تبديل الوضع الليلي',
    'Open Menu': 'فتح القائمة',
    'Close Menu': 'إغلاق القائمة',
    'Main Navigation': 'التنقل الرئيسي',
    'PlayNewApps Home': 'الصفحة الرئيسية PlayNewApps',
    'Show Coupon Code and Copy': 'إظهار كود الخصم ونسخه',
    'Close modal': 'إغلاق النافذة',
    'Close': 'إغلاق',
    'Stores Menu': 'قائمة المتاجر',
    'Breadcrumb': 'مسار التصفح',
    'Back to top': 'العودة إلى الأعلى',
    'Your coupon code': 'كود الخصم الخاص بك'
  };

  // Append LRM (\u200E) after percentages/prices so RTL renders "خصم 30%" cleanly
  var PATTERN_MAP = [
    [/^(.+?)\s+Coupon Codes?\s*(?:&|and)\s*(?:Discount Offers|Promo Codes|Deals|Deals)\s*\((\d{4})\)$/i, 'أكواد خصم وعروض $1 ($2)'],
    [/^(.+?)\s+Promo Codes?\s*(?:&|and)\s*(?:Deals|Coupons|Discounts)\s*\((\d{4})\)$/i, 'أكواد خصم وكوبونات $1 ($2)'],
    [/^(.+?)\s+Coupon Codes?\s*(?:&|and)\s*Deals$/i, 'أكواد خصم وعروض $1'],
    [/^(.+?)\s+Coupons?\s*(?:&|and)\s*Promo Codes?$/i, 'كوبونات وأكواد خصم $1'],
    [/^(.+?)\s+Quick Facts$/i, 'معلومات سريعة عن $1'],
    [/^Visit Official\s+(.+?)\s+Store$/i, 'زيارة متجر $1 الرسمي'],
    [/^View Verified\s+(.+?)\s+Coupons$/i, 'عرض كوبونات $1'],
    [/^(\d+)\s+Offers? Available Today$/i, '$1 عروض متاحة اليوم'],
    [/^UP TO\s+(\d+%?)\s+OFF$/i, 'خصم حتى $1\u200E'],
    [/^Up to\s+(\d+%?)\s+Off$/i, 'خصم حتى $1\u200E'],
    [/^(\d+%)\s+OFF$/i, 'خصم $1\u200E'],
    [/^\$([\d,]+(?:\.\d+)?)\s+OFF$/i, 'خصم $$$1\u200E'],
    [/^€([\d,]+(?:\.\d+)?)\s+OFF$/i, 'خصم €$1\u200E'],
    [/^£([\d,]+(?:\.\d+)?)\s+OFF$/i, 'خصم £$1\u200E'],
    [/^(\d+)\s+DAYS?\s+FREE$/i, '$1 يوم مجاني'],
    [/^(\d+)\s+MONTHS?\s+FREE$/i, '$1 أشهر مجانية'],
    [/^\+(\d+)\s+MO\s+FREE$/i, '+$1 أشهر مجانية'],
    [/^(\d+%)\s+OFF\s*\+\s*(\d+)\s+MO\s+FREE$/i, 'خصم $1\u200E + $2 أشهر مجانية'],
    [/^SAVE UP TO\s+(\d+%)$/i, 'وفّر حتى $1\u200E'],
    [/^UP TO\s+(\d+%)\s+OFF\s*\+\s*(\d+)\s+MO\s+FREE$/i, 'خصم حتى $1\u200E + $2 أشهر مجانية'],
    [/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/, '$1\u200E / $2\u200E'],
    [/^Show Details\s*\($/i, 'عرض التفاصيل ('],
    [/^Hide Details\s*\($/i, 'إخفاء التفاصيل ('],
    [/^©\s*(\d{4})\s*PlayNewApps\.\s*All rights reserved\.$/i, '© $1 PlayNewApps. جميع الحقوق محفوظة.'],
    [/^PlayNewApps\s*©\s*(\d{4})\.\s*All rights reserved\.$/i, 'PlayNewApps © $1. جميع الحقوق محفوظة.']
  ];

  // Brand names / acronyms that should stay untouched on their own
  var SKIP_EXACT = {
    'PlayNewApps': 1,
    'PlayNewApps.store': 1,
    'AdGuard': 1,
    'Walmart': 1,
    'Amazon': 1,
    'AliExpress': 1,
    'Alibaba': 1,
    'Lenovo': 1,
    'NordVPN': 1,
    'NordPass': 1,
    '1Password': 1,
    'ExpressVPN': 1,
    'ProtonVPN': 1,
    'Surfshark': 1,
    'Canva': 1,
    'Adobe': 1,
    'Fiverr': 1,
    'Hostinger': 1,
    'Grammarly': 1,
    'Wondershare': 1,
    'ElevenLabs': 1,
    'Notion': 1,
    'Midjourney': 1,
    'Perplexity': 1,
    'Cursor': 1,
    'iOS': 1,
    'macOS': 1,
    'Windows': 1,
    'Android': 1,
    'VPN': 1,
    'DNS': 1,
    'AI': 1,
    'PC': 1,
    'PDF': 1,
    'USB': 1,
    'HTTPS': 1,
    'USD': 1,
    'FAQ': 0,
    'Procreate Pocket': 1, 'Procreate': 1, 'Retouch4me': 1, 'CapCut': 1, 'Box': 1,
    'Temu': 1, 'SHEIN': 1, 'noon': 1, 'Namshi': 1, 'Trendyol': 1, 'iHerb': 1,
    'ThinkPad': 1, 'Legion': 1, 'Yoga': 1, 'Filmora': 1, 'PDFelement': 1, 'Recoverit': 1,
    'Photoshop': 1, 'Illustrator': 1, 'Premiere Pro': 1, 'Creative Cloud': 1, 'Lightroom': 1,
    'Avast': 1, 'KineMaster': 1, 'DaVinci Resolve': 1, 'LumaFusion': 1, 'OBS Studio': 1,
    'Genshin Impact': 1, 'Call of Duty': 1, 'Asphalt 8': 1, 'Microsoft': 1, 'Google': 1,
    'Apple': 1, 'Samsung': 1, 'Sony': 1, 'Dyson': 1, 'AirPods': 1, 'iPad': 1, 'iPhone': 1,
    'Echo Show': 1, 'Kindle': 1, 'PlayStation': 1, 'Xbox': 1, 'Nintendo': 1, 'Steam': 1,
    'WhatsApp': 1, 'YouTube': 1, 'Instagram': 1, 'Facebook': 1, 'TikTok': 1, 'ChatGPT': 1,
    'OpenAI': 1, 'WordPress': 1, 'Shopify': 1, 'PayPal': 1, 'Visa': 1, 'Mastercard': 1,
    'PA': 1, 'eSIM': 1, 'Tabby': 1, 'Tamara': 1, 'Ounass': 1, 'Nice One': 1,
    'Q:': 1,
    'A:': 1
  };


  // --- Brand protection inside machine-translated sentences ---
  // Brand/store names must stay in English in Arabic mode. Before a string is
  // sent to the translator, brand names are swapped for placeholders and
  // restored afterwards, so MT cannot mangle them (e.g. Box, CapCut, Temu).
  var PROTECT_BRANDS = [
    'PlayNewApps', 'Procreate Pocket', 'Procreate', 'Retouch4me', 'CapCut', 'Temu', 'SHEIN',
    'AliExpress', 'Alibaba', 'Amazon Prime Video', 'Amazon', 'Adobe', 'Creative Cloud',
    'Photoshop', 'Illustrator', 'Premiere Pro', 'Lightroom', 'Canva', 'Lenovo', 'ThinkPad',
    'Legion', 'Wondershare', 'Filmora', 'PDFelement', 'Recoverit', 'NordVPN', 'NordPass',
    'ExpressVPN', 'Surfshark', 'ProtonVPN', 'AdGuard', '1Password', 'Grammarly', 'Fiverr',
    'Hostinger', 'Envato', 'ElevenLabs', 'Notion', 'Midjourney', 'Perplexity', 'Cursor',
    'Avast', 'KineMaster', 'DaVinci Resolve', 'LumaFusion', 'OBS Studio', 'Genshin Impact',
    'Call of Duty', 'Microsoft', 'Windows 11', 'Windows', 'Google', 'Apple', 'Samsung',
    'Sony', 'Dyson', 'AirPods', 'iPad', 'iPhone', 'Echo Show', 'Kindle', 'PlayStation',
    'Xbox', 'Nintendo', 'Steam', 'WhatsApp', 'YouTube', 'Instagram', 'Facebook', 'TikTok',
    'ChatGPT', 'OpenAI', 'WordPress', 'Shopify', 'PayPal', 'noon', 'Namshi', 'Trendyol',
    'iHerb', 'Ounass', 'Tabby', 'Tamara', 'Box', 'Corsair', 'Crossout', 'Enlisted',
    'Headway', 'Klook', 'KKday', 'MyHeritage', 'Movavi', 'Edrawsoft', 'AOMEI', 'CASETiFY',
    'ChicMe', 'Hacoo', 'Flyfi', 'Gamivo', 'Eurowings', 'ItaliaRail', 'DiscoverCars'
  ];
  var PROTECT_RE = new RegExp(
    '\\b(' + PROTECT_BRANDS.map(function (b) {
      return b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('|') + ')\\b', 'g'
  );
  function protectBrands(text) {
    var found = [];
    var out = text.replace(PROTECT_RE, function (m) {
      found.push(m);
      return '\uE000' + (found.length - 1) + '\uE001';
    });
    return { text: out, found: found };
  }
  function restoreBrands(text, found) {
    if (!found || !found.length) return text;
    return text.replace(/\uE000(\d+)\uE001/g, function (m, i) {
      return found[parseInt(i, 10)] || m;
    });
  }

  var origTextMap = new WeakMap();
  var origAttrMap = new WeakMap();
  var origTitle = document.title;

  var SKIP_TAGS = {
    SCRIPT: 1,
    STYLE: 1,
    NOSCRIPT: 1,
    TEXTAREA: 1,
    CODE: 1,
    PRE: 1,
    SVG: 1,
    PATH: 1,
    IFRAME: 1
  };

  var ICON_CLASSES_REGEX = /\b(material-icons-round|material-icons|material-symbols-outlined)\b/;
  var DIRECTIONAL_ICONS = {
    chevron_right: 1,
    chevron_left: 1,
    arrow_forward: 1,
    arrow_back: 1,
    arrow_right_alt: 1,
    navigate_next: 1,
    navigate_before: 1,
    east: 1,
    west: 1
  };

  function isIconElement(el) {
    if (!el || el.nodeType !== 1) return false;
    var cls = el.className;
    return typeof cls === 'string' && ICON_CLASSES_REGEX.test(cls);
  }

  function needsTranslation(raw) {
    if (!raw) return false;
    var t = raw.replace(/\s+/g, ' ').trim();
    if (!t || t.length < 2) return false;
    // Skip if no Latin letters
    if (!/[A-Za-z]/.test(t)) return false;
    // Skip if already mostly Arabic (keep embedded brand names like "خصم 30% على AdGuard")
    var arCount = (t.match(/[\u0600-\u06FF]/g) || []).length;
    var enCount = (t.match(/[A-Za-z]/g) || []).length;
    if (arCount > 0 && arCount >= enCount * 0.6) return false;
    // Skip pure symbols/numbers/emails/URLs/masked codes
    if (/^https?:\/\//i.test(t)) return false;
    if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(t)) return false;
    if (/^[•*·.\-\s\d$€£%+:,/()]+$/.test(t)) return false;
    if (SKIP_EXACT[t] === 1) return false;
    if (/^[A-Z]{1,3}$/.test(t)) return false; // avatar initials etc.
    // Skip likely promo codes (all caps + digits, no spaces, 5-20 chars)
    if (/^[A-Z0-9_-]{5,24}$/.test(t) && /\d/.test(t)) return false;
    return true;
  }

  function lookupInstant(raw) {
    if (!raw) return null;
    var trimmed = raw.replace(/\s+/g, ' ').trim();
    if (!trimmed || trimmed.length < 2) return null;
    if (Object.prototype.hasOwnProperty.call(EXACT_MAP, trimmed)) {
      return EXACT_MAP[trimmed];
    }
    if (arCache.has(trimmed)) {
      return arCache.get(trimmed);
    }
    for (var i = 0; i < PATTERN_MAP.length; i++) {
      var rule = PATTERN_MAP[i];
      if (rule[0].test(trimmed)) {
        return trimmed.replace(rule[0], rule[1]);
      }
    }
    return null;
  }

  function preserveWhitespace(original, translated) {
    var lead = (original.match(/^\s*/) || [''])[0];
    var trail = (original.match(/\s*$/) || [''])[0];
    return lead + translated + trail;
  }

  function tagShowCodeButtons(root) {
    if (!root || !root.querySelectorAll) return;
    var btns = root.querySelectorAll('button, a');
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      if (btn.getAttribute('data-pna-action') === 'show-code') continue;
      var txt = (btn.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (txt.indexOf('show code') !== -1 || txt === 'get code') {
        btn.setAttribute('data-pna-action', 'show-code');
      }
    }
  }

  function tagDirectionalIcons(root, isAr) {
    if (!root || !root.querySelectorAll) return;
    var icons = root.querySelectorAll('.material-icons-round, .material-icons, .material-symbols-outlined');
    for (var i = 0; i < icons.length; i++) {
      var ic = icons[i];
      var name = (ic.textContent || '').trim();
      if (DIRECTIONAL_ICONS[name]) {
        ic.classList.toggle('pna-icon-flip', isAr);
      }
    }
  }

  // --- Queued Async Full-Page Translator ---
  var pendingNodes = new Map(); // normalized English text -> Array<{ type: 'text', node } | { type: 'attr', el, attr } | { type: 'title' }>
  var inflightKeys = new Set();
  var queueOrder = [];
  var activeWorkers = 0;
  var flushTimer = null;

  function enqueueTarget(key, targetObj, priority) {
    if (!key || arCache.has(key)) {
      if (arCache.has(key)) applyTarget(targetObj, arCache.get(key));
      return;
    }
    var list = pendingNodes.get(key);
    if (!list) {
      list = [];
      pendingNodes.set(key, list);
      if (!inflightKeys.has(key)) {
        if (priority) queueOrder.unshift(key);
        else queueOrder.push(key);
      }
    }
    list.push(targetObj);
    scheduleFlush();
  }

  function applyTarget(targetObj, translated) {
    if (currentLang !== 'ar' || !translated) return;
    translating = true;
    try {
      if (targetObj.type === 'text') {
        var node = targetObj.node;
        if (!node || !node.parentNode) return;
        var orig = origTextMap.get(node);
        if (orig === undefined) return;
        var nextVal = preserveWhitespace(orig, translated);
        if (node.nodeValue !== nextVal) node.nodeValue = nextVal;
      } else if (targetObj.type === 'attr') {
        var el = targetObj.el;
        if (!el || !el.setAttribute) return;
        if (el.getAttribute(targetObj.attr) !== translated) {
          el.setAttribute(targetObj.attr, translated);
        }
      } else if (targetObj.type === 'title') {
        document.title = translated;
      }
    } finally {
      translating = false;
    }
  }

  function scheduleFlush() {
    if (flushTimer) return;
    flushTimer = setTimeout(function () {
      flushTimer = null;
      pumpQueue();
    }, 35);
  }

  function takeNextBatch() {
    var batch = [];
    var totalChars = 0;
    while (queueOrder.length > 0 && batch.length < BATCH_SIZE) {
      var key = queueOrder[0];
      var len = key.length + 10;
      if (batch.length > 0 && totalChars + len > BATCH_MAX_CHARS) break;
      queueOrder.shift();
      if (arCache.has(key) || inflightKeys.has(key)) continue;
      inflightKeys.add(key);
      batch.push(key);
      totalChars += len;
    }
    return batch;
  }

  function pumpQueue() {
    if (currentLang !== 'ar') return;
    while (activeWorkers < MAX_CONCURRENT && queueOrder.length > 0) {
      var batch = takeNextBatch();
      if (batch.length === 0) break;
      runBatch(batch);
    }
  }

  function hasArabic(str) {
    return typeof str === 'string' && /[\u0600-\u06FF]/.test(str);
  }

  var protectMap = {}; // original key -> found brands
  function applyTranslatedPair(key, tr) {
    if (typeof tr === 'string' && protectMap[key]) {
      tr = restoreBrands(tr, protectMap[key]);
      delete protectMap[key];
    }
    if (!hasArabic(tr)) return false;
    var clean = tr.replace(/US\s*\$/gi, '$').replace(/USD\s*\$/gi, '$')
      .replace(/(\d+%)(?!\u200E)/g, '$1\u200E')
      .replace(/(\$[\d,]+(?:\.\d+)?)(?!\u200E)/g, '$1\u200E')
      .replace(/(\d+\.\d+\s*\/\s*\d+(?:\.\d+)?)(?!\u200E)/g, '$1\u200E')
      .replace(/^\.\s*/, '')
      .replace(/\s+([.,،؛:!?؟])/g, '$1');
    arCache.set(key, clean);
    var targets = pendingNodes.get(key) || [];
    pendingNodes.delete(key);
    if (currentLang === 'ar') {
      for (var j = 0; j < targets.length; j++) {
        applyTarget(targets[j], clean);
      }
    }
    return true;
  }

  function browserFallbackTranslate(items) {
    var sendItems = items.map(function (key) {
      var pr = protectBrands(key);
      if (pr.found.length) protectMap[key] = pr.found;
      return pr.text;
    });
    var joined = sendItems.join('\n');
    var url =
      'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ar&dt=t&q=' +
      encodeURIComponent(joined);
    return fetch(url)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        if (!Array.isArray(data) || !Array.isArray(data[0])) return false;
        var out = data[0].map(function (p) { return p && p[0] ? p[0] : ''; }).join('');
        var parts = out.split(/\r?\n/);
        if (parts.length !== sendItems.length) return false;
        var anyUpdated = false;
        for (var i = 0; i < items.length; i++) {
          if (applyTranslatedPair(items[i], parts[i])) anyUpdated = true;
        }
        return anyUpdated;
      })
      .catch(function () {
        return false;
      });
  }

  function runBatch(batch) {
    activeWorkers++;
    var sendTexts = batch.map(function (key) {
      var pr = protectBrands(key);
      if (pr.found.length) protectMap[key] = pr.found;
      return pr.text;
    });
    fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: sendTexts, target: 'ar' })
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        var missing = [];
        var updated = false;
        if (data && data.success && Array.isArray(data.translations)) {
          for (var i = 0; i < batch.length; i++) {
            var key = batch[i];
            var tr = data.translations[i];
            if (applyTranslatedPair(key, tr)) {
              updated = true;
            } else {
              missing.push(key);
            }
          }
        } else {
          missing = batch.slice();
        }
        if (updated) scheduleLocalCacheSave();
        if (missing.length > 0 && currentLang === 'ar') {
          return browserFallbackTranslate(missing).then(function (fbUpdated) {
            if (fbUpdated) scheduleLocalCacheSave();
          });
        }
      })
      .catch(function () {
        if (currentLang === 'ar') {
          return browserFallbackTranslate(batch).then(function (fbUpdated) {
            if (fbUpdated) scheduleLocalCacheSave();
          });
        }
      })
      .finally(function () {
        for (var i = 0; i < batch.length; i++) {
          inflightKeys.delete(batch[i]);
          pendingNodes.delete(batch[i]);
        }
        activeWorkers--;
        if (currentLang === 'ar' && queueOrder.length > 0) {
          pumpQueue();
        }
      });
  }

  function isAboveFold(el) {
    try {
      var rect = el.getBoundingClientRect();
      return rect.top < (window.innerHeight || 900) * 1.4 && rect.bottom >= -100;
    } catch (e) {
      return false;
    }
  }

  function processTextNode(node, lang) {
    var parent = node.parentNode;
    if (!parent || parent.nodeType !== 1) return;
    if (SKIP_TAGS[parent.tagName]) return;
    if (
      parent.closest &&
      parent.closest('.pna-lang-switcher, #pna-modal-code, .modal-code-text, .hidden-code-mask, [data-pna-no-translate]')
    ) {
      return;
    }
    if (isIconElement(parent)) return;

    var isAr = lang === 'ar';
    var stored = origTextMap.get(node);

    if (isAr) {
      var src = stored !== undefined ? stored : node.nodeValue;
      if (!src || !src.trim()) return;
      var trimmed = src.replace(/\s+/g, ' ').trim();

      var instant = lookupInstant(src);
      if (instant) {
        if (stored === undefined) origTextMap.set(node, src);
        var nextVal = preserveWhitespace(src, instant);
        if (node.nodeValue !== nextVal) node.nodeValue = nextVal;
        return;
      }

      if (needsTranslation(src)) {
        if (stored === undefined) origTextMap.set(node, src);
        enqueueTarget(trimmed, { type: 'text', node: node }, isAboveFold(parent));
      }
    } else if (stored !== undefined) {
      if (node.nodeValue !== stored) node.nodeValue = stored;
    }
  }

  function processAttributes(root, lang) {
    if (!root || !root.querySelectorAll) return;
    var isAr = lang === 'ar';
    var attrs = ['placeholder', 'aria-label', 'title'];
    var els = root.querySelectorAll('[placeholder], [aria-label], [title]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest && el.closest('.pna-lang-switcher')) continue;
      var map = origAttrMap.get(el);
      if (!map) {
        map = {};
        origAttrMap.set(el, map);
      }
      for (var j = 0; j < attrs.length; j++) {
        var attr = attrs[j];
        if (!el.hasAttribute(attr)) continue;
        if (isAr) {
          var origVal = map[attr] !== undefined ? map[attr] : el.getAttribute(attr);
          if (!origVal) continue;
          var key = origVal.replace(/\s+/g, ' ').trim();
          var tr = ATTR_MAP[key] || lookupInstant(origVal);
          if (tr) {
            if (map[attr] === undefined) map[attr] = origVal;
            if (el.getAttribute(attr) !== tr) el.setAttribute(attr, tr);
          } else if (needsTranslation(origVal)) {
            if (map[attr] === undefined) map[attr] = origVal;
            enqueueTarget(key, { type: 'attr', el: el, attr: attr }, isAboveFold(el));
          }
        } else if (map[attr] !== undefined) {
          if (el.getAttribute(attr) !== map[attr]) el.setAttribute(attr, map[attr]);
        }
      }
    }
  }

  function processTitle(lang) {
    if (lang === 'ar') {
      if (!origTitle) origTitle = document.title;
      var key = origTitle.replace(/\s+/g, ' ').trim();
      if (!key) return;
      var instant = lookupInstant(key);
      if (instant) {
        document.title = instant;
      } else if (needsTranslation(key)) {
        enqueueTarget(key, { type: 'title' }, true);
      }
    } else if (origTitle) {
      document.title = origTitle;
    }
  }

  var observer = null;
  var translating = false;

  function translateTree(root, lang) {
    if (!root || translating) return;
    translating = true;
    try {
      // Always tag Show Code buttons BEFORE replacing text so coupon-reveal.js works seamlessly
      tagShowCodeButtons(root);
      tagDirectionalIcons(root, lang === 'ar');

      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
      var node;
      while ((node = walker.nextNode())) {
        processTextNode(node, lang);
      }

      processAttributes(root, lang);
      if (root === document.body) {
        processTitle(lang);
      }
    } catch (e) {
      // Silently ignore DOM edge cases
    } finally {
      translating = false;
    }
  }

  function createSwitcherElement() {
    var wrap = document.createElement('div');
    wrap.className = 'pna-lang-switcher';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Language / اللغة');

    var arBtn = document.createElement('button');
    arBtn.type = 'button';
    arBtn.className = 'pna-lang-btn';
    arBtn.setAttribute('data-pna-lang', 'ar');
    arBtn.innerHTML = '<span class="pna-lang-label-full">العربية</span><span class="pna-lang-label-short">عربي</span>';

    var enBtn = document.createElement('button');
    enBtn.type = 'button';
    enBtn.className = 'pna-lang-btn';
    enBtn.setAttribute('data-pna-lang', 'en');
    enBtn.innerHTML = '<span class="pna-lang-label-full">English</span><span class="pna-lang-label-short">EN</span>';

    arBtn.addEventListener('click', function () { window.setPlayNewAppsLang('ar'); });
    enBtn.addEventListener('click', function () { window.setPlayNewAppsLang('en'); });

    wrap.appendChild(arBtn);
    wrap.appendChild(enBtn);
    return wrap;
  }

  function syncSwitcherButtons(lang) {
    var btns = document.querySelectorAll('.pna-lang-btn');
    for (var i = 0; i < btns.length; i++) {
      var active = btns[i].getAttribute('data-pna-lang') === lang;
      btns[i].classList.toggle('is-active', active);
      btns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function mountSwitcher() {
    if (document.querySelector('.pna-lang-switcher')) {
      syncSwitcherButtons(currentLang);
      return;
    }
    var switcher = createSwitcherElement();

    // 1. Shared CSS header (.header-actions)
    var headerActions = document.querySelector('header .header-actions');
    if (headerActions) {
      headerActions.insertBefore(switcher, headerActions.firstChild);
      syncSwitcherButtons(currentLang);
      return;
    }

    // 2. Tailwind CDN coupon / review header (action div)
    var twHeader = document.querySelector('header');
    if (twHeader) {
      var row = twHeader.querySelector('.flex.items-center.justify-between') || twHeader;
      var kids = row.children;
      if (kids && kids.length >= 2) {
        var actionDiv = kids[kids.length - 1];
        if (actionDiv && actionDiv.tagName === 'DIV') {
          actionDiv.insertBefore(switcher, actionDiv.firstChild);
        } else {
          // Last item is a link/button (e.g. All Stores): sit the switcher
          // in the same header row, immediately before it, so it is aligned
          // with the nav in both RTL and LTR instead of floating below.
          row.insertBefore(switcher, actionDiv);
        }
        syncSwitcherButtons(currentLang);
        return;
      }
      twHeader.appendChild(switcher);
      syncSwitcherButtons(currentLang);
      return;
    }

    // 3. Fallback floating toggle for headerless pages (404 / 410)
    switcher.style.position = 'fixed';
    switcher.style.top = '16px';
    switcher.style.left = '16px';
    switcher.style.zIndex = '9999';
    document.body.appendChild(switcher);
    syncSwitcherButtons(currentLang);
  }

  function startObserver() {
    if (observer || !window.MutationObserver || !document.body) return;
    var pending = false;
    observer = new MutationObserver(function () {
      if (translating || pending) return;
      pending = true;
      window.requestAnimationFrame(function () {
        pending = false;
        if (currentLang === 'ar') {
          translateTree(document.body, 'ar');
        } else {
          tagShowCodeButtons(document.body);
          tagDirectionalIcons(document.body, false);
        }
      });
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  function setLanguage(lang) {
    var next = lang === 'en' ? 'en' : 'ar';
    currentLang = next;
    try { localStorage.setItem(STORAGE_KEY, next); } catch (e) {}
    applyDocDir(next);
    syncSwitcherButtons(next);
    if (document.body) {
      translateTree(document.body, next);
    }
    try {
      window.dispatchEvent(new CustomEvent('pna:langchange', { detail: { lang: next, dir: next === 'ar' ? 'rtl' : 'ltr' } }));
    } catch (e) {}
  }

  window.PNA_LANG = {
    get: function () { return currentLang; },
    set: setLanguage,
    isArabic: function () { return currentLang === 'ar'; },
    translate: function (str) {
      if (currentLang !== 'ar') return str;
      return lookupInstant(str) || str;
    },
    isShowCodeText: function (txt) {
      var low = (txt || '').replace(/\s+/g, ' ').trim().toLowerCase();
      return (
        low === 'show code' ||
        low === 'get code' ||
        low === 'إظهار الكود' ||
        low === 'احصل على الكود' ||
        low === 'عرض الكود'
      );
    }
  };
  window.setPlayNewAppsLang = setLanguage;

  function init() {
    applyDocDir(currentLang);
    mountSwitcher();
    translateTree(document.body, currentLang);
    startObserver();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) {
      currentLang = getInitialLang();
      applyDocDir(currentLang);
      syncSwitcherButtons(currentLang);
      if (document.body) translateTree(document.body, currentLang);
    }
  });
})();
