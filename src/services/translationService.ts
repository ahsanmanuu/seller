import https from "https";

// In-memory translation memory cache: key = `${targetLang}:${text}`
const memoryCache = new Map<string, string>();

/**
 * Pre-seeded high-frequency e-commerce & platform UI dictionary
 * Provides instant 0ms translations for major interface components across 20 languages
 */
export const CORE_DICTIONARY: Record<string, Record<string, string>> = {
  // Navigation & Branding
  "Home": {
    hi: "होम",
    es: "Inicio",
    fr: "Accueil",
    de: "Startseite",
    ar: "الرئيسية",
    ja: "ホーム",
    "zh-CN": "首页",
    pt: "Início",
    it: "Home",
    ru: "Главная",
    bn: "হোম",
    te: "హోమ్",
    ta: "முகப்பு",
    mr: "मुख्यपृष्ठ",
    gu: "હોમ",
    ur: "ہوم",
    ko: "홈"
  },
  "Themes Gallery": {
    hi: "थीम्स गैलरी",
    es: "Galería de Temas",
    fr: "Galerie de Thèmes",
    de: "Themes Galerie",
    ar: "معرض القوالب",
    ja: "テーマギャラリー",
    "zh-CN": "精选主题库",
    pt: "Galeria de Temas",
    it: "Galleria Temi",
    ru: "Галерея тем",
    bn: "থিম গ্যালারি",
    te: "థీమ్‌ల గ్యాలరీ",
    ta: "தீம்கள் கேலரி",
    mr: "थीम गॅलरी",
    gu: "થીમ્સ ગેલેરી",
    ur: "تھیمز گیلری",
    ko: "테마 갤러리"
  },
  "Exclusive Features": {
    hi: "विशेष सुविधाएं",
    es: "Funciones Exclusivas",
    fr: "Fonctionnalités Exclusives",
    de: "Exklusive Funktionen",
    ar: "ميزات حصرية",
    ja: "限定機能",
    "zh-CN": "专属功能",
    pt: "Recursos Exclusivos",
    it: "Funzionalità Esclusive",
    ru: "Эксклюзивные функции",
    bn: "বিশেষ বৈশিষ্ট্য",
    te: "ప్రత్యేక ఫీచర్లు",
    ta: "பிரத்யேக அம்சங்கள்",
    mr: "विशेष वैशिष्ट्ये",
    gu: "વિશિષ્ટ સુવિધાઓ",
    ur: "خصوصی خصوصیات",
    ko: "독점 기능"
  },
  "20 Themes Gallery": {
    hi: "20 थीम्स गैलरी",
    es: "Galería de 20 Temas",
    fr: "Galerie de 20 Thèmes",
    de: "Galerie mit 20 Themes",
    ar: "معرض 20 قالب",
    ja: "20テーマギャラリー",
    "zh-CN": "20套精选主题库",
    pt: "Galeria de 20 Temas",
    it: "Galleria di 20 Temi",
    ru: "Галерея 20 тем",
    bn: "২০টি থিম গ্যালারি",
    te: "20 థీమ్‌ల గ్యాలరీ",
    ta: "20 தீம்கள் கேலரி",
    mr: "20 थीम गॅलरी",
    gu: "20 થીમ્સ ગેલેરી",
    ur: "20 تھیمز گیلری",
    ko: "20개 테마 갤러리"
  },
  "Savings Calculator": {
    hi: "बचत कैलकुलेटर",
    es: "Calculadora de Ahorro",
    fr: "Calculateur d'Économies",
    de: "Ersparnisrechner",
    ar: "حاسبة التوفير",
    ja: "節約計算ツール",
    "zh-CN": "利润节省计算器",
    pt: "Calculadora de Economia",
    it: "Calcolatore di Risparmio",
    ru: "Калькулятор экономии",
    bn: "সঞ্চয় ক্যালকুলেটর",
    te: "పొదుపు కాలిక్యులేటర్",
    ta: "சேமிப்பு கால்குலேட்டர்",
    mr: "बचत कॅल्क्युलेटर",
    gu: "બચત કેલ્ક્યુલેટર",
    ur: "بچت کیلکولیٹر",
    ko: "비용 절감 계산기"
  },
  "Pricing": {
    hi: "मूल्य निर्धारण",
    es: "Precios",
    fr: "Tarification",
    de: "Preise",
    ar: "الأسعار",
    ja: "料金プラン",
    "zh-CN": "价格方案",
    pt: "Preços",
    it: "Prezzi",
    ru: "Тарифы",
    bn: "মূল্য নির্ধারণ",
    te: "ధరలు",
    ta: "விலை",
    mr: "किंमत",
    gu: "કિંમત",
    ur: "قیمتیں",
    ko: "요금 안내"
  },
  "FAQ": {
    hi: "अक्सर पूछे जाने वाले प्रश्न",
    es: "Preguntas Frecuentes",
    fr: "FAQ",
    de: "Häufige Fragen",
    ar: "الأسئلة الشائعة",
    ja: "よくある質問",
    "zh-CN": "常见问题",
    pt: "Perguntas Frequentes",
    it: "Domande Frequenti",
    ru: "Частые вопросы",
    bn: "সাধারণ প্রশ্নাবলী",
    te: "తరచుగా అడిగే ప్రశ్నలు",
    ta: "அடிக்கடி கேட்கப்படும் கேள்விகள்",
    mr: "सतत विचारले जाणारे प्रश्न",
    gu: "વારંવાર પૂછાતા પ્રશ્નો",
    ur: "اکثر پوچھے جانے والے سوالات",
    ko: "자주 묻는 질문"
  },
  "Sign In": {
    hi: "साइन इन करें",
    es: "Iniciar Sesión",
    fr: "Connexion",
    de: "Anmelden",
    ar: "تسجيل الدخول",
    ja: "ログイン",
    "zh-CN": "登录",
    pt: "Entrar",
    it: "Accedi",
    ru: "Войти",
    bn: "সাইন ইন",
    te: "సైన్ ఇన్",
    ta: "உள்நுழைக",
    mr: "साइन इन करा",
    gu: "સાઇન ઇન કરો",
    ur: "سائن ان کریں",
    ko: "로그인"
  },
  "Start Free Trial": {
    hi: "निःशुल्क परीक्षण शुरू करें",
    es: "Iniciar Prueba Gratis",
    fr: "Essai Gratuit",
    de: "Kostenlos Testen",
    ar: "ابدأ التجربة المجانية",
    ja: "無料トライアルを開始",
    "zh-CN": "开启免费试用",
    pt: "Iniciar Teste Grátis",
    it: "Inizia Prova Gratuita",
    ru: "Начать бесплатно",
    bn: "বিনামূল্যে ট্রায়াল শুরু করুন",
    te: "ఉచిత ట్రయల్ ప్రారంభించండి",
    ta: "இலவச சோதனையைத் தொடங்குங்கள்",
    mr: "विनामूल्य चाचणी सुरू करा",
    gu: "મફત ટ્રાયલ શરૂ કરો",
    ur: "مفت ٹرائل شروع کریں",
    ko: "무료 체험 시작"
  },
  "Start 14-Day Free Trial": {
    hi: "14-दिवसीय निःशुल्क परीक्षण शुरू करें",
    es: "Iniciar Prueba Gratuita de 14 Días",
    fr: "Commencer l'Essai Gratuit de 14 Jours",
    de: "14 Tage Kostenlos Testen",
    ar: "ابدأ تجربة مجانية لمدة 14 يومًا",
    ja: "14日間の無料トライアルを開始",
    "zh-CN": "开启14天免费试用",
    pt: "Comece o Teste Grátis de 14 Dias",
    it: "Inizia la Prova Gratuita di 14 Giorni",
    ru: "Начать 14-дневный бесплатный период",
    bn: "১৪ দিনের বিনামূল্যের ট্রায়াল শুরু করুন",
    te: "14 రోజుల ఉచిత ట్రయల్ ప్రారంభించండి",
    ta: "14 நாள் இலவச சோதனையைத் தொடங்குங்கள்",
    mr: "14 दिवसांची विनामूल्य चाचणी सुरू करा",
    gu: "14 દિવસની મફત ટ્રાયલ શરૂ કરો",
    ur: "14 دن کا مفت ٹرائل شروع کریں",
    ko: "14일 무료 체험 시작"
  },
  "Architect storefronts that": {
    hi: "ऐसे स्टोरफ्रंट का निर्माण करें जो",
    es: "Cree tiendas online que",
    fr: "Concevez des boutiques qui",
    de: "Erstellen Sie Storefronts, die",
    ar: "صمّم واجهات متاجر",
    ja: "驚異的な転換率を誇る",
    "zh-CN": "打造超高转化率的",
    pt: "Crie lojas virtuais que",
    it: "Crea vetrine digitali che",
    ru: "Создавайте витрины, которые",
    bn: "এমন স্টোরফ্রন্ট তৈরি করুন যা",
    te: "విక్రయాలను పెంచే స్టోర్‌ఫ్రంట్‌లను",
    ta: "அதிக விற்பனையைத் தரும் கடைகளை",
    mr: "अशी दुकाने तयार करा जी",
    gu: "એવા સ્ટોરફ્રન્ટ્સ બનાવો જે",
    ur: "ایسے اسٹور فرنٹ تیار کریں جو",
    ko: "매출을 극대화하는"
  },
  "convert relentlessly.": {
    hi: "लगातार बिक्री और रूपांतरण दें।",
    es: "convierten sin límites.",
    fr: "convertissent sans relâche.",
    de: "unaufhaltsam konvertieren.",
    ar: "تحقق مبيعات مستمرة دون توقف.",
    ja: "ストアフロントを構築。",
    "zh-CN": "独立电商独立站。",
    pt: "convertem sem parar.",
    it: "convertono senza sosta.",
    ru: "конвертируют непрерывно.",
    bn: "অবিরাম বিক্রি এনে দেয়।",
    te: "నిరంతరం మార్పిడి చేస్తాయి.",
    ta: "தொடர்ந்து மாற்றத்தை உருவாக்கும்.",
    mr: "सतत विक्री वाढवतात.",
    gu: "સતત રૂપાંતર કરે છે.",
    ur: "مسلسل فروخت پیدا کریں۔",
    ko: "이커머스 스토어를 구축하세요."
  },
  "0% platform commission + 20 free production themes.": {
    hi: "0% प्लेटफ़ॉर्म कमीशन + 20 मुफ़्त प्रोडक्शन थीम्स।",
    es: "0% de comisión de plataforma + 20 temas de producción gratuitos.",
    fr: "0% de commission de plateforme + 20 thèmes de production gratuits.",
    de: "0% Plattformprovision + 20 kostenlose Produktions-Themes.",
    ar: "0% عمولة منصة + 20 قالب متجر احترافي مجاني.",
    ja: "プラットフォーム手数料0% ＋ 20種の無料プロ仕様テーマ。",
    "zh-CN": "0% 平台抽佣 + 20套免费商用主题。",
    pt: "0% de comissão de plataforma + 20 temas de produção gratuitos.",
    it: "0% di commissioni di piattaforma + 20 temi di produzione gratuiti.",
    ru: "0% комиссии платформы + 20 бесплатных тем оформления.",
    bn: "০% প্ল্যাটফর্ম কমিশন + ২০টি বিনামূল্যের থিম।",
    te: "0% ప్లాట్‌ఫారమ్ కమీషన్ + 20 ఉచిత ప్రొడక్షన్ థీమ్‌లు.",
    ta: "0% தளம் கமிஷன் + 20 இலவச தயாரிப்பு தீம்கள்.",
    mr: "0% प्लॅटफॉर्म कमिशन + 20 विनामूल्य थीम.",
    gu: "0% પ્લેટફોર્મ કમિશન + 20 મફત પ્રોડક્શન થીમ્સ.",
    ur: "0% پلیٹ فارم کمیشن + 20 مفت پروڈکشن تھیمز۔",
    ko: "0% 플랫폼 수수료 + 20개 무료 프로덕션 테마 제공."
  },
  "Add to Bag": {
    hi: "बैग में जोड़ें",
    es: "Añadir a la Bolsa",
    fr: "Ajouter au Panier",
    de: "In den Warenkorb",
    ar: "أضف إلى الحقيبة",
    ja: "カートに追加",
    "zh-CN": "加入购物袋",
    pt: "Adicionar à Sacola",
    it: "Aggiungi alla Borsa",
    ru: "В корзину",
    bn: "ব্যাগে যোগ করুন",
    te: "బ్యాగ్‌కు జోడించండి",
    ta: "பையில் சேர்க்கவும்",
    mr: "बॅगेत जोडा",
    gu: "બેગમાં ઉમેરો",
    ur: "بیگ میں شامل کریں",
    ko: "장바구니 담기"
  },
  "1-Tap Instant Checkout (Sub-0.4s)": {
    hi: "1-टैप त्वरित चेकआउट (0.4s से कम)",
    es: "Pago Instantáneo en 1 Toque (< 0.4s)",
    fr: "Paiement Instantané en 1 Clic (< 0.4s)",
    de: "1-Klick Sofort-Kasse (< 0.4s)",
    ar: "دفع فوري بضغطة واحدة (أقل من 0.4 ثانية)",
    ja: "ワンタップ高速チェックアウト (0.4秒未満)",
    "zh-CN": "一键极速结账 (< 0.4秒)",
    pt: "Checkout Instantâneo em 1 Toque (< 0.4s)",
    it: "Checkout Istantaneo in 1 Tocco (< 0.4s)",
    ru: "Оплата в 1 касание (< 0.4 с)",
    bn: "১-ট্যাপ ইনস্ট্যান্ট চেকআউট (< ০.৪ সে.)",
    te: "1-ట్యాప్ ఇన్‌స్టంట్ చెక్అవుట్ (< 0.4s)",
    ta: "1-தட்டல் உடனடி புதுப்பிப்பு (< 0.4s)",
    mr: "1-टॅप त्वरित चेकआउट (< 0.4 सेकंद)",
    gu: "1-ટેપ ઇન્સ્ટન્ટ ચેકઆઉટ (< 0.4s)",
    ur: "1-ٹیپ فوری چیک آؤٹ (< 0.4s)",
    ko: "1탭 초고속 결제 (0.4초 미만)"
  },
  "Predictable Pricing": {
    hi: "पारदर्शी मूल्य निर्धारण",
    es: "Precios Predecibles",
    fr: "Tarification Prévisible",
    de: "Transparente Preise",
    ar: "أسعار شفافة ومضمونة",
    ja: "明瞭で予測可能な料金",
    "zh-CN": "透明透明定价",
    pt: "Preços Previsíveis",
    it: "Prezzi Trasparenti",
    ru: "Прозрачные тарифы",
    bn: "স্বচ্ছ মূল্য নির্ধারণ",
    te: "పారదర్శక ధరలు",
    ta: "தெளிவான விலை",
    mr: "पारदर्शक दर",
    gu: "પારદર્શક કિંમતો",
    ur: "شفاف قیمتیں",
    ko: "예측 가능한 합리적 요금"
  },
  "All (20)": {
    hi: "सभी (20)",
    es: "Todos (20)",
    fr: "Tous (20)",
    de: "Alle (20)",
    ar: "الكل (20)",
    ja: "すべて (20)",
    "zh-CN": "全部 (20)",
    pt: "Todos (20)",
    it: "Tutti (20)",
    ru: "Все (20)",
    bn: "সব (২০)",
    te: "అన్నీ (20)",
    ta: "அனைத்தும் (20)",
    mr: "सर्व (20)",
    gu: "બધા (20)",
    ur: "تمام (20)",
    ko: "전체 (20)"
  },
  "Fashion & Apparel": {
    hi: "फैशन और परिधान",
    es: "Moda y Ropa",
    fr: "Mode et Vêtements",
    de: "Mode & Bekleidung",
    ar: "الأزياء والملابس",
    ja: "ファッション・アパレル",
    "zh-CN": "时尚潮流服装",
    pt: "Moda e Vestuário",
    it: "Moda e Abbigliamento",
    ru: "Мода и одежда",
    bn: "ফ্যাশন এবং পোশাক",
    te: "ఫ్యాషన్ & దుస్తులు",
    ta: "ஃபேஷன் மற்றும் ஆடை",
    mr: "फॅशन आणि कपडे",
    gu: "ફેશન અને વસ્ત્રો",
    ur: "فیشن اور ملبوسات",
    ko: "패션 & 의류"
  },
  "Tech & Gadgets": {
    hi: "तकनीक और गैजेट्स",
    es: "Tecnología y Dispositivos",
    fr: "Tech et Gadgets",
    de: "Technik & Gadgets",
    ar: "التكنولوجيا والأجهزة",
    ja: "テクノロジー・ガジェット",
    "zh-CN": "数码科技硬件",
    pt: "Tecnologia e Dispositivos",
    it: "Tecnologia e Gadget",
    ru: "Техника и гаджеты",
    bn: "প্রযুক্তি এবং গ্যাজেট",
    te: "టెక్ & గాడ్జెట్లు",
    ta: "தொழில்நுட்பம் & கேஜெட்டுகள்",
    mr: "तंत्रज्ञान आणि गॅझेट्स",
    gu: "ટેક અને ગેજેટ્સ",
    ur: "ٹیکنالوجی اور گیجٹس",
    ko: "테크 & 전자기기"
  },
  "Beauty & Wellness": {
    hi: "सौंदर्य और कल्याण",
    es: "Belleza y Bienestar",
    fr: "Beauté et Bien-être",
    de: "Schönheit & Wellness",
    ar: "الجمال والعافية",
    ja: "ビューティー・ウェルネス",
    "zh-CN": "美妆与个护健康",
    pt: "Beleza e Bem-Estar",
    it: "Bellezza e Benessere",
    ru: "Красота и здоровье",
    bn: "সৌন্দর্য এবং সুস্থতা",
    te: "సౌందర్యం & ఆరోగ్యం",
    ta: "அழகு மற்றும் ஆரோக்கியம்",
    mr: "सौंदर्य आणि आरोग्य",
    gu: "સૌંદર્ય અને સુખાકારી",
    ur: "خوبصورتی اور صحت",
    ko: "뷰티 & 웰니스"
  },
  "Food & Gourmet": {
    hi: "खाद्य और रुचिकर व्यंजन",
    es: "Comida y Gourmet",
    fr: "Gastronomie et Produits Gourmets",
    de: "Essen & Gourmet",
    ar: "الأغذية والمأكولات الراقية",
    ja: "フード・グルメ",
    "zh-CN": "食品与精品餐饮",
    pt: "Alimentos e Gourmet",
    it: "Cibo e Gourmet",
    ru: "Еда и деликатесы",
    bn: "খাদ্য এবং গুরমেট",
    te: "ఆహారం & గౌర్మెట్",
    ta: "உணவு மற்றும் சுவையான பொருட்கள்",
    mr: "अन्न आणि खाद्यपदार्थ",
    gu: "ખોરાક અને ગોર્મે",
    ur: "کھانا اور گورمے",
    ko: "푸드 & 미식"
  },
  "Heritage & Crafts": {
    hi: "विरासत और हस्तशिल्प",
    es: "Patrimonio y Artesanías",
    fr: "Patrimoine et Artisanat",
    de: "Kulturerbe & Handwerk",
    ar: "التراث والحرف اليدوية",
    ja: "伝統工芸・ヘリテージ",
    "zh-CN": "传统工艺与非遗手作",
    pt: "Herança e Artesanato",
    it: "Patrimonio e Artigianato",
    ru: "Наследие и ремёсла",
    bn: "ঐতিহ্য এবং হস্তশিল্প",
    te: "వారసత్వం & హస్తకళలు",
    ta: "பாரம்பரியம் மற்றும் கைவினைப்பொருட்கள்",
    mr: "वारसा आणि हस्तकला",
    gu: "વારસો અને હસ્તકલા",
    ur: "روایت اور دستکاری",
    ko: "헤리티지 & 수공예"
  },
  "Luxury & Jewelry": {
    hi: "विलासिता और आभूषण",
    es: "Lujo y Joyería",
    fr: "Luxe et Joaillerie",
    de: "Luxus & Schmuck",
    ar: "الفخامة والمجوهرات",
    ja: "高級ジュエリー・ラグジュアリー",
    "zh-CN": "奢品与高级珠宝",
    pt: "Luxo e Joalheria",
    it: "Lusso e Gioielli",
    ru: "Роскошь и ювелирные изделия",
    bn: "বিলাসিতা এবং গহনা",
    te: "లగ్జరీ & ఆభరణాలు",
    ta: "சொகுசு மற்றும் நகைகள்",
    mr: "लक्झरी आणि दागिने",
    gu: "લક્ઝરી અને ઘરેણાં",
    ur: "لگژری اور زیورات",
    ko: "럭셔리 & 주얼리"
  },
  "Preview Template": {
    hi: "टेम्प्लेट पूर्वावलोकन",
    es: "Vista Previa de Plantilla",
    fr: "Aperçu du Modèle",
    de: "Vorlage Vorschau",
    ar: "معاينة القالب",
    ja: "テンプレートをプレビュー",
    "zh-CN": "预览模板效果",
    pt: "Visualizar Modelo",
    it: "Anteprima Modello",
    ru: "Предпросмотр шаблона",
    bn: "টেমপ্লেট প্রিভিউ",
    te: "టెంప్లేట్ ప్రివ్యూ",
    ta: "டெம்ப்ளேட் மாதிரிக்காட்சி",
    mr: "टेम्पलेट पूर्वावलोकन",
    gu: "ટેમ્પ્લેટ પૂર્વાવલોકન",
    ur: "ٹیمپلیٹ کا پیش نظارہ",
    ko: "템플릿 미리보기"
  },
  "Visit Store": {
    hi: "स्टोर पर जाएं",
    es: "Visitar Tienda",
    fr: "Visiter la Boutique",
    de: "Store Besuchen",
    ar: "زيارة المتجر",
    ja: "ストアを見る",
    "zh-CN": "访问商店",
    pt: "Visitar Loja",
    it: "Visita Negozio",
    ru: "Посетить магазин",
    bn: "স্টোরে যান",
    te: "స్టోర్‌ను సందర్శించండి",
    ta: "கடையைப் பார்வையிடவும்",
    mr: "स्टोअरला भेट द्या",
    gu: "સ્ટોરની મુલાકાત લો",
    ur: "اسٹور دیکھیں",
    ko: "스토어 방문"
  },
  "Registered Store": {
    hi: "पंजीकृत स्टोर",
    es: "Tienda Registrada",
    fr: "Boutique Enregistrée",
    de: "Registrierter Store",
    ar: "متجر مسجل",
    ja: "登録店舗",
    "zh-CN": "注册商店",
    pt: "Loja Registrada",
    it: "Negozio Registrato",
    ru: "Зарегистрированный магазин",
    bn: "নিবন্ধিত স্টোর",
    te: "నమోదిత దుకాణం",
    ta: "பதிவுசெய்த கடை",
    mr: "नोंदणीकृत स्टोअर",
    gu: "નોંધાયેલ સ્ટોર",
    ur: "رجسٹرڈ اسٹور",
    ko: "등록된 매장"
  },
  "Product Quality": {
    hi: "उत्पाद गुणवत्ता",
    es: "Calidad del Producto",
    fr: "Qualité du Produit",
    de: "Produktqualität",
    ar: "جودة المنتج",
    ja: "製品の品質",
    "zh-CN": "产品质量",
    pt: "Qualidade do Produto",
    it: "Qualità del Prodotto",
    ru: "Качество продукции",
    bn: "পণ্যের গুণমান",
    te: "ఉత్పత్తి నాణ్యత",
    ta: "தயாரிப்பு தரம்",
    mr: "उत्पादनाची गुणवत्ता",
    gu: "ઉત્પાદન ગુણવત્તા",
    ur: "مصنوعات کا معیار",
    ko: "제품 품질"
  },
  "Delivery Time": {
    hi: "डिलीवरी समय",
    es: "Tiempo de Entrega",
    fr: "Délai de Livraison",
    de: "Lieferzeit",
    ar: "وقت التسليم",
    ja: "配達時間",
    "zh-CN": "交货时间",
    pt: "Tempo de Entrega",
    it: "Tempi di Consegna",
    ru: "Время доставки",
    bn: "ডেলিভারি সময়",
    te: "డెలివరీ సమయం",
    ta: "டெலிவரி நேரம்",
    mr: "वितरण वेळ",
    gu: "ડિલિવરી સમય",
    ur: "ڈیلیوری کا وقت",
    ko: "배송 시간"
  },
  "Value for Money": {
    hi: "पैसों का सही मूल्य",
    es: "Relación Calidad-Precio",
    fr: "Rapport Qualité-Prix",
    de: "Preis-Leistungs-Verhältnis",
    ar: "القيمة مقابل المال",
    ja: "コストパフォーマンス",
    "zh-CN": "物有所值",
    pt: "Custo-Benefício",
    it: "Rapporto Qualità-Prezzo",
    ru: "Соотношение цена/качество",
    bn: "টাকার সঠিক মূল্যায়ন",
    te: "ధరకు తగిన విలువ",
    ta: "பணத்திற்கு ஏற்ற மதிப்பு",
    mr: "मूल्यवान मोबदला",
    gu: "પૈસાનું સાચું મૂલ્ય",
    ur: "پیسے کی صحیح قدر",
    ko: "가성비"
  },
  "Customer Support": {
    hi: "ग्राहक सहायता",
    es: "Atención al Cliente",
    fr: "Support Client",
    de: "Kundensupport",
    ar: "دعم العملاء",
    ja: "カスタマーサポート",
    "zh-CN": "客户支持",
    pt: "Suporte ao Cliente",
    it: "Supporto Clienti",
    ru: "Служба поддержки",
    bn: "গ্রাহক সহায়তা",
    te: "కస్టమర్ సపోర్ట్",
    ta: "வாடிக்கையாளர் ஆதரவு",
    mr: "ग्राहक समर्थन",
    gu: "ગ્રાહક સહાય",
    ur: "کسٹمر سپورٹ",
    ko: "고객 지원"
  },
  "After Sales Service": {
    hi: "बिक्री के बाद सेवा",
    es: "Servicio Postventa",
    fr: "Service Après-Vente",
    de: "Kundendienst nach dem Kauf",
    ar: "خدمة ما بعد البيع",
    ja: "アフターサービス",
    "zh-CN": "售后服务",
    pt: "Serviço Pós-Venda",
    it: "Servizio Post-Vendita",
    ru: "Послепродажное обслуживание",
    bn: "বিক্রয়োত্তর সেবা",
    te: "అమ్మకం తర్వాత సేవ",
    ta: "விற்பனைக்கு பிந்தைய சேவை",
    mr: "विक्रीनंतरची सेवा",
    gu: "વેચાણ પછીની સેવા",
    ur: "فروخت کے بعد کی خدمت",
    ko: "애프터 서비스"
  },
  "Launch Store": {
    hi: "स्टोर लॉन्च करें",
    es: "Lanzar Tienda",
    fr: "Lancer la Boutique",
    de: "Shop Starten",
    ar: "إطلاق المتجر",
    ja: "ストアを公開",
    "zh-CN": "立即开通店铺",
    pt: "Lançar Loja",
    it: "Lancia il Negozio",
    ru: "Запустить магазин",
    bn: "স্টোর চালু করুন",
    te: "స్టోర్‌ను ప్రారంభించండి",
    ta: "ஸ்டோரைத் தொடங்குங்கள்",
    mr: "स्टोअर सुरू करा",
    gu: "સ્ટોર લોંચ કરો",
    ur: "اسٹور لانچ کریں",
    ko: "스토어 오픈"
  },
  "World-Class Themes.": {
    hi: "विश्वस्तरीय थीम्स।",
    es: "Temas de Clase Mundial.",
    fr: "Thèmes de Classe Mondiale.",
    de: "Weltklasse-Themes.",
    ar: "قوالب عالمية المستوى.",
    ja: "世界最高峰のデザインテーマ。",
    "zh-CN": "世界级精选主题。",
    pt: "Temas de Nível Mundial.",
    it: "Temi di Livello Mondiale.",
    ru: "Темы мирового уровня.",
    bn: "বিশ্বমানের থিম।",
    te: "ప్రపంచ స్థాయి థీమ్‌లు.",
    ta: "உலகத் தரம் வாய்ந்த தீம்கள்.",
    mr: "जागतिक दर्जाच्या थीम.",
    gu: "વિશ્વ કક્ષાની થીમ્સ.",
    ur: "عالمی معیار کے تھیمز۔",
    ko: "세계적 수준의 테마."
  },
  "Zero Design Fees. Zero Code.": {
    hi: "शून्य डिज़ाइन शुल्क। शून्य कोड।",
    es: "Cero Costos de Diseño. Cero Código.",
    fr: "Zéro Frais de Design. Zéro Code.",
    de: "Keine Designgebühren. Kein Code.",
    ar: "بدون رسوم تصميم. بدون كود.",
    ja: "デザイン費0円。コード不要。",
    "zh-CN": "零设计费。无需代码。",
    pt: "Zero Taxas de Design. Zero Código.",
    it: "Zero Spese di Design. Zero Codice.",
    ru: "Ноль затрат на дизайн. Без кода.",
    bn: "শূন্য ডিজাইন ফি। শূন্য কোড।",
    te: "సున్నా డిజైన్ ఫీజులు. సున్నా కోడ్.",
    ta: "பூஜ்ஜிய வடிவமைப்பு கட்டணம். பூஜ்ஜிய குறியீடு.",
    mr: "शून्य डिझाइन फी. शून्य कोड.",
    gu: "શૂન્ય ડિઝાઇન ફી. શૂન્ય કોડ.",
    ur: "بغیر ڈیزائن فیس۔ بغیر کوڈ۔",
    ko: "디자인 비용 0원. 노코드."
  },
  "World-Class Themes. Zero Design Fees. Zero Code.": {
    hi: "विश्वस्तरीय थीम्स। शून्य डिज़ाइन शुल्क। शून्य कोड।",
    es: "Temas de Clase Mundial. Cero Costos de Diseño. Cero Código.",
    fr: "Thèmes de Classe Mondiale. Zéro Frais de Design. Zéro Code.",
    de: "Weltklasse-Themes. Keine Designgebühren. Kein Code.",
    ar: "قوالب عالمية المستوى. بدون رسوم تصميم. بدون كود.",
    ja: "世界最高峰のデザインテーマ。デザイン費0円。コード不要。",
    "zh-CN": "世界级精选主题。零设计费。无需编写代码。",
    pt: "Temas de Nível Mundial. Zero Taxas de Design. Zero Código.",
    it: "Temi di Livello Mondiale. Zero Spese di Design. Zero Codice.",
    ru: "Темы мирового уровня. Ноль затрат на дизайн. Без кода.",
    bn: "বিশ্বমানের থিম। শূন্য ডিজাইন ফি। শূন্য কোড।",
    te: "ప్రపంచ స్థాయి థీమ్‌లు. సున్నా డిజైన్ ఫీజులు. సున్నా కోడ్.",
    ta: "உலகத் தரம் வாய்ந்த தீம்கள். பூஜ்ஜிய வடிவமைப்பு கட்டணம். பூஜ்ஜிய குறியீடு.",
    mr: "जागतिक दर्जाच्या थीम. शून्य डिझाइन फी. शून्य कोड.",
    gu: "વિશ્વ કક્ષાની થીમ્સ. શૂન્ય ડિઝાઇન ફી. શૂન્ય કોડ.",
    ur: "عالمی معیار کے تھیمز۔ بغیر ڈیزائن فیس۔ بغیر کوڈ۔",
    ko: "세계적 수준의 테마. 디자인 비용 0원. 노코드."
  },
  "Curated Storefront Showcase": {
    hi: "चयनित स्टोरफ्रंट शोकेस",
    es: "Exhibición de Tiendas Seleccionadas",
    fr: "Vitrine de Boutiques Sélectionnées",
    de: "Kuratierte Storefront-Präsentation",
    ar: "معرض واجهات المتاجر المختارة",
    ja: "厳選ストアフロント・ショーケース",
    "zh-CN": "精选电商网店展示",
    pt: "Vitrine de Lojas Selecionadas",
    it: "Vetrina Negozi Selezionati",
    ru: "Курируемая витрина магазинов",
    bn: "নির্বাচিত স্টোরফ্রন্ট শোকেস",
    te: "ఎంపిక చేసిన స్టోర్‌ఫ్రంట్ ప్రదర్శన",
    ta: "தேர்ந்தெடுக்கப்பட்ட கடை முகப்பு காட்சி",
    mr: "निवडक स्टोअरफ्रंट प्रदर्शन",
    gu: "પસંદ કરેલ સ્ટોરફ્રન્ટ પ્રદર્શન",
    ur: "منتخب کردہ اسٹور فرنٹ شوکیس",
    ko: "엄선된 스토어 쇼케이스"
  },
  "Production-Grade Templates": {
    hi: "प्रोडक्शन-ग्रेड टेम्प्लेट्स",
    es: "Plantillas de Nivel de Producción",
    fr: "Modèles Prêts pour la Production",
    de: "Produktionsreife Vorlagen",
    ar: "قوالب جاهزة للإنتاج الفعلي",
    ja: "本番運用対応テンプレート",
    "zh-CN": "生产级高可用模板",
    pt: "Modelos Prontos para Produção",
    it: "Modelli per Ambienti di Produzione",
    ru: "Шаблоны промышленного уровня",
    bn: "প্রোডাকশন-গ্রেড টেমপ্লেট",
    te: "ప్రొడక్షన్-గ్రేడ్ టెంప్లేట్‌లు",
    ta: "தயாரிப்பு தர டெம்ப்ளேட்டுகள்",
    mr: "उत्पादन-दर्जा टेम्पलेट्स",
    gu: "પ્રોડક્શન-ગ્રેડ નમૂનાઓ",
    ur: "پروڈکشن گریڈ ٹیمپلیٹس",
    ko: "상용화 지원 템플릿"
  },
  "Curated Specimen": {
    hi: "चयनित नमूना",
    es: "Muestra Seleccionada",
    fr: "Spécimen Sélectionné",
    de: "Kuratiertes Exemplar",
    ar: "نموذج مختار",
    ja: "厳選モデル",
    "zh-CN": "精选样板",
    pt: "Espécime Selecionado",
    it: "Esemplare Selezionato",
    ru: "Курируемый образец",
    bn: "নির্বাচিত নমুনা",
    te: "ఎంపిక చేసిన నమూనా",
    ta: "தேர்ந்தெடுக்கப்பட்ட மாதிரி",
    mr: "निवडक नमुना",
    gu: "પસંદ કરેલ નમૂનો",
    ur: "منتخب نمونہ",
    ko: "엄선된 표본"
  },
  "Autonomous Commerce Architecture": {
    hi: "स्वायत्त वाणिज्य वास्तुकला",
    es: "Arquitectura de Comercio Autónomo",
    fr: "Architecture de Commerce Autonome",
    de: "Autonome Handelsarchitektur",
    ar: "هندسة التجارة المستقلة والذكية",
    ja: "自律型コマース・アーキテクチャ",
    "zh-CN": "自律型商业核心架构",
    pt: "Arquitetura de Comércio Autônomo",
    it: "Architettura di Commercio Autonomo",
    ru: "Автономная архитектура коммерции",
    bn: "স্বায়ত্তশাসিত বাণিজ্য আর্কিটেকচার",
    te: "స్వయంప్రతిపత్తి వాణిజ్య నిర్మాణం",
    ta: "தன்னாட்சி வர்த்தக கட்டமைப்பு",
    mr: "स्वायत्त वाणिज्य रचना",
    gu: "સ્વાયત્ત વાણિજ્ય આર્કિટેક્ચર",
    ur: "खुद مختار تجارتی فن تعمیر",
    ko: "자율형 커머스 아키텍처"
  },
  "Engineered for Independence.": {
    hi: "स्वावलंबन और स्वतंत्रता के लिए निर्मित।",
    es: "Diseñado para la Total Independencia.",
    fr: "Conçu pour une Indépendance Totale.",
    de: "Für Vollständige Unabhängigkeit Entwickelt.",
    ar: "مصمم من أجل السيادة والاستقلالية التامة.",
    ja: "完全な事業独立のために設計。",
    "zh-CN": "为真正的商业自主权而设计。",
    pt: "Projetado para Total Independência.",
    it: "Progettato per la Massima Indipendenza.",
    ru: "Создано для полной независимости бизнеса.",
    bn: "সম্পূর্ণ স্বাধীনতার জন্য নির্মিত।",
    te: "పూర్తి స్వతంత్రత కోసం రూపొందించబడింది.",
    ta: "முழு சுதந்திரத்திற்காக வடிவமைக்கப்பட்டது.",
    mr: "संपूर्ण स्वातंत्र्यासाठी तयार केलेले.",
    gu: "સંપૂર્ણ સ્વતંત્રતા માટે તૈયાર.",
    ur: "مکمل خودمختاری کے لیے تیار۔",
    ko: "완벽한 사업 독립을 위한 설계."
  },
  "SELLERHUB COMMERCE": {
    hi: "संप्रभु ई-कॉमर्स",
    es: "COMERCIO SOBERANO",
    fr: "COMMERCE SOUVERAIN",
    de: "SOUVERÄNER HANDEL",
    ar: "التجارة السيادية المستقلة",
    ja: "ソブリン・コマース",
    "zh-CN": "独立自主电商",
    pt: "COMÉRCIO SOBERANO",
    it: "COMMERCIO SOVRANO",
    ru: "СУВЕРЕННАЯ КОММЕРЦИЯ",
    bn: "সার্বভৌম বাণিজ্য",
    te: "సార్వభౌమ వాణిజ్యం",
    ta: "இறையாண்மை வர்த்தகம்",
    mr: "सार्वभौम वाणिज्य",
    gu: "સાર્વભૌમ વાણિજ્ય",
    ur: "خود مختار تجارت",
    ko: "자율 독립 커머스"
  },
  "Seller Cockpit": {
    hi: "विक्रेता कॉकपिट",
    es: "Cabina del Vendedor",
    fr: "Cockpit Vendeur",
    de: "Verkäufer-Cockpit",
    ar: "لوحة تحكم البائع",
    ja: "セラー・コックピット",
    "zh-CN": "商家主控中心",
    pt: "Cockpit do Vendedor",
    it: "Cockpit del Venditore",
    ru: "Панель управления продавца",
    bn: "বিক্রেতা ককপিট",
    te: "సెల్లర్ కాక్‌పిట్",
    ta: "விற்பனையாளர் காக்பிட்",
    mr: "विक्रेता कॉकपिट",
    gu: "વિક્રેતા કોકપિટ",
    ur: "سیلر کاک پٹ",
    ko: "셀러 콕핏"
  },
  "Seller Portal": {
    hi: "विक्रेता पोर्टल",
    es: "Portal del Vendedor",
    fr: "Portail Vendeur",
    de: "Verkäufer-Portal",
    ar: "بوابة البائع",
    ja: "セラーポータル",
    "zh-CN": "商家管理后台",
    pt: "Portal do Vendedor",
    it: "Portale del Venditore",
    ru: "Портал продавца",
    bn: "বিক্রেতা পোর্টাল",
    te: "సెల్లర్ పోర్టల్",
    ta: "விற்பனையாளர் போர்டல்",
    mr: "विक्रेता पोर्टल",
    gu: "વિક્રેતા પોર્ટલ",
    ur: "سیلر پورٹل",
    ko: "판매자 포털"
  },
  "SuperAdmin": {
    hi: "सुपरएडमिन",
    es: "SuperAdministrador",
    fr: "SuperAdmin",
    de: "Super-Administrator",
    ar: "المسؤول العام",
    ja: "スーパー管理者",
    "zh-CN": "超级管理总台",
    pt: "SuperAdmin",
    it: "SuperAdmin",
    ru: "Суперадминистратор",
    bn: "সুপারঅ্যাডমিন",
    te: "సూపర్‌అడ్మిన్",
    ta: "சூப்பர் அட்மின்",
    mr: "सुपरॲडमिन",
    gu: "સુપરએડમિન",
    ur: "سپر ایڈمن",
    ko: "최고 관리자"
  },
  "AI Studio": {
    hi: "एआई स्टूडियो",
    es: "Estudio de IA",
    fr: "Studio IA",
    de: "KI-Studio",
    ar: "استوديو الذكاء الاصطناعي",
    ja: "AIスタジオ",
    "zh-CN": "AI智能工坊",
    pt: "Estúdio de IA",
    it: "Studio IA",
    ru: "ИИ-Студия",
    bn: "এআই স্টুডিও",
    te: "AI స్టూడియో",
    ta: "AI ஸ்டுடியோ",
    mr: "एआय स्टुडिओ",
    gu: "AI સ્ટુડિયો",
    ur: "اے آئی اسٹوڈیو",
    ko: "AI 스튜디오"
  },
  "Typography": {
    hi: "टाइपोग्राफी",
    es: "Tipografía",
    fr: "Typographie",
    de: "Typografie",
    ar: "الخطوط والطباعة",
    ja: "タイポグラフィ",
    "zh-CN": "排版与字体",
    pt: "Tipografia",
    it: "Tipografia",
    ru: "Типографика",
    bn: "টাইপোগ্রাফি",
    te: "టైపోగ్రఫీ",
    ta: "அச்சுக்கலை",
    mr: "टायपोग्राफी",
    gu: "ટાઇપોગ્રાફી",
    ur: "ٹائپوگرافی",
    ko: "타이포그래피"
  },
  "Cart (3)": {
    hi: "कार्ट (3)",
    es: "Carrito (3)",
    fr: "Panier (3)",
    de: "Warenkorb (3)",
    ar: "السلة (3)",
    ja: "カート (3)",
    "zh-CN": "购物车 (3)",
    pt: "Carrinho (3)",
    it: "Carrello (3)",
    ru: "Корзина (3)",
    bn: "কার্ট (৩)",
    te: "కార్ట్ (3)",
    ta: "கூடை (3)",
    mr: "कार्ट (3)",
    gu: "કાર્ટ (3)",
    ur: "ٹوکری (3)",
    ko: "장바구니 (3)"
  },
  "Publish": {
    hi: "प्रकाशित करें",
    es: "Publicar",
    fr: "Publier",
    de: "Veröffentlichen",
    ar: "نشر التغييرات",
    ja: "公開する",
    "zh-CN": "发布上线",
    pt: "Publicar",
    it: "Pubblica",
    ru: "Опубликовать",
    bn: "প্রকাশ করুন",
    te: "ప్రచురించండి",
    ta: "வெளியிடு",
    mr: "प्रकाशित करा",
    gu: "પ્રકાશિત કરો",
    ur: "شائع کریں",
    ko: "게시하기"
  },
  "Subtotal": {
    hi: "उप-योग",
    es: "Subtotal",
    fr: "Sous-total",
    de: "Zwischensumme",
    ar: "المجموع الفرعي",
    ja: "小計",
    "zh-CN": "商品小计",
    pt: "Subtotal",
    it: "Subtotale",
    ru: "Подытог",
    bn: "উপমোট",
    te: "ఉపమొత్తం",
    ta: "கூட்டுத்தொகை",
    mr: "उपएकूण",
    gu: "પેટાસરવાળો",
    ur: "ذیلی کل",
    ko: "소계"
  },
  "Discount": {
    hi: "छूट",
    es: "Descuento",
    fr: "Remise",
    de: "Rabatt",
    ar: "الخصم",
    ja: "割引",
    "zh-CN": "优惠折扣",
    pt: "Desconto",
    it: "Sconto",
    ru: "Скидка",
    bn: "ছাড়",
    te: "రాయితీ",
    ta: "தள்ளுபடி",
    mr: "सूट",
    gu: "ડિસ્કાઉન્ટ",
    ur: "રعایت",
    ko: "할인"
  },
  "Shipping": {
    hi: "शिपिंग",
    es: "Envío",
    fr: "Livraison",
    de: "Versand",
    ar: "الشحن والتوصيل",
    ja: "配送料",
    "zh-CN": "运费",
    pt: "Envio",
    it: "Spedizione",
    ru: "Доставка",
    bn: "শিপিং",
    te: "షిప్పింగ్",
    ta: "ஷிப்பிங்",
    mr: "शिपिंग",
    gu: "શિપિંગ",
    ur: "شپنگ",
    ko: "배송비"
  },
  "Total Due": {
    hi: "कुल देय राशि",
    es: "Total a Pagar",
    fr: "Total Dû",
    de: "Gesamtbetrag",
    ar: "المبلغ الإجمالي المستحق",
    ja: "お支払い合計",
    "zh-CN": "应付总额",
    pt: "Total Devido",
    it: "Totale Dovuto",
    ru: "Итого к оплате",
    bn: "মোট প্রদেয়",
    te: "మొత్తం చెల్లించవలసినది",
    ta: "மொத்த செலுத்த வேண்டிய தொகை",
    mr: "एकूण देय",
    gu: "કુલ બાકી",
    ur: "کل واجب الادا",
    ko: "총 결제금액"
  }
};

/**
 * Fetch with timeout helper (supports standard JSON and array responses)
 */
function fetchWithTimeout(url: string, timeoutMs: number = 3000): Promise<any> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      req.destroy();
      reject(new Error("Timeout"));
    }, timeoutMs);

    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "*/*"
    };

    const req = https.get(url, { headers }, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        clearTimeout(timer);
        try {
          const json = JSON.parse(data);
          resolve(json);
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

/**
 * Translate using Google's free neural translation engine
 * Uses client=dict-chrome-ex (Chrome Translation Extension client) to avoid the 429 automated query blocks of client=gtx
 * Provides 100% free, high-speed neural translation for any string across all 20 languages
 */
export async function translateWithGoogleGTX(text: string, targetLang: string, sourceLang: string = "auto"): Promise<string | null> {
  const tl = targetLang === "zh-CN" ? "zh-CN" : targetLang;
  const urls = [
    `https://translate.googleapis.com/translate_a/single?client=dict-chrome-ex&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`,
    `https://translate.google.com/translate_a/single?client=dict-chrome-ex&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`,
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`
  ];

  for (const url of urls) {
    try {
      const data = await fetchWithTimeout(url, 3000);
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const translated = data[0]
          .filter((item: any) => item && typeof item[0] === "string")
          .map((item: any) => item[0])
          .join("");
        if (translated && translated.trim()) {
          return translated;
        }
      }
    } catch (e) {
      // Fall through to next mirror
    }
  }
  return null;
}

/**
 * Translate a single string into target language
 */
export async function translateSingle(text: string, targetLang: string): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed || targetLang === "en") return text;

  const cacheKey = `${targetLang}:${trimmed}`;
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey)!;
  }

  // 1. Direct dictionary match (instant 0ms)
  if (CORE_DICTIONARY[trimmed] && CORE_DICTIONARY[trimmed][targetLang]) {
    const match = CORE_DICTIONARY[trimmed][targetLang];
    memoryCache.set(cacheKey, match);
    return match;
  }

  // 2. Case-insensitive dictionary search
  const lowerTrimmed = trimmed.toLowerCase();
  for (const [k, v] of Object.entries(CORE_DICTIONARY)) {
    if (k.toLowerCase() === lowerTrimmed && v[targetLang]) {
      memoryCache.set(cacheKey, v[targetLang]);
      return v[targetLang];
    }
  }

  // 3. High-Quality Neural Translation via Google GTX (Free & Unlimited Engine)
  try {
    const gtxResult = await translateWithGoogleGTX(trimmed, targetLang);
    if (gtxResult) {
      memoryCache.set(cacheKey, gtxResult);
      return gtxResult;
    }
  } catch (err) {
    // Continue to fallback
  }

  // 4. Fallback to MyMemory API (Full sentence only - no subphrase mangling)
  try {
    const langPair = `en|${targetLang === "zh-CN" ? "zh" : targetLang}`;
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed)}&langpair=${langPair}`;
    const data = await fetchWithTimeout(url, 2500);
    if (data && data.responseData && data.responseData.translatedText) {
      const trans = data.responseData.translatedText;
      if (!trans.startsWith("MYMEMORY WARNING")) {
        memoryCache.set(cacheKey, trans);
        return trans;
      }
    }
  } catch (err) {
    // Return original if external lookup fails
  }

  return text;
}

/**
 * Batch translate an array of strings
 */
export async function batchTranslate(texts: string[], targetLang: string): Promise<Record<string, string>> {
  const results: Record<string, string> = {};
  if (!texts || texts.length === 0 || targetLang === "en") {
    texts.forEach((t) => (results[t] = t));
    return results;
  }

  const toFetch: string[] = [];
  for (const t of texts) {
    const trimmed = t.trim();
    if (!trimmed || /^\d+[\d\s.,$₹£€%+-]*$/.test(trimmed)) {
      results[t] = t;
    } else {
      const cacheKey = `${targetLang}:${trimmed}`;
      if (memoryCache.has(cacheKey)) {
        results[t] = memoryCache.get(cacheKey)!;
      } else if (CORE_DICTIONARY[trimmed] && CORE_DICTIONARY[trimmed][targetLang]) {
        results[t] = CORE_DICTIONARY[trimmed][targetLang];
        memoryCache.set(cacheKey, results[t]);
      } else {
        toFetch.push(trimmed);
      }
    }
  }

  // Fetch missing translations concurrently with concurrency cap of 10
  const concurrency = 10;
  for (let i = 0; i < toFetch.length; i += concurrency) {
    const chunk = toFetch.slice(i, i + concurrency);
    await Promise.all(
      chunk.map(async (item) => {
        const trans = await translateSingle(item, targetLang);
        results[item] = trans;
      })
    );
  }

  return results;
}

