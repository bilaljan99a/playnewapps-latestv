/* PlayNewApps Site-Wide Language Switcher & RTL/LTR Engine
 * Default language: Arabic ('ar', dir='rtl')
 * Supported languages: 'ar' (العربية) | 'en' (English)
 * Preference persisted in localStorage['pna_lang'], overridable via ?lang=ar|en.
 * Zero external API calls — instant, lossless client-side translation & restoration.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'pna_lang';
  var DEFAULT_LANG = 'ar';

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

  // Apply immediately before first paint to prevent FOUC
  var currentLang = getInitialLang();
  applyDocDir(currentLang);

  // Exact-match dictionary (English trimmed text -> Arabic)
  var EXACT_MAP = {
    // Brand / Navigation
    'Home': 'الرئيسية',
    'Stores': 'المتاجر',
    'All Stores': 'جميع المتاجر',
    'View All Stores →': 'عرض جميع المتاجر ←',
    'View All Stores': 'عرض جميع المتاجر',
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
    'Deals & Verified Coupons': 'العروض والكوبونات الموثّقة',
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
    'Discover Verified Coupons, Software Deals & Hot Products': 'اكتشف كوبونات موثّقة وعروض برامج ومنتجات مميزة',
    'All Stores & Verified Promo Codes': 'جميع المتاجر وأكواد الخصم الموثّقة',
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
    'Verified': 'موثّق',
    'VERIFIED': 'موثّق',
    'Verified Offer': 'عرض موثّق',
    'VERIFIED OFFER': 'عرض موثّق',
    'Verified Coupon': 'كوبون موثّق',
    'VERIFIED COUPON': 'كوبون موثّق',
    'Verified Offers Available Today': 'عروض موثّقة متاحة اليوم',
    'Updated Today': 'محدّث اليوم',
    'Updated regularly • Verified Official': 'محدّث باستمرار • موثّق رسمياً',
    'Updated regularly · Verified Official': 'محدّث باستمرار · موثّق رسمياً',
    'No Code Required • Instant Price Drop': 'لا يحتاج كود • خصم فوري',
    'Direct Instant Deal • No Code Required': 'عرض فوري مباشر • لا يحتاج كود',
    'Direct Instant Deal · No Code Required': 'عرض فوري مباشر · لا يحتاج كود',
    'NO CODE NEEDED': 'بدون كود',
    'No Code Needed': 'بدون كود',
    'No Code Required': 'لا يحتاج كود',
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
    'Verified Guide': 'دليل موثّق',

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
    'Encryption Model': 'نظام التشفير',
    'Next-Gen Tech': 'التقنية الحديثة',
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
    'Paste this verified code at checkout to apply your savings.': 'الصق هذا الكود الموثّق عند إتمام الشراء لتفعيل الخصم.',
    'Opening store in a new tab...': 'جارٍ فتح المتجر في علامة تبويب جديدة...',
    'Coupon copied!': 'تم نسخ الكوبون!',
    'Page Not Found': 'الصفحة غير موجودة',
    'Go Home': 'العودة للرئيسية',
    'Back to Home': 'العودة للرئيسية',
    'By PlayNewApps Editorial Team': 'بواسطة فريق تحرير PlayNewApps',
    'By PlayNewApps Lab': 'بواسطة مختبر PlayNewApps',
    'By Reviewer': 'بواسطة المراجع',
    'PlayNewApps Editorial Team': 'فريق تحرير PlayNewApps',
    'Tech Security Editorial Team': 'فريق تحرير الأمان التقني',
    'All rights reserved.': 'جميع الحقوق محفوظة.',
    'Verified Offers': 'عروض موثّقة',
    'Full (Desktop & Mobile)': 'كامل (سطح المكتب والجوال)',
    'or': 'أو',
    'and': 'و'
  };

  // Placeholders & ARIA labels dictionary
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

  // Regex pattern translators for dynamic store/deal/review phrases
  var PATTERN_MAP = [
    [/^(.+?)\s+Coupon Codes?\s*(?:&|and)\s*(?:Discount Offers|Promo Codes|Verified Deals|Deals)\s*\((\d{4})\)$/i, 'أكواد خصم وعروض $1 ($2)'],
    [/^(.+?)\s+Promo Codes?\s*(?:&|and)\s*(?:Deals|Coupons|Discounts)\s*\((\d{4})\)$/i, 'أكواد خصم وكوبونات $1 ($2)'],
    [/^(.+?)\s+Coupon Codes?\s*(?:&|and)\s*Deals$/i, 'أكواد خصم وعروض $1'],
    [/^(.+?)\s+Coupons?\s*(?:&|and)\s*Promo Codes?$/i, 'كوبونات وأكواد خصم $1'],
    [/^(.+?)\s+Quick Facts$/i, 'معلومات سريعة عن $1'],
    [/^Visit Official\s+(.+?)\s+Store$/i, 'زيارة متجر $1 الرسمي'],
    [/^View Verified\s+(.+?)\s+Coupons$/i, 'عرض كوبونات $1 الموثّقة'],
    [/^Start\s+(.+?)\s+(\d+)-Day Free Trial$/i, 'ابدأ تجربة $1 المجانية لمدة $2 يوماً'],
    [/^(\d+)\s+Verified Offers? Available Today$/i, '$1 عروض موثّقة متاحة اليوم'],
    [/^(\d+)\s+Active Coupons?$/i, '$1 كوبونات نشطة'],
    [/^(\d+)\s+Deals?$/i, '$1 عروض'],
    [/^UP TO\s+(\d+%?)\s+OFF$/i, 'خصم حتى $1'],
    [/^Up to\s+(\d+%?)\s+Off$/i, 'خصم حتى $1'],
    [/^Up to\s+(\d+%?)\s+Off\s+Deals$/i, 'عروض بخصم حتى $1'],
    [/^(\d+%)\s+OFF$/i, 'خصم $1'],
    [/^\$(\d+(?:\.\d+)?)\s+OFF$/i, 'خصم $$1'],
    [/^€(\d+(?:\.\d+)?)\s+OFF$/i, 'خصم €$1'],
    [/^£(\d+(?:\.\d+)?)\s+OFF$/i, 'خصم £$1'],
    [/^(\d+)\s+DAYS?\s+FREE$/i, '$1 يوم مجاني'],
    [/^(\d+)\s+MONTHS?\s+FREE$/i, '$1 أشهر مجانية'],
    [/^\+(\d+)\s+MO\s+FREE$/i, '+$1 أشهر مجانية'],
    [/^FREE\s+(\d+)\s+DAYS?$/i, '$1 يوم مجاني'],
    [/^Orders\s+(\$\d+\+?)\s*\(All Users\)$/i, 'للطلبات $1 (لجميع المستخدمين)'],
    [/^Orders\s+(\$\d+\+?)$/i, 'للطلبات $1'],
    [/^Orders Over\s+(\$\d+)$/i, 'للطلبات فوق $1'],
    [/^(\d+)\s+Days?\s*\(Hassle-Free\)$/i, '$1 يوماً (إرجاع سهل)'],
    [/^(\d+)\s+Days?$/i, '$1 يوماً'],
    [/^(\d+(?:,\d+)*\+?)\s+Worldwide$/i, '$1 حول العالم'],
    [/^Expires\s+(.+)$/i, 'ينتهي في $1'],
    [/^Exp:\s*(.+)$/i, 'ينتهي: $1'],
    [/^Updated:\s*(.+)$/i, 'آخر تحديث: $1'],
    [/^Updated\s+(.+)$/i, 'محدّث $1'],
    [/^By\s+(.+)$/i, 'بواسطة $1'],
    [/^from\s+(.+)$/i, 'من $1'],
    [/^Check Price on\s+(.+)$/i, 'تحقق من السعر في $1'],
    [/^(.+?)\s+Review\s+(\d{4})$/i, 'مراجعة $1 ($2)'],
    [/^(.+?)\s+Review\s*\((\d{4})\):\s*(.+)$/i, 'مراجعة $1 ($2): $3'],
    [/^(\d+\s*[-–]\s*\d+\s*%\s*OFF)$/i, 'خصم $1'],
    [/^Show Details\s*\($/i, 'عرض التفاصيل ('],
    [/^Hide Details\s*\($/i, 'إخفاء التفاصيل ('],
    [/^©\s*(\d{4})\s*PlayNewApps\.\s*All rights reserved\.$/i, '© $1 PlayNewApps. جميع الحقوق محفوظة.'],
    [/^PlayNewApps\s*©\s*(\d{4})\.\s*All rights reserved\.$/i, 'PlayNewApps © $1. جميع الحقوق محفوظة.'],
    [/^Verified\s+(\d{4})$/i, 'موثّق $1']
  ];

  // Store original English values losslessly
  var origTextMap = new WeakMap();
  var origTitle = document.title;
  var origAttrMap = new WeakMap();

  var SKIP_TAGS = {
    SCRIPT: 1,
    STYLE: 1,
    NOSCRIPT: 1,
    TEXTAREA: 1,
    CODE: 1,
    PRE: 1,
    SVG: 1,
    PATH: 1,
    OPTION: 0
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

  function translateString(raw) {
    if (!raw) return null;
    var trimmed = raw.replace(/\s+/g, ' ').trim();
    if (!trimmed || trimmed.length < 2) return null;

    // Never translate masked dots, pure numbers, emails, URLs
    if (/^[•*·.\-\s\d$€£%+:,/()]+$/.test(trimmed)) return null;
    if (/^https?:\/\//i.test(trimmed)) return null;

    // Check exact map first
    if (Object.prototype.hasOwnProperty.call(EXACT_MAP, trimmed)) {
      return EXACT_MAP[trimmed];
    }

    // Check pattern map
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

  function isShowCodeText(txt) {
    var low = (txt || '').replace(/\s+/g, ' ').trim().toLowerCase();
    return (
      low === 'show code' ||
      low === 'get code' ||
      low === 'إظهار الكود' ||
      low === 'احصل على الكود' ||
      low === 'عرض الكود'
    );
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

  function translateTextNode(node, lang) {
    var parent = node.parentNode;
    if (!parent || parent.nodeType !== 1) return;
    if (SKIP_TAGS[parent.tagName]) return;
    if (parent.closest && parent.closest('.pna-lang-switcher, #pna-modal-code, .modal-code-text, .hidden-code-mask')) return;
    if (isIconElement(parent)) return;

    var isAr = lang === 'ar';
    var stored = origTextMap.get(node);

    if (isAr) {
      var src = stored !== undefined ? stored : node.nodeValue;
      if (!src || !src.trim()) return;
      var translated = translateString(src);
      if (translated && translated !== src.trim()) {
        if (stored === undefined) origTextMap.set(node, src);
        var nextVal = preserveWhitespace(src, translated);
        if (node.nodeValue !== nextVal) node.nodeValue = nextVal;
      }
    } else if (stored !== undefined) {
      if (node.nodeValue !== stored) node.nodeValue = stored;
    }
  }

  function translateAttributes(root, lang) {
    if (!root || !root.querySelectorAll) return;
    var isAr = lang === 'ar';
    var attrs = ['placeholder', 'aria-label', 'title'];
    var selector = '[placeholder], [aria-label], [title]';
    var els = root.querySelectorAll(selector);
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
          var tr = ATTR_MAP[origVal.trim()] || translateString(origVal);
          if (tr) {
            if (map[attr] === undefined) map[attr] = origVal;
            if (el.getAttribute(attr) !== tr) el.setAttribute(attr, tr);
          }
        } else if (map[attr] !== undefined) {
          if (el.getAttribute(attr) !== map[attr]) el.setAttribute(attr, map[attr]);
        }
      }
    }
  }

  function translateTitle(lang) {
    if (lang === 'ar') {
      if (!origTitle) origTitle = document.title;
      var cleaned = origTitle.replace(/\s*\|\s*PlayNewApps.*$/i, '').trim();
      var tr = translateString(cleaned);
      if (tr) {
        document.title = origTitle.indexOf('|') !== -1 ? tr + ' | PlayNewApps' : tr;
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
      // Tag buttons BEFORE replacing text so coupon-reveal.js always works
      tagShowCodeButtons(root);
      tagDirectionalIcons(root, lang === 'ar');

      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
      var node;
      while ((node = walker.nextNode())) {
        translateTextNode(node, lang);
      }

      translateAttributes(root, lang);
      if (root === document.body) {
        translateTitle(lang);
      }
    } catch (e) {
      // Silently ignore any DOM edge cases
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
    arBtn.innerHTML = '<span class="pna-lang-label-full">العربية</span><span class="pna-lang-label-short">ع</span>';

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

    // 2. Tailwind CDN coupon / review header (right-side action div)
    var twHeader = document.querySelector('header');
    if (twHeader) {
      var row = twHeader.querySelector('.flex.items-center.justify-between') || twHeader;
      var kids = row.children;
      if (kids && kids.length >= 2) {
        var actionDiv = kids[kids.length - 1];
        if (actionDiv && actionDiv.tagName === 'DIV') {
          actionDiv.insertBefore(switcher, actionDiv.firstChild);
          syncSwitcherButtons(currentLang);
          return;
        }
      }
      twHeader.appendChild(switcher);
      syncSwitcherButtons(currentLang);
      return;
    }

    // 3. Fallback floating toggle for headerless pages (404 / 410)
    switcher.style.position = 'fixed';
    switcher.style.top = '16px';
    switcher.style.right = '16px';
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

  // Expose public API
  window.PNA_LANG = {
    get: function () { return currentLang; },
    set: setLanguage,
    isArabic: function () { return currentLang === 'ar'; },
    translate: function (str) {
      if (currentLang !== 'ar') return str;
      return translateString(str) || str;
    },
    isShowCodeText: isShowCodeText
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
})();
