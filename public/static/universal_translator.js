/**
 * SellerHub Universal Real-Time DOM Translation Engine v4.0 (Zero-Delay Architecture)
 * Instantaneous 0ms Client Pre-Translation + Auto Ligature/Icon Protection + Background Google Translate
 * Fully suppresses Google top bars & toolbars
 */

(function () {
  'use strict';

  // 20 Supported Global & Indian Languages
  const SUPPORTED_LANGUAGES = {
    en: { name: 'English', native: 'English', flag: '🇬🇧', dir: 'ltr', region: 'Global' },
    hi: { name: 'Hindi', native: 'हिन्दी', flag: '🇮🇳', dir: 'ltr', region: 'India' },
    bn: { name: 'Bengali', native: 'বাংলা', flag: '🇮🇳', dir: 'ltr', region: 'India' },
    te: { name: 'Telugu', native: 'తెలుగు', flag: '🇮🇳', dir: 'ltr', region: 'India' },
    ta: { name: 'Tamil', native: 'தமிழ்', flag: '🇮🇳', dir: 'ltr', region: 'India' },
    mr: { name: 'Marathi', native: 'मराठी', flag: '🇮🇳', dir: 'ltr', region: 'India' },
    gu: { name: 'Gujarati', native: 'ગુજરાતી', flag: '🇮🇳', dir: 'ltr', region: 'India' },
    kn: { name: 'Kannada', native: 'ಕನ್ನಡ', flag: '🇮🇳', dir: 'ltr', region: 'India' },
    ml: { name: 'Malayalam', native: 'മലയാളം', flag: '🇮🇳', dir: 'ltr', region: 'India' },
    pa: { name: 'Punjabi', native: 'ਪੰਜਾਬੀ', flag: '🇮🇳', dir: 'ltr', region: 'India' },
    ur: { name: 'Urdu', native: 'اردو', flag: '🇵🇰', dir: 'rtl', region: 'India' },
    es: { name: 'Spanish', native: 'Español', flag: '🇪🇸', dir: 'ltr', region: 'Global' },
    fr: { name: 'French', native: 'Français', flag: '🇫🇷', dir: 'ltr', region: 'Global' },
    de: { name: 'German', native: 'Deutsch', flag: '🇩🇪', dir: 'ltr', region: 'Global' },
    ar: { name: 'Arabic', native: 'العربية', flag: '🇸🇦', dir: 'rtl', region: 'Global' },
    ja: { name: 'Japanese', native: '日本語', flag: '🇯🇵', dir: 'ltr', region: 'Global' },
    'zh-CN': { name: 'Chinese', native: '简体中文', flag: '🇨🇳', dir: 'ltr', region: 'Global' },
    pt: { name: 'Portuguese', native: 'Português', flag: '🇵🇹', dir: 'ltr', region: 'Global' },
    it: { name: 'Italian', native: 'Italiano', flag: '🇮🇹', dir: 'ltr', region: 'Global' },
    ru: { name: 'Russian', native: 'Русский', flag: '🇷🇺', dir: 'ltr', region: 'Global' },
    ko: { name: 'Korean', native: '한국어', flag: '🇰🇷', dir: 'ltr', region: 'Global' }
  };

  // Instant In-Memory High-Frequency UI Dictionary (Zero Network Delay across 20 Languages)
  const CLIENT_DICTIONARY = {
    "Home": {
        "hi": "होम",
        "bn": "হোম",
        "te": "హోమ్",
        "ta": "முகப்பு",
        "mr": "मुख्यपृष्ठ",
        "gu": "હોમ",
        "kn": "ಮನೆ",
        "ml": "വീട്",
        "pa": "ਘਰ",
        "ur": "ہوم",
        "es": "Inicio",
        "fr": "Accueil",
        "de": "Startseite",
        "ar": "الرئيسية",
        "ja": "ホーム",
        "zh-CN": "家",
        "pt": "Início",
        "it": "Home",
        "ru": "Главная",
        "ko": "홈"
    },
    "Features": {
        "hi": "विशेषताएँ",
        "bn": "বৈশিষ্ট্য",
        "te": "ఫీచర్లు",
        "ta": "அம்சங்கள்",
        "mr": "वैशिष्ट्ये",
        "gu": "લક્ષણો",
        "kn": "ವೈಶಿಷ್ಟ್ಯಗಳು",
        "ml": "ഫീച്ചറുകൾ",
        "pa": "ਵਿਸ਼ੇਸ਼ਤਾਵਾਂ",
        "ur": "خصوصیات",
        "es": "Características",
        "fr": "Caractéristiques",
        "de": "Merkmale",
        "ar": "سمات",
        "ja": "特徴",
        "zh-CN": "特征",
        "pt": "Características",
        "it": "Caratteristiche",
        "ru": "Функции",
        "ko": "특징"
    },
    "Exclusive Features": {
        "hi": "विशेष सुविधाएं",
        "bn": "বিশেষ বৈশিষ্ট্য",
        "te": "ప్రత్యేక ఫీచర్లు",
        "ta": "பிரத்யேக அம்சங்கள்",
        "mr": "विशेष वैशिष्ट्ये",
        "gu": "વિશિષ્ટ સુવિધાઓ",
        "kn": "ವಿಶೇಷ ವೈಶಿಷ್ಟ್ಯಗಳು",
        "ml": "എക്സ്ക്ലൂസീവ് ഫീച്ചറുകൾ",
        "pa": "ਵਿਸ਼ੇਸ਼ ਵਿਸ਼ੇਸ਼ਤਾਵਾਂ",
        "ur": "خصوصی خصوصیات",
        "es": "Funciones Exclusivas",
        "fr": "Fonctionnalités Exclusives",
        "de": "Exklusive Funktionen",
        "ar": "ميزات حصرية",
        "ja": "限定機能",
        "zh-CN": "独家特色",
        "pt": "Recursos Exclusivos",
        "it": "Funzionalità Esclusive",
        "ru": "Эксклюзивные функции",
        "ko": "독점 기능"
    },
    "Themes": {
        "hi": "विषय-वस्तु",
        "bn": "থিম",
        "te": "థీమ్స్",
        "ta": "தீம்கள்",
        "mr": "थीम",
        "gu": "થીમ્સ",
        "kn": "ಥೀಮ್ಗಳು",
        "ml": "തീമുകൾ",
        "pa": "ਥੀਮ",
        "ur": "تھیمز",
        "es": "Temas",
        "fr": "Thèmes",
        "de": "Themen",
        "ar": "المواضيع",
        "ja": "テーマ",
        "zh-CN": "主题",
        "pt": "Temas",
        "it": "Temi",
        "ru": "Темы",
        "ko": "테마"
    },
    "Themes Gallery": {
        "hi": "थीम्स गैलरी",
        "bn": "থিম গ্যালারি",
        "te": "థీమ్‌ల గ్యాలరీ",
        "ta": "தீம்கள் கேலரி",
        "mr": "थीम गॅलरी",
        "gu": "થીમ્સ ગેલેરી",
        "kn": "ಥೀಮ್ ಗ್ಯಾಲರಿ",
        "ml": "തീമുകൾ ഗാലറി",
        "pa": "ਥੀਮ ਗੈਲਰੀ",
        "ur": "تھیمز گیلری",
        "es": "Galería de Temas",
        "fr": "Galerie de Thèmes",
        "de": "Themes Galerie",
        "ar": "معرض القوالب",
        "ja": "テーマギャラリー",
        "zh-CN": "主题画廊",
        "pt": "Galeria de Temas",
        "it": "Galleria Temi",
        "ru": "Галерея тем",
        "ko": "테마 갤러리"
    },
    "Free": {
        "hi": "मुक्त",
        "bn": "বিনামূল্যে",
        "te": "ఉచిత",
        "ta": "இலவசம்",
        "mr": "मोफत",
        "gu": "મફત",
        "kn": "ಉಚಿತ",
        "ml": "സൗജന്യം",
        "pa": "ਮੁਫ਼ਤ",
        "ur": "مفت",
        "es": "Gratis",
        "fr": "Gratuit",
        "de": "Frei",
        "ar": "حر",
        "ja": "無料",
        "zh-CN": "自由的",
        "pt": "Livre",
        "it": "Gratuito",
        "ru": "Бесплатно",
        "ko": "무료"
    },
    "Registered Store": {
        "hi": "पंजीकृत स्टोर",
        "bn": "নিবন্ধিত স্টোর",
        "te": "నమోదిత దుకాణం",
        "ta": "பதிவுசெய்த கடை",
        "mr": "नोंदणीकृत स्टोअर",
        "gu": "નોંધાયેલ સ્ટોર",
        "kn": "ನೋಂದಾಯಿತ ಅಂಗಡಿ",
        "ml": "രജിസ്റ്റർ ചെയ്ത സ്റ്റോർ",
        "pa": "ਰਜਿਸਟਰਡ ਸਟੋਰ",
        "ur": "رجسٹرڈ اسٹور",
        "es": "Tienda Registrada",
        "fr": "Boutique Enregistrée",
        "de": "Registrierter Store",
        "ar": "متجر مسجل",
        "ja": "登録店舗",
        "zh-CN": "注册商店",
        "pt": "Loja Registrada",
        "it": "Negozio Registrato",
        "ru": "Зарегистрированный магазин",
        "ko": "등록된 매장"
    },
    "Registered Stores": {
        "hi": "पंजीकृत स्टोर्स",
        "bn": "নিবন্ধিত স্টোরসমূহ",
        "te": "నమోదిత దుకాణాలు",
        "ta": "பதிவுசெய்த கடைகள்",
        "mr": "नोंदणीकृत स्टोअर्स",
        "gu": "નોંધાયેલ સ્ટોર્સ",
        "kn": "ನೋಂದಾಯಿತ ಅಂಗಡಿಗಳು",
        "ml": "രജിസ്റ്റർ ചെയ്ത സ്റ്റോറുകൾ",
        "pa": "ਰਜਿਸਟਰਡ ਸਟੋਰ",
        "ur": "رجسٹرڈ اسٹورز",
        "es": "Tiendas Registradas",
        "fr": "Boutiques Enregistrées",
        "de": "Registrierte Stores",
        "ar": "المتاجر المسجلة",
        "ja": "登録店舗一覧",
        "zh-CN": "注册商店列表",
        "pt": "Lojas Registradas",
        "it": "Negozi Registrati",
        "ru": "Зарегистрированные магазины",
        "ko": "등록된 매장들"
    },
    "Visit Store": {
        "hi": "स्टोर पर जाएं",
        "bn": "স্টোরে যান",
        "te": "స్టోర్‌ను సందర్శించండి",
        "ta": "கடையைப் பார்வையிடவும்",
        "mr": "स्टोअरला भेट द्या",
        "gu": "સ્ટોરની મુલાકાત લો",
        "kn": "ಅಂಗಡಿಗೆ ಭೇಟಿ ನೀಡಿ",
        "ml": "സ്റ്റോർ സന്ദർശിക്കുക",
        "pa": "ਸਟੋਰ 'ਤੇ ਜਾਓ",
        "ur": "اسٹور دیکھیں",
        "es": "Visitar Tienda",
        "fr": "Visiter la Boutique",
        "de": "Store Besuchen",
        "ar": "زيارة المتجر",
        "ja": "ストアを見る",
        "zh-CN": "访问商店",
        "pt": "Visitar Loja",
        "it": "Visita Negozio",
        "ru": "Посетить магазин",
        "ko": "스토어 방문"
    },
    "Product Quality": {
        "hi": "उत्पाद गुणवत्ता",
        "bn": "পণ্যের গুণমান",
        "te": "ఉత్పత్తి నాణ్యత",
        "ta": "தயாரிப்பு தரம்",
        "mr": "उत्पादनाची गुणवत्ता",
        "gu": "ઉત્પાદન ગુણવત્તા",
        "kn": "ಉತ್ಪನ್ನದ ಗುಣಮಟ್ಟ",
        "ml": "ഉൽപ്പന്ന ഗുണനിലവാരം",
        "pa": "ਉਤਪਾਦ ਦੀ ਗੁਣਵੱਤਾ",
        "ur": "مصنوعات کا معیار",
        "es": "Calidad del Producto",
        "fr": "Qualité du Produit",
        "de": "Produktqualität",
        "ar": "جودة المنتج",
        "ja": "製品の品質",
        "zh-CN": "产品质量",
        "pt": "Qualidade do Produto",
        "it": "Qualità del Prodotto",
        "ru": "Качество продукции",
        "ko": "제품 품질"
    },
    "Delivery Time": {
        "hi": "डिलीवरी समय",
        "bn": "ডেলিভারি সময়",
        "te": "డెలివరీ సమయం",
        "ta": "டெலிவரி நேரம்",
        "mr": "वितरण वेळ",
        "gu": "ડિલિવરી સમય",
        "kn": "ವಿತರಣಾ ಸಮಯ",
        "ml": "ഡെലിവറി സമയം",
        "pa": "ਡਿਲੀਵਰੀ ਸਮਾਂ",
        "ur": "ڈیلیوری کا وقت",
        "es": "Tiempo de Entrega",
        "fr": "Délai de Livraison",
        "de": "Lieferzeit",
        "ar": "وقت التسليم",
        "ja": "配達時間",
        "zh-CN": "交货时间",
        "pt": "Tempo de Entrega",
        "it": "Tempi di Consegna",
        "ru": "Время доставки",
        "ko": "배송 시간"
    },
    "Value for Money": {
        "hi": "पैसों का सही मूल्य",
        "bn": "টাকার সঠিক মূল্যায়ন",
        "te": "ధరకు తగిన విలువ",
        "ta": "பணத்திற்கு ஏற்ற மதிப்பு",
        "mr": "मूल्यवान मोबदला",
        "gu": "પૈસાનું સાચું મૂલ્ય",
        "kn": "ಹಣಕ್ಕೆ ತಕ್ಕ ಮೌಲ್ಯ",
        "ml": "പണത്തിനൊത്ത മൂല്യം",
        "pa": "ਪੈਸੇ ਦਾ ਸਹੀ ਮੁੱਲ",
        "ur": "پیسے کی صحیح قدر",
        "es": "Relación Calidad-Precio",
        "fr": "Rapport Qualité-Prix",
        "de": "Preis-Leistungs-Verhältnis",
        "ar": "القيمة مقابل المال",
        "ja": "コストパフォーマンス",
        "zh-CN": "物有所值",
        "pt": "Custo-Benefício",
        "it": "Rapporto Qualità-Prezzo",
        "ru": "Соотношение цена/качество",
        "ko": "가성비"
    },
    "Customer Support": {
        "hi": "ग्राहक सहायता",
        "bn": "গ্রাহক সহায়তা",
        "te": "కస్టమర్ సపోర్ట్",
        "ta": "வாடிக்கையாளர் ஆதரவு",
        "mr": "ग्राहक समर्थन",
        "gu": "ગ્રાહક સહાય",
        "kn": "ಗ್ರಾಹಕ ಬೆಂಬಲ",
        "ml": "ഉപഭോക്തൃ പിന്തുണ",
        "pa": "ਗਾਹਕ ਸਹਾਇਤਾ",
        "ur": "کسٹمر سپورٹ",
        "es": "Atención al Cliente",
        "fr": "Support Client",
        "de": "Kundensupport",
        "ar": "دعم العملاء",
        "ja": "カスタマーサポート",
        "zh-CN": "客户支持",
        "pt": "Suporte ao Cliente",
        "it": "Supporto Clienti",
        "ru": "Служба поддержки",
        "ko": "고객 지원"
    },
    "After Sales Service": {
        "hi": "बिक्री के बाद सेवा",
        "bn": "বিক্রয়োত্তর সেবা",
        "te": "అమ్మకం తర్వాత సేవ",
        "ta": "விற்பனைக்கு பிந்தைய சேவை",
        "mr": "विक्रीनंतरची सेवा",
        "gu": "વેચાણ પછીની સેવા",
        "kn": "ಮಾರಾಟದ ನಂತರದ ಸೇವೆ",
        "ml": "വിൽപ്പനാനന്തര സേവനം",
        "pa": "ਵਿਕਰੀ ਤੋਂ ਬਾਅਦ ਦੀ ਸੇਵਾ",
        "ur": "فروخت کے بعد کی خدمت",
        "es": "Servicio Postventa",
        "fr": "Service Après-Vente",
        "de": "Kundendienst nach dem Kauf",
        "ar": "خدمة ما بعد البيع",
        "ja": "アフターサービス",
        "zh-CN": "售后服务",
        "pt": "Serviço Pós-Venda",
        "it": "Servizio Post-Vendita",
        "ru": "Послепродажное обслуживание",
        "ko": "애프터 서비스"
    },
    "Live Store": {
        "hi": "लाइव स्टोर",
        "bn": "লাইভ স্টোর",
        "te": "ప్రత్యక్ష దుకాణం",
        "ta": "நேரடி கடை",
        "mr": "थेट स्टोअर",
        "gu": "લાઈવ સ્ટોર",
        "kn": "ಲೈವ್ ಸ್ಟೋರ್",
        "ml": "തത്സമയ സ്റ്റോർ",
        "pa": "ਲਾਈਵ ਸਟੋਰ",
        "ur": "لائیو اسٹور",
        "es": "Tienda en vivo",
        "fr": "Boutique en direct",
        "de": "Live-Store",
        "ar": "المتجر المباشر",
        "ja": "ライブストア",
        "zh-CN": "直播商店",
        "pt": "Loja ao vivo",
        "it": "Negozio dal vivo",
        "ru": "Живой магазин",
        "ko": "라이브 스토어"
    },
    "Live Stores & Templates": {
        "hi": "लाइव स्टोर और टेम्पलेट",
        "bn": "লাইভ স্টোর এবং টেমপ্লেট",
        "te": "ప్రత్యక్ష దుకాణాలు & టెంప్లేట్లు",
        "ta": "நேரடி கடைகள் & டெம்ப்ளேட்கள்",
        "mr": "थेट स्टोअर्स आणि टेम्पलेट्स",
        "gu": "લાઇવ સ્ટોર્સ અને નમૂનાઓ",
        "kn": "ಲೈವ್ ಸ್ಟೋರ್‌ಗಳು ಮತ್ತು ಟೆಂಪ್ಲೇಟ್‌ಗಳು",
        "ml": "തത്സമയ സ്റ്റോറുകളും ടെംപ്ലേറ്റുകളും",
        "pa": "ਲਾਈਵ ਸਟੋਰ ਅਤੇ ਨਮੂਨੇ",
        "ur": "لائیو اسٹورز اور ٹیمپلیٹس",
        "es": "Tiendas en vivo y plantillas",
        "fr": "Magasins et modèles en direct",
        "de": "Live-Stores und Vorlagen",
        "ar": "المتاجر والقوالب المباشرة",
        "ja": "ライブストアとテンプレート",
        "zh-CN": "现场商店和模板",
        "pt": "Lojas e modelos ativos",
        "it": "Negozi e modelli live",
        "ru": "Живые магазины и шаблоны",
        "ko": "라이브 스토어 및 템플릿"
    },
    "Seller Portal": {
        "hi": "विक्रेता पोर्टल",
        "bn": "বিক্রেতা পোর্টাল",
        "te": "సెల్లర్ పోర్టల్",
        "ta": "விற்பனையாளர் போர்டல்",
        "mr": "विक्रेता पोर्टल",
        "gu": "વિક્રેતા પોર્ટલ",
        "kn": "ಮಾರಾಟಗಾರರ ಪೋರ್ಟಲ್",
        "ml": "സെല്ലർ പോർട്ടൽ",
        "pa": "ਵਿਕਰੇਤਾ ਪੋਰਟਲ",
        "ur": "سیلر پورٹل",
        "es": "Portal del Vendedor",
        "fr": "Portail Vendeur",
        "de": "Verkäufer-Portal",
        "ar": "بوابة البائع",
        "ja": "セラーポータル",
        "zh-CN": "卖家门户",
        "pt": "Portal do Vendedor",
        "it": "Portale del Venditore",
        "ru": "Портал продавца",
        "ko": "판매자 포털"
    },
    "Seller Cockpit": {
        "hi": "विक्रेता कॉकपिट",
        "bn": "বিক্রেতা ককপিট",
        "te": "సెల్లర్ కాక్‌పిట్",
        "ta": "விற்பனையாளர் காக்பிட்",
        "mr": "विक्रेता कॉकपिट",
        "gu": "વિક્રેતા કોકપિટ",
        "kn": "ಮಾರಾಟಗಾರ ಕಾಕ್‌ಪಿಟ್",
        "ml": "വിൽപ്പനക്കാരൻ കോക്ക്പിറ്റ്",
        "pa": "ਵਿਕਰੇਤਾ ਕਾਕਪਿਟ",
        "ur": "سیلر کاک پٹ",
        "es": "Cabina del Vendedor",
        "fr": "Cockpit Vendeur",
        "de": "Verkäufer-Cockpit",
        "ar": "لوحة تحكم البائع",
        "ja": "セラー・コックピット",
        "zh-CN": "卖家驾驶舱",
        "pt": "Cockpit do Vendedor",
        "it": "Cockpit del Venditore",
        "ru": "Панель управления продавца",
        "ko": "셀러 콕핏"
    },
    "AI Studio": {
        "hi": "एआई स्टूडियो",
        "bn": "এআই স্টুডিও",
        "te": "AI స్టూడియో",
        "ta": "AI ஸ்டுடியோ",
        "mr": "एआय स्टुडिओ",
        "gu": "AI સ્ટુડિયો",
        "kn": "AI ಸ್ಟುಡಿಯೋ",
        "ml": "AI സ്റ്റുഡിയോ",
        "pa": "ਏਆਈ ਸਟੂਡੀਓ",
        "ur": "اے آئی اسٹوڈیو",
        "es": "Estudio de IA",
        "fr": "Studio IA",
        "de": "KI-Studio",
        "ar": "استوديو الذكاء الاصطناعي",
        "ja": "AIスタジオ",
        "zh-CN": "人工智能工作室",
        "pt": "Estúdio de IA",
        "it": "Studio IA",
        "ru": "ИИ-Студия",
        "ko": "AI 스튜디오"
    },
    "SuperAdmin": {
        "hi": "सुपरएडमिन",
        "bn": "সুপারঅ্যাডমিন",
        "te": "సూపర్‌అడ్మిన్",
        "ta": "சூப்பர் அட்மின்",
        "mr": "सुपरॲडमिन",
        "gu": "સુપરએડમિન",
        "kn": "ಸೂಪರ್ ಅಡ್ಮಿನ್",
        "ml": "സൂപ്പർ അഡ്മിൻ",
        "pa": "ਸੁਪਰ ਐਡਮਿਨ",
        "ur": "سپر ایڈمن",
        "es": "SuperAdministrador",
        "fr": "SuperAdmin",
        "de": "Super-Administrator",
        "ar": "المسؤول العام",
        "ja": "スーパー管理者",
        "zh-CN": "超级管理员",
        "pt": "SuperAdmin",
        "it": "SuperAdmin",
        "ru": "Суперадминистратор",
        "ko": "최고 관리자"
    },
    "Calculator": {
        "hi": "कैलकुलेटर",
        "bn": "ক্যালকুলেটর",
        "te": "కాలిక్యులేటర్",
        "ta": "கால்குலேட்டர்",
        "mr": "कॅल्क्युलेटर",
        "gu": "કેલ્ક્યુલેટર",
        "kn": "ಕ್ಯಾಲ್ಕುಲೇಟರ್",
        "ml": "കാൽക്കുലേറ്റർ",
        "pa": "ਕੈਲਕੁਲੇਟਰ",
        "ur": "کیلکولیٹر",
        "es": "Calculadora",
        "fr": "Calculatrice",
        "de": "Kalkulator",
        "ar": "آلة حاسبة",
        "ja": "電卓",
        "zh-CN": "计算器",
        "pt": "Calculadora",
        "it": "Calcolatrice",
        "ru": "Калькулятор",
        "ko": "계산자"
    },
    "Savings Calculator": {
        "hi": "बचत कैलकुलेटर",
        "bn": "সঞ্চয় ক্যালকুলেটর",
        "te": "పొదుపు కాలిక్యులేటర్",
        "ta": "சேமிப்பு கால்குலேட்டர்",
        "mr": "बचत कॅल्क्युलेटर",
        "gu": "બચત કેલ્ક્યુલેટર",
        "kn": "ಉಳಿತಾಯ ಕ್ಯಾಲ್ಕುಲೇಟರ್",
        "ml": "സേവിംഗ്സ് കാൽക്കുലേറ്റർ",
        "pa": "ਬਚਤ ਕੈਲਕੁਲੇਟਰ",
        "ur": "بچت کیلکولیٹر",
        "es": "Calculadora de Ahorro",
        "fr": "Calculateur d'Économies",
        "de": "Ersparnisrechner",
        "ar": "حاسبة التوفير",
        "ja": "節約計算ツール",
        "zh-CN": "储蓄计算器",
        "pt": "Calculadora de Economia",
        "it": "Calcolatore di Risparmio",
        "ru": "Калькулятор экономии",
        "ko": "비용 절감 계산기"
    },
    "Pricing": {
        "hi": "मूल्य निर्धारण",
        "bn": "মূল্য নির্ধারণ",
        "te": "ధరలు",
        "ta": "விலை",
        "mr": "किंमत",
        "gu": "કિંમત",
        "kn": "ಬೆಲೆ ನಿಗದಿ",
        "ml": "വിലനിർണ്ണയം",
        "pa": "ਕੀਮਤ",
        "ur": "قیمتیں",
        "es": "Precios",
        "fr": "Tarification",
        "de": "Preise",
        "ar": "الأسعار",
        "ja": "料金プラン",
        "zh-CN": "定价",
        "pt": "Preços",
        "it": "Prezzi",
        "ru": "Тарифы",
        "ko": "요금 안내"
    },
    "FAQ": {
        "hi": "अक्सर पूछे जाने वाले प्रश्न",
        "bn": "সাধারণ প্রশ্নাবলী",
        "te": "తరచుగా అడిగే ప్రశ్నలు",
        "ta": "அடிக்கடி கேட்கப்படும் கேள்விகள்",
        "mr": "सतत विचारले जाणारे प्रश्न",
        "gu": "વારંવાર પૂછાતા પ્રશ્નો",
        "kn": "FAQ",
        "ml": "പതിവുചോദ്യങ്ങൾ",
        "pa": "FAQ",
        "ur": "اکثر پوچھے جانے والے سوالات",
        "es": "Preguntas Frecuentes",
        "fr": "FAQ",
        "de": "Häufige Fragen",
        "ar": "الأسئلة الشائعة",
        "ja": "よくある質問",
        "zh-CN": "常问问题",
        "pt": "Perguntas Frequentes",
        "it": "Domande Frequenti",
        "ru": "Частые вопросы",
        "ko": "자주 묻는 질문"
    },
    "Sign In": {
        "hi": "साइन इन करें",
        "bn": "সাইন ইন",
        "te": "సైన్ ఇన్",
        "ta": "உள்நுழைக",
        "mr": "साइन इन करा",
        "gu": "સાઇન ઇન કરો",
        "kn": "ಸೈನ್ ಇನ್ ಮಾಡಿ",
        "ml": "സൈൻ ഇൻ",
        "pa": "ਸਾਈਨ - ਇਨ",
        "ur": "سائن ان کریں",
        "es": "Iniciar Sesión",
        "fr": "Connexion",
        "de": "Anmelden",
        "ar": "تسجيل الدخول",
        "ja": "ログイン",
        "zh-CN": "登入",
        "pt": "Entrar",
        "it": "Accedi",
        "ru": "Войти",
        "ko": "로그인"
    },
    "Start Free Trial": {
        "hi": "निःशुल्क परीक्षण शुरू करें",
        "bn": "বিনামূল্যে ট্রায়াল শুরু করুন",
        "te": "ఉచిత ట్రయల్ ప్రారంభించండి",
        "ta": "இலவச சோதனையைத் தொடங்குங்கள்",
        "mr": "विनामूल्य चाचणी सुरू करा",
        "gu": "મફત ટ્રાયલ શરૂ કરો",
        "kn": "ಉಚಿತ ಪ್ರಯೋಗವನ್ನು ಪ್ರಾರಂಭಿಸಿ",
        "ml": "സൗജന്യ ട്രയൽ ആരംഭിക്കുക",
        "pa": "ਮੁਫ਼ਤ ਅਜ਼ਮਾਇਸ਼ ਸ਼ੁਰੂ ਕਰੋ",
        "ur": "مفت ٹرائل شروع کریں",
        "es": "Iniciar Prueba Gratis",
        "fr": "Essai Gratuit",
        "de": "Kostenlos Testen",
        "ar": "ابدأ التجربة المجانية",
        "ja": "無料トライアルを開始",
        "zh-CN": "开始免费试用",
        "pt": "Iniciar Teste Grátis",
        "it": "Inizia Prova Gratuita",
        "ru": "Начать бесплатно",
        "ko": "무료 체험 시작"
    },
    "Start 14-Day Free Trial": {
        "hi": "14-दिवसीय निःशुल्क परीक्षण शुरू करें",
        "bn": "১৪ দিনের বিনামূল্যের ট্রায়াল শুরু করুন",
        "te": "14 రోజుల ఉచిత ట్రయల్ ప్రారంభించండి",
        "ta": "14 நாள் இலவச சோதனையைத் தொடங்குங்கள்",
        "mr": "14 दिवसांची विनामूल्य चाचणी सुरू करा",
        "gu": "14 દિવસની મફત ટ્રાયલ શરૂ કરો",
        "kn": "14-ದಿನದ ಉಚಿತ ಪ್ರಯೋಗವನ್ನು ಪ್ರಾರಂಭಿಸಿ",
        "ml": "14 ദിവസത്തെ സൗജന്യ ട്രയൽ ആരംഭിക്കുക",
        "pa": "14-ਦਿਨ ਦੀ ਮੁਫ਼ਤ ਅਜ਼ਮਾਇਸ਼ ਸ਼ੁਰੂ ਕਰੋ",
        "ur": "14 دن کا مفت ٹرائل شروع کریں",
        "es": "Iniciar Prueba Gratuita de 14 Días",
        "fr": "Commencer l'Essai Gratuit de 14 Jours",
        "de": "14 Tage Kostenlos Testen",
        "ar": "ابدأ تجربة مجانية لمدة 14 يومًا",
        "ja": "14日間の無料トライアルを開始",
        "zh-CN": "开始 14 天免费试用",
        "pt": "Comece o Teste Grátis de 14 Dias",
        "it": "Inizia la Prova Gratuita di 14 Giorni",
        "ru": "Начать 14-дневный бесплатный период",
        "ko": "14일 무료 체험 시작"
    },
    "Enter Seller Dashboard": {
        "hi": "विक्रेता डैशबोर्ड दर्ज करें",
        "bn": "বিক্রেতা ড্যাশবোর্ড লিখুন",
        "te": "విక్రేత డాష్‌బోర్డ్‌ను నమోదు చేయండి",
        "ta": "விற்பனையாளர் டாஷ்போர்டை உள்ளிடவும்",
        "mr": "विक्रेता डॅशबोर्ड प्रविष्ट करा",
        "gu": "વિક્રેતા ડેશબોર્ડ દાખલ કરો",
        "kn": "ಮಾರಾಟಗಾರರ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ನಮೂದಿಸಿ",
        "ml": "സെല്ലർ ഡാഷ്‌ബോർഡ് നൽകുക",
        "pa": "ਵਿਕਰੇਤਾ ਡੈਸ਼ਬੋਰਡ ਦਾਖਲ ਕਰੋ",
        "ur": "سیلر ڈیش بورڈ درج کریں۔",
        "es": "Ingrese al panel del vendedor",
        "fr": "Entrez dans le tableau de bord du vendeur",
        "de": "Rufen Sie das Verkäufer-Dashboard auf",
        "ar": "أدخل إلى لوحة تحكم البائع",
        "ja": "販売者ダッシュボードに入る",
        "zh-CN": "进入卖家仪表板",
        "pt": "Entre no painel do vendedor",
        "it": "Accedi alla Dashboard del venditore",
        "ru": "Войти в панель управления продавцом",
        "ko": "판매자 대시보드 입력"
    },
    "Launch Store": {
        "hi": "स्टोर लॉन्च करें",
        "bn": "স্টোর চালু করুন",
        "te": "స్టోర్‌ను ప్రారంభించండి",
        "ta": "ஸ்டோரைத் தொடங்குங்கள்",
        "mr": "स्टोअर सुरू करा",
        "gu": "સ્ટોર લોંચ કરો",
        "kn": "ಅಂಗಡಿಯನ್ನು ಪ್ರಾರಂಭಿಸಿ",
        "ml": "സ്റ്റോർ സമാരംഭിക്കുക",
        "pa": "ਸਟੋਰ ਲਾਂਚ ਕਰੋ",
        "ur": "اسٹور لانچ کریں",
        "es": "Lanzar Tienda",
        "fr": "Lancer la Boutique",
        "de": "Shop Starten",
        "ar": "إطلاق المتجر",
        "ja": "ストアを公開",
        "zh-CN": "启动商店",
        "pt": "Lançar Loja",
        "it": "Lancia il Negozio",
        "ru": "Запустить магазин",
        "ko": "스토어 오픈"
    },
    "All Stores (6)": {
        "hi": "सभी स्टोर (6)",
        "bn": "সমস্ত দোকান (6)",
        "te": "అన్ని దుకాణాలు (6)",
        "ta": "அனைத்து கடைகள் (6)",
        "mr": "सर्व दुकाने (6)",
        "gu": "બધા સ્ટોર્સ (6)",
        "kn": "ಎಲ್ಲಾ ಅಂಗಡಿಗಳು (6)",
        "ml": "എല്ലാ സ്റ്റോറുകളും (6)",
        "pa": "ਸਾਰੇ ਸਟੋਰ (6)",
        "ur": "تمام اسٹورز (6)",
        "es": "Todas las tiendas (6)",
        "fr": "Tous les magasins (6)",
        "de": "Alle Geschäfte (6)",
        "ar": "جميع المتاجر (6)",
        "ja": "すべてのストア (6)",
        "zh-CN": "所有商店 (6)",
        "pt": "Todas as lojas (6)",
        "it": "Tutti i negozi (6)",
        "ru": "Все магазины (6)",
        "ko": "모든 매장 (6)"
    },
    "Live D2C Storefronts & Templates": {
        "hi": "लाइव D2C स्टोरफ्रंट और टेम्पलेट",
        "bn": "লাইভ D2C স্টোরফ্রন্ট এবং টেমপ্লেট",
        "te": "లైవ్ D2C స్టోర్ ఫ్రంట్‌లు & టెంప్లేట్‌లు",
        "ta": "நேரடி D2C கடை முகப்புகள் & டெம்ப்ளேட்கள்",
        "mr": "थेट D2C स्टोअरफ्रंट आणि टेम्पलेट्स",
        "gu": "લાઇવ D2C સ્ટોરફ્રન્ટ્સ અને નમૂનાઓ",
        "kn": "ಲೈವ್ D2C ಅಂಗಡಿ ಮುಂಗಟ್ಟುಗಳು ಮತ್ತು ಟೆಂಪ್ಲೇಟ್‌ಗಳು",
        "ml": "തത്സമയ D2C സ്റ്റോർ ഫ്രണ്ടുകളും ടെംപ്ലേറ്റുകളും",
        "pa": "ਲਾਈਵ D2C ਸਟੋਰਫਰੰਟ ਅਤੇ ਨਮੂਨੇ",
        "ur": "لائیو D2C اسٹور فرنٹ اور ٹیمپلیٹس",
        "es": "Plantillas y escaparates D2C en vivo",
        "fr": "Vitrines et modèles D2C en direct",
        "de": "Live-D2C-Storefronts und -Vorlagen",
        "ar": "واجهات وقوالب متاجر D2C المباشرة",
        "ja": "ライブ D2C ストアフロントとテンプレート",
        "zh-CN": "实时 D2C 店面和模板",
        "pt": "Vitrines e modelos D2C ao vivo",
        "it": "Vetrine e modelli D2C in tempo reale",
        "ru": "Живые витрины и шаблоны D2C",
        "ko": "라이브 D2C 상점 및 템플릿"
    },
    "Production storefronts running with 0% commissions on SellerHub sovereign infrastructure.": {
        "hi": "सेलरहब सॉवरेन इंफ्रास्ट्रक्चर पर 0% कमीशन के साथ चल रहे प्रोडक्शन स्टोरफ्रंट।",
        "bn": "SellerHub সার্বভৌম অবকাঠামোতে 0% কমিশন সহ প্রোডাকশন স্টোরফ্রন্ট চলছে।",
        "te": "సెల్లర్‌హబ్ సావరిన్ ఇన్‌ఫ్రాస్ట్రక్చర్‌పై 0% కమీషన్‌లతో నడుస్తున్న ఉత్పత్తి స్టోర్ ఫ్రంట్‌లు.",
        "ta": "SellerHub இறையாண்மை உள்கட்டமைப்பில் 0% கமிஷன்களுடன் இயங்கும் உற்பத்தி அங்காடிகள்.",
        "mr": "SellerHub सार्वभौम पायाभूत सुविधांवर 0% कमिशनसह चालणारे उत्पादन स्टोअरफ्रंट.",
        "gu": "SellerHub સાર્વભૌમ ઇન્ફ્રાસ્ટ્રક્ચર પર 0% કમિશન સાથે પ્રોડક્શન સ્ટોરફ્રન્ટ્સ ચાલે છે.",
        "kn": "SellerHub ಸಾರ್ವಭೌಮ ಮೂಲಸೌಕರ್ಯದಲ್ಲಿ 0% ಕಮಿಷನ್‌ಗಳೊಂದಿಗೆ ಚಾಲನೆಯಲ್ಲಿರುವ ಉತ್ಪಾದನಾ ಅಂಗಡಿ ಮುಂಭಾಗಗಳು.",
        "ml": "സെല്ലർഹബ് സോവറിൻ ഇൻഫ്രാസ്ട്രക്ചറിൽ 0% കമ്മീഷനോടെ പ്രവർത്തിക്കുന്ന പ്രൊഡക്ഷൻ സ്റ്റോർ ഫ്രണ്ടുകൾ.",
        "pa": "SellerHub ਸਾਵਰੇਨ ਬੁਨਿਆਦੀ ਢਾਂਚੇ 'ਤੇ 0% ਕਮਿਸ਼ਨਾਂ ਨਾਲ ਚੱਲ ਰਹੇ ਉਤਪਾਦਨ ਸਟੋਰਫਰੰਟ।",
        "ur": "پروڈکشن اسٹور فرنٹ سیلر ہب کے خودمختار انفراسٹرکچر پر 0% کمیشن کے ساتھ چل رہے ہیں۔",
        "es": "Escaparates de producción que funcionan con comisiones del 0% en la infraestructura soberana de SellerHub.",
        "fr": "Vitrines de production fonctionnant avec 0 % de commissions sur l’infrastructure souveraine SellerHub.",
        "de": "Produktions-Storefronts laufen mit 0 % Provision auf der staatlichen SellerHub-Infrastruktur.",
        "ar": "واجهات متاجر الإنتاج تعمل بعمولات 0% على البنية التحتية السيادية لـ SellerHub.",
        "ja": "SellerHub のソブリン インフラストラクチャ上でプロダクション ストアフロントが手数料 0% で運営されています。",
        "zh-CN": "在 SellerHub 主权基础设施上以 0% 佣金运行的生产店面。",
        "pt": "Lojas de produção funcionando com comissões de 0% na infraestrutura soberana do SellerHub.",
        "it": "Vetrine di produzione in esecuzione con commissioni dello 0% sull'infrastruttura sovrana di SellerHub.",
        "ru": "Производственные витрины работают с комиссией 0% в суверенной инфраструктуре SellerHub.",
        "ko": "SellerHub 독립 인프라에서 수수료 0%로 운영되는 생산 매장입니다."
    },
    "Select Language / भाषा चुनें": {
        "hi": "Select Language / भाषा चुनें",
        "bn": "ভাষা নির্বাচন করুন",
        "te": "భాషను ఎంచుకోండి",
        "ta": "மொழியைத் தேர்ந்தெடுக்கவும்",
        "mr": "भाषा निवडा",
        "gu": "ભાષા પસંદ કરો",
        "kn": "ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ",
        "ml": "ഭാഷ തിരഞ്ഞെടുക്കുക",
        "pa": "ਭਾਸ਼ਾ ਚੁਣੋ",
        "ur": "زبان منتخب کریں۔",
        "es": "Seleccionar idioma",
        "fr": "Sélectionnez la langue",
        "de": "Wählen Sie Sprache aus",
        "ar": "اختر اللغة",
        "ja": "言語の選択",
        "zh-CN": "选择语言",
        "pt": "Selecione o idioma",
        "it": "Seleziona lingua",
        "ru": "Выберите язык",
        "ko": "언어 선택"
    },
    "Regional Settings & Currency": {
        "hi": "क्षेत्रीय सेटिंग्स और मुद्रा",
        "bn": "আঞ্চলিক সেটিংস এবং মুদ্রা",
        "te": "ప్రాంతీయ సెట్టింగ్‌లు & కరెన్సీ",
        "ta": "பிராந்திய அமைப்புகள் & நாணயம்",
        "mr": "प्रादेशिक सेटिंग्ज आणि चलन",
        "gu": "પ્રાદેશિક સેટિંગ્સ અને ચલણ",
        "kn": "ಪ್ರಾದೇಶಿಕ ಸೆಟ್ಟಿಂಗ್‌ಗಳು ಮತ್ತು ಕರೆನ್ಸಿ",
        "ml": "പ്രാദേശിക ക്രമീകരണങ്ങളും കറൻസിയും",
        "pa": "ਖੇਤਰੀ ਸੈਟਿੰਗਾਂ ਅਤੇ ਮੁਦਰਾ",
        "ur": "علاقائی ترتیبات اور کرنسی",
        "es": "Configuración regional y moneda",
        "fr": "Paramètres régionaux et devise",
        "de": "Regionale Einstellungen und Währung",
        "ar": "الإعدادات الإقليمية والعملة",
        "ja": "地域設定と通貨",
        "zh-CN": "区域设置和货币",
        "pt": "Configurações regionais e moeda",
        "it": "Impostazioni regionali e valuta",
        "ru": "Региональные настройки и валюта",
        "ko": "지역 설정 및 통화"
    },
    "Indian Rupee": {
        "hi": "भारतीय रुपया",
        "bn": "ভারতীয় রুপি",
        "te": "భారత రూపాయి",
        "ta": "இந்திய ரூபாய்",
        "mr": "भारतीय रुपया",
        "gu": "ભારતીય રૂપિયો",
        "kn": "ಭಾರತೀಯ ರೂಪಾಯಿ",
        "ml": "ഇന്ത്യൻ രൂപ",
        "pa": "ਭਾਰਤੀ ਰੁਪਇਆ",
        "ur": "ہندوستانی روپیہ",
        "es": "rupia india",
        "fr": "Roupie indienne",
        "de": "Indische Rupie",
        "ar": "الروبية الهندية",
        "ja": "インドルピー",
        "zh-CN": "印度卢比",
        "pt": "Rupia Indiana",
        "it": "Rupia indiana",
        "ru": "Индийская рупия",
        "ko": "인도 루피"
    },
    "US Dollar": {
        "hi": "अमेरिकी डॉलर",
        "bn": "মার্কিন ডলার",
        "te": "US డాలర్",
        "ta": "அமெரிக்க டாலர்",
        "mr": "यूएस डॉलर",
        "gu": "યુએસ ડૉલર",
        "kn": "US ಡಾಲರ್",
        "ml": "യുഎസ് ഡോളർ",
        "pa": "ਅਮਰੀਕੀ ਡਾਲਰ",
        "ur": "امریکی ڈالر",
        "es": "dólar estadounidense",
        "fr": "Dollar américain",
        "de": "US-Dollar",
        "ar": "الدولار الأمريكي",
        "ja": "米ドル",
        "zh-CN": "美元",
        "pt": "Dólar americano",
        "it": "Dollaro americano",
        "ru": "Доллар США",
        "ko": "미국 달러"
    },
    "British Pound": {
        "hi": "ब्रिटिश पाउंड",
        "bn": "ব্রিটিশ পাউন্ড",
        "te": "బ్రిటిష్ పౌండ్",
        "ta": "பிரிட்டிஷ் பவுண்ட்",
        "mr": "ब्रिटिश पाउंड",
        "gu": "બ્રિટિશ પાઉન્ડ",
        "kn": "ಬ್ರಿಟಿಷ್ ಪೌಂಡ್",
        "ml": "ബ്രിട്ടീഷ് പൗണ്ട്",
        "pa": "ਬ੍ਰਿਟਿਸ਼ ਪਾਉਂਡ",
        "ur": "برطانوی پاؤنڈ",
        "es": "Libra británica",
        "fr": "Livre sterling",
        "de": "Britisches Pfund",
        "ar": "الجنيه البريطاني",
        "ja": "英国ポンド",
        "zh-CN": "英镑",
        "pt": "Libra britânica",
        "it": "Sterlina britannica",
        "ru": "Британский фунт",
        "ko": "영국 파운드"
    },
    "Euro": {
        "hi": "यूरो",
        "bn": "ইউরো",
        "te": "యూరో",
        "ta": "யூரோ",
        "mr": "युरो",
        "gu": "યુરો",
        "kn": "ಯುರೋ",
        "ml": "യൂറോ",
        "pa": "ਯੂਰੋ",
        "ur": "یورو",
        "es": "Euro",
        "fr": "Euro",
        "de": "Euro",
        "ar": "اليورو",
        "ja": "ユーロ",
        "zh-CN": "欧元",
        "pt": "Euro",
        "it": "Euro",
        "ru": "Евро",
        "ko": "유로"
    },
    "Auto-Detected": {
        "hi": "स्वत: पता लगाए",
        "bn": "স্বয়ংক্রিয়ভাবে সনাক্ত করা হয়েছে",
        "te": "స్వయంచాలకంగా గుర్తించబడింది",
        "ta": "தானாக கண்டறியப்பட்டது",
        "mr": "स्वयं-शोधले",
        "gu": "સ્વતઃ શોધાયેલ",
        "kn": "ಸ್ವಯಂ-ಪತ್ತೆಹಚ್ಚಲಾಗಿದೆ",
        "ml": "സ്വയമേവ കണ്ടെത്തി",
        "pa": "ਸਵੈ-ਪਛਾਣਿਆ",
        "ur": "خودکار پتہ چلا",
        "es": "Detectado automáticamente",
        "fr": "Détection automatique",
        "de": "Automatisch erkannt",
        "ar": "تم اكتشافه تلقائيًا",
        "ja": "自動検出",
        "zh-CN": "自动检测",
        "pt": "Detectado automaticamente",
        "it": "Rilevato automaticamente",
        "ru": "Автоматически обнаружено",
        "ko": "자동 감지"
    },
    "Select": {
        "hi": "चुनना",
        "bn": "নির্বাচন করুন",
        "te": "ఎంచుకోండి",
        "ta": "தேர்ந்தெடு",
        "mr": "निवडा",
        "gu": "પસંદ કરો",
        "kn": "ಆಯ್ಕೆ ಮಾಡಿ",
        "ml": "തിരഞ്ഞെടുക്കുക",
        "pa": "ਚੁਣੋ",
        "ur": "منتخب کریں۔",
        "es": "Seleccionar",
        "fr": "Sélectionner",
        "de": "Wählen",
        "ar": "يختار",
        "ja": "選択",
        "zh-CN": "选择",
        "pt": "Selecione",
        "it": "Selezionare",
        "ru": "Выбирать",
        "ko": "선택하다"
    },
    "Add to Bag": {
        "hi": "बैग में जोड़ें",
        "bn": "ব্যাগে যোগ করুন",
        "te": "బ్యాగ్‌కు జోడించండి",
        "ta": "பையில் சேர்க்கவும்",
        "mr": "बॅगेत जोडा",
        "gu": "બેગમાં ઉમેરો",
        "kn": "ಬ್ಯಾಗ್‌ಗೆ ಸೇರಿಸಿ",
        "ml": "ബാഗിൽ ചേർക്കുക",
        "pa": "ਬੈਗ ਵਿੱਚ ਸ਼ਾਮਲ ਕਰੋ",
        "ur": "بیگ میں شامل کریں",
        "es": "Añadir a la Bolsa",
        "fr": "Ajouter au Panier",
        "de": "In den Warenkorb",
        "ar": "أضف إلى الحقيبة",
        "ja": "カートに追加",
        "zh-CN": "添加到购物袋",
        "pt": "Adicionar à Sacola",
        "it": "Aggiungi alla Borsa",
        "ru": "В корзину",
        "ko": "장바구니 담기"
    },
    "Instant 1-Click UPI / RuPay Checkout": {
        "hi": "तत्काल 1-क्लिक यूपीआई/रुपे चेकआउट",
        "bn": "তাত্ক্ষণিক 1-ক্লিক UPI / RuPay চেকআউট",
        "te": "తక్షణ 1-క్లిక్ UPI / RuPay Checkout",
        "ta": "உடனடி 1-கிளிக் UPI / RuPay Checkout",
        "mr": "झटपट 1-क्लिक UPI / RuPay चेकआउट",
        "gu": "ત્વરિત 1-ક્લિક UPI / RuPay ચેકઆઉટ",
        "kn": "ತತ್‌ಕ್ಷಣ 1-ಕ್ಲಿಕ್ ಮಾಡಿ UPI / RuPay Checkout",
        "ml": "ഇൻസ്റ്റൻ്റ് 1-ക്ലിക്ക് UPI / RuPay Checkout",
        "pa": "ਤੁਰੰਤ 1-UPI / RuPay ਚੈੱਕਆਉਟ 'ਤੇ ਕਲਿੱਕ ਕਰੋ",
        "ur": "فوری 1-کلک UPI / RuPay چیک آؤٹ",
        "es": "Pago instantáneo de UPI / RuPay con 1 clic",
        "fr": "Paiement UPI / RuPay instantané en 1 clic",
        "de": "Sofortiger 1-Klick-UPI-/RuPay-Checkout",
        "ar": "لحظة 1-انقر فوق UPI / RuPay Checkout",
        "ja": "インスタント 1-Click UPI / RuPay チェックアウト",
        "zh-CN": "即时一键 UPI / RuPay 结帐",
        "pt": "Check-out UPI / RuPay instantâneo com 1 clique",
        "it": "Pagamento UPI / RuPay istantaneo con 1 clic",
        "ru": "Мгновенная оплата UPI / RuPay в 1 клик",
        "ko": "즉시 원클릭 UPI/RuPay 체크아웃"
    },
    "Subtotal": {
        "hi": "उप-योग",
        "bn": "উপমোট",
        "te": "ఉపమొత్తం",
        "ta": "கூட்டுத்தொகை",
        "mr": "उपएकूण",
        "gu": "પેટાસરવાળો",
        "kn": "ಉಪಮೊತ್ತ",
        "ml": "ഉപമൊത്തം",
        "pa": "ਉਪ-ਯੋਗ",
        "ur": "ذیلی کل",
        "es": "Subtotal",
        "fr": "Sous-total",
        "de": "Zwischensumme",
        "ar": "المجموع الفرعي",
        "ja": "小計",
        "zh-CN": "小计",
        "pt": "Subtotal",
        "it": "Subtotale",
        "ru": "Подытог",
        "ko": "소계"
    },
    "Discount": {
        "hi": "छूट",
        "bn": "ছাড়",
        "te": "రాయితీ",
        "ta": "தள்ளுபடி",
        "mr": "सूट",
        "gu": "ડિસ્કાઉન્ટ",
        "kn": "ರಿಯಾಯಿತಿ",
        "ml": "കിഴിവ്",
        "pa": "ਛੂਟ",
        "ur": "રعایت",
        "es": "Descuento",
        "fr": "Remise",
        "de": "Rabatt",
        "ar": "الخصم",
        "ja": "割引",
        "zh-CN": "折扣",
        "pt": "Desconto",
        "it": "Sconto",
        "ru": "Скидка",
        "ko": "할인"
    },
    "Shipping": {
        "hi": "शिपिंग",
        "bn": "শিপিং",
        "te": "షిప్పింగ్",
        "ta": "ஷிப்பிங்",
        "mr": "शिपिंग",
        "gu": "શિપિંગ",
        "kn": "ಶಿಪ್ಪಿಂಗ್",
        "ml": "ഷിപ്പിംഗ്",
        "pa": "ਸ਼ਿਪਿੰਗ",
        "ur": "شپنگ",
        "es": "Envío",
        "fr": "Livraison",
        "de": "Versand",
        "ar": "الشحن والتوصيل",
        "ja": "配送料",
        "zh-CN": "船运",
        "pt": "Envio",
        "it": "Spedizione",
        "ru": "Доставка",
        "ko": "배송비"
    },
    "Total Due": {
        "hi": "कुल देय राशि",
        "bn": "মোট প্রদেয়",
        "te": "మొత్తం చెల్లించవలసినది",
        "ta": "மொத்த செலுத்த வேண்டிய தொகை",
        "mr": "एकूण देय",
        "gu": "કુલ બાકી",
        "kn": "ಒಟ್ಟು ಬಾಕಿ",
        "ml": "മൊത്തം കുടിശ്ശിക",
        "pa": "ਕੁੱਲ ਬਕਾਇਆ",
        "ur": "کل واجب الادا",
        "es": "Total a Pagar",
        "fr": "Total Dû",
        "de": "Gesamtbetrag",
        "ar": "المبلغ الإجمالي المستحق",
        "ja": "お支払い合計",
        "zh-CN": "应付总额",
        "pt": "Total Devido",
        "it": "Totale Dovuto",
        "ru": "Итого к оплате",
        "ko": "총 결제금액"
    },
    "Total Payable": {
        "hi": "कुल देय",
        "bn": "মোট প্রদেয়",
        "te": "చెల్లించవలసిన మొత్తం",
        "ta": "செலுத்த வேண்டிய மொத்த",
        "mr": "एकूण देय",
        "gu": "કુલ ચૂકવવાપાત્ર",
        "kn": "ಪಾವತಿಸಬೇಕಾದ ಒಟ್ಟು",
        "ml": "അടയ്‌ക്കേണ്ട മൊത്തം",
        "pa": "ਕੁੱਲ ਭੁਗਤਾਨਯੋਗ",
        "ur": "کل قابل ادائیگی",
        "es": "Total a pagar",
        "fr": "Total à payer",
        "de": "Gesamtzahl zu zahlen",
        "ar": "مجموع المستحق الدفع",
        "ja": "支払総額",
        "zh-CN": "应付总额",
        "pt": "Total a pagar",
        "it": "Totale da pagare",
        "ru": "Общая сумма к оплате",
        "ko": "총 지급액"
    },
    "Orders": {
        "hi": "आदेश",
        "bn": "আদেশ",
        "te": "ఆర్డర్లు",
        "ta": "ஆர்டர்கள்",
        "mr": "ऑर्डर",
        "gu": "ઓર્ડર",
        "kn": "ಆದೇಶಗಳು",
        "ml": "ഉത്തരവുകൾ",
        "pa": "ਆਰਡਰ",
        "ur": "احکامات",
        "es": "Órdenes",
        "fr": "Ordres",
        "de": "Bestellungen",
        "ar": "طلبات",
        "ja": "注文",
        "zh-CN": "订单",
        "pt": "Pedidos",
        "it": "Ordini",
        "ru": "Заказы",
        "ko": "명령"
    },
    "Inventory": {
        "hi": "भंडार",
        "bn": "ইনভেন্টরি",
        "te": "ఇన్వెంటరీ",
        "ta": "சரக்கு",
        "mr": "इन्व्हेंटरी",
        "gu": "ઇન્વેન્ટરી",
        "kn": "ದಾಸ್ತಾನು",
        "ml": "ഇൻവെൻ്ററി",
        "pa": "ਵਸਤੂ ਸੂਚੀ",
        "ur": "انوینٹری",
        "es": "Inventario",
        "fr": "Inventaire",
        "de": "Inventar",
        "ar": "جرد",
        "ja": "在庫",
        "zh-CN": "存货",
        "pt": "Inventory",
        "it": "Inventario",
        "ru": "Инвентарь",
        "ko": "목록"
    },
    "Storefront": {
        "hi": "स्टोर के सामने",
        "bn": "স্টোরফ্রন্ট",
        "te": "దుకాణం ముందరి",
        "ta": "கடை முகப்பு",
        "mr": "स्टोअरफ्रंट",
        "gu": "સ્ટોરફ્રન્ટ",
        "kn": "ಅಂಗಡಿ ಮುಂಗಟ್ಟು",
        "ml": "കടയുടെ മുൻഭാഗം",
        "pa": "ਸਟੋਰਫਰੰਟ",
        "ur": "سٹور فرنٹ",
        "es": "Escaparate",
        "fr": "Vitrine",
        "de": "Schaufenster",
        "ar": "واجهة المتجر",
        "ja": "店頭",
        "zh-CN": "店面",
        "pt": "Storefront",
        "it": "Vetrina",
        "ru": "Витрина магазина",
        "ko": "점포"
    },
    "Telemetry": {
        "hi": "टेलीमेटरी",
        "bn": "টেলিমেট্রি",
        "te": "టెలిమెట్రీ",
        "ta": "டெலிமெட்ரி",
        "mr": "टेलीमेट्री",
        "gu": "ટેલિમેટ્રી",
        "kn": "ಟೆಲಿಮೆಟ್ರಿ",
        "ml": "ടെലിമെട്രി",
        "pa": "ਟੈਲੀਮੈਟਰੀ",
        "ur": "ٹیلی میٹری",
        "es": "Telemetria",
        "fr": "Télémétrie",
        "de": "Telemetrie",
        "ar": "القياس عن بعد",
        "ja": "テレメトリー",
        "zh-CN": "遥测",
        "pt": "Telemetry",
        "it": "Telemetria",
        "ru": "Телеметрия",
        "ko": "원격 측정"
    },
    "Wishlist": {
        "hi": "इच्छा-सूची",
        "bn": "ইচ্ছা তালিকা",
        "te": "కోరికల జాబితా",
        "ta": "விருப்பப்பட்டியல்",
        "mr": "विशलिस्ट",
        "gu": "વિશલિસ્ટ",
        "kn": "ಇಚ್ಛೆಪಟ್ಟಿ",
        "ml": "വിഷ്‌ലിസ്റ്റ്",
        "pa": "ਇੱਛਾ-ਸੂਚੀ",
        "ur": "خواہش کی فہرست",
        "es": "Lista de deseos",
        "fr": "Liste de souhaits",
        "de": "Wunschliste",
        "ar": "قائمة الرغبات",
        "ja": "ウィッシュリスト",
        "zh-CN": "愿望清单",
        "pt": "Wishlist",
        "it": "Lista dei desideri",
        "ru": "Список желаний",
        "ko": "위시리스트"
    },
    "Documentation": {
        "hi": "प्रलेखन",
        "bn": "ডকুমেন্টেশন",
        "te": "డాక్యుమెంటేషన్",
        "ta": "ஆவணப்படுத்தல்",
        "mr": "दस्तऐवजीकरण",
        "gu": "દસ્તાવેજીકરણ",
        "kn": "ದಾಖಲೆ",
        "ml": "ഡോക്യുമെൻ്റേഷൻ",
        "pa": "ਦਸਤਾਵੇਜ਼ੀਕਰਨ",
        "ur": "دستاویزی",
        "es": "Documentación",
        "fr": "Documentation",
        "de": "Dokumentation",
        "ar": "التوثيق",
        "ja": "ドキュメント",
        "zh-CN": "文档",
        "pt": "Documentation",
        "it": "Documentazione",
        "ru": "Документация",
        "ko": "선적 서류 비치"
    },
    "Store Health": {
        "hi": "स्वास्थ्य भण्डार",
        "bn": "স্বাস্থ্য সংরক্ষণ করুন",
        "te": "స్టోర్ ఆరోగ్యం",
        "ta": "கடை ஆரோக்கியம்",
        "mr": "आरोग्य साठवा",
        "gu": "સ્ટોર આરોગ્ય",
        "kn": "ಅಂಗಡಿ ಆರೋಗ್ಯ",
        "ml": "സ്റ്റോർ ഹെൽത്ത്",
        "pa": "ਸਟੋਰ ਸਿਹਤ",
        "ur": "سٹور ہیلتھ",
        "es": "Salud de la tienda",
        "fr": "Santé du magasin",
        "de": "Gesundheit speichern",
        "ar": "تخزين الصحة",
        "ja": "店舗の健康",
        "zh-CN": "商店健康",
        "pt": "Store Health",
        "it": "Conserva la salute",
        "ru": "Здоровье магазина",
        "ko": "매장 상태"
    },
    "Shiprocket Sync": {
        "hi": "शिप्रॉकेट सिंक",
        "bn": "শিপ্রকেট সিঙ্ক",
        "te": "షిప్రోకెట్ సమకాలీకరణ",
        "ta": "ஷிப்ரோக்கெட் ஒத்திசைவு",
        "mr": "शिप्रॉकेट सिंक",
        "gu": "શિપરોકેટ સિંક",
        "kn": "ಶಿಪ್ರೊಕೆಟ್ ಸಿಂಕ್",
        "ml": "ഷിപ്പ്റോക്കറ്റ് സമന്വയം",
        "pa": "ਸ਼ਿਪਰੋਟ ਸਿੰਕ",
        "ur": "Shiprocket Sync",
        "es": "Sincronización de cohetes",
        "fr": "Synchronisation des fusées",
        "de": "Shiprocket Sync",
        "ar": "مزامنة السفينة الصاروخية",
        "ja": "シップロケット同期",
        "zh-CN": "船火箭同步",
        "pt": "Shiprocket Sync",
        "it": "Sincronizzazione del razzo",
        "ru": "Синхронизация корабля",
        "ko": "우주선 동기화"
    },
    "Terminal Support": {
        "hi": "टर्मिनल समर्थन",
        "bn": "টার্মিনাল সাপোর্ট",
        "te": "టెర్మినల్ మద్దతు",
        "ta": "டெர்மினல் ஆதரவு",
        "mr": "टर्मिनल सपोर्ट",
        "gu": "ટર્મિનલ સપોર્ટ",
        "kn": "ಟರ್ಮಿನಲ್ ಬೆಂಬಲ",
        "ml": "ടെർമിനൽ പിന്തുണ",
        "pa": "ਟਰਮੀਨਲ ਸਹਿਯੋਗ",
        "ur": "ٹرمینل سپورٹ",
        "es": "Soporte de terminales",
        "fr": "Prise en charge des terminaux",
        "de": "Terminalunterstützung",
        "ar": "دعم المحطة",
        "ja": "端末サポート",
        "zh-CN": "终端支持",
        "pt": "Terminal Support",
        "it": "Supporto terminale",
        "ru": "Терминальная поддержка",
        "ko": "터미널 지원"
    },
    "Security Vault": {
        "hi": "सुरक्षा तिजोरी",
        "bn": "নিরাপত্তা ভল্ট",
        "te": "సెక్యూరిటీ వాల్ట్",
        "ta": "பாதுகாப்பு பெட்டகம்",
        "mr": "सुरक्षा तिजोरी",
        "gu": "સુરક્ષા વૉલ્ટ",
        "kn": "ಭದ್ರತಾ ವಾಲ್ಟ್",
        "ml": "സുരക്ഷാ നിലവറ",
        "pa": "ਸੁਰੱਖਿਆ ਵਾਲਟ",
        "ur": "سیکیورٹی والٹ",
        "es": "Bóveda de seguridad",
        "fr": "Coffre-fort de sécurité",
        "de": "Sicherheitstresor",
        "ar": "قبو الأمن",
        "ja": "セキュリティボールト",
        "zh-CN": "安全金库",
        "pt": "Security Vault",
        "it": "Deposito di sicurezza",
        "ru": "Хранилище безопасности",
        "ko": "보안 금고"
    },
    "Terminal Settings": {
        "hi": "टर्मिनल सेटिंग्स",
        "bn": "টার্মিনাল সেটিংস",
        "te": "టెర్మినల్ సెట్టింగ్‌లు",
        "ta": "டெர்மினல் அமைப்புகள்",
        "mr": "टर्मिनल सेटिंग्ज",
        "gu": "ટર્મિનલ સેટિંગ્સ",
        "kn": "ಟರ್ಮಿನಲ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳು",
        "ml": "ടെർമിനൽ ക്രമീകരണങ്ങൾ",
        "pa": "ਟਰਮੀਨਲ ਸੈਟਿੰਗਾਂ",
        "ur": "ٹرمینل کی ترتیبات",
        "es": "Configuración de terminales",
        "fr": "Paramètres du terminal",
        "de": "Terminaleinstellungen",
        "ar": "إعدادات المحطة الطرفية",
        "ja": "端末設定",
        "zh-CN": "终端设置",
        "pt": "Terminal Settings",
        "it": "Impostazioni del terminale",
        "ru": "Настройки терминала",
        "ko": "터미널 설정"
    },
    "Architect storefronts that convert relentlessly.": {
        "hi": "आर्किटेक्ट स्टोरफ्रंट जो लगातार रूपांतरित होते हैं।",
        "bn": "আর্কিটেক্ট স্টোরফ্রন্ট যা নিরলসভাবে রূপান্তর করে।",
        "te": "కనికరం లేకుండా మార్చే ఆర్కిటెక్ట్ స్టోర్ ఫ్రంట్‌లు.",
        "ta": "இடைவிடாமல் மாற்றும் கட்டிடக் கலைஞர் கடை முகப்புகள்.",
        "mr": "वास्तुविशारद स्टोअरफ्रंट्स जे अविरतपणे रूपांतरित करतात.",
        "gu": "આર્કિટેક્ટ સ્ટોરફ્રન્ટ્સ જે અવિરતપણે કન્વર્ટ થાય છે.",
        "kn": "ಪಟ್ಟುಬಿಡದೆ ಪರಿವರ್ತಿಸುವ ವಾಸ್ತುಶಿಲ್ಪಿ ಅಂಗಡಿ ಮುಂಭಾಗಗಳು.",
        "ml": "അശ്രാന്തമായി പരിവർത്തനം ചെയ്യുന്ന ആർക്കിടെക്റ്റ് സ്റ്റോറിൻ്റെ മുൻഭാഗങ്ങൾ.",
        "pa": "ਆਰਕੀਟੈਕਟ ਸਟੋਰਫਰੰਟ ਜੋ ਲਗਾਤਾਰ ਬਦਲਦੇ ਹਨ।",
        "ur": "آرکیٹیکٹ اسٹور فرنٹ جو بے تحاشہ تبدیل ہوتے ہیں۔",
        "es": "Escaparates de arquitectos que se convierten sin descanso.",
        "fr": "Architectez des vitrines qui se transforment sans relâche.",
        "de": "Architektonische Schaufenster, die sich ständig verändern.",
        "ar": "واجهات المحلات المعمارية التي تتحول بلا هوادة.",
        "ja": "絶え間なく変化する店頭を設計します。",
        "zh-CN": "设计不断转变的店面。",
        "pt": "Arquitete vitrines que convertem incessantemente.",
        "it": "Vetrine architettoniche che si convertono senza sosta.",
        "ru": "Создавайте витрины, которые постоянно преобразуются.",
        "ko": "끊임없이 변화하는 매장을 설계하세요."
    },
    "The modern autonomous e-commerce engine for ambitious independent brands and digital creators. Keep 100% of your profits with 0% platform commissions, 20 production themes, and 12 AI agents running your store on autopilot.": {
        "hi": "महत्वाकांक्षी स्वतंत्र ब्रांडों और डिजिटल रचनाकारों के लिए आधुनिक स्वायत्त ई-कॉमर्स इंजन। अपने मुनाफ़े का 100% 0% प्लेटफ़ॉर्म कमीशन, 20 प्रोडक्शन थीम और ऑटोपायलट पर अपना स्टोर चलाने वाले 12 एआई एजेंटों के साथ रखें।",
        "bn": "উচ্চাভিলাষী স্বাধীন ব্র্যান্ড এবং ডিজিটাল নির্মাতাদের জন্য আধুনিক স্বায়ত্তশাসিত ই-কমার্স ইঞ্জিন। 0% প্ল্যাটফর্ম কমিশন, 20টি প্রোডাকশন থিম এবং 12টি AI এজেন্ট অটোপাইলটে আপনার স্টোর চালাতে আপনার লাভের 100% রাখুন৷",
        "te": "ప్రతిష్టాత్మకమైన స్వతంత్ర బ్రాండ్‌లు మరియు డిజిటల్ సృష్టికర్తల కోసం ఆధునిక స్వయంప్రతిపత్త ఇ-కామర్స్ ఇంజిన్. 0% ప్లాట్‌ఫారమ్ కమీషన్‌లు, 20 ప్రొడక్షన్ థీమ్‌లు మరియు ఆటోపైలట్‌లో మీ స్టోర్‌ను నడుపుతున్న 12 AI ఏజెంట్లతో మీ లాభాలలో 100% ఉంచండి.",
        "ta": "லட்சிய சுயாதீன பிராண்டுகள் மற்றும் டிஜிட்டல் படைப்பாளர்களுக்கான நவீன தன்னாட்சி ஈ-காமர்ஸ் இயந்திரம். 0% பிளாட்ஃபார்ம் கமிஷன்கள், 20 புரொடக்ஷன் தீம்கள் மற்றும் 12 AI ஏஜெண்டுகள் உங்கள் ஸ்டோரை தன்னியக்க பைலட்டில் இயக்குவதன் மூலம் உங்கள் லாபத்தில் 100% வைத்திருங்கள்.",
        "mr": "महत्त्वाकांक्षी स्वतंत्र ब्रँड आणि डिजिटल निर्मात्यांसाठी आधुनिक स्वायत्त ई-कॉमर्स इंजिन. 0% प्लॅटफॉर्म कमिशन, 20 उत्पादन थीम आणि ऑटोपायलटवर तुमचे स्टोअर चालवणाऱ्या 12 AI एजंटसह तुमच्या नफ्यांपैकी 100% ठेवा.",
        "gu": "મહત્વાકાંક્ષી સ્વતંત્ર બ્રાન્ડ્સ અને ડિજિટલ સર્જકો માટે આધુનિક સ્વાયત્ત ઈ-કોમર્સ એન્જિન. તમારા નફાનો 100% 0% પ્લેટફોર્મ કમિશન, 20 પ્રોડક્શન થીમ્સ અને 12 AI એજન્ટો સાથે રાખો જે તમારા સ્ટોરને ઓટોપાયલટ પર ચલાવે છે.",
        "kn": "ಮಹತ್ವಾಕಾಂಕ್ಷೆಯ ಸ್ವತಂತ್ರ ಬ್ರ್ಯಾಂಡ್‌ಗಳು ಮತ್ತು ಡಿಜಿಟಲ್ ರಚನೆಕಾರರಿಗೆ ಆಧುನಿಕ ಸ್ವಾಯತ್ತ ಇ-ಕಾಮರ್ಸ್ ಎಂಜಿನ್. 0% ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಕಮಿಷನ್‌ಗಳು, 20 ಪ್ರೊಡಕ್ಷನ್ ಥೀಮ್‌ಗಳು ಮತ್ತು 12 AI ಏಜೆಂಟ್‌ಗಳು ನಿಮ್ಮ ಸ್ಟೋರ್ ಅನ್ನು ಆಟೋಪೈಲಟ್‌ನಲ್ಲಿ ಚಾಲನೆ ಮಾಡುವ ಮೂಲಕ ನಿಮ್ಮ ಲಾಭದ 100% ಅನ್ನು ಇರಿಸಿಕೊಳ್ಳಿ.",
        "ml": "അഭിലാഷ സ്വതന്ത്ര ബ്രാൻഡുകൾക്കും ഡിജിറ്റൽ സ്രഷ്‌ടാക്കൾക്കും വേണ്ടിയുള്ള ആധുനിക സ്വയംഭരണ ഇ-കൊമേഴ്‌സ് എഞ്ചിൻ. 0% പ്ലാറ്റ്‌ഫോം കമ്മീഷനുകൾ, 20 പ്രൊഡക്ഷൻ തീമുകൾ, ഓട്ടോപൈലറ്റിൽ നിങ്ങളുടെ സ്റ്റോർ പ്രവർത്തിപ്പിക്കുന്ന 12 AI ഏജൻ്റുകൾ എന്നിവ ഉപയോഗിച്ച് നിങ്ങളുടെ ലാഭത്തിൻ്റെ 100% നിലനിർത്തുക.",
        "pa": "ਅਭਿਲਾਸ਼ੀ ਸੁਤੰਤਰ ਬ੍ਰਾਂਡਾਂ ਅਤੇ ਡਿਜੀਟਲ ਸਿਰਜਣਹਾਰਾਂ ਲਈ ਆਧੁਨਿਕ ਆਟੋਨੋਮਸ ਈ-ਕਾਮਰਸ ਇੰਜਣ। 0% ਪਲੇਟਫਾਰਮ ਕਮਿਸ਼ਨਾਂ, 20 ਉਤਪਾਦਨ ਥੀਮਾਂ, ਅਤੇ ਆਟੋਪਾਇਲਟ 'ਤੇ ਤੁਹਾਡੇ ਸਟੋਰ ਨੂੰ ਚਲਾਉਣ ਵਾਲੇ 12 AI ਏਜੰਟਾਂ ਦੇ ਨਾਲ ਆਪਣੇ ਮੁਨਾਫੇ ਦਾ 100% ਰੱਖੋ।",
        "ur": "مہتواکانکشی آزاد برانڈز اور ڈیجیٹل تخلیق کاروں کے لیے جدید خود مختار ای کامرس انجن۔ 0% پلیٹ فارم کمیشن، 20 پروڈکشن تھیمز، اور 12 AI ایجنٹس کے ساتھ اپنے منافع کا 100% رکھیں جو آٹو پائلٹ پر اپنا اسٹور چلا رہے ہیں۔",
        "es": "El moderno motor de comercio electrónico autónomo para marcas independientes ambiciosas y creadores digitales. Mantenga el 100 % de sus ganancias con 0 % de comisiones de plataforma, 20 temas de producción y 12 agentes de IA administrando su tienda en piloto automático.",
        "fr": "Le moteur de commerce électronique autonome et moderne pour les marques indépendantes ambitieuses et les créateurs numériques. Conservez 100 % de vos bénéfices avec 0 % de commissions sur la plateforme, 20 thèmes de production et 12 agents IA gérant votre boutique en pilote automatique.",
        "de": "Die moderne autonome E-Commerce-Engine für ambitionierte unabhängige Marken und digitale Schöpfer. Behalten Sie 100 % Ihres Gewinns mit 0 % Plattformprovisionen, 20 Produktionsthemen und 12 KI-Agenten, die Ihren Shop per Autopilot betreiben.",
        "ar": "محرك التجارة الإلكترونية المستقل الحديث للعلامات التجارية المستقلة الطموحة والمبدعين الرقميين. احتفظ بنسبة 100% من أرباحك مع نسبة 0% من عمولات المنصة و20 سمة إنتاج و12 وكيلًا يعمل بالذكاء الاصطناعي يديرون متجرك بطريقة الطيار الآلي.",
        "ja": "野心的な独立系ブランドやデジタル クリエイター向けの最新の自律型 e コマース エンジン。プラットフォーム手数料 0%、20 の制作テーマ、自動操縦でストアを運営する 12 人の AI エージェントにより、利益の 100% を維持します。",
        "zh-CN": "适合雄心勃勃的独立品牌和数字创作者的现代自主电子商务引擎。以 0% 的平台佣金、20 个制作主题和 12 个人工智能代理在自动驾驶仪上运行您的商店，保持 100% 的利润。",
        "pt": "O moderno mecanismo de comércio eletrônico autônomo para marcas independentes ambiciosas e criadores digitais. Mantenha 100% dos seus lucros com 0% de comissões de plataforma, 20 temas de produção e 12 agentes de IA administrando sua loja no piloto automático.",
        "it": "Il moderno motore di e-commerce autonomo per ambiziosi marchi indipendenti e creatori digitali. Mantieni il 100% dei tuoi profitti con lo 0% di commissioni sulla piattaforma, 20 temi di produzione e 12 agenti IA che gestiscono il tuo negozio con il pilota automatico.",
        "ru": "Современный автономный механизм электронной коммерции для амбициозных независимых брендов и создателей цифровых технологий. Сохраняйте 100% своей прибыли с 0% комиссий платформы, 20 производственными темами и 12 агентами искусственного интеллекта, управляющими вашим магазином на автопилоте.",
        "ko": "야심찬 독립 브랜드와 디지털 창작자를 위한 현대 자율 전자상거래 엔진입니다. 0% 플랫폼 수수료, 20가지 제작 테마, 자동 조종 장치로 매장을 운영하는 12명의 AI 에이전트를 통해 수익 100%를 유지하세요."
    },
    "14-day free trial": {
        "hi": "14 दिन का निःशुल्क परीक्षण",
        "bn": "14 দিনের বিনামূল্যে ট্রায়াল",
        "te": "14-రోజుల ఉచిత ట్రయల్",
        "ta": "14 நாள் இலவச சோதனை",
        "mr": "14-दिवस विनामूल्य चाचणी",
        "gu": "14-દિવસ મફત અજમાયશ",
        "kn": "14 ದಿನಗಳ ಉಚಿತ ಪ್ರಯೋಗ",
        "ml": "14 ദിവസത്തെ സൗജന്യ ട്രയൽ",
        "pa": "14-ਦਿਨ ਦੀ ਮੁਫ਼ਤ ਅਜ਼ਮਾਇਸ਼",
        "ur": "14 دن کی مفت آزمائش",
        "es": "Prueba gratuita de 14 días",
        "fr": "Essai gratuit de 14 jours",
        "de": "14-tägige kostenlose Testversion",
        "ar": "نسخة تجريبية مجانية لمدة 14 يومًا",
        "ja": "14日間の無料トライアル",
        "zh-CN": "14 天免费试用",
        "pt": "Teste gratuito de 14 dias",
        "it": "Prova gratuita di 14 giorni",
        "ru": "14-дневная бесплатная пробная версия",
        "ko": "14일 무료 평가판"
    },
    "No credit card required": {
        "hi": "किसी क्रेडिट कार्ड की आवश्यकता नहीं",
        "bn": "কোনো ক্রেডিট কার্ডের প্রয়োজন নেই",
        "te": "క్రెడిట్ కార్డ్ అవసరం లేదు",
        "ta": "கடன் அட்டை தேவையில்லை",
        "mr": "क्रेडिट कार्ड आवश्यक नाही",
        "gu": "ક્રેડિટ કાર્ડની જરૂર નથી",
        "kn": "ಯಾವುದೇ ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ ಅಗತ್ಯವಿಲ್ಲ",
        "ml": "ക്രെഡിറ്റ് കാർഡ് ആവശ്യമില്ല",
        "pa": "ਕੋਈ ਕ੍ਰੈਡਿਟ ਕਾਰਡ ਦੀ ਲੋੜ ਨਹੀਂ",
        "ur": "کریڈٹ کارڈ کی ضرورت نہیں ہے۔",
        "es": "No se requiere tarjeta de crédito",
        "fr": "Aucune carte de crédit requise",
        "de": "Keine Kreditkarte erforderlich",
        "ar": "لا حاجة لبطاقة الائتمان",
        "ja": "クレジットカードは必要ありません",
        "zh-CN": "无需信用卡",
        "pt": "Não é necessário cartão de crédito",
        "it": "Nessuna carta di credito richiesta",
        "ru": "Кредитная карта не требуется",
        "ko": "신용 카드가 필요하지 않습니다"
    },
    "0% Extra platform tax": {
        "hi": "0% अतिरिक्त प्लेटफ़ॉर्म टैक्स",
        "bn": "0% অতিরিক্ত প্ল্যাটফর্ম ট্যাক্স",
        "te": "0% అదనపు ప్లాట్‌ఫారమ్ పన్ను",
        "ta": "0% கூடுதல் மேடை வரி",
        "mr": "0% अतिरिक्त प्लॅटफॉर्म कर",
        "gu": "0% વધારાનો પ્લેટફોર્મ ટેક્સ",
        "kn": "0% ಹೆಚ್ಚುವರಿ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ತೆರಿಗೆ",
        "ml": "0% അധിക പ്ലാറ്റ്ഫോം നികുതി",
        "pa": "0% ਵਾਧੂ ਪਲੇਟਫਾਰਮ ਟੈਕਸ",
        "ur": "0% اضافی پلیٹ فارم ٹیکس",
        "es": "0% Impuesto de plataforma adicional",
        "fr": "0% Taxe de plateforme supplémentaire",
        "de": "0 % zusätzliche Plattformsteuer",
        "ar": "0% ضريبة إضافية على المنصة",
        "ja": "0% 追加のプラットフォーム税",
        "zh-CN": "0% 额外平台税",
        "pt": "0% de imposto extra sobre plataforma",
        "it": "0% Tassa extra sulla piattaforma",
        "ru": "0% Дополнительный налог на платформу",
        "ko": "0% 추가 플랫폼 세금"
    },
    "Enter your brand name or email...": {
        "hi": "अपना ब्रांड नाम या ईमेल दर्ज करें...",
        "bn": "আপনার ব্র্যান্ড নাম বা ইমেল লিখুন...",
        "te": "మీ బ్రాండ్ పేరు లేదా ఇమెయిల్‌ని నమోదు చేయండి...",
        "ta": "உங்கள் பிராண்ட் பெயர் அல்லது மின்னஞ்சலை உள்ளிடவும்...",
        "mr": "तुमचे ब्रँड नाव किंवा ईमेल एंटर करा...",
        "gu": "તમારું બ્રાન્ડ નામ અથવા ઇમેઇલ દાખલ કરો...",
        "kn": "ನಿಮ್ಮ ಬ್ರ್ಯಾಂಡ್ ಹೆಸರು ಅಥವಾ ಇಮೇಲ್ ನಮೂದಿಸಿ...",
        "ml": "നിങ്ങളുടെ ബ്രാൻഡ് നാമമോ ഇമെയിലോ നൽകുക...",
        "pa": "ਆਪਣਾ ਬ੍ਰਾਂਡ ਨਾਮ ਜਾਂ ਈਮੇਲ ਦਾਖਲ ਕਰੋ...",
        "ur": "اپنا برانڈ نام یا ای میل درج کریں...",
        "es": "Ingrese su marca o correo electrónico...",
        "fr": "Entrez votre nom de marque ou votre e-mail...",
        "de": "Geben Sie Ihren Markennamen oder Ihre E-Mail-Adresse ein...",
        "ar": "أدخل اسم علامتك التجارية أو بريدك الإلكتروني...",
        "ja": "ブランド名またはメールアドレスを入力してください...",
        "zh-CN": "输入您的品牌名称或电子邮件...",
        "pt": "Digite sua marca ou e-mail...",
        "it": "Inserisci il nome del tuo marchio o la tua email...",
        "ru": "Введите название вашего бренда или адрес электронной почты...",
        "ko": "브랜드 이름이나 이메일을 입력하세요..."
    },
    "World-Class Themes. Zero Design Fees. Zero Code.": {
        "hi": "विश्वस्तरीय थीम्स। शून्य डिज़ाइन शुल्क। शून्य कोड।",
        "bn": "বিশ্বমানের থিম। শূন্য ডিজাইন ফি। শূন্য কোড।",
        "te": "ప్రపంచ స్థాయి థీమ్‌లు. సున్నా డిజైన్ ఫీజులు. సున్నా కోడ్.",
        "ta": "உலகத் தரம் வாய்ந்த தீம்கள். பூஜ்ஜிய வடிவமைப்பு கட்டணம். பூஜ்ஜிய குறியீடு.",
        "mr": "जागतिक दर्जाच्या थीम. शून्य डिझाइन फी. शून्य कोड.",
        "gu": "વિશ્વ કક્ષાની થીમ્સ. શૂન્ય ડિઝાઇન ફી. શૂન્ય કોડ.",
        "kn": "ವಿಶ್ವ ದರ್ಜೆಯ ಥೀಮ್‌ಗಳು. ಶೂನ್ಯ ವಿನ್ಯಾಸ ಶುಲ್ಕಗಳು. ಶೂನ್ಯ ಕೋಡ್.",
        "ml": "ലോകോത്തര തീമുകൾ. സീറോ ഡിസൈൻ ഫീസ്. സീറോ കോഡ്.",
        "pa": "ਵਿਸ਼ਵ-ਪੱਧਰੀ ਥੀਮ। ਜ਼ੀਰੋ ਡਿਜ਼ਾਈਨ ਫੀਸ। ਜ਼ੀਰੋ ਕੋਡ।",
        "ur": "عالمی معیار کے تھیمز۔ بغیر ڈیزائن فیس۔ بغیر کوڈ۔",
        "es": "Temas de Clase Mundial. Cero Costos de Diseño. Cero Código.",
        "fr": "Thèmes de Classe Mondiale. Zéro Frais de Design. Zéro Code.",
        "de": "Weltklasse-Themes. Keine Designgebühren. Kein Code.",
        "ar": "قوالب عالمية المستوى. بدون رسوم تصميم. بدون كود.",
        "ja": "世界最高峰のデザインテーマ。デザイン費0円。コード不要。",
        "zh-CN": "世界级的主题。零设计费。零代码。",
        "pt": "Temas de Nível Mundial. Zero Taxas de Design. Zero Código.",
        "it": "Temi di Livello Mondiale. Zero Spese di Design. Zero Codice.",
        "ru": "Темы мирового уровня. Ноль затрат на дизайн. Без кода.",
        "ko": "세계적 수준의 테마. 디자인 비용 0원. 노코드."
    },
    "Engineered for Independence.": {
        "hi": "स्वावलंबन और स्वतंत्रता के लिए निर्मित।",
        "bn": "সম্পূর্ণ স্বাধীনতার জন্য নির্মিত।",
        "te": "పూర్తి స్వతంత్రత కోసం రూపొందించబడింది.",
        "ta": "முழு சுதந்திரத்திற்காக வடிவமைக்கப்பட்டது.",
        "mr": "संपूर्ण स्वातंत्र्यासाठी तयार केलेले.",
        "gu": "સંપૂર્ણ સ્વતંત્રતા માટે તૈયાર.",
        "kn": "ಸ್ವಾತಂತ್ರ್ಯಕ್ಕಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಲಾಗಿದೆ.",
        "ml": "സ്വാതന്ത്ര്യത്തിനായി എഞ്ചിനീയറിംഗ്.",
        "pa": "ਸੁਤੰਤਰਤਾ ਲਈ ਇੰਜੀਨੀਅਰਿੰਗ.",
        "ur": "مکمل خودمختاری کے لیے تیار۔",
        "es": "Diseñado para la Total Independencia.",
        "fr": "Conçu pour une Indépendance Totale.",
        "de": "Für Vollständige Unabhängigkeit Entwickelt.",
        "ar": "مصمم من أجل السيادة والاستقلالية التامة.",
        "ja": "完全な事業独立のために設計。",
        "zh-CN": "专为独立而设计。",
        "pt": "Projetado para Total Independência.",
        "it": "Progettato per la Massima Indipendenza.",
        "ru": "Создано для полной независимости бизнеса.",
        "ko": "완벽한 사업 독립을 위한 설계."
    },
    "Exclusive Capabilities Built to Outperform.": {
        "hi": "बेहतर प्रदर्शन करने के लिए निर्मित विशिष्ट क्षमताएँ।",
        "bn": "আউটপারফর্ম করার জন্য নির্মিত একচেটিয়া ক্ষমতা।",
        "te": "అత్యుత్తమ సామర్థ్యాలను అధిగమించడానికి నిర్మించబడింది.",
        "ta": "சிறப்பாக செயல்படும் வகையில் கட்டமைக்கப்பட்ட பிரத்தியேக திறன்கள்.",
        "mr": "आउटपरफॉर्म करण्यासाठी तयार केलेल्या अनन्य क्षमता.",
        "gu": "આઉટપરફોર્મ કરવા માટે બનાવવામાં આવેલી વિશિષ્ટ ક્ષમતાઓ.",
        "kn": "ವಿಶೇಷ ಸಾಮರ್ಥ್ಯಗಳನ್ನು ಮೀರಿಸುವಂತೆ ನಿರ್ಮಿಸಲಾಗಿದೆ.",
        "ml": "മികച്ച പ്രകടനത്തിനായി നിർമ്മിച്ച പ്രത്യേക കഴിവുകൾ.",
        "pa": "ਬਿਹਤਰ ਪ੍ਰਦਰਸ਼ਨ ਕਰਨ ਲਈ ਬਣਾਈਆਂ ਗਈਆਂ ਵਿਸ਼ੇਸ਼ ਸਮਰੱਥਾਵਾਂ।",
        "ur": "آؤٹ پرفارم کرنے کے لیے بنائی گئی خصوصی صلاحیتیں۔",
        "es": "Capacidades exclusivas diseñadas para superar al cliente.",
        "fr": "Capacités exclusives conçues pour surpasser.",
        "de": "Exklusive Funktionen, die auf Höchstleistung ausgelegt sind.",
        "ar": "قدرات حصرية مصممة للتفوق في الأداء.",
        "ja": "優れたパフォーマンスを実現するために構築された独自の機能。",
        "zh-CN": "专为超越市场而打造的独特功能。",
        "pt": "Recursos exclusivos criados para superar o desempenho.",
        "it": "Funzionalità esclusive costruite per offrire prestazioni superiori.",
        "ru": "Эксклюзивные возможности, созданные для превосходства.",
        "ko": "탁월한 성능을 발휘하도록 구축된 독점적인 기능."
    },
    "Sub-400ms Edge Checkout": {
        "hi": "सब-400एमएस एज चेकआउट",
        "bn": "সাব-400ms এজ চেকআউট",
        "te": "సబ్-400ms ఎడ్జ్ చెక్అవుట్",
        "ta": "சப்-400எம்எஸ் எட்ஜ் செக்அவுட்",
        "mr": "उप-400ms एज चेकआउट",
        "gu": "સબ-400ms એજ ચેકઆઉટ",
        "kn": "ಉಪ-400ms ಎಡ್ಜ್ ಚೆಕ್ಔಟ್",
        "ml": "സബ്-400ms എഡ്ജ് ചെക്ക്ഔട്ട്",
        "pa": "ਉਪ-400ms ਕਿਨਾਰਾ ਚੈੱਕਆਉਟ",
        "ur": "ذیلی 400ms Edge چیک آؤٹ",
        "es": "Pago perimetral por debajo de 400 ms",
        "fr": "Vérification Edge inférieure à 400 ms",
        "de": "Edge-Checkout unter 400 ms",
        "ar": "الخروج من حافة Sub-400ms",
        "ja": "400ms未満のエッジチェックアウト",
        "zh-CN": "低于 400 毫秒的边缘检查",
        "pt": "Verificação de borda abaixo de 400 ms",
        "it": "Checkout Edge inferiore a 400 ms",
        "ru": "Пограничная проверка менее 400 мс",
        "ko": "400ms 미만 엣지 체크아웃"
    },
    "12 Autonomous AI Swarm Agents": {
        "hi": "12 स्वायत्त एआई झुंड एजेंट",
        "bn": "12 স্বায়ত্তশাসিত এআই সোয়ার্ম এজেন্ট",
        "te": "12 అటానమస్ AI స్వార్మ్ ఏజెంట్లు",
        "ta": "12 தன்னாட்சி AI ஸ்வர்ம் முகவர்கள்",
        "mr": "12 स्वायत्त एआय स्वार्म एजंट",
        "gu": "12 સ્વાયત્ત AI સ્વોર્મ એજન્ટ્સ",
        "kn": "12 ಸ್ವಾಯತ್ತ AI ಸಮೂಹ ಏಜೆಂಟ್",
        "ml": "12 സ്വയംഭരണ AI സ്വാം ഏജൻ്റുകൾ",
        "pa": "12 ਆਟੋਨੋਮਸ ਏਆਈ ਸਵੈਰਮ ਏਜੰਟ",
        "ur": "12 خود مختار AI سوارم ایجنٹس",
        "es": "12 agentes autónomos de enjambre de IA",
        "fr": "12 agents d’essaim d’IA autonomes",
        "de": "12 autonome KI-Schwarmagenten",
        "ar": "12 من عملاء سرب الذكاء الاصطناعي المستقلين",
        "ja": "12 個の自律型 AI Swarm エージェント",
        "zh-CN": "12 个自主 AI 群体代理",
        "pt": "12 agentes autônomos de enxame de IA",
        "it": "12 agenti sciami IA autonomi",
        "ru": "12 автономных агентов роя искусственного интеллекта",
        "ko": "12개의 자율 AI 군집 에이전트"
    },
    "20 Production-Grade Themes": {
        "hi": "20 प्रोडक्शन-ग्रेड थीम्स",
        "bn": "20 প্রোডাকশন-গ্রেড থিম",
        "te": "20 ఉత్పత్తి-గ్రేడ్ థీమ్‌లు",
        "ta": "20 தயாரிப்பு-தர தீம்கள்",
        "mr": "20 उत्पादन-ग्रेड थीम",
        "gu": "20 ઉત્પાદન-ગ્રેડ થીમ્સ",
        "kn": "20 ಪ್ರೊಡಕ್ಷನ್-ಗ್ರೇಡ್ ಥೀಮ್‌ಗಳು",
        "ml": "20 പ്രൊഡക്ഷൻ-ഗ്രേഡ് തീമുകൾ",
        "pa": "20 ਉਤਪਾਦਨ-ਗਰੇਡ ਥੀਮ",
        "ur": "20 پروڈکشن گریڈ تھیمز",
        "es": "20 temas de nivel de producción",
        "fr": "20 thèmes de qualité production",
        "de": "20 produktionstaugliche Themen",
        "ar": "20 موضوعًا على مستوى الإنتاج",
        "ja": "20 個の本番グレードのテーマ",
        "zh-CN": "20 个生产级主题",
        "pt": "20 temas de nível de produção",
        "it": "20 temi di livello produttivo",
        "ru": "20 тем производственного уровня",
        "ko": "20가지 프로덕션 등급 테마"
    },
    "Omnichannel Inventory Ledger": {
        "hi": "ओमनीचैनल इन्वेंटरी लेजर",
        "bn": "Omnichannel ইনভেন্টরি লেজার",
        "te": "ఓమ్నిచానెల్ ఇన్వెంటరీ లెడ్జర్",
        "ta": "Omnichannel இன்வெண்டரி லெட்ஜர்",
        "mr": "Omnichannel इन्व्हेंटरी लेजर",
        "gu": "Omnichannel ઈન્વેન્ટરી લેજર",
        "kn": "ಓಮ್ನಿಚಾನಲ್ ಇನ್ವೆಂಟರಿ ಲೆಡ್ಜರ್",
        "ml": "ഓമ്‌നിചാനൽ ഇൻവെൻ്ററി ലെഡ്ജർ",
        "pa": "ਓਮਨੀਚੈਨਲ ਇਨਵੈਂਟਰੀ ਲੇਜ਼ਰ",
        "ur": "اومنی چینل انوینٹری لیجر",
        "es": "Libro mayor de inventario omnicanal",
        "fr": "Grand livre d’inventaire omnicanal",
        "de": "Omnichannel-Bestandsbuch",
        "ar": "دفتر أستاذ المخزون متعدد القنوات",
        "ja": "オムニチャネル在庫台帳",
        "zh-CN": "全渠道库存分类账",
        "pt": "Livro razão de estoque omnicanal",
        "it": "Registro dell'inventario omnicanale",
        "ru": "Омниканальная книга инвентаризации",
        "ko": "옴니채널 재고 원장"
    },
    "Smart Courier Auto-Allocation": {
        "hi": "स्मार्ट कूरियर ऑटो-आवंटन",
        "bn": "স্মার্ট কুরিয়ার অটো বরাদ্দ",
        "te": "స్మార్ట్ కొరియర్ ఆటో-కేటాయింపు",
        "ta": "ஸ்மார்ட் கூரியர் ஆட்டோ-ஒதுக்கீடு",
        "mr": "स्मार्ट कुरियर ऑटो-अलोकेशन",
        "gu": "સ્માર્ટ કુરિયર ઓટો-એલોકેશન",
        "kn": "ಸ್ಮಾರ್ಟ್ ಕೊರಿಯರ್ ಸ್ವಯಂ-ಹಂಚಿಕೆ",
        "ml": "സ്മാർട്ട് കൊറിയർ ഓട്ടോ-അലോക്കേഷൻ",
        "pa": "ਸਮਾਰਟ ਕੋਰੀਅਰ ਆਟੋ-ਅਲੋਕੇਸ਼ਨ",
        "ur": "اسمارٹ کورئیر آٹو ایلوکیشن",
        "es": "Asignación automática de mensajería inteligente",
        "fr": "Attribution automatique des services de messagerie intelligents",
        "de": "Intelligente automatische Zuweisung von Kurierdiensten",
        "ar": "التخصيص التلقائي للبريد السريع",
        "ja": "スマート宅配便の自動割り当て",
        "zh-CN": "智能快递自动分配",
        "pt": "Alocação automática de correio inteligente",
        "it": "Assegnazione automatica del corriere intelligente",
        "ru": "Умное автоматическое распределение курьеров",
        "ko": "스마트 택배 자동배분"
    },
    "0% Sovereign Commission": {
        "hi": "0% संप्रभु आयोग",
        "bn": "0% সার্বভৌম কমিশন",
        "te": "0% సార్వభౌమ కమిషన్",
        "ta": "0% இறையாண்மை ஆணையம்",
        "mr": "0% सार्वभौम आयोग",
        "gu": "0% સાર્વભૌમ કમિશન",
        "kn": "0% ಸಾರ್ವಭೌಮ ಆಯೋಗ",
        "ml": "0% പരമാധികാര കമ്മീഷൻ",
        "pa": "0% ਪ੍ਰਭੂਸੱਤਾ ਕਮਿਸ਼ਨ",
        "ur": "0% خودمختار کمیشن",
        "es": "0% Comisión Soberana",
        "fr": "0 % de commission souveraine",
        "de": "0 % Souveräne Kommission",
        "ar": "0% لجنة سيادية",
        "ja": "0% ソブリン委員会",
        "zh-CN": "0% 主权委员会",
        "pt": "0% Comissão Soberana",
        "it": "0% Commissione Sovrana",
        "ru": "0% суверенная комиссия",
        "ko": "0% 주권위원회"
    },
    "Verified": {
        "hi": "सत्यापित",
        "bn": "যাচাই করা হয়েছে",
        "te": "ధృవీకరించబడింది",
        "ta": "சரிபார்க்கப்பட்டது",
        "mr": "सत्यापित",
        "gu": "ચકાસાયેલ",
        "kn": "ಪರಿಶೀಲಿಸಲಾಗಿದೆ",
        "ml": "പരിശോധിച്ചുറപ്പിച്ചു",
        "pa": "ਪ੍ਰਮਾਣਿਤ",
        "ur": "تصدیق شدہ",
        "es": "Verificado",
        "fr": "Vérifié",
        "de": "Verifiziert",
        "ar": "تم التحقق منه",
        "ja": "確認済み",
        "zh-CN": "已验证",
        "pt": "Verificado",
        "it": "Verificato",
        "ru": "Проверено",
        "ko": "확인됨"
    },
    "6 Active": {
        "hi": "6 सक्रिय",
        "bn": "6 সক্রিয়",
        "te": "6 యాక్టివ్",
        "ta": "6 செயலில்",
        "mr": "6 सक्रिय",
        "gu": "6 સક્રિય",
        "kn": "6 ಸಕ್ರಿಯ",
        "ml": "6 സജീവം",
        "pa": "6 ਕਿਰਿਆਸ਼ੀਲ",
        "ur": "6 فعال",
        "es": "6 activo",
        "fr": "6 Actif",
        "de": "6 Aktiv",
        "ar": "6 نشط",
        "ja": "6 アクティブ",
        "zh-CN": "6 活跃",
        "pt": "6 Ativo",
        "it": "6 Attivo",
        "ru": "6 активных",
        "ko": "6 활성"
    },
    "All Systems Operational (99.99% Uptime)": {
        "hi": "सभी सिस्टम चालू (99.99% अपटाइम)",
        "bn": "সমস্ত সিস্টেম অপারেশনাল (99.99% আপটাইম)",
        "te": "అన్ని సిస్టమ్స్ ఆపరేషనల్ (99.99% అప్‌టైమ్)",
        "ta": "அனைத்து அமைப்புகளும் செயல்படும் (99.99% இயக்க நேரம்)",
        "mr": "सर्व प्रणाली कार्यरत (99.99% अपटाइम)",
        "gu": "બધી સિસ્ટમ્સ ઓપરેશનલ (99.99% અપટાઇમ)",
        "kn": "ಎಲ್ಲಾ ಸಿಸ್ಟಮ್ಸ್ ಆಪರೇಷನಲ್ (99.99% ಅಪ್ಟೈಮ್)",
        "ml": "എല്ലാ സിസ്റ്റങ്ങളും പ്രവർത്തനക്ഷമമാണ് (99.99% പ്രവർത്തനസമയം)",
        "pa": "ਸਾਰੇ ਸਿਸਟਮ ਸੰਚਾਲਨ (99.99% ਅਪਟਾਈਮ)",
        "ur": "تمام سسٹمز آپریشنل (99.99% اپ ٹائم)",
        "es": "Todos los sistemas operativos (99,99 % de tiempo de actividad)",
        "fr": "Tous les systèmes opérationnels (disponibilité de 99,99 %)",
        "de": "Alle Systeme betriebsbereit (99,99 % Betriebszeit)",
        "ar": "جميع الأنظمة جاهزة للتشغيل (99.99% من وقت التشغيل)",
        "ja": "すべてのシステムが稼働中 (稼働率 99.99%)",
        "zh-CN": "所有系统均可运行（正常运行时间为 99.99%）",
        "pt": "Todos os sistemas operacionais (99,99% de tempo de atividade)",
        "it": "Tutti i sistemi operativi (tempo di attività del 99,99%)",
        "ru": "Все системы в рабочем состоянии (время безотказной работы 99,99%)",
        "ko": "모든 시스템 작동 가능(99.99% 가동 시간)"
    },
    "All Storefronts Live On Edge CDN": {
        "hi": "सभी स्टोरफ्रंट एज सीडीएन पर रहते हैं",
        "bn": "সমস্ত স্টোরফ্রন্ট লাইভ অন এজ সিডিএন",
        "te": "అన్ని స్టోర్ ఫ్రంట్‌లు ఎడ్జ్ CDNలో ప్రత్యక్ష ప్రసారం",
        "ta": "அனைத்து கடை முகப்புகளும் லைவ் ஆன் எட்ஜ் CDN",
        "mr": "सर्व स्टोअरफ्रंट्स थेट ऑन एज सीडीएन",
        "gu": "બધા સ્ટોરફ્રન્ટ્સ એજ સીડીએન પર લાઇવ",
        "kn": "ಎಲ್ಲಾ ಅಂಗಡಿ ಮುಂಗಟ್ಟುಗಳು ಲೈವ್ ಆನ್ ಎಡ್ಜ್ CDN",
        "ml": "എല്ലാ സ്റ്റോർ ഫ്രണ്ടുകളും ലൈവ് ഓൺ എഡ്ജ് CDN",
        "pa": "ਸਾਰੇ ਸਟੋਰਫਰੰਟ ਲਾਈਵ ਆਨ ਐਜ CDN",
        "ur": "تمام اسٹور فرنٹ لائیو آن ایج CDN",
        "es": "Todos los escaparates están disponibles en Edge CDN",
        "fr": "Toutes les vitrines en direct sur Edge CDN",
        "de": "Alle Storefronts leben auf Edge CDN",
        "ar": "جميع واجهات المتاجر تعيش على Edge CDN",
        "ja": "すべてのストアフロントは Edge CDN 上で稼働します",
        "zh-CN": "所有店面均位于 Edge CDN 上",
        "pt": "Todas as vitrines Live On Edge CDN",
        "it": "Tutte le vetrine vivono su Edge CDN",
        "ru": "Все витрины Live On Edge CDN",
        "ko": "모든 매장은 Edge CDN에 게시됩니다."
    },
    "0% Platform Commission": {
        "hi": "0% प्लेटफ़ॉर्म कमीशन",
        "bn": "0% প্ল্যাটফর্ম কমিশন",
        "te": "0% ప్లాట్‌ఫారమ్ కమీషన్",
        "ta": "0% பிளாட்ஃபார்ம் கமிஷன்",
        "mr": "0% प्लॅटफॉर्म कमिशन",
        "gu": "0% પ્લેટફોર્મ કમિશન",
        "kn": "0% ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಆಯೋಗ",
        "ml": "0% പ്ലാറ്റ്ഫോം കമ്മീഷൻ",
        "pa": "0% ਪਲੇਟਫਾਰਮ ਕਮਿਸ਼ਨ",
        "ur": "0% پلیٹ فارم کمیشن",
        "es": "0% de comisión de plataforma",
        "fr": "0 % de commission sur la plateforme",
        "de": "0 % Plattformprovision",
        "ar": "0% عمولة المنصة",
        "ja": "0% プラットフォーム手数料",
        "zh-CN": "0% 平台佣金",
        "pt": "0% de comissão da plataforma",
        "it": "Commissione della piattaforma 0%.",
        "ru": "0% Комиссия платформы",
        "ko": "0% 플랫폼 커미션"
    },
    "Sub-400ms Bharat UPI Checkout": {
        "hi": "सब-400एमएस भारत यूपीआई चेकआउट",
        "bn": "সাব-400ms ভারত UPI চেকআউট",
        "te": "సబ్-400ms భారత్ UPI చెక్అవుట్",
        "ta": "துணை-400ms பாரத் UPI செக்அவுட்",
        "mr": "उप-400ms भारत UPI चेकआउट",
        "gu": "સબ-400ms ભારત UPI ચેકઆઉટ",
        "kn": "ಸಬ್-400ms ಭಾರತ್ UPI ಚೆಕ್‌ಔಟ್",
        "ml": "സബ്-400ms ഭാരത് UPI ചെക്ക്ഔട്ട്",
        "pa": "ਉਪ-400ms ਭਾਰਤ UPI ਚੈੱਕਆਉਟ",
        "ur": "ذیلی 400ms بھارت UPI چیک آؤٹ",
        "es": "Pago de UPI de Bharat por debajo de 400 ms",
        "fr": "Paiement UPI Bharat inférieur à 400 ms",
        "de": "Sub-400 ms Bharat UPI Checkout",
        "ar": "Sub-400ms Bharat UPI Checkout",
        "ja": "400ms 未満の Bharat UPI チェックアウト",
        "zh-CN": "不到 400 毫秒 Bharat UPI 结账",
        "pt": "Verificação Bharat UPI abaixo de 400 ms",
        "it": "Pagamento UPI Bharat inferiore a 400 ms",
        "ru": "Оформление заказа UPI в Бхарате менее 400 мс",
        "ko": "400ms 미만 Bharat UPI 체크아웃"
    }
};

  const DEFAULT_LANG = 'en';
  const originalTextMap = new WeakMap();

  function getActiveLanguage() {
    // 1. Check persistent localStorage across pages
    const saved = localStorage.getItem('sellerhub_selected_lang');
    if (saved && SUPPORTED_LANGUAGES[saved]) return saved;

    // 2. Check sellerhub_selected_lang cookie
    const cookieMatch = document.cookie.match(new RegExp('(^|;\\s*)sellerhub_selected_lang=([^;]+)'));
    if (cookieMatch && SUPPORTED_LANGUAGES[cookieMatch[2]]) return cookieMatch[2];

    // 3. Check googtrans cookie
    const match = document.cookie.match(new RegExp('(^|;\\s*)googtrans=([^;]+)'));
    if (match) {
      const code = match[2].split('/').pop();
      if (SUPPORTED_LANGUAGES[code]) return code;
    }
    return DEFAULT_LANG;
  }

  let currentLang = getActiveLanguage();

  /**
   * Protect ligature-based icons, code, SVGs from being translated into raw text
   */
  function protectIconsAndCodes(root) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    const selector = '.material-symbols-outlined, .material-icons, [data-icon], svg, code, pre, .notranslate';
    const mark = (el) => {
      if (!el || el.nodeType !== 1) return;
      if (!el.hasAttribute('translate')) el.setAttribute('translate', 'no');
      if (!el.classList.contains('notranslate')) el.classList.add('notranslate');
      if (!el.classList.contains('skiptranslate')) el.classList.add('skiptranslate');

      // If Google Translate injected font tags inside the icon, strip font wrapper to preserve ligature
      if (el.classList.contains('material-symbols-outlined') || el.classList.contains('material-icons')) {
        const fontChild = el.querySelector('font');
        if (fontChild) {
          el.textContent = fontChild.textContent.trim();
        }
      }
    };
    if (root && root.nodeType === 1 && root.matches && root.matches(selector)) {
      mark(root);
    }
    scope.querySelectorAll(selector).forEach(mark);
  }

  // In-Memory Bundle Cache
  const BUNDLE_CACHE = {};

  /**
   * Load Language Bundle: checks in-memory, localStorage, then /static/translations/{lang}.json
   */
  async function loadLanguageBundle(langCode) {
    if (!langCode || langCode === 'en') return {};
    if (BUNDLE_CACHE[langCode] && Object.keys(BUNDLE_CACHE[langCode]).length > 0) {
      return BUNDLE_CACHE[langCode];
    }

    // Try localStorage
    try {
      const stored = localStorage.getItem('sellerhub_bundle_' + langCode);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && Object.keys(parsed).length > 0) {
          BUNDLE_CACHE[langCode] = parsed;
          return parsed;
        }
      }
    } catch (e) {}

    // Fetch from static JSON bundle
    try {
      const res = await fetch('/static/translations/' + langCode + '.json');
      if (res.ok) {
        const data = await res.json();
        BUNDLE_CACHE[langCode] = data;
        try {
          localStorage.setItem('sellerhub_bundle_' + langCode, JSON.stringify(data));
        } catch (e) {}
        return data;
      }
    } catch (e) {}

    return {};
  }

  /**
   * Translate a single text node (FULL STRING ONLY - ZERO SUBPHRASE MANGLING)
   */
  function translateTextNode(node, targetLang, bundle) {
    if (!node || node.nodeType !== Node.TEXT_NODE) return;
    if (!originalTextMap.has(node)) {
      originalTextMap.set(node, node.nodeValue);
    }
    const orig = originalTextMap.get(node);

    if (targetLang === 'en') {
      if (node.nodeValue !== orig) node.nodeValue = orig;
      return;
    }

    const trimmed = orig.trim();
    if (!trimmed || trimmed.length <= 1 || /^\d+[\d\s.,$₹£€%+-]*$/.test(trimmed)) return;

    const normalized = trimmed.replace(/\s+/g, ' ');

    // Match priority: CLIENT_DICTIONARY (curated exact match) -> bundle[normalized] -> bundle[trimmed]
    let match = (CLIENT_DICTIONARY[normalized] && CLIENT_DICTIONARY[normalized][targetLang]) ||
                (CLIENT_DICTIONARY[trimmed] && CLIENT_DICTIONARY[trimmed][targetLang]) ||
                (bundle && (bundle[normalized] || bundle[trimmed]));

    // Sentence-level matching for multi-sentence blocks (never partial-word mangling!)
    if (!match && trimmed.includes('.')) {
      const sentences = trimmed.split(/(?<=\.)\s+/);
      if (sentences.length > 1) {
        let allFound = true;
        const translatedSentences = sentences.map(s => {
          const sn = s.trim().replace(/\s+/g, ' ');
          const sm = (CLIENT_DICTIONARY[sn] && CLIENT_DICTIONARY[sn][targetLang]) ||
                     (bundle && (bundle[sn] || bundle[s.trim()]));
          if (sm) return sm;
          allFound = false;
          return s;
        });
        if (allFound) {
          match = translatedSentences.join(' ');
        }
      }
    }

    if (match) {
      node.nodeValue = orig.replace(trimmed, match);
    } else {
      node.nodeValue = orig;
    }
  }

  /**
   * Translate subtree of elements (including newly inserted modals, cards, windows)
   */
  function translateSubtree(root, targetLang, bundle) {
    if (!root || !document.body) return;

    protectIconsAndCodes();

    // 1. Text Nodes Walker
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName.toUpperCase();
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE' || tag === 'NOSCRIPT' ||
            parent.classList.contains('notranslate') ||
            parent.getAttribute('translate') === 'no' ||
            parent.closest('.notranslate') ||
            parent.classList.contains('material-symbols-outlined') ||
            parent.classList.contains('material-icons')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let node;
    while ((node = walker.nextNode())) {
      translateTextNode(node, targetLang, bundle);
    }

    // 2. Input and Textarea Placeholders
    const inputs = root.querySelectorAll ? root.querySelectorAll('input[placeholder], textarea[placeholder]') : [];
    inputs.forEach(el => {
      if (el.classList.contains('notranslate') || el.getAttribute('translate') === 'no') return;
      if (!el.dataset.origPlaceholder) {
        el.dataset.origPlaceholder = el.getAttribute('placeholder');
      }
      const orig = el.dataset.origPlaceholder;
      if (!orig) return;
      if (targetLang === 'en') {
        el.setAttribute('placeholder', orig);
        return;
      }
      const trimmedPh = orig.trim();
      const normPh = trimmedPh.replace(/\s+/g, ' ');
      const match = (CLIENT_DICTIONARY[normPh] && CLIENT_DICTIONARY[normPh][targetLang]) ||
                    (CLIENT_DICTIONARY[trimmedPh] && CLIENT_DICTIONARY[trimmedPh][targetLang]) ||
                    (bundle && (bundle[normPh] || bundle[trimmedPh]));
      if (match) {
        el.setAttribute('placeholder', match);
      } else {
        el.setAttribute('placeholder', orig);
      }
    });
  }

  /**
   * Universal DOM MutationObserver - Real-time auto-translation of dynamically inserted content
   */
  if (typeof MutationObserver !== 'undefined') {
    let protectPending = new Set();
    let protectScheduled = false;
    let translatePending = new Set();
    let debounceTimer = null;

    const flushProtect = () => {
      protectScheduled = false;
      if (!protectPending.size) return;
      const nodes = Array.from(protectPending);
      protectPending.clear();
      for (const n of nodes) {
        if (n && n.isConnected) protectIconsAndCodes(n);
      }
    };

    const domObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== Node.ELEMENT_NODE) continue;
          if (n.id === 'sh-top-progress' || n.id === 'sh-global-page-loader') continue;
          if (n.classList && (n.classList.contains('sh-inline-loader') || n.classList.contains('sh-loader-overlay'))) continue;
          protectPending.add(n);
          if (currentLang && currentLang !== 'en') {
            if (n.id === 'language-modal' || n.classList.contains('lang-modal-item')) continue;
            translatePending.add(n);
          }
        }
      }

      if (protectPending.size && !protectScheduled) {
        protectScheduled = true;
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(flushProtect);
        else setTimeout(flushProtect, 16);
      }

      if (!currentLang || currentLang === 'en' || !translatePending.size) return;

      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(async () => {
        const batch = Array.from(translatePending);
        translatePending.clear();
        const bundle = await loadLanguageBundle(currentLang);
        for (const n of batch) {
          if (n && n.isConnected) translateSubtree(n, currentLang, bundle);
        }
      }, 30);
    });

    if (document.documentElement) {
      domObserver.observe(document.documentElement, { childList: true, subtree: true });
    }
  }

  /**
   * Set Google Translate & platform cookie cleanly across localhost and domains
   */
  function setGoogtransCookie(langCode) {
    const val = '/en/' + langCode;
    document.cookie = 'googtrans=' + val + ';path=/;max-age=31536000;';
    document.cookie = 'sellerhub_selected_lang=' + langCode + ';path=/;max-age=31536000;';
    const domain = window.location.hostname;
    if (domain && domain !== 'localhost' && domain !== '127.0.0.1' && domain.includes('.')) {
      document.cookie = 'googtrans=' + val + ';path=/;domain=.' + domain + ';max-age=31536000;';
      document.cookie = 'sellerhub_selected_lang=' + langCode + ';path=/;domain=.' + domain + ';max-age=31536000;';
    }
  }

  function clearGoogtransCookie() {
    const expired = '=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    document.cookie = 'googtrans' + expired;
    document.cookie = 'sellerhub_selected_lang' + expired;
    const domain = window.location.hostname;
    if (domain && domain !== 'localhost' && domain !== '127.0.0.1' && domain.includes('.')) {
      document.cookie = 'googtrans' + expired + 'domain=.' + domain + ';';
      document.cookie = 'sellerhub_selected_lang' + expired + 'domain=.' + domain + ';';
    }
  }

  function updateUIElements(langCode) {
    const lang = SUPPORTED_LANGUAGES[langCode] || SUPPORTED_LANGUAGES['en'];

    // Header Language Label
    document.querySelectorAll('#header-lang-label, .header-lang-text').forEach(el => {
      el.innerHTML = `<span class="notranslate" translate="no">${lang.flag}</span> <span class="notranslate truncate" translate="no">${lang.native.split(' ')[0]}</span>`;
    });

    // Floating Pill Label
    const floatLabel = document.getElementById('floating-lang-label');
    const floatFlag = document.getElementById('floating-lang-flag');
    if (floatLabel) floatLabel.innerText = lang.native.split(' ')[0];
    if (floatFlag) floatFlag.innerText = lang.flag;

    // Checkmarks in Modal
    document.querySelectorAll('.lang-modal-item').forEach(btn => {
      const isSelected = btn.dataset.lang === langCode;
      btn.classList.toggle('active-lang', isSelected);
      const check = btn.querySelector('.lang-check-icon');
      if (check) check.style.display = isSelected ? 'inline-block' : 'none';
    });
  }

  /**
   * Apply Full Translation across the entire page
   */
  async function applyFullTranslation(targetLang) {
    protectIconsAndCodes();

    if (targetLang === 'en') {
      currentLang = 'en';
      document.documentElement.setAttribute('lang', 'en');
      document.documentElement.setAttribute('dir', 'ltr');
      updateUIElements('en');

      if (document.body) {
        translateSubtree(document.body, 'en', {});
      }
      return;
    }

    currentLang = targetLang;
    const langData = SUPPORTED_LANGUAGES[targetLang] || SUPPORTED_LANGUAGES['en'];
    document.documentElement.setAttribute('lang', targetLang);
    document.documentElement.setAttribute('dir', langData.dir || 'ltr');
    updateUIElements(targetLang);

    // 1. First fast pass from memory/localStorage bundle (0ms instant!)
    const bundle = await loadLanguageBundle(targetLang);
    if (document.body) {
      translateSubtree(document.body, targetLang, bundle);
    }

    // 2. Second silent background pass: automatically fetch & translate any missing phrases via /api/translate
    triggerSilentDomTranslation(targetLang, bundle);
  }

  let silentTranslationAbortId = 0;

  /**
   * Real-Time Background Silent Translation Engine
   * Collects all untranslated visible strings from DOM and queries /api/translate
   */
  async function triggerSilentDomTranslation(targetLang, bundle) {
    if (!targetLang || targetLang === 'en' || !document.body) return;
    const currentAbortId = ++silentTranslationAbortId;

    const untranslatedNodes = [];
    const untranslatedSet = new Set();

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName.toUpperCase();
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE' || tag === 'NOSCRIPT' ||
            parent.classList.contains('notranslate') ||
            parent.getAttribute('translate') === 'no' ||
            parent.closest('.notranslate') ||
            parent.classList.contains('material-symbols-outlined') ||
            parent.classList.contains('material-icons')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let node;
    while ((node = walker.nextNode())) {
      const orig = originalTextMap.get(node) || node.nodeValue;
      const trimmed = orig.trim();
      if (!trimmed || trimmed.length <= 1 || /^[\d\s.,$₹£€%+\-/:#]+$/.test(trimmed)) continue;

      const normalized = trimmed.replace(/\s+/g, ' ');
      const hasMatch = (CLIENT_DICTIONARY[normalized] && CLIENT_DICTIONARY[normalized][targetLang]) ||
                       (CLIENT_DICTIONARY[trimmed] && CLIENT_DICTIONARY[trimmed][targetLang]) ||
                       (bundle && (bundle[normalized] || bundle[trimmed]));

      if (!hasMatch) {
        untranslatedNodes.push({ node, orig, trimmed, normalized });
        untranslatedSet.add(normalized);
      }
    }

    // Input placeholders
    const inputs = document.querySelectorAll('input[placeholder], textarea[placeholder]');
    const untranslatedInputs = [];
    inputs.forEach(el => {
      if (el.classList.contains('notranslate') || el.getAttribute('translate') === 'no') return;
      const orig = el.dataset.origPlaceholder || el.getAttribute('placeholder');
      if (!orig) return;
      const trimmed = orig.trim();
      if (!trimmed) return;
      const normalized = trimmed.replace(/\s+/g, ' ');
      const hasMatch = (CLIENT_DICTIONARY[normalized] && CLIENT_DICTIONARY[normalized][targetLang]) ||
                       (bundle && (bundle[normalized] || bundle[trimmed]));
      if (!hasMatch) {
        untranslatedInputs.push({ el, orig, trimmed, normalized });
        untranslatedSet.add(normalized);
      }
    });

    if (untranslatedSet.size === 0) return;

    const allTexts = Array.from(untranslatedSet);
    const chunkSize = 50;

    for (let i = 0; i < allTexts.length; i += chunkSize) {
      if (currentAbortId !== silentTranslationAbortId || currentLang !== targetLang) break;
      const textsArray = allTexts.slice(i, i + chunkSize);

      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: textsArray, targetLang })
        });

        if (res.ok && currentAbortId === silentTranslationAbortId && currentLang === targetLang) {
          const data = await res.json();
          if (data && data.translations) {
            const trans = data.translations;
            const currentBundle = BUNDLE_CACHE[targetLang] || {};

            Object.entries(trans).forEach(([origKey, transVal]) => {
              if (transVal && transVal !== origKey) {
                currentBundle[origKey] = transVal;
                if (!CLIENT_DICTIONARY[origKey]) CLIENT_DICTIONARY[origKey] = {};
                CLIENT_DICTIONARY[origKey][targetLang] = transVal;
              }
            });
            BUNDLE_CACHE[targetLang] = currentBundle;

            // Silently update text nodes without page refresh
            untranslatedNodes.forEach(({ node, orig, trimmed, normalized }) => {
              if (currentAbortId !== silentTranslationAbortId || currentLang !== targetLang) return;
              const match = trans[normalized] || trans[trimmed];
              if (match && node.parentNode) {
                node.nodeValue = orig.replace(trimmed, match);
              }
            });

            // Silently update placeholder inputs
            untranslatedInputs.forEach(({ el, orig, trimmed, normalized }) => {
              if (currentAbortId !== silentTranslationAbortId || currentLang !== targetLang) return;
              const match = trans[normalized] || trans[trimmed];
              if (match) {
                el.setAttribute('placeholder', match);
              }
            });

            // Silently persist bundle to localStorage
            try {
              localStorage.setItem('sellerhub_bundle_' + targetLang, JSON.stringify(currentBundle));
            } catch (e) {}
          }
        }
      } catch (err) {
        console.warn('[SilentTranslation] Background chunk translation:', err);
      }
    }
  }

  /**
   * Public API: Set Platform Language across the whole web app in real time
   */
  window.setPlatformLanguage = async function (langCode) {
    if (!SUPPORTED_LANGUAGES[langCode]) langCode = 'en';

    protectIconsAndCodes();

    if (langCode === 'en') {
      clearGoogtransCookie();
      localStorage.setItem('sellerhub_selected_lang', 'en');
      await applyFullTranslation('en');
      if (window.sellerShowToast) window.sellerShowToast('Restored English (Default)', 'check_circle');
      return;
    }

    currentLang = langCode;
    localStorage.setItem('sellerhub_selected_lang', langCode);
    setGoogtransCookie(langCode);

    await applyFullTranslation(langCode);

    const langData = SUPPORTED_LANGUAGES[langCode];
    if (window.sellerShowToast) {
      window.sellerShowToast(`Page translated to ${langData.name} (${langData.native})`, 'translate');
    }

    try {
      window.dispatchEvent(new CustomEvent('sellerhub_language_change', { detail: { lang: langCode } }));
    } catch (e) {}
  };

  window.addEventListener('storage', (e) => {
    if (e.key === 'sellerhub_selected_lang' && e.newValue && e.newValue !== currentLang) {
      applyFullTranslation(e.newValue);
    }
  });

  window.getCurrentLanguage = function () { return currentLang; };
  window.getSupportedLanguages = function () { return SUPPORTED_LANGUAGES; };

  // High-Contrast Accessible Language Modal with macOS Spring Transition
  window.openLanguageModal = function () {
    let modal = document.getElementById('language-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'language-modal';
      modal.className = 'macos-modal-backdrop hidden notranslate';
      modal.setAttribute('translate', 'no');
      modal.innerHTML = `
        <div class="macos-window w-full max-w-lg theme-card p-6 sm:p-7 shadow-2xl space-y-5 flex flex-col max-h-[90vh]">
          <div class="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10 shrink-0">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-xl notranslate" translate="no">translate</span>
              </div>
              <div class="min-w-0">
                <h3 class="font-display font-bold text-base sm:text-lg theme-heading truncate">Select Language / भाषा चुनें</h3>
                <p class="text-xs theme-muted truncate">Real-time instant translation across all themes, cards & panels.</p>
              </div>
            </div>
            <button onclick="window.closeLanguageModal()" class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 theme-muted hover:text-indigo-600 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0" title="Close">
              <span class="material-symbols-outlined text-base notranslate" translate="no">close</span>
            </button>
          </div>

          <div class="relative w-full shrink-0">
            <span class="material-symbols-outlined absolute left-3.5 top-2.5 theme-muted text-lg pointer-events-none notranslate" translate="no">search</span>
            <input type="text" id="lang-search-input" oninput="window.filterModalLanguages(this.value)" placeholder="Search language (e.g. Hindi, Spanish, French, বাংলা)..." class="w-full pl-10 pr-4 py-2.5 rounded-xl theme-input text-xs placeholder:text-slate-400 focus:outline-none focus:border-indigo-500">
          </div>

          <div class="flex items-center gap-2 border-b border-black/10 dark:border-white/10 pb-2 text-xs flex-wrap shrink-0">
            <button onclick="window.switchLangCategory('all')" id="lang-tab-all" class="px-3 py-1.5 rounded-lg bg-indigo-600 font-bold text-white transition-all cursor-pointer shadow-sm">All (20)</button>
            <button onclick="window.switchLangCategory('India')" id="lang-tab-india" class="px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 theme-muted hover:text-indigo-600 dark:hover:text-white font-medium transition-all cursor-pointer">🇮🇳 Indian Languages</button>
            <button onclick="window.switchLangCategory('Global')" id="lang-tab-global" class="px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 theme-muted hover:text-indigo-600 dark:hover:text-white font-medium transition-all cursor-pointer">🌐 Global Languages</button>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1 flex-1" id="lang-options-grid"></div>

          <div class="pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-[11px] theme-muted flex-wrap gap-2 shrink-0">
            <span>✓ 100% Free Translation Engine</span>
            <span>⚡ Sub-50ms Real-Time Engine</span>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      renderLanguageOptions('all');
    }

    if (window.openMacOSModal) {
      window.openMacOSModal(modal);
    } else {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    updateUIElements(currentLang);
  };

  window.closeLanguageModal = function () {
    const modal = document.getElementById('language-modal');
    if (!modal) return;
    if (window.closeMacOSModal) {
      window.closeMacOSModal(modal);
    } else {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  function renderLanguageOptions(categoryFilter = 'all', searchFilter = '') {
    const grid = document.getElementById('lang-options-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const query = searchFilter.toLowerCase().trim();

    Object.entries(SUPPORTED_LANGUAGES).forEach(([code, data]) => {
      if (categoryFilter !== 'all' && data.region !== categoryFilter) return;
      if (query) {
        const mName = data.name.toLowerCase().includes(query);
        const mNative = data.native.toLowerCase().includes(query);
        const mCode = code.toLowerCase().includes(query);
        if (!mName && !mNative && !mCode) return;
      }

      const isCurrent = code === currentLang;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lang-modal-item p-2.5 rounded-xl border flex items-center justify-between text-left text-xs transition-all cursor-pointer notranslate ${
        isCurrent
          ? 'bg-indigo-50 dark:bg-indigo-600/25 border-indigo-500 text-indigo-900 dark:text-white shadow-sm font-semibold active-lang'
          : 'bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 border-black/10 dark:border-white/10 theme-heading'
      }`;
      btn.setAttribute('translate', 'no');
      btn.dataset.lang = code;
      btn.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-base shrink-0">${data.flag}</span>
          <div class="truncate min-w-0">
            <strong class="block theme-heading truncate text-xs font-semibold">${data.native}</strong>
            <span class="text-[10px] theme-muted truncate block">${data.name}</span>
          </div>
        </div>
        <span class="material-symbols-outlined text-xs text-indigo-600 dark:text-indigo-400 lang-check-icon shrink-0 notranslate" translate="no" style="display: ${isCurrent ? 'inline-block' : 'none'};">check_circle</span>
      `;
      btn.onclick = () => {
        window.setPlatformLanguage(code);
        window.closeLanguageModal();
      };
      grid.appendChild(btn);
    });
  }

  window.switchLangCategory = function (cat) {
    ['all', 'india', 'global'].forEach(id => {
      const btn = document.getElementById('lang-tab-' + id);
      if (btn) {
        const isTarget = (id === 'all' && cat === 'all') || (id === 'india' && cat === 'India') || (id === 'global' && cat === 'Global');
        btn.className = isTarget
          ? 'px-3 py-1.5 rounded-lg bg-indigo-600 font-bold text-white transition-all cursor-pointer shadow-sm'
          : 'px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 theme-muted hover:text-indigo-600 dark:hover:text-white font-medium transition-all cursor-pointer';
      }
    });
    const searchInput = document.getElementById('lang-search-input');
    renderLanguageOptions(cat, searchInput ? searchInput.value : '');
  };

  window.filterModalLanguages = function (q) {
    const activeIndia = document.getElementById('lang-tab-india')?.classList.contains('bg-indigo-600');
    const activeGlobal = document.getElementById('lang-tab-global')?.classList.contains('bg-indigo-600');
    let cat = 'all';
    if (activeIndia) cat = 'India';
    if (activeGlobal) cat = 'Global';
    renderLanguageOptions(cat, q);
  };

  function ensureFloatingLanguagePill() {
    // Floating translator button removed as per user requirement
    const pill = document.getElementById('sellerhub-floating-lang-pill');
    if (pill) pill.remove();
  }

  // Instant Execution on Page Navigation (Works automatically on all subsequent pages)
  async function onPageReady() {
    protectIconsAndCodes();
    ensureFloatingLanguagePill();

    if (currentLang && currentLang !== 'en') {
      await applyFullTranslation(currentLang);
    } else {
      updateUIElements('en');
    }
  }

  // Run icon protection immediately
  protectIconsAndCodes();
  if (currentLang && currentLang !== 'en') {
    const langData = SUPPORTED_LANGUAGES[currentLang];
    if (document.documentElement) {
      document.documentElement.setAttribute('lang', currentLang);
      document.documentElement.setAttribute('dir', langData?.dir || 'ltr');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onPageReady);
  } else {
    onPageReady();
  }

})();
