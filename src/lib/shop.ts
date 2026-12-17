// المتجر الرقميّ (/shop/) — محتوى صفحات المنتجات.
// ─────────────────────────────────────────────────────────────────────────
// المحتوى (العناوين، ما بداخل الحزمة، الأسئلة) هنا في الكود مثل site.ts،
// أمّا **السعر الحقيقيّ والملفّات والتفعيل** ففي جدول shop_products بـSupabase:
// الصفحة تقرأ السعر حيّاً منه فيطابق ما يُخصم فعلاً، و`fallbackPrice` يظهر
// فقط لو تعذّرت القراءة. منتج جديد = صفّ في الجدول + مدخل هنا بنفس الـsku.
// الدليل: docs/المتجر-الرقمي.md

import { INTL, INTL_CODES } from "./shopIntl";

export const SHOP_FN = "https://rrerwhhxrjyzmnnjsfev.supabase.co/functions/v1/shop";
const SUPA_URL = "https://rrerwhhxrjyzmnnjsfev.supabase.co";
export const SUPA_KEY = "sb_publishable_T-ka4hy2LVRjUuf0wUH9yA_g4Emxm13";

export type ShopItem = {
  sku: string;
  slug: string;
  name: string;
  kicker: string;          // سطر صغير أزرق فوق الاسم
  tagline: string;         // العنوان الكبير
  sub: string;             // الفقرة تحت العنوان
  cover?: string;          // صورة الغلاف (اختياريّة)
  icon: string;            // رمز بسيط يظهر في البطاقة والواجهة بدل الصورة
  fallbackPrice: number;   // يظهر فقط لو تعذّرت قراءة السعر الحيّ
  lang?: import("./shopUi").ShopLang;   // لغة الصفحة (الافتراضيّ عربيّ) — «ru» لنسخة روسيا و«en» للإنجليزيّة
  sale?: { label: string; until: string; was: Record<number, number> };   // خصم مؤقّت: السعر الحيّ ← السعر قبل الخصم (يُشطب)، ويختفي بعد until
  format: string;          // «ملفّات رقميّة — تنزيل فوريّ»…
  inside: { title: string; text: string }[];
  forWho: string[];
  steps: string[];         // كيف يشتغل بعد الشراء
  faqs: { q: string; a: string; link?: { label: string; href: string } }[];
  presale?: boolean;       // يُعرض «قريباً» بلا زرّ شراء ما لم يكن نشطاً في الجدول
  iconImg?: string;        // أيقونة صورة بدل الرمز (للبرامج)
  logo?: string;           // شعار كلمة (يظهر بدل الاسم المكتوب في رأس الصفحة)
  shots?: { src: string; alt: string }[];   // لقطات حقيقيّة من البرنامج
  platforms?: { key: "windows" | "mac" | "linux" | "android" | "ios"; name: string; note: string; soon?: string; href?: string; hrefLabel?: string }[];
  buyNote?: string;        // سطر تنبيه تحت «الصيغة» في لوحة الشراء (مثل: الآيفون شراء مستقلّ من App Store)
  platCaptions?: { incl: string; sep: string };   // عنوانا مجموعتي المنصّات: «بشراء واحد من هنا» و«شراء منفصل»
  specs?: { title: string; rows: [string, string][] }[];
  promo?: { src: string; poster: string; title: string; text: string };   // مقطع قصير عموديّ
  hidden?: boolean;        // لا يظهر في قائمة /shop/ (الصفحة تفتح برابطها فقط)
  publicPath?: string;     // صفحة عامّة معلَنة ومفهرسة لنفس المنتج (مثل /lessons-broadcast/)
  seo?: { title: string; paras: string[] };   // فقرة تعريفيّة بكلمات البحث (تظهر في الصفحة)
  // ── أقسام صفحة البيع الموحّدة (docs/المنتجات-الرقمية-والقمع.md §٤) — كلّها حقائق عن المنتج، لا أرقام مخترعة ──
  proof?: { n: string; l: string }[];                    // شريط أرقام تحت الواجهة
  contrast?: { before: string[]; after: string[] };      // قبل ← بعد
  stack?: { title: string; items: string[]; note?: string };   // «كلّ هذا بدفعة واحدة» بجانب الشراء (+ سطر «غير مشمول»)
};

// آيفون: تطبيق App Store (يُشترى هناك) — بطاقة رابط في صفحات النسخة العالميّة.
const APP_STORE = "https://apps.apple.com/app/id6836200953";
// لينكس (١٫٠٦): AppImage يشتغل على أيّ توزيعة، وdeb لأوبونتو/ديبيان — الاسم نفسه بكلّ اللغات.
const LINUX_CARD = { key: "linux" as const, name: "Linux", note: "Ubuntu · Debian · Mint · Fedora — AppImage / deb" };
const IOS_CARD = { key: "ios" as const, name: "iPhone · iPad", note: "App Store", href: APP_STORE, hrefLabel: "App Store" };

export const shopItems: ShopItem[] = [
  {
    sku: "lessons-broadcast",
    slug: "lessons-broadcast",
    name: "برنامج بث الدروس العلمية",
    kicker: "للجمعيّات والمساجد وطلّاب العلم والمعلّمين",
    tagline: "درسك القادم على الهواء، والشيخ والكتاب في الشاشة — بدون فريق تصوير.",
    publicPath: "/lessons-broadcast/",
    proof: [
      { n: "+٨٥٠٠", l: "كتاب من الشاملة داخله" },
      { n: "٨", l: "مشاهد جاهزة" },
      { n: "٣", l: "منصّات في نفس الوقت" },
      { n: "٤", l: "أجهزة بشراء واحد: ويندوز · ماك · لينكس · أندرويد" },
    ],
    contrast: {
      before: [
        "جوّال على حامل وصورة بعيدة",
        "صدى وضوضاء في الصوت",
        "الكتاب اللي يشرحه الشيخ ما يبان للمشاهد",
        "مصوّر ومونتير كلّ أسبوع",
        "البثّ على منصّة وحدة، والتسجيل شغل ثاني",
      ],
      after: [
        "الشيخ والكتاب في الشاشة بمشاهد جاهزة",
        "صوت نقيّ تلقائيّاً بلا إعدادات",
        "صفحات الشاملة في الشاشة، وشريط ذهبيّ يمشي مع القراءة",
        "شخص واحد يشغّله بضغطة",
        "يوتيوب وفيسبوك وتيليجرام معاً، والدرس يتسجّل على جهازك",
      ],
    },
    stack: {
      title: "كلّ هذا بدفعة واحدة",
      items: [
        "البرنامج على ويندوز وماك ولينكس وأندرويد",
        "المكتبة الشاملة داخله: أكثر من ٨٥٠٠ كتاب",
        "٨ مشاهد وتصاميم عربيّة إسلاميّة بألوان جهتك",
        "بثّ لثلاث منصّات معاً + تسجيل Full HD أو 4K",
        "ريموت من جوال ثانٍ بباركود — بلا تطبيق",
        "التحديثات مجّاناً لنسختك من «حسابي»",
        "حتى ٥ أجهزة لجهتك",
        "مساعدة على واتساب لو احتجت أحد يضبطه معك",
      ],
      note: "غير مشمول: تطبيق الآيفون والآيباد — يُشترى منفصلاً من App Store.",
    },
    sub: "برنامج عربيّ سهل يبثّ الدرس ويسجّله: المتحدّث والكتاب في الشاشة، المكتبة الشاملة داخله، وشعارات جهتك — على يوتيوب وفيسبوك وتيليجرام في نفس الوقت.",
    icon: "📡",
    iconImg: "/shop/lessons-broadcast/icon.png",
    logo: "/shop/lessons-broadcast/logo-black.png",
    shots: [
      { src: "/shop/lessons-broadcast/shot-book.jpg", alt: "مشهد الكتاب مع المتحدّث: الكتاب مفتوح وشريط القراءة الذهبيّ" },
      { src: "/shop/lessons-broadcast/shot-page.jpg", alt: "مشهد الصفحة مع المتحدّث والاسم من اليمين" },
      { src: "/shop/lessons-broadcast/shot-speaker.jpg", alt: "مشهد المتحدّث: تغبيش ناعم وتدرّج خلف الاسم" },
    ],
    promo: {
      src: "/shop/lessons-broadcast/promo.mp4",
      poster: "/shop/lessons-broadcast/promo-poster.jpg",
      title: "طلبتوه… فسوّيته.",
      text: "مقطع بثّ الدروس جاب أكثر من ١٠٠ تعليق بنفس الطلب — فبدل ما أعقّدكم في الربط والتقنية، سوّيت لكم برنامجاً جاهزاً: تختار الكتاب، تكتب اسم الشيخ، وتضغط «بثّ مباشر». من الكمبيوتر أو الجوّال.",
    },
    fallbackPrice: 299,
    // عرض الإطلاق: الأسعار الفعليّة في shop_products (١٤٩/٩٩/٧٩/٤٩)، وترجع ٢٩٩/١٩٩/١٢٩/٦٩ بمهمّة pg_cron
    // «lb-launch-offer-end» فجر ٢ ديسمبر ٢٠٢٦ بتوقيت الرياض. العرض هنا يختفي وحده بعد until.
    sale: { label: "عرض الإطلاق", until: "2026-12-01T21:00:00Z", was: { 149: 299, 99: 199, 79: 129, 49: 69 } },
    format: "ويندوز · ماك · لينكس · أندرويد — تنزيل فوريّ بعد الدفع",
    platforms: [
      { key: "windows", name: "ويندوز", note: "ويندوز ١٠ و١١" },
      { key: "mac", name: "ماك", note: "macOS 12 فما فوق" },
      { key: "linux", name: "لينكس", note: "أوبونتو وديبيان ومنت وغيرها — AppImage أو deb" },
      { key: "android", name: "أندرويد", note: "ملفّ APK للجوّال والتابلت — وقريباً على Google Play" },
      IOS_CARD,
    ],
    inside: [
      { title: "المكتبة الشاملة داخل البرنامج", text: "أكثر من ٨٥٠٠ كتاب تتصفّحها بسهولة وتعرضها بصفحات الطبعة المصوّرة، أو نصّاً مرتّباً بترقيم المطبوع — وأيّ كتاب PDF من جهازك." },
      { title: "عرض باوربوينت بضغطة", text: "ترفع ملفّ العرض (PowerPoint أو Keynote) ويشتغل مباشرة: الشريحة بجانب المتحدّث، أو الشريحة وحدها على الشاشة كاملة — وتكبّرها وتتنقّل بين الشرائح من البرنامج." },
      { title: "ريموت من جوالك", text: "تمسح باركود من شاشة البرنامج بجوال ثانٍ — آيفون أو أندرويد — فيصير ريموت: تقلّب المشاهد والصفحات، وتحرّك شريط القراءة، وتبدأ البثّ وأنت بعيد عن الجهاز. بلا تطبيق ولا تسجيل دخول، على نفس الواي فاي. في الكمبيوتر والأندرويد." },
      { title: "كاميرا للاجتماعات", text: "الشاشة كاملة — الشيخ والكتاب والتصميم — تظهر كاميرا في زوم وقوقل ميت وتيمز، فتشرح الكتاب في الاجتماع كأنّك في البثّ. على ماك الآن." },
      { title: "المتحدّث والكتاب في الشاشة", text: "ثمانية مشاهد جاهزة: المتحدّث، الكتاب مع المتحدّث، صفحة كاملة، كتاب مفتوح يتقلّب، القارئ، قبل البثّ، الاستراحة، والختام." },
      { title: "شريط القراءة", text: "شريط ذهبيّ يمشي مع القارئ سطراً سطراً، والتكبير على الصفحة بضغطة." },
      { title: "تصاميم عربيّة إسلاميّة", text: "ألوان ونقوش هندسيّة وإطار محراب، أو ألوان جهتك — والاسم يكتب نفسه من اليمين." },
      { title: "كل المنصّات معاً", text: "يوتيوب وفيسبوك وتيليجرام في نفس الوقت، مع تسجيل الدرس كاملاً على جهازك بجودة Full HD أو 4K." },
      { title: "صوت نقيّ تلقائيّاً", text: "تنقية الضوضاء وتسوية الصوت جاهزة بدون إعدادات، ومايك مستقلّ للقارئ." },
      { title: "شعارات الجهة والرعاة", text: "حتى ستّة شعارات تظهر وتختفي بضغطة، بألوانها الأصليّة." },
      { title: "فصول يوتيوب تلقائيّة", text: "أوقات الأبواب اللي مرّ عليها الشيخ تُكتب لك جاهزة للصقها في وصف المقطع." },
    ],
    forWho: [
      "جمعيّة أو مسجد يبي ينشر الدروس بصورة تليق بها",
      "طالب علم يصوّر دروس شيخه ويرفعها",
      "معلّم يشرح كتاباً أو متناً لطلّابه عن بعد",
      "مسؤول إعلام يبي بثّاً ثابت الجودة كلّ أسبوع",
    ],
    steps: [
      "تدفع بالبطاقة أو مدى أو Apple Pay",
      "تنزّل نسخة ويندوز أو ماك أو أندرويد من صفحة طلبك",
      "تختار الكتاب، تكتب اسم الشيخ، وتضغط «بثّ مباشر»",
    ],
    specs: [
      { title: "الكمبيوتر — Full HD", rows: [
        ["النظام", "ويندوز ١٠ أو ١١ (٦٤ بت) — أو ماك macOS 12 فما فوق"],
        ["المعالج", "Intel Core i5 الجيل الثامن، Ryzen 5، أو Apple M1 فما فوق"],
        ["الذاكرة", "٨ جيجا (١٦ أفضل)"],
        ["الإنترنت", "سرعة رفع ٦ ميغابت على الأقلّ (لكل منصّة إضافيّة نفس السرعة تقريباً)"],
        ["المساحة", "٢ جيجا للبرنامج + نحو ٣ جيجا لكل ساعة تسجيل"],
        ["الكاميرا والصوت", "أيّ كاميرا USB أو كاميرا عبر كرت التقاط، ومايك لاسلكيّ أو USB"],
      ] },
      { title: "الكمبيوتر — 4K", rows: [
        ["المعالج", "Apple M1 Pro / M2 فما فوق، أو Intel Core i7 / Ryzen 7 مع كرت NVIDIA GTX 1660 فما فوق"],
        ["الذاكرة", "١٦ جيجا"],
        ["الإنترنت", "سرعة رفع ٢٠ ميغابت"],
        ["الكاميرا", "كاميرا تدعم 4K"],
      ] },
      { title: "الجوّال — أندرويد", rows: [
        ["النظام", "أندرويد ٨ فما فوق"],
        ["الذاكرة", "٣ جيجا على الأقلّ (٤ جيجا مستحسن)"],
        ["المعالج", "Snapdragon 665 أو Helio G85 أو Exynos 9611 فما فوق (أغلب جوّالات ٢٠٢٠ وما بعد)"],
        ["الإنترنت", "سرعة رفع ٤ ميغابت (واي فاي أو 4G مستقرّ)"],
        ["نصيحة", "شغّل الجوّال على الشاحن وعلى حامل ثابت في الدروس الطويلة"],
      ] },
    ],
    faqs: [
      { q: "اشتريت؟ من وين أحمّل آخر تحديث؟", a: "من «حسابي»: تدخل بالإيميل اللي اشتريت فيه، يوصلك رمز على بريدك، وتلقى كلّ مشترياتك بآخر نسخة لكلّ جهاز — ويندوز وماك وأندرويد. حمّلها متى ما بغيت، والتحديثات مجّانيّة لنسختك.", link: { label: "افتح «حسابي» وحمّل آخر نسخة", href: "/account/" } },
      { q: "هل أحتاج خبرة تقنيّة؟", a: "لا. البرنامج عربيّ وأزراره كبيرة وواضحة: تختار الكتاب، تكتب اسم الشيخ، وتضغط «بثّ مباشر». وإذا احتجت أحد يضبطه معك راسلني." },
      { q: "على أيّ جهاز يشتغل؟", a: "ويندوز وماك ولينكس وأندرويد — تنزّلها من صفحة طلبك بعد الشراء من هنا (أندرويد ملفّ APK، وقريباً على Google Play). والآيفون والآيباد تطبيق مستقلّ يُشترى من App Store. شوف «المتطلّبات» تحت." },
      { q: "كيف أثبّت نسخة الأندرويد؟", a: "نزّل ملفّ APK من صفحة طلبك على الجوّال وافتحه. أوّل مرّة يطلب الجوّال السماح بالتثبيت من المتصفّح: اضغط «الإعدادات» ثمّ فعّل «السماح من هذا المصدر» وارجع اضغط «تثبيت»." },
      { q: "كيف أثبّت نسخة لينكس؟", a: "على أوبونتو وديبيان ومنت: نزّل ملفّ deb وافتحه بـ«تثبيت البرمجيات» (أو: sudo apt install ./BathAlDurus-linux-amd64.deb). على غيرها: نزّل AppImage، فعّل «السماح بتشغيله كبرنامج» من خصائصه، وافتحه. أوّل تشغيل اضغط «جهّز المحرّك» مرّة وحدة واكتب كلمة مرور جهازك — يثبّت اللي يحتاجه البرنامج تلقائيّاً." },
      { q: "كيف أبثّ درساً علميّاً مباشراً من المسجد؟", a: "تحتاج كمبيوتر أو جوّال، وكاميرا (أو كاميرا الجوّال)، ومايك لاسلكيّ للشيخ، وإنترنت ثابت. في البرنامج تختار الكتاب، تكتب اسم الشيخ وعنوان الدرس، تلصق مفتاح البثّ من يوتيوب أو فيسبوك أو تيليجرام مرّة وحدة، وتضغط «بثّ مباشر»." },
      { q: "أقدر أسجّل الدرس بدون بثّ مباشر؟", a: "نعم. نفس المشاهد والكتاب واسم الشيخ، وتضغط «تسجيل» بدل «بثّ مباشر» فيُحفظ الدرس كاملاً على جهازك بجودة Full HD أو 4K لترفعه لاحقاً. وإذا بثّيت، يُسجَّل الدرس مع البثّ تلقائيّاً." },
      { q: "هل فيه تطبيق لبثّ الدروس من الجوّال؟", a: "نعم: نسخة أندرويد تنزّلها من صفحة طلبك، وتطبيق مستقلّ للآيفون والآيباد في App Store. تضع الجوّال على حامل، وتختار الكتاب، وتكتب اسم الشيخ، وتبثّ." },
      { q: "أقدر أتحكّم بالبثّ من جوال ثاني؟", a: "نعم. في البرنامج اضغط «اعرض الباركود» وامسحه بكاميرا أيّ جوال (آيفون أو أندرويد) على نفس الواي فاي أو نقطة الاتّصال — تفتح صفحة تحكّم مباشرة بلا تطبيق ولا تسجيل دخول: المشاهد، الصفحات، شريط القراءة، البثّ والتسجيل. البثّ والتسجيل يحتاجان ضغطة مطوّلة حتى ما ينضغطان بالغلط. يشتغل الآن في الكمبيوتر والأندرويد." },
      { q: "يصلح للمحاضرات والدورات العلميّة؟", a: "نعم: الدروس والمحاضرات والدورات العلميّة وحلقات التحفيظ والخطب — أيّ مجلس فيه متحدّث، مع كتاب أو بدونه." },
      { q: "هل يحتاج برنامج OBS؟", a: "البرنامج يستخدم محرّك OBS المجّانيّ مفتوح المصدر في الخلفيّة — ما تحتاج تفتحه ولا تفهمه أبداً. على ويندوز المحرّك داخل ملفّ التثبيت نفسه، وعلى ماك تثبّته مرّة وحدة بزرّ من داخل البرنامج." },
      { q: "تطلع رسالة تحذير أوّل ما أفتحه؟", a: "طبيعيّ في أوّل تشغيل: على ويندوز اضغط «مزيد من المعلومات» ثمّ «تشغيل على أيّ حال»، وعلى ماك: انقل البرنامج لمجلّد «التطبيقات» وافتحه مرّة (تطلع رسالة، اضغط «موافق»)، ثمّ افتح «إعدادات النظام» ← «الخصوصية والأمن»، انزل تحت واضغط «فتح على أيّ حال». مرّة وحدة فقط." },
      { q: "هل الطريقة مجّانيّة؟", a: "نعم، شرحت الطريقة كاملة مجّاناً على يوتيوب مع حقيبة أوامر لكلود لمن يحبّ يسوّيها بنفسه. البرنامج للي يبي الاختصار: كل شي جاهز من أوّل يوم." },
      { q: "على كم جهاز أقدر أستخدمه؟", a: "رابط طلبك يفتح على أجهزتك (حتى ٥ أجهزة)، وتنزّل النسخ اللي تحتاجها منه. للجمعيّات بأكثر من مقرّ راسلني." },
      { q: "ضيّعت رابط التحميل؟", a: "ولا يهمّك: ادخل «حسابي» بإيميلك وتلقى طلبك وملفّاته بآخر نسخة. الطلب لك دائماً وتنزّل منه البرنامج وتحديثاته متى ما بغيت.", link: { label: "حسابي", href: "/account/" } },
      { q: "إذا نزل تحديث؟", a: "التحديثات مجّانيّة لنسختك، وتنزّلها من «حسابي» (أو من نفس صفحة طلبك)." },
    ],
    seo: {
      title: "بث الدروس العلمية وتصويرها وتسجيلها — بدون فريق.",
      paras: [
        "أغلب الدروس العلميّة في المساجد تُصوَّر بجوّال على حامل: صورة بعيدة، وصوت فيه صدى، والكتاب اللي يشرحه الشيخ ما يظهر للمشاهد. والحلّ المعتاد فريق تصوير ومونتير وبرامج بثّ معقّدة — وهذا ما يتوفّر لكلّ مسجد أو جمعيّة.",
        "«برنامج بث الدروس العلمية» يختصر هذا كلّه: كاميرا ومايك وجهاز واحد. البرنامج يرتّب الشاشة لحاله — الشيخ في جهة، وصفحات الكتاب من المكتبة الشاملة في الجهة الثانية، واسم المتحدّث وعنوان الدرس وشعار الجهة — ويبثّ مباشرة على يوتيوب أو فيسبوك أو تيليجرام، ويسجّل الدرس كاملاً على الجهاز.",
        "يناسب البثوث العلميّة الأسبوعيّة في الجوامع، وتصوير الدروس العلميّة والمحاضرات والدورات لرفعها لاحقاً، ودروس المعلّمين وطلّاب العلم عن بعد. عربيّ بالكامل، وأزراره كبيرة وواضحة لأيّ أحد — حتى لو أوّل مرّة يبثّ.",
        "وهو تطبيق بث الدروس على الجوّال أيضاً: نسخة أندرويد من نفس الطلب، وتطبيق للآيفون والآيباد في App Store — فتصوّر الدرس وتبثّه من جوّالك على حامل، بنفس المشاهد واسم الشيخ والكتاب.",
      ],
    },
  },
  // استوديو المعلم (١٤ ديسمبر ٢٠٢٦): برنامج مستقلّ عن بث الدروس — الكود في «/Volumes/1 TB/استوديو المعلم/».
  // السعر حسب الدولة في shop_products (teacher-studio + teacher-studio@t0/t2/t3/t4، نفس فئات بث الدروس)،
  // والملفّات (ويندوز/ماك موثّق/أندرويد APK) في صفّ teacher-studio. الآيفون والآيباد بانتظار موافقة آبل
  // (التطبيق 6846284188) — بعد الموافقة أضف بطاقة ios برابطه (href) هنا.
  {
    sku: "teacher-studio",
    slug: "teacher-studio",
    name: "استوديو المعلم",
    kicker: "للمعلّمين والمعلّمات — للبثّ وتسجيل الدروس",
    tagline: "اشرح درسك واكتب عليه وسجّله — شاشة وحدة، وما تراه هو ما يراه طلّابك.",
    sub: "برنامج عربيّ بسيط للمعلّم: تفتح ملفّ الدرس، تكتب عليه بالقلم، تختار المشهد، ثمّ تسجّل الدرس أو تبثّه مباشرة — بدون برامج معقّدة ولا فريق.",
    proof: [
      { n: "٤", l: "مشاهد بلمسة" },
      { n: "٥", l: "ألوان للقلم مع التمييز والممحاة" },
      { n: "1080p", l: "تسجيل الدرس فيديو على جهازك" },
      { n: "٣", l: "أجهزة بشراء واحد: ويندوز · ماك · أندرويد" },
    ],
    contrast: {
      before: [
        "برنامج للعرض، وبرنامج للتسجيل، وبرنامج للبثّ",
        "تشرح على الورقة والكاميرا ما تلتقط كتابتك",
        "إعدادات كثيرة قبل كلّ درس",
        "المعلّمة اللي ما تبي تظهر تتردّد تسجّل",
      ],
      after: [
        "شاشة وحدة: الملفّ والقلم والكاميرا والتسجيل",
        "تكتب على الصفحة وتظهر كتابتك في التسجيل لحظتها",
        "اسمك ومادّتك وعنوان الدرس مرّة وحدة وتبقى",
        "«صوت فقط»: الكاميرا تنطفئ ويظهر شعارك أو أوّل حرف من اسمك",
      ],
    },
    stack: {
      title: "كلّ هذا بدفعة واحدة",
      items: [
        "البرنامج على ويندوز وماك وأندرويد",
        "٤ مشاهد: المعلّم والمادّة، المادّة، المعلّم، السبورة",
        "الكتابة على الصفحة بالقلم: ألوان وتمييز وممحاة",
        "«صوت فقط» للمعلّمات ولمن لا يحبّ الظهور",
        "هويّتك: اسمك ومادّتك وشعارك ولونك على الشاشة",
        "تسجيل الدرس فيديو، وبثّ مباشر بمفتاح البثّ",
        "التحديثات مجّاناً لنسختك من «حسابي»",
      ],
      note: "تطبيق الآيفون والآيباد مستقلّ في App Store — قريباً.",
    },
    icon: "",
    iconImg: "/shop/teacher-studio/icon.png",
    shots: [
      { src: "/shop/teacher-studio/shot-pen.jpg", alt: "مشهد المعلّم والمادّة: الكتابة بالقلم على صفحة الدرس مع شعار المعلّمة" },
      { src: "/shop/teacher-studio/shot-board.jpg", alt: "مشهد السبورة البيضاء مع المعلّم في الزاوية" },
      { src: "/shop/teacher-studio/shot-audio.jpg", alt: "«صوت فقط»: الكاميرا مطفأة وأوّل حرف من الاسم مكانها" },
      { src: "/shop/teacher-studio/shot-material.jpg", alt: "مشهد المادّة وحدها بالكتابة والتمييز" },
    ],
    fallbackPrice: 299,
    format: "ويندوز · ماك · أندرويد — تنزيل فوريّ بعد الدفع",
    platforms: [
      { key: "windows", name: "ويندوز", note: "ويندوز ١٠ و١١" },
      { key: "mac", name: "ماك", note: "أجهزة آبل وإنتل — موقّع وموثّق من آبل" },
      { key: "android", name: "أندرويد", note: "ملفّ APK للتابلت والجوّال" },
      // «قريباً» حتى توافق آبل؛ بعد الموافقة احذف soon وضع href: "https://apps.apple.com/app/id6846284188"
      { key: "ios", name: "آيفون · آيباد", note: "تطبيق مستقلّ في App Store", soon: "قريباً" },
    ],
    inside: [
      { title: "افتح ملفّ درسك", text: "PDF أو صور، أو عرض باوربوينت وكي‌نوت يتحوّل صفحات — وتقلّب الصفحات وأنت تشرح." },
      { title: "اكتب على الصفحة", text: "قلم وقلم تمييز وممحاة بخمسة ألوان. كتابتك تظهر في التسجيل والبثّ لحظة كتابتها، وتبقى على كلّ صفحة حتى ترجع لها." },
      { title: "صفحتين وتكبير", text: "افتح الكتاب صفحتين جنب بعض مثل ما هو بيدك، وكبّر أيّ جزء من الصفحة بإصبعين واكتب عليه — والتسجيل والبثّ يكبّران معك والنصّ يبقى واضحاً." },
      { title: "أربعة مشاهد بلمسة", text: "المعلّم والمادّة، المادّة وحدها، المعلّم وحده، والسبورة البيضاء — والكاميرا دائرة في الزاوية." },
      { title: "«صوت فقط»", text: "الكاميرا تنطفئ تماماً، ويظهر شعارك أو أوّل حرف من اسمك مكانها بنبض مع صوتك — للمعلّمات ولمن لا يحبّ الظهور." },
      { title: "هويّتك على الشاشة", text: "اسمك ومادّتك وعنوان الدرس بخطّ عربيّ أنيق، بلون هويّتك وشعارك، وقوالب فاتحة وداكنة." },
      { title: "سجّل أو ابثّ", text: "زرّ «تسجيل» يحفظ الدرس فيديو على جهازك، و«بثّ» يرسله مباشرة لمنصّتك بمفتاح البثّ. والصوت من المايك كما هو، بلا إعدادات." },
    ],
    forWho: [
      "المعلّم والمعلّمة اللي يسجّلون شرح الدروس لطلّابهم",
      "دروس التقوية والدروس الخصوصيّة عن بعد",
      "المدارس اللي تبي تبثّ حصصها أو تسجّلها",
      "صنّاع المحتوى التعليميّ على يوتيوب وتيليجرام",
    ],
    steps: [
      "تدفع، ويوصلك رابط طلبك على بريدك.",
      "تنزّل نسخة جهازك: ويندوز أو ماك أو أندرويد.",
      "تكتب اسمك ومادّتك مرّة وحدة، وتفتح ملفّ الدرس.",
      "تختار المشهد وتضغط «تسجيل» أو «بثّ».",
    ],
    faqs: [
      { q: "اشتريت؟ من وين أحمّل آخر تحديث؟", a: "من «حسابي»: تدخل بالإيميل اللي اشتريت فيه، يوصلك رمز على بريدك، وتلقى طلبك بآخر نسخة لكلّ جهاز. التحديثات مجّانيّة لنسختك.", link: { label: "افتح «حسابي»", href: "/account/" } },
      { q: "هل أحتاج خبرة تقنيّة؟", a: "لا. شاشة وحدة بأزرار واضحة: تفتح الملفّ، تكتب عليه، وتضغط «تسجيل». ولو احتجت أحد يضبطه معك راسلني." },
      { q: "على أيّ جهاز يشتغل؟", a: "الشراء من هنا يعطيك ثلاث نسخ: ويندوز وماك وأندرويد (ملفّ APK للتابلت والجوّال). وتطبيق الآيفون والآيباد مستقلّ في App Store — قريباً." },
      { q: "أقدر أسجّل بدون ما أظهر؟", a: "نعم. «صوت فقط» يطفئ الكاميرا تماماً، ويعرض شعارك أو أوّل حرف من اسمك مكانها مع نبض يتحرّك مع صوتك." },
      { q: "وين ينحفظ الدرس المسجّل؟", a: "على جهازك فيديو عالي الدقّة جاهز ترفعه ليوتيوب أو تيليجرام أو ترسله لطلّابك." },
      { q: "تطلع رسالة تحذير أوّل ما أثبّته على ويندوز؟", a: "ممكن تطلع شاشة زرقاء «Windows protected your PC» في أوّل تشغيل: اضغط «مزيد من المعلومات» ثمّ «تشغيل على أيّ حال». مرّة وحدة فقط. على ماك ما يطلع تحذير: البرنامج موقّع وموثّق من آبل — انقله لمجلّد «التطبيقات» وافتحه." },
      { q: "كيف أثبّت نسخة الأندرويد؟", a: "نزّل ملفّ APK من صفحة طلبك على الجهاز وافتحه. أوّل مرّة يطلب السماح بالتثبيت من المتصفّح: اضغط «الإعدادات» وفعّل «السماح من هذا المصدر»، ثمّ ارجع واضغط «تثبيت»." },
      { q: "هل يجمع البرنامج بياناتي؟", a: "لا. بلا حساب ولا إعلانات، وملفّاتك وكتابتك وتسجيلاتك تبقى على جهازك." },
      { q: "على كم جهاز أقدر أستخدمه؟", a: "رابط طلبك يفتح على أجهزتك (حتى ٥ أجهزة)، وتنزّل منه النسخ اللي تحتاجها." },
    ],
  },
  // نسخة روسيا: صفحة /ru/lessons-broadcast/ وبرنامج روسيّ مستقلّ (فيه العربيّة أيضاً) — يُحوَّل لها زائر روسيا تلقائيّاً.
  // السعر في shop_products (sku lessons-broadcast-ru)، وملفّاتها نسخ «-ru» منفصلة عن النسخة العربيّة.
  {
    hidden: true,
    lang: "ru",
    sku: "lessons-broadcast-ru",
    slug: "lessons-broadcast-ru",
    name: "Трансляция исламских уроков",
    kicker: "Для мечетей, исламских организаций, преподавателей и студентов",
    tagline: "Ваш урок в прямом эфире. Профессионально. Одной кнопкой.",
    publicPath: "/ru/lessons-broadcast/",
    sub: "Простая программа, которая транслирует и записывает урок: лектор и книга на экране, библиотека «Шамиля» внутри и логотипы вашей организации — на YouTube, Facebook и Telegram одновременно. Интерфейс на русском и арабском.",
    icon: "📡",
    iconImg: "/shop/lessons-broadcast/icon.png",
    shots: [
      { src: "/shop/lessons-broadcast/shot-book.jpg", alt: "Сцена «книга и лектор»: раскрытая книга и золотая строка чтения" },
      { src: "/shop/lessons-broadcast/shot-page.jpg", alt: "Сцена «страница и лектор» с именем лектора" },
      { src: "/shop/lessons-broadcast/shot-speaker.jpg", alt: "Сцена «лектор»: мягкое размытие и градиент за именем" },
    ],
    fallbackPrice: 299,
    promo: {
      src: "/shop/lessons-broadcast/promo-ru.mp4",
      poster: "/shop/lessons-broadcast/promo-poster-ru.jpg",
      title: "Вы просили — я сделал.",
      text: "Моё видео о трансляции уроков собрало больше 100 комментариев с одной и той же просьбой — поэтому вместо сложных настроек я сделал готовую программу: выберите книгу, впишите имя шейха и нажмите «Прямой эфир». С компьютера или телефона.",
    },
    format: "Windows · Mac · Linux · Android — скачивание сразу после оплаты",
    platforms: [
      { key: "windows", name: "Windows", note: "Windows 10 и 11" },
      { key: "mac", name: "Mac", note: "macOS 12 и новее" },
      { key: "linux", name: "Linux", note: "Ubuntu, Debian, Mint и др. — AppImage или deb" },
      { key: "android", name: "Android", note: "APK-файл для телефона и планшета" },
      IOS_CARD,
    ],
    inside: [
      { title: "Библиотека «Шамиля» внутри", text: "Более 8500 книг на арабском: удобный просмотр, страницы печатного издания или аккуратный текст с нумерацией издания — а также любая PDF-книга с вашего компьютера, в том числе на русском." },
      { title: "Презентации PowerPoint", text: "Загрузите файл презентации (PowerPoint или Keynote), и он сразу готов: слайд рядом с лектором или слайд на весь экран — с увеличением и переключением слайдов прямо в программе." },
      { title: "Пульт с телефона", text: "Отсканируйте QR-код на экране программы вторым телефоном — iPhone или Android — и он станет пультом: переключайте сцены и страницы, двигайте строку чтения и запускайте эфир на расстоянии. Без приложения и входа, в той же сети Wi-Fi. На компьютере и Android." },
      { title: "Камера для встреч", text: "Весь экран — лектор, книга и оформление — появляется как камера в Zoom, Google Meet и Teams: объясняйте книгу на встрече так же, как в эфире. Пока на Mac." },
      { title: "Лектор и книга на экране", text: "Восемь готовых сцен: лектор, книга с лектором, страница целиком, раскрытая книга с перелистыванием, чтец, перед эфиром, перерыв и завершение." },
      { title: "Строка чтения", text: "Золотая полоса движется за чтецом строка за строкой, увеличение страницы — одним нажатием." },
      { title: "Исламский дизайн", text: "Цвета и геометрические орнаменты, рамка-михраб или цвета вашей организации; имя лектора появляется с анимацией." },
      { title: "Все платформы сразу", text: "YouTube, Facebook и Telegram одновременно, плюс полная запись урока на компьютер в Full HD или 4K." },
      { title: "Чистый звук автоматически", text: "Шумоподавление и выравнивание громкости без настроек, отдельный микрофон для чтеца." },
      { title: "Логотипы организации и спонсоров", text: "До шести логотипов в оригинальных цветах — появляются и скрываются одним нажатием." },
      { title: "Главы YouTube автоматически", text: "Тайм-коды разделов, которые прошёл лектор, готовы для вставки в описание видео." },
    ],
    forWho: [
      "Мечеть или исламская организация, которая хочет достойно публиковать уроки",
      "Студент, который снимает уроки своего шейха и выкладывает их",
      "Преподаватель, который объясняет книгу или матн ученикам дистанционно",
      "Медиа-ответственный, которому нужен стабильный эфир каждую неделю",
    ],
    steps: [
      "Оплачиваете картой или Apple Pay",
      "Скачиваете версию для Windows, Mac, Linux или Android со страницы заказа",
      "Выбираете книгу, пишете имя шейха и нажимаете «Прямой эфир»",
    ],
    specs: [
      { title: "Компьютер — Full HD", rows: [
        ["Система", "Windows 10 или 11 (64-бит) — или macOS 12 и новее"],
        ["Процессор", "Intel Core i5 8-го поколения, Ryzen 5 или Apple M1 и выше"],
        ["Память", "8 ГБ (лучше 16)"],
        ["Интернет", "Скорость отдачи от 6 Мбит/с (примерно столько же на каждую дополнительную платформу)"],
        ["Место на диске", "2 ГБ для программы + около 3 ГБ на каждый час записи"],
        ["Камера и звук", "Любая USB-камера или камера через карту захвата, беспроводной или USB-микрофон"],
      ] },
      { title: "Компьютер — 4K", rows: [
        ["Процессор", "Apple M1 Pro / M2 и выше, или Intel Core i7 / Ryzen 7 с видеокартой NVIDIA GTX 1660 и выше"],
        ["Память", "16 ГБ"],
        ["Интернет", "Скорость отдачи 20 Мбит/с"],
        ["Камера", "Камера с поддержкой 4K"],
      ] },
      { title: "Телефон — Android", rows: [
        ["Система", "Android 8 и новее"],
        ["Память", "Не менее 3 ГБ (рекомендуется 4 ГБ)"],
        ["Процессор", "Snapdragon 665, Helio G85 или Exynos 9611 и выше (большинство телефонов 2020 года и новее)"],
        ["Интернет", "Скорость отдачи 4 Мбит/с (Wi-Fi или стабильный 4G)"],
        ["Совет", "В длинных уроках держите телефон на зарядке и на устойчивом штативе"],
      ] },
    ],
    faqs: [
      { q: "Нужен ли технический опыт?", a: "Нет. Кнопки крупные и понятные: выбираете книгу, пишете имя шейха и нажимаете «Прямой эфир». Интерфейс на русском, с переключением на арабский." },
      { q: "Книги на русском есть?", a: "Библиотека «Шамиля» — это книги на арабском. Любую книгу в PDF, в том числе на русском, можно открыть со своего компьютера и показать в эфире." },
      { q: "На каких устройствах работает?", a: "Windows, Mac, Linux и Android (APK-файл со страницы заказа). Смотрите «Системные требования» выше." },
      { q: "Как установить версию для Android?", a: "Скачайте APK со страницы заказа на телефоне и откройте его. В первый раз телефон попросит разрешить установку из браузера: нажмите «Настройки», включите «Разрешить из этого источника» и вернитесь к «Установить»." },
      { q: "Как установить на Linux?", a: "На Ubuntu, Debian или Mint скачайте файл .deb и откройте его через «Установку приложений» (или: sudo apt install ./BathAlDurus-linux-amd64.deb). На других дистрибутивах скачайте AppImage, разрешите запуск как программы в его свойствах и откройте. При первом запуске один раз нажмите «Установить движок» и введите пароль компьютера." },
      { q: "Как провести прямую трансляцию урока из мечети?", a: "Нужны компьютер или телефон, камера, беспроводной микрофон для шейха и стабильный интернет. В программе выберите книгу, впишите имя шейха и тему урока, один раз вставьте ключ трансляции YouTube, Facebook или Telegram и нажмите «Прямой эфир»." },
      { q: "Нужна ли программа OBS?", a: "Программа использует бесплатный движок OBS с открытым исходным кодом в фоне — открывать его не нужно. В Windows движок уже внутри установщика, на Mac он устанавливается один раз кнопкой из программы." },
      { q: "При первом запуске появляется предупреждение?", a: "Это нормально: в Windows нажмите «Подробнее» → «Выполнить в любом случае», на Mac — перенесите программу в «Программы», откройте её один раз (появится сообщение, нажмите «OK»), затем «Системные настройки» → «Конфиденциальность и безопасность», прокрутите вниз и нажмите «Всё равно открыть». Только один раз." },
      { q: "На скольких устройствах можно использовать?", a: "Ссылка на заказ открывается на ваших устройствах (до 5). Для организаций с несколькими филиалами — напишите мне." },
      { q: "Потеряли ссылку на скачивание?", a: "Откройте ibrahimsaud.com/shop/thanks/, введите email — и ссылка на заказ придёт снова. Заказ ваш навсегда: программа и обновления скачиваются оттуда в любое время." },
      { q: "А обновления?", a: "Обновления для вашей версии бесплатны и скачиваются с той же страницы заказа." },
    ],
  },
  // النسخة الإنجليزيّة: صفحة /en/lessons-broadcast/ وبرنامج إنجليزيّ مستقلّ (فيه العربيّة أيضاً) — لزائر خارج الدول العربيّة
  // متصفّحه بلا عربيّة. السعر في shop_products (lessons-broadcast-en + فئات الدول @t2/@t3/@t4 بأسعار العربيّة نفسها).
  {
    hidden: true,
    lang: "en",
    sku: "lessons-broadcast-en",
    slug: "lessons-broadcast-en",
    name: "Islamic Lessons Broadcast",
    kicker: "For mosques, Islamic centers, teachers and students of knowledge",
    tagline: "Your lesson, live. Professional. One button.",
    publicPath: "/en/lessons-broadcast/",
    sub: "Simple software that streams and records the lesson: the teacher and the book on screen, the Shamela library built in, and your organization's logos — on YouTube, Facebook and Telegram at once. Interface in English and Arabic.",
    icon: "📡",
    iconImg: "/shop/lessons-broadcast/icon.png",
    shots: [
      { src: "/shop/lessons-broadcast/shot-book.jpg", alt: "\"Book and teacher\" scene: an open book with a golden reading line" },
      { src: "/shop/lessons-broadcast/shot-page.jpg", alt: "\"Page and teacher\" scene with the teacher's name" },
      { src: "/shop/lessons-broadcast/shot-speaker.jpg", alt: "\"Teacher\" scene: soft blur and a gradient behind the name" },
    ],
    fallbackPrice: 299,
    promo: {
      src: "/shop/lessons-broadcast/promo-en.mp4",
      poster: "/shop/lessons-broadcast/promo-poster-en.jpg",
      title: "You asked for it… so I built it.",
      text: "My lesson-streaming video got over 100 comments asking for the same thing — so instead of complicated setups, I built a ready program: pick the book, type the shaykh's name and press \"Go live\". From a computer or a phone.",
    },
    sale: { label: "Launch offer", until: "2026-12-01T21:00:00Z", was: { 149: 299, 99: 199, 79: 129, 49: 69 } },
    format: "Windows · Mac · Linux · Android — download right after payment",
    platforms: [
      { key: "windows", name: "Windows", note: "Windows 10 and 11" },
      { key: "mac", name: "Mac", note: "macOS 12 and later" },
      { key: "linux", name: "Linux", note: "Ubuntu, Debian, Mint and more — AppImage or deb" },
      { key: "android", name: "Android", note: "APK file for phones and tablets" },
      IOS_CARD,
    ],
    inside: [
      { title: "The Shamela library built in", text: "More than 8,500 Arabic books: a clean reader, the printed edition's pages or neat text with the edition's page numbers — plus any PDF book from your computer, in any language." },
      { title: "PowerPoint slides in one click", text: "Upload your presentation (PowerPoint or Keynote) and it plays right away: the slide beside the teacher, or the slide alone full screen — zoom in and move between slides from the program." },
      { title: "Phone remote", text: "Scan a QR code on the program's screen with a second phone — iPhone or Android — and it becomes a remote: switch scenes and pages, move the reading line and start the stream from across the room. No app, no sign-in, same Wi-Fi. On computer and Android." },
      { title: "Camera for meetings", text: "The whole screen — the teacher, the book and the design — shows up as a camera in Zoom, Google Meet and Teams, so you can teach the book in a meeting just like on the stream. On Mac for now." },
      { title: "The teacher and the book on screen", text: "Eight ready scenes: teacher, book with teacher, full page, an open book that turns its pages, reciter, before the lesson, break, and closing." },
      { title: "Reading line", text: "A golden bar follows the reader line by line, and zooms into the page with one tap." },
      { title: "Islamic design", text: "Islamic colors and geometric patterns, a mihrab frame or your organization's colors; the teacher's name appears with a smooth animation." },
      { title: "Every platform at once", text: "YouTube, Facebook and Telegram together, plus a full recording of the lesson on your computer in Full HD or 4K." },
      { title: "Clean sound automatically", text: "Noise removal and level balancing with no settings, and a separate microphone for the reciter." },
      { title: "Organization and sponsor logos", text: "Up to six logos in their original colors — shown and hidden with one tap." },
      { title: "YouTube chapters automatically", text: "Timestamps for the sections the teacher covered, ready to paste into the video description." },
    ],
    forWho: [
      "A mosque or Islamic center that wants to publish its lessons properly",
      "A student who films his shaykh's lessons and shares them",
      "A teacher explaining a book or a matn to students remotely",
      "A media volunteer who needs a reliable stream every week",
    ],
    steps: [
      "Pay by card or Apple Pay",
      "Download the Windows, Mac, Linux or Android version from your order page",
      "Choose the book, type the shaykh's name and press \"Go live\"",
    ],
    specs: [
      { title: "Computer — Full HD", rows: [
        ["System", "Windows 10 or 11 (64-bit) — or macOS 12 and later"],
        ["Processor", "8th-gen Intel Core i5, Ryzen 5 or Apple M1 and above"],
        ["Memory", "8 GB (16 is better)"],
        ["Internet", "Upload speed of 6 Mbps or more (about the same again for each extra platform)"],
        ["Storage", "2 GB for the program + about 3 GB per hour of recording"],
        ["Camera & sound", "Any USB camera or a camera through a capture card, and a wireless or USB microphone"],
      ] },
      { title: "Computer — 4K", rows: [
        ["Processor", "Apple M1 Pro / M2 and above, or Intel Core i7 / Ryzen 7 with an NVIDIA GTX 1660 or better"],
        ["Memory", "16 GB"],
        ["Internet", "Upload speed of 20 Mbps"],
        ["Camera", "A 4K-capable camera"],
      ] },
      { title: "Phone — Android", rows: [
        ["System", "Android 8 and later"],
        ["Memory", "At least 3 GB (4 GB recommended)"],
        ["Processor", "Snapdragon 665, Helio G85 or Exynos 9611 and above (most phones from 2020 onward)"],
        ["Internet", "Upload speed of 4 Mbps (Wi-Fi or a stable 4G connection)"],
        ["Tip", "For long lessons keep the phone charging and on a steady tripod"],
      ] },
    ],
    faqs: [
      { q: "Do I need technical experience?", a: "No. The buttons are large and clear: choose the book, type the shaykh's name and press \"Go live\". The interface is in English, with a switch to Arabic." },
      { q: "Are there books in English?", a: "The Shamela library is Arabic books. Any PDF book, including English ones, can be opened from your computer and shown on the stream." },
      { q: "Which devices does it run on?", a: "Windows, Mac, Linux and Android (an APK file from your order page). See \"Requirements\" above." },
      { q: "How do I install the Android version?", a: "Download the APK from your order page on the phone and open it. The first time, the phone asks you to allow installs from the browser: tap \"Settings\", turn on \"Allow from this source\" and go back to \"Install\"." },
      { q: "How do I install it on Linux?", a: "On Ubuntu, Debian or Mint download the .deb and open it with \"Software Install\" (or run: sudo apt install ./BathAlDurus-linux-amd64.deb). On other distributions download the AppImage, allow it to run as a program from its Properties, and open it. On first launch press \"Set up the engine\" once and enter your computer password — it installs what the program needs." },
      { q: "How do I stream a lesson live from the mosque?", a: "You need a computer or phone, a camera, a wireless microphone for the shaykh and a stable internet connection. In the program choose the book, enter the shaykh's name and the lesson title, paste your YouTube, Facebook or Telegram stream key once, and press \"Go live\"." },
      { q: "Do I need OBS?", a: "The program uses the free, open-source OBS engine in the background — you never need to open it. On Windows the engine is inside the installer; on Mac it installs once with a button in the program." },
      { q: "I get a warning the first time I open it?", a: "That's normal: on Windows click \"More info\" → \"Run anyway\"; on Mac move the program to Applications, open it once (a message appears, click \"OK\"), then go to System Settings → Privacy & Security, scroll down and click \"Open Anyway\". Only once." },
      { q: "On how many devices can I use it?", a: "Your order link opens on your own devices (up to 5). For organizations with several branches — message me." },
      { q: "Lost your download link?", a: "Open ibrahimsaud.com/shop/thanks/, enter your email and the order link is sent again. The order is yours for good: the program and its updates download from there any time." },
      { q: "Is it a subscription?", a: "No. One payment and it's yours — no monthly or yearly fees. Updates for your version are free from the same order page." },
    ],
  },
  {
    hidden: true,
    sku: "ai-idea-to-launch",
    slug: "ai-idea-to-launch",
    name: "من الفكرة للنشر",
    kicker: "دورة مباشرة — دفعة التأسيس",
    tagline: "اطلع بموقعك منشوراً باسمك. بالذكاء الاصطناعي.",
    sub: "دورة عمليّة مباشرة: من فكرة في راسك إلى موقع شغّال على دومينك، بالأدوات اللي أشتغل فيها كلّ يوم.",
    icon: "🚀",
    fallbackPrice: 399,
    format: "جلسات مباشرة + تسجيلاتها",
    inside: [
      { title: "جلسات مباشرة", text: "نبني مع بعض خطوة خطوة، وأجاوب أسئلتك على شغلك أنت." },
      { title: "التسجيلات كاملة", text: "كلّ جلسة مسجّلة ترجع لها وقت ما تبي." },
      { title: "قوالب وأوامر جاهزة", text: "البرومبتات والقوالب اللي أستخدمها فعلاً." },
    ],
    forWho: ["صاحب مشروع يبي موقعه بنفسه", "مستقلّ يبي يضيف خدمة جديدة", "أيّ أحد عنده فكرة ويبي يطلقها"],
    steps: ["تحجز مقعدك", "يوصلك موعد الدفعة ورابط الجلسات", "تطلع بموقعك منشوراً"],
    faqs: [{ q: "متى تبدأ؟", a: "يُعلن الموعد لمّا تكتمل مقاعد دفعة التأسيس." }],
    presale: true,
  },
];

// النسخة العالميّة بلغات الحملة: صفحة لكل لغة (/<code>/lessons-broadcast/) تبيع lessons-broadcast-en بأسعار الدول نفسها،
// والمحتوى من src/lib/shopIntl/<code>.json، والإعلان بلغتها promo-<code>.mp4.
{
  const en = shopItems.find((i) => i.slug === "lessons-broadcast-en")!;
  for (const code of INTL_CODES) {
    const j = INTL[code].item;
    shopItems.push({
      ...en, lang: code, slug: `lessons-broadcast-${code}`, publicPath: `/${code}/lessons-broadcast/`,
      name: j.name, kicker: j.kicker, tagline: j.tagline, sub: j.sub, format: j.format,
      sale: en.sale && { ...en.sale, label: j.saleLabel || en.sale.label },
      platforms: [...j.platforms.flatMap((p) => p.key === "android" ? [LINUX_CARD, p] : [p]), IOS_CARD], inside: j.inside, forWho: j.forWho, steps: j.steps, specs: j.specs, faqs: j.faqs,
      promo: { src: `/shop/lessons-broadcast/promo-${code}.mp4`, poster: `/shop/lessons-broadcast/promo-poster-${code}.jpg`, title: j.promo.title, text: j.promo.text },
    });
  }
}

// الآيفون شراء مستقلّ من App Store (بسعره هناك) — الشراء من الموقع يعطي ويندوز وماك وأندرويد فقط.
// نوضّحه بلغة كل صفحة: ملاحظة بطاقة الآيفون، وسطر في لوحة الشراء، وسؤال في الأسئلة الشائعة.
const IOS_SEP: Record<string, { name?: string; label?: string; note: string; buy: string; q: string; a: string; incl?: string; sep?: string }> = {
  ar: { name: "آيفون وآيباد", label: "حمّله من App Store", note: "تطبيق مستقلّ — يُشترى من App Store", buy: "يشمل: ويندوز · ماك · لينكس · أندرويد. الآيفون والآيباد غير مشمولة — تطبيقها يُشترى منفصلاً من App Store.", q: "الشراء من هنا يشمل تطبيق الآيفون؟", a: "لا. الشراء من الموقع يعطيك ثلاث نسخ: ويندوز وماك وأندرويد. تطبيق الآيفون والآيباد يُباع من App Store نفسه، فهو شراء منفصل بسعره هناك. لو جهازك آيفون فقط، اشترِه من App Store مباشرة بدل الموقع.", incl: "بشراء واحد من هنا — الثلاث كلّها", sep: "شراء منفصل" },
  en: { incl: "One purchase here — all four", sep: "Separate purchase", note: "Separate app — sold on the App Store", buy: "Includes Windows · Mac · Linux · Android. iPhone & iPad are not included — that app is bought separately on the App Store.", q: "Does this purchase include the iPhone app?", a: "No. Buying here gives you the Windows, Mac and Android versions. The iPhone and iPad app is a separate purchase on the App Store." },
  ru: { note: "Отдельное приложение — продаётся в App Store", buy: "iPhone и iPad: отдельное приложение, покупается в App Store — в эту покупку не входит.", q: "Входит ли в покупку приложение для iPhone?", a: "Нет. Покупка здесь даёт версии для Windows, Mac и Android. Приложение для iPhone и iPad покупается отдельно в App Store." },
  fr: { note: "Application séparée — vendue sur l’App Store", buy: "iPhone et iPad : application séparée, achetée sur l’App Store — non incluse ici.", q: "L’achat inclut-il l’application iPhone ?", a: "Non. L’achat ici vous donne les versions Windows, Mac et Android. L’application iPhone et iPad s’achète séparément sur l’App Store." },
  de: { note: "Separate App – im App Store erhältlich", buy: "iPhone und iPad: separate App, Kauf im App Store – hier nicht enthalten.", q: "Ist die iPhone-App im Kauf enthalten?", a: "Nein. Mit dem Kauf hier erhalten Sie die Versionen für Windows, Mac und Android. Die App für iPhone und iPad wird separat im App Store gekauft." },
  tr: { note: "Ayrı uygulama — App Store’dan satın alınır", buy: "iPhone ve iPad: ayrı bir uygulamadır, App Store’dan satın alınır — bu satın almaya dahil değildir.", q: "Satın alma iPhone uygulamasını da kapsıyor mu?", a: "Hayır. Buradan satın alma Windows, Mac ve Android sürümlerini kapsar. iPhone ve iPad uygulaması App Store’dan ayrıca satın alınır." },
  id: { note: "Aplikasi terpisah — dibeli di App Store", buy: "iPhone & iPad: aplikasi terpisah, dibeli di App Store — tidak termasuk di sini.", q: "Apakah pembelian ini termasuk aplikasi iPhone?", a: "Tidak. Pembelian di sini mencakup versi Windows, Mac, dan Android. Aplikasi iPhone dan iPad dibeli terpisah di App Store." },
  ur: { note: "الگ ایپ — App Store سے خریدی جاتی ہے", buy: "آئی فون اور آئی پیڈ: الگ ایپ ہے جو App Store سے خریدی جاتی ہے — یہ اس خریداری میں شامل نہیں۔", q: "کیا اس خریداری میں آئی فون ایپ بھی شامل ہے؟", a: "نہیں۔ یہاں سے خریداری میں ونڈوز، میک اور اینڈرائیڈ ورژن ملتے ہیں۔ آئی فون اور آئی پیڈ ایپ App Store سے الگ خریدی جاتی ہے۔" },
  fa: { note: "اپلیکیشن جداگانه — از App Store خریداری می\u200cشود", buy: "آیفون و آیپد: اپلیکیشن جداگانه است و از App Store خریداری می\u200cشود — شامل این خرید نیست.", q: "آیا این خرید اپلیکیشن آیفون را هم شامل می\u200cشود؟", a: "نخیر. با خرید از اینجا نسخه\u200cهای ویندوز، مک و اندروید را دریافت می\u200cکنید. اپلیکیشن آیفون و آیپد جداگانه از App Store خریداری می\u200cشود." },
  ps: { note: "جلا اپلیکیشن — له App Store څخه اخیستل کېږي", buy: "آیفون او آیپډ: جلا اپلیکیشن دی چې له App Store څخه اخیستل کېږي — په دې پېرود کې نه دی شامل.", q: "ایا دا پېرود د آیفون اپلیکیشن هم لري؟", a: "نه. له دې ځایه په پېرود سره د ونډوز، مک او اندروید نسخې ترلاسه کوئ. د آیفون او آیپډ اپلیکیشن په جلا توګه له App Store څخه اخیستل کېږي." },
  ckb: { note: "ئەپێکی جیاوازە — لە App Store دەکڕدرێت", buy: "ئایفۆن و ئایپاد: ئەپێکی جیاوازە و لە App Store دەکڕدرێت — لەم کڕینەدا نییە.", q: "ئایا ئەم کڕینە ئەپی ئایفۆنیش دەگرێتەوە؟", a: "نەخێر. بە کڕین لێرە وەشانی ویندۆز و ماک و ئەندرۆید وەردەگریت. ئەپی ئایفۆن و ئایپاد بە جیا لە App Store دەکڕدرێت." },
};
for (const it of shopItems) {
  if (!it.platforms?.some((p) => p.key === "ios" && !p.soon)) continue;   // بطاقة «قريباً» تبقى كما هي (استوديو المعلم قبل موافقة آبل)
  const t = IOS_SEP[it.lang || "ar"] || IOS_SEP.en;
  it.platforms = it.platforms.map((p) => p.key === "ios" ? { ...IOS_CARD, name: t.name || IOS_CARD.name, hrefLabel: t.label || IOS_CARD.hrefLabel, note: t.note } : p);
  it.buyNote = t.buy;
  it.platCaptions = t.incl && t.sep ? { incl: t.incl, sep: t.sep } : undefined;
  const at = it.lang && it.lang !== "ar" ? 2 : 3;   // العربيّة: بعد سؤال «حسابي» في الأوّل
  it.faqs = [...it.faqs.slice(0, at), { q: t.q, a: t.a }, ...it.faqs.slice(at)];
}

export const itemBySlug = (slug: string) => shopItems.find((i) => i.slug === slug);

// ── «قريباً» في المتجر (/shop/#soon) ─────────────────────────────────────
// منتجات لم تنزل بعد: لا سعر ولا موعد — فقط «سجّل إيميلك ونبلّغك أوّل ما ينزل».
// التسجيل يُحفظ عبر الدالّة shop_interest_add في جدول shop_interest (supabase/shop_interest.sql)،
// ويظهر عدد كلّ منتج وقائمته في «المتجر الرقميّ» باللوحة (26-dshop.js — DSH_SOON بنفس المفاتيح).
// المفتاح: حروف إنجليزيّة صغيرة وأرقام وشرطة فقط (٢–٤٠) — منتج جديد هنا لا يحتاج هجرة.
export type SoonItem = { key: string; kind: string; name: string; tagline: string; points: string[]; icon: "course" | "clips" | "ai"; image?: { src: string; alt: string } };
export const shopSoon: SoonItem[] = [
  {
    key: "course-lessons-broadcast",
    kind: "دورة أونلاين",
    name: "دورة بث وتصوير الدروس العلمية",
    tagline: "كيف تبثّ درس المسجد وتصوّره وتسجّله بنفسك — من الجوّال إلى غرفة الإعلام.",
    points: ["تجهيز الصوت والكاميرا والإنترنت في المسجد", "البثّ على يوتيوب وفيسبوك وتيليجرام معاً", "تسجيل الدرس وأرشفته ونشره بعد البثّ"],
    icon: "course",
  },
  {
    key: "lessons-publish",
    kind: "برنامج — بالذكاء الاصطناعي",
    name: "نشر الدروس العلمية",
    tagline: "دروسكم وخطبكم الطويلة تصير مقاطع قصيرة جاهزة للنشر — بدون مونتير.",
    points: ["فيديو أو صوت فقط: الدرس، المحاضرة، خطبة الجمعة", "الكلام مكتوب على الشاشة كلمة كلمة، والآية بالرسم العثمانيّ منسوخة من المصحف لا يكتبها الذكاء الاصطناعي", "قوالب إسلاميّة بالطول بشعار جهتك ولونها"],
    icon: "clips",
  },
  {
    key: "ai-dev-course",
    kind: "دورة أونلاين",
    name: "دورة التطوير بالذكاء الاصطناعي",
    tagline: "من فكرة إلى موقع أو تطبيق منشور باسمك — مع Claude، بدون ما تكتب كوداً بيدك.",
    points: ["دومين وقاعدة بيانات باسمك", "GitHub والنشر خطوة خطوة", "App Store وGoogle Play للتطبيقات"],
    icon: "ai",
    // لقطة حقيقيّة من درس الدورة نفسه (public/course/lesson-0-1.mp4 عند الثانية ٧٠)
    image: { src: "/v2/shop/ai-dev-course.jpg", alt: "إبراهيم سعود يشرح في أحد دروس دورة التطوير بالذكاء الاصطناعي" },
  },
];
export const SOON_RPC = `${SUPA_URL}/rest/v1/rpc/shop_interest_add`;
export const SOON_KEY = SUPA_KEY;

export type LiveProduct = { sku: string; price_sar: number; active: boolean };

let liveCache: Promise<Record<string, LiveProduct>> | null = null;

/** السعر الحيّ والتفعيل من shop_products (قراءة علنيّة للنشط فقط). */
export function fetchLive(): Promise<Record<string, LiveProduct>> {
  if (!liveCache) {
    liveCache = fetch(`${SUPA_URL}/rest/v1/shop_products?select=sku,price_sar,active`, {
      headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: LiveProduct[]) => Object.fromEntries(rows.map((r) => [r.sku, { ...r, price_sar: Number(r.price_sar) }])))
      .catch(() => ({}));
  }
  return liveCache;
}

export const sar = (n: number) => `${n.toLocaleString("ar-SA", { maximumFractionDigits: 2 })} ر.س`;

export function fmtSize(bytes: number): string {
  if (!bytes) return "";
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** نداء الدالّة الحافّة «shop». */
/** «حسابي» (/account/): دالّة shop-account المستقلّة عن الدفع — دخول برمز البريد، مكتبة المشتريات، التنزيل. */
export const ACCOUNT_FN = "https://rrerwhhxrjyzmnnjsfev.supabase.co/functions/v1/shop-account";
export async function accountCall<T = Record<string, unknown>>(action: string, body: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: T & { error?: string; relogin?: boolean } }> {
  try {
    const r = await fetch(ACCOUNT_FN, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
      body: JSON.stringify({ action, ...body }),
    });
    const data = await r.json().catch(() => ({ error: "ردّ غير متوقّع" }));
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "تعذّر الاتصال — تأكّد من الإنترنت وجرّب مرّة ثانية" } as T & { error?: string } };
  }
}

export async function shopCall<T = Record<string, unknown>>(action: string, body: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const r = await fetch(SHOP_FN, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
      body: JSON.stringify({ action, ...body }),
    });
    const data = await r.json().catch(() => ({ error: "ردّ غير متوقّع" }));
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "تعذّر الاتصال — تأكّد من الإنترنت وجرّب مرّة ثانية" } as T & { error?: string } };
  }
}
