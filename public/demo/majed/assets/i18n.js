/*
 * i18n.js — لغات الصفحة العامّة (التسجيل وصفحة المشارك). لوحة الإدارة عربيّة فقط.
 * ─────────────────────────────────────────────────────────────────────────
 * - المرجع: القاموس العربيّ هنا (فصحى رسميّة) + الإنجليزيّ. بقيّة اللغات في assets/lang/<code>.js
 *   وتُحمَّل عند اختيارها. أيّ مفتاح ناقص يرجع للإنجليزيّة ثمّ العربيّة.
 * - اللغة: ?lang=xx في الرابط ← المحفوظة ← لغة الجهاز ← العربيّة.
 * - النصّ في HTML: data-i18n="key" (المحتوى) و data-i18n-attr="placeholder:key;aria-label:key".
 * - المتغيّرات: {n} {name} … تُستبدل في t(key, {n: 3}).
 */
const LANGS = [
  { code: 'ar', name: 'العربية',          dir: 'rtl', en: 'Arabic' },
  { code: 'en', name: 'English',           dir: 'ltr', en: 'English' },
  { code: 'fr', name: 'Français',          dir: 'ltr', en: 'French' },
  { code: 'pt', name: 'Português',         dir: 'ltr', en: 'Portuguese' },
  { code: 'sw', name: 'Kiswahili',         dir: 'ltr', en: 'Swahili' },
  { code: 'ha', name: 'Hausa',             dir: 'ltr', en: 'Hausa' },
  { code: 'so', name: 'Soomaali',          dir: 'ltr', en: 'Somali' },
  { code: 'am', name: 'አማርኛ',              dir: 'ltr', en: 'Amharic' },
  { code: 'ur', name: 'اردو',              dir: 'rtl', en: 'Urdu' },
  { code: 'bn', name: 'বাংলা',              dir: 'ltr', en: 'Bengali' },
  { code: 'id', name: 'Bahasa Indonesia',  dir: 'ltr', en: 'Indonesian' },
  { code: 'tl', name: 'Filipino',          dir: 'ltr', en: 'Filipino' },
];
const I18N = { dict: {}, vars: {}, add(code, d) { this.dict[code] = d; } };

I18N.add('ar', {
  'meta.title': 'مسابقة الشيخ محمد بن عبدالله الماجد لحفظ السنة النبوية — التسجيل',
  'comp.short': 'مسابقة الماجد',
  'comp.full': 'مسابقة الشيخ محمد بن عبدالله الماجد لحفظ السنة النبوية',
  'org.name': 'جمعية الدعوة والإرشاد وتوعية الجاليات بمحافظة ثادق',
  'partner.name': 'مؤسسة الماجد الأهلية',
  'nav.home': 'الرئيسية', 'nav.paths': 'المسارات', 'nav.journey': 'مراحل المسابقة', 'nav.faq': 'الأسئلة الشائعة',
  'btn.me': 'صفحتي', 'btn.reg': 'سجّل الآن', 'btn.next': 'التالي', 'btn.back': 'رجوع', 'btn.close': 'إغلاق',
  'lang.label': 'اللغة', 'lang.title': 'اختر لغتك', 'lang.sub': 'تظهر صفحة التسجيل بالكامل باللغة التي تختارها.',
  'lang.note': 'ترجمة للمساعدة على التسجيل. تُعتمد البيانات المكتوبة كما هي.',
  'demo.bar': 'نسخة تجريبيّة: البيانات وهميّة وتُحفظ في متصفّحك فقط.', 'demo.admin': 'لوحة الإدارة ›',
  'hero.logoAlt': 'شعار مسابقة الشيخ محمد بن عبدالله الماجد لحفظ السنة النبوية بمحافظة ثادق',
  'hero.eyebrow': 'الأربعون النووية · محافظة ثادق ومراكزها',
  'hero.title': 'احفظ السنّة.<br>وعِش بها.',
  'hero.lead': 'مسابقة علميّة تربويّة لجميع الأعمار: الأطفال، والشباب، وكبار السنّ، والجاليات. حفظٌ وفهمٌ وتطبيق، بإشراف لجنة علميّة ولجان تحكيم مستقلّة.',
  'hero.regFree': 'سجّل الآن مجاناً', 'hero.know': 'تعرّف على مسارك ›',
  'stat.tracks': 'مسارات', 'stat.weeks': 'أسابيع', 'stat.seats': 'مقعداً', 'stat.exams': 'اختبارات',
  'paths.h': 'ستّة مسارات، ولكلّ متسابق مساره.',
  'paths.p': 'تختار ما تطمح إلى حفظه، ونقترح عليك المسار المناسب لعمرك ولغتك. يشارك كلّ متسابق في مسار واحد فقط.',
  'journey.h': 'مراحل المسابقة', 'journey.p': 'ثمانية أسابيع من التسجيل إلى الحفل الختاميّ.',
  'pillar.1.h': 'الحفظ', 'pillar.1.p': 'مقرّر واضح لكلّ مسار، ونسخة موحّدة تعتمدها اللجنة العلميّة.',
  'pillar.2.h': 'الفهم', 'pillar.2.p': 'شروح ميسّرة ومواد مرئيّة وصوتيّة تعين على فهم المعاني.',
  'pillar.3.h': 'التطبيق', 'pillar.3.p': 'ربط الحديث بالسلوك اليوميّ، لا الاقتصار على الحفظ.',
  'faq.h': 'الأسئلة الشائعة',
  'faq.1.q': 'هل التسجيل مجّانيّ؟', 'faq.1.a': 'نعم، التسجيل والمشاركة مجّانيّان بالكامل.',
  'faq.2.q': 'من يحقّ له المشاركة؟', 'faq.2.a': 'أهالي محافظة ثادق ومراكزها من الجنسين وبجميع الأعمار، والجاليات المقيمة فيها.',
  'faq.3.q': 'هل أستطيع اختيار مساري؟', 'faq.3.a': 'نقترح عليك المسار المناسب لعمرك ولغتك وطموحك، ولك أن تختار من المسارات المتاحة لك، ثمّ تعتمد إدارة المسابقة تسجيلك.',
  'faq.4.q': 'كيف تكون الاختبارات؟', 'faq.4.a': 'اختبارات مرحليّة إلكترونيّة خلال فترة الحفظ، ثمّ تصفية نهائيّة شفهيّة أمام لجان التحكيم، مع لجان مستقلّة للرجال وأخرى للنساء.',
  'faq.5.q': 'هل يمكنني تسجيل ابني أو ابنتي؟', 'faq.5.a': 'نعم. اختر «أسجّل ابني أو ابنتي» في الخطوة الأولى، وتكون بيانات التواصل لوليّ الأمر.',
  'faq.6.q': 'كيف تُستخدم بياناتي؟', 'faq.6.a': 'تُستخدم بياناتك لتنظيم المسابقة فقط: التسجيل، وتوزيع المجموعات، والتواصل معك بشأن الاختبارات والنتائج. ولا تُشارك مع أيّ جهة خارج الجمعيّة، ولا يطّلع عليها إلا فريق المسابقة بحسب مهامّه. ويحقّ لك طلب تعديلها أو حذفها بالتواصل معنا.',
  'faq.7.q': 'كيف أتواصل معكم للاستفسار؟', 'faq.7.a': 'يسعدنا تواصلك عبر واتساب أو الاتصال على {phone}، أو مراسلة بريد الجمعيّة {email}.',
  'faq.8.q': 'لا أتقن العربيّة، فهل أستطيع المشاركة؟', 'faq.8.a': 'نعم. مسار الجاليات مخصّص للناطقين بغير العربيّة، ومعه مساندة لغويّة لفهم المعاني. ويمكنك تغيير لغة هذه الصفحة من زرّ اللغة في الأعلى.',
  'cta.h': 'ابدأ رحلتك مع الأربعين النوويّة.',
  'foot.org': 'الجهة المنفّذة', 'foot.partner': 'الشريك الاستراتيجيّ', 'foot.contact': 'التواصل والاستفسارات', 'foot.contactNote': 'واتساب أو اتصال',
  'foot.rights': '© ١٤٤٨هـ — جميع الحقوق محفوظة للجمعيّة',
  'track.n': 'المسار {n}', 'track.unit': 'حديثاً', 'track.reg': '{n} مسجّل', 'track.target': 'المستهدف {n}',
  'track.1.name': 'الأطفال والناشئة', 'track.1.who': 'أصغر من ١٠ سنوات', 'track.1.plan': 'حفظ ١٠ أحاديث مختارة من الأربعين النوويّة', 'track.1.exam': 'اختبار شفهيّ مبسّط ومشاركة تطبيقيّة',
  'track.2.name': 'كبار السنّ', 'track.2.who': 'من ٦٠ سنة فأكثر', 'track.2.plan': 'حفظ ١٠ أحاديث مختارة، مع شرح ميسّر لمعانيها', 'track.2.exam': 'اختبار شفهيّ مبسّط في الحفظ والمعنى',
  'track.3.name': 'الجاليات', 'track.3.who': 'الناطقون بغير العربيّة من ١٣ سنة فأكثر', 'track.3.plan': 'حفظ ١٥ حديثاً مختاراً، مع مساندة لغويّة لفهم المعاني', 'track.3.exam': 'اختبار مبسّط في الحفظ والمعنى',
  'track.4.name': 'الحفظ الكامل', 'track.4.who': 'الشباب وعموم المشاركين من ١٣ سنة فأكثر', 'track.4.plan': 'حفظ الأربعين النوويّة كاملة (٤٢ حديثاً)', 'track.4.exam': 'اختبار إلكترونيّ وشفهيّ',
  'track.5.name': 'المتميّزون والمتفوّقون', 'track.5.who': 'من ١٣ سنة فأكثر، ويُقبل الأصغر بحسب الإتقان', 'track.5.plan': 'الأربعون النوويّة مع زيادة ابن رجب الحنبليّ (٥٠ حديثاً)', 'track.5.exam': 'حفظ وفهم وتصفية نهائيّة',
  'track.6.name': 'الحفّاظ', 'track.6.who': 'من ١٣ سنة فأكثر', 'track.6.plan': 'حفظ ١٠٠ حديث تحدّدها اللجنة العلميّة', 'track.6.exam': 'حفظ وفهم وتصفية نهائيّة',
  'phase.1.name': 'الإعداد والإطلاق والتسجيل', 'phase.1.weeks': 'الأسبوع الأوّل',
  'phase.2.name': 'التحفيظ والمتابعة والتأهيل', 'phase.2.weeks': 'من الأسبوع الثاني إلى السادس',
  'phase.3.name': 'التصفيات النهائيّة', 'phase.3.weeks': 'الأسبوع السابع',
  'phase.4.name': 'التكريم والتقرير الختاميّ', 'phase.4.weeks': 'الأسبوع الثامن',
  'exam.e1': 'الاختبار المرحليّ الأوّل', 'exam.e2': 'الاختبار المرحليّ الثاني', 'exam.e3': 'الاختبار المرحليّ الثالث', 'exam.fn': 'التصفية النهائيّة (شفهيّ)', 'exam.week': 'الأسبوع {n}',
  'busy': 'لحظة…',
  'reg.closed': 'التسجيل مغلق حالياً، وسيُعلن موعد فتحه قريباً.',
  'reg.title': 'التسجيل في المسابقة',
  'who.h': 'أهلاً بك', 'who.p': 'من سيشارك في المسابقة؟',
  'who.self': 'أسجّل نفسي', 'who.selfSub': 'عمري ١٣ سنة فأكثر',
  'who.child': 'أسجّل ابني أو ابنتي', 'who.childSub': 'تكون بيانات التواصل لوليّ الأمر',
  'info.hSelf': 'بياناتك', 'info.hChild': 'بيانات المشارك', 'info.p': 'يظهر الاسم في الشهادة كما تكتبه.',
  'f.name': 'الاسم الرباعيّ', 'f.nameChild': 'الاسم الرباعيّ للمشارك', 'f.namePh': 'مثال: عبدالله محمد سعد العتيبي', 'f.nameHint': '',
  'f.gender': 'الجنس', 'f.m': 'ذكر', 'f.f': 'أنثى',
  'f.age': 'العمر', 'f.agePh': 'بالسنوات', 'f.center': 'المركز',
  'f.arabic': 'هل العربيّة لغتك الأمّ؟', 'f.yes': 'نعم', 'f.no': 'لا',
  'f.nat': 'الجنسيّة', 'f.natDefault': 'سعودي', 'f.guardian': 'اسم وليّ الأمر',
  'f.phone': 'رقم الجوّال', 'f.email': 'البريد الإلكترونيّ', 'f.ofGuardian': '(وليّ الأمر)',
  'f.emailHint': 'نرسل إليه رمز التحقّق والنتائج.',
  'err.name': 'اكتب الاسم ثلاثيّاً على الأقلّ', 'err.gender': 'اختر الجنس', 'err.age': 'اكتب عمراً صحيحاً',
  'err.phone': 'رقم الجوّال يبدأ بـ 05 ويتكوّن من ١٠ أرقام', 'err.email': 'البريد الإلكترونيّ غير صحيح', 'err.codeShort': 'اكتب الرمز كاملاً',
  'level.h': 'مستواك وطموحك', 'level.p': 'نقترح عليك المسار المناسب، والاختيار لك.',
  'mem.label': 'كم تحفظ من الأربعين النوويّة؟', 'mem.0': 'لم أحفظ شيئاً بعد', 'mem.10': 'أقلّ من ١٠ أحاديث', 'mem.20': 'من ١٠ إلى ٢٠ حديثاً', 'mem.42': 'أحفظ الأربعين كاملة',
  'goal.label': 'ماذا تطمح أن تحفظ؟',
  'goal.10.t': 'أحاديث مختارة', 'goal.10.s': 'من ١٠ إلى ١٥ حديثاً بمقرّر مبسّط',
  'goal.42.t': 'الأربعون النوويّة كاملة', 'goal.42.s': '٤٢ حديثاً',
  'goal.50.t': 'الأربعون مع زيادة ابن رجب', 'goal.50.s': '٥٠ حديثاً — مسار المتميّزين',
  'goal.100.t': 'مئة حديث', 'goal.100.s': 'تحدّدها اللجنة العلميّة — مسار الحفّاظ',
  'sug.k': 'المسار المقترح لك', 'sug.other': 'أو اختر مساراً آخر متاحاً لك', 'sug.picked': 'اخترت مسار {name}',
  'note.age1012': 'عمر ١٠–١٢ سنة لم تحدّده وثيقة المسابقة، ويحتاج إلى قرار اللجنة العلميّة',
  'verify.h': 'تحقّق من بريدك', 'verify.sent': 'أرسلنا رمزاً من ٦ أرقام إلى',
  'verify.spam': 'إذا لم يصلك خلال دقيقة، فراجع مجلّد الرسائل غير المرغوب فيها.',
  'demo.code': 'الوضع التجريبيّ: الرمز هو', 'demo.try': 'للتجربة استخدم',
  'otp.digit': 'رقم', 'verify.resend': 'إعادة إرسال الرمز', 'verify.resent': 'أُرسل رمز جديد',
  'verify.consent': 'بتأكيد التسجيل توافق على استخدام بياناتك لتنظيم المسابقة فقط، ولا تُشارك مع أيّ جهة خارج الجمعيّة.',
  'verify.confirm': 'تأكيد التسجيل',
  'done.h': 'تمّ تسجيلك', 'done.p': 'احفظ رقمك، وستصلك رسالة عند اعتماد تسجيلك.',
  'done.nextH': 'الخطوة التالية', 'done.nextP': 'تعتمد إدارة المسابقة تسجيلك وتعلن قوائم المجموعات، ثمّ تبدأ فترة الحفظ. ويمكنك المتابعة من «صفحتي» بالبريد نفسه.',
  'done.again': 'تسجيل مشارك آخر',
  'pass.card': 'بطاقة المشارك', 'pass.track': 'المسار', 'pass.plan': 'المقرّر', 'pass.group': 'المجموعة', 'pass.groupN': 'المجموعة {n}',
  'pass.soon': 'تُعلن قريباً', 'pass.status': 'الحالة', 'pass.hadiths': '{n} حديثاً',
  'st.pending': 'بانتظار الاعتماد', 'st.active': 'معتمد', 'st.withdrawn': 'منسحب',
  'me.title': 'صفحتي', 'me.h': 'دخول المشارك', 'me.p': 'اكتب البريد الإلكترونيّ الذي سجّلت به، وسنرسل إليك رمز الدخول.',
  'me.send': 'أرسل الرمز', 'me.ifReg': 'إذا كان البريد مسجّلاً، فسيصلك رمز من ٦ أرقام.', 'me.enter': 'دخول',
  'me.where': 'أين وصلت المسابقة؟', 'me.plan': 'مقرّرك', 'me.eval': 'أسلوب التقييم: {x}', 'me.exams': 'الاختبارات والدرجات', 'me.avg': 'المعدّل {n}', 'me.out': 'خروج',
  // رسائل الخادم (تُترجم على الصفحة)
  'srv.closed': 'التسجيل مغلق حالياً، وسيُعلن موعد فتحه قريباً.',
  'srv.badCode': 'الرمز غير صحيح', 'srv.expired': 'انتهت صلاحيّة الرمز، فاطلب رمزاً جديداً', 'srv.tries': 'محاولات كثيرة، فاطلب رمزاً جديداً',
  'srv.wait': 'انتظر دقيقة قبل طلب رمز جديد', 'srv.hour': 'طلبات كثيرة لهذا البريد، فحاول بعد ساعة', 'srv.many': 'طلبات كثيرة، فحاول بعد قليل',
  'srv.mail': 'تعذّر إرسال البريد، فحاول بعد قليل', 'srv.dup': 'هذا المشارك مسجّل مسبقاً بالبريد والاسم نفسيهما',
  'srv.track': 'المسار المختار لا يناسب العمر أو اللغة', 'srv.net': 'تعذّر الاتّصال، فتحقّق من الإنترنت وحاول مرّة أخرى',
  // بريد رمز التحقّق (يُولَّد منه server/functions/mailText.ts)
  'mail.greet': 'السلام عليكم ورحمة الله', 'mail.code': 'الرمز',
  'mail.subj.register': 'رمز تأكيد التسجيل', 'mail.title.register': 'تأكيد تسجيلك في المسابقة', 'mail.intro.register': 'أهلاً بك. أدخل هذا الرمز في صفحة التسجيل لإكمال تسجيلك في المسابقة.',
  'mail.subj.me': 'رمز الدخول إلى صفحتك', 'mail.title.me': 'الدخول إلى صفحتك في المسابقة', 'mail.intro.me': 'أدخل هذا الرمز لعرض حالتك ومجموعتك ونتائجك في المسابقة.',
  'mail.valid': 'صالح لمدّة ١٠ دقائق', 'mail.preheader': 'رمزك {code} — صالح لمدّة ١٠ دقائق',
  'mail.warn': 'لا تشارك هذا الرمز مع أيّ أحد، حتّى لو ادّعى أنّه من فريق المسابقة. وإذا لم تطلبه فتجاهل الرسالة، ولن يتغيّر شيء.',
  'mail.contact': 'للاستفسار', 'mail.contactNote': 'واتساب أو اتصال', 'mail.auto': 'رسالة آليّة من منصّة المسابقة، والردّ عليها يصل إلى الجمعيّة.',
});

I18N.add('en', {
  'meta.title': 'Sheikh Muhammad bin Abdullah Al-Majed Competition for Memorizing the Prophetic Sunnah — Registration',
  'comp.short': 'Al-Majed Competition',
  'comp.full': 'Sheikh Muhammad bin Abdullah Al-Majed Competition for Memorizing the Prophetic Sunnah',
  'org.name': 'Association for Da\'wah, Guidance and Community Awareness in Thadiq',
  'partner.name': 'Al-Majed Charitable Foundation',
  'nav.home': 'Home', 'nav.paths': 'Tracks', 'nav.journey': 'Stages', 'nav.faq': 'FAQ',
  'btn.me': 'My page', 'btn.reg': 'Register now', 'btn.next': 'Next', 'btn.back': 'Back', 'btn.close': 'Close',
  'lang.label': 'Language', 'lang.title': 'Choose your language', 'lang.sub': 'The whole registration page will appear in the language you choose.',
  'lang.note': 'This translation is to help you register. Your details are kept exactly as you write them.',
  'demo.bar': 'Demo version: the data is not real and is saved only in your browser.', 'demo.admin': 'Admin panel ›',
  'hero.logoAlt': 'Logo of the Sheikh Muhammad bin Abdullah Al-Majed Competition for Memorizing the Prophetic Sunnah in Thadiq',
  'hero.eyebrow': 'Imam An-Nawawi\'s Forty Hadith · Thadiq Governorate',
  'hero.title': 'Memorize the Sunnah.<br>Live by it.',
  'hero.lead': 'An educational competition for all ages: children, youth, elders and non-Arabic-speaking communities. Memorization, understanding and practice, supervised by a scholarly committee and independent judging panels.',
  'hero.regFree': 'Register now — it\'s free', 'hero.know': 'Find your track ›',
  'stat.tracks': 'tracks', 'stat.weeks': 'weeks', 'stat.seats': 'places', 'stat.exams': 'tests',
  'paths.h': 'Six tracks. One is right for you.',
  'paths.p': 'Tell us what you hope to memorize, and we will suggest the track that suits your age and language. Each participant joins one track only.',
  'journey.h': 'Competition stages', 'journey.p': 'Eight weeks, from registration to the closing ceremony.',
  'pillar.1.h': 'Memorization', 'pillar.1.p': 'A clear syllabus for every track, using one standard text approved by the scholarly committee.',
  'pillar.2.h': 'Understanding', 'pillar.2.p': 'Simple explanations, with video and audio materials to help you understand the meanings.',
  'pillar.3.h': 'Practice', 'pillar.3.p': 'Connecting each hadith to daily life, not memorization alone.',
  'faq.h': 'Frequently asked questions',
  'faq.1.q': 'Is registration free?', 'faq.1.a': 'Yes. Registration and participation are completely free.',
  'faq.2.q': 'Who can take part?', 'faq.2.a': 'Residents of Thadiq Governorate and its centers, men and women of all ages, including the communities living there.',
  'faq.3.q': 'Can I choose my track?', 'faq.3.a': 'We suggest a track based on your age, language and goal, and you may choose from the tracks available to you. The competition management then approves your registration.',
  'faq.4.q': 'How are the tests held?', 'faq.4.a': 'Online stage tests during the memorization period, then a final oral round before the judging panels, with separate panels for men and for women.',
  'faq.5.q': 'Can I register my son or daughter?', 'faq.5.a': 'Yes. Choose “I am registering my son or daughter” in the first step. The contact details will be those of the parent or guardian.',
  'faq.6.q': 'How is my data used?', 'faq.6.a': 'Your data is used only to organize the competition: registration, forming groups, and contacting you about tests and results. It is not shared with anyone outside the association, and only the competition team can see it, according to their role. You may ask us to correct or delete it at any time.',
  'faq.7.q': 'How can I contact you?', 'faq.7.a': 'Contact us on WhatsApp or by phone at {phone}, or email the association at {email}.',
  'faq.8.q': 'I do not speak Arabic well. Can I take part?', 'faq.8.a': 'Yes. The Communities track is designed for non-Arabic speakers and includes language support to understand the meanings. You can change the language of this page with the language button at the top.',
  'cta.h': 'Begin your journey with the Forty Hadith.',
  'foot.org': 'Organized by', 'foot.partner': 'Strategic partner', 'foot.contact': 'Contact', 'foot.contactNote': 'WhatsApp or phone call',
  'foot.rights': '© 1448 AH — All rights reserved to the association',
  'track.n': 'Track {n}', 'track.unit': 'hadiths', 'track.reg': '{n} registered', 'track.target': 'Target {n}',
  'track.1.name': 'Children', 'track.1.who': 'Under 10 years old', 'track.1.plan': 'Memorize 10 selected hadiths from the Forty Hadith', 'track.1.exam': 'A simple oral test and a practical activity',
  'track.2.name': 'Elders', 'track.2.who': '60 years and older', 'track.2.plan': 'Memorize 10 selected hadiths, with a simple explanation of their meanings', 'track.2.exam': 'A simple oral test on memorization and meaning',
  'track.3.name': 'Communities', 'track.3.who': 'Non-Arabic speakers aged 13 and older', 'track.3.plan': 'Memorize 15 selected hadiths, with language support to understand the meanings', 'track.3.exam': 'A simple test on memorization and meaning',
  'track.4.name': 'Full memorization', 'track.4.who': 'Youth and the general public aged 13 and older', 'track.4.plan': 'Memorize the complete Forty Hadith (42 hadiths)', 'track.4.exam': 'Online and oral tests',
  'track.5.name': 'Distinguished', 'track.5.who': '13 and older; younger participants are accepted if proficient', 'track.5.plan': 'The Forty Hadith plus the additions of Ibn Rajab al-Hanbali (50 hadiths)', 'track.5.exam': 'Memorization and understanding, plus a final round',
  'track.6.name': 'Huffaz (100 hadiths)', 'track.6.who': '13 and older', 'track.6.plan': 'Memorize 100 hadiths selected by the scholarly committee', 'track.6.exam': 'Memorization and understanding, plus a final round',
  'phase.1.name': 'Preparation, launch and registration', 'phase.1.weeks': 'Week 1',
  'phase.2.name': 'Memorization, follow-up and qualification', 'phase.2.weeks': 'Weeks 2 to 6',
  'phase.3.name': 'Final round', 'phase.3.weeks': 'Week 7',
  'phase.4.name': 'Awards ceremony and final report', 'phase.4.weeks': 'Week 8',
  'exam.e1': 'First stage test', 'exam.e2': 'Second stage test', 'exam.e3': 'Third stage test', 'exam.fn': 'Final round (oral)', 'exam.week': 'Week {n}',
  'busy': 'Please wait…',
  'reg.closed': 'Registration is currently closed. The opening date will be announced soon.',
  'reg.title': 'Competition registration',
  'who.h': 'Welcome', 'who.p': 'Who will take part in the competition?',
  'who.self': 'I am registering myself', 'who.selfSub': 'I am 13 years old or older',
  'who.child': 'I am registering my son or daughter', 'who.childSub': 'The contact details will be the parent\'s or guardian\'s',
  'info.hSelf': 'Your details', 'info.hChild': 'Participant\'s details', 'info.p': 'Your name will appear on the certificate exactly as you write it.',
  'f.name': 'Full name (four parts)', 'f.nameChild': 'Participant\'s full name (four parts)', 'f.namePh': 'Example: Abdullah Muhammad Saad Al-Otaibi', 'f.nameHint': 'Write your name as it should appear on the certificate. Arabic letters are preferred if you can.',
  'f.gender': 'Gender', 'f.m': 'Male', 'f.f': 'Female',
  'f.age': 'Age', 'f.agePh': 'In years', 'f.center': 'Center',
  'f.arabic': 'Is Arabic your mother tongue?', 'f.yes': 'Yes', 'f.no': 'No',
  'f.nat': 'Nationality', 'f.natDefault': '', 'f.guardian': 'Parent\'s or guardian\'s name',
  'f.phone': 'Mobile number', 'f.email': 'Email address', 'f.ofGuardian': '(parent or guardian)',
  'f.emailHint': 'We will send your verification code and results to this email.',
  'err.name': 'Write at least three parts of the name', 'err.gender': 'Choose the gender', 'err.age': 'Enter a valid age',
  'err.phone': 'The mobile number must start with 05 and have 10 digits', 'err.email': 'The email address is not valid', 'err.codeShort': 'Enter the full code',
  'level.h': 'Your level and goal', 'level.p': 'We suggest the right track for you. The choice is yours.',
  'mem.label': 'How much of the Forty Hadith have you memorized?', 'mem.0': 'Nothing yet', 'mem.10': 'Fewer than 10 hadiths', 'mem.20': '10 to 20 hadiths', 'mem.42': 'All of the Forty Hadith',
  'goal.label': 'What would you like to memorize?',
  'goal.10.t': 'Selected hadiths', 'goal.10.s': '10 to 15 hadiths with a simple syllabus',
  'goal.42.t': 'The complete Forty Hadith', 'goal.42.s': '42 hadiths',
  'goal.50.t': 'The Forty plus Ibn Rajab\'s additions', 'goal.50.s': '50 hadiths — Distinguished track',
  'goal.100.t': 'One hundred hadiths', 'goal.100.s': 'Selected by the scholarly committee — Huffaz track',
  'sug.k': 'Suggested track for you', 'sug.other': 'Or choose another track available to you', 'sug.picked': 'You chose the {name} track',
  'note.age1012': 'Ages 10–12 are not specified in the competition rules; the scholarly committee will decide',
  'verify.h': 'Check your email', 'verify.sent': 'We sent a 6-digit code to',
  'verify.spam': 'If it does not arrive within a minute, check your spam or junk folder.',
  'demo.code': 'Demo mode: the code is', 'demo.try': 'For testing, use',
  'otp.digit': 'digit', 'verify.resend': 'Send the code again', 'verify.resent': 'A new code has been sent',
  'verify.consent': 'By confirming, you agree that your data is used only to organize the competition and is not shared with anyone outside the association.',
  'verify.confirm': 'Confirm registration',
  'done.h': 'You are registered', 'done.p': 'Keep your number. You will receive a message when your registration is approved.',
  'done.nextH': 'Next step', 'done.nextP': 'The competition management will approve your registration and announce the group lists, then the memorization period begins. You can follow your progress from “My page” using the same email.',
  'done.again': 'Register another participant',
  'pass.card': 'Participant card', 'pass.track': 'Track', 'pass.plan': 'Syllabus', 'pass.group': 'Group', 'pass.groupN': 'Group {n}',
  'pass.soon': 'Announced soon', 'pass.status': 'Status', 'pass.hadiths': '{n} hadiths',
  'st.pending': 'Awaiting approval', 'st.active': 'Approved', 'st.withdrawn': 'Withdrawn',
  'me.title': 'My page', 'me.h': 'Participant sign-in', 'me.p': 'Enter the email you registered with, and we will send you a sign-in code.',
  'me.send': 'Send code', 'me.ifReg': 'If this email is registered, you will receive a 6-digit code.', 'me.enter': 'Sign in',
  'me.where': 'Where is the competition now?', 'me.plan': 'Your syllabus', 'me.eval': 'Assessment: {x}', 'me.exams': 'Tests and scores', 'me.avg': 'Average {n}', 'me.out': 'Sign out',
  'srv.closed': 'Registration is currently closed. The opening date will be announced soon.',
  'srv.badCode': 'The code is incorrect', 'srv.expired': 'The code has expired. Please request a new one', 'srv.tries': 'Too many attempts. Please request a new code',
  'srv.wait': 'Please wait a minute before requesting a new code', 'srv.hour': 'Too many requests for this email. Please try again in an hour', 'srv.many': 'Too many requests. Please try again shortly',
  'srv.mail': 'The email could not be sent. Please try again shortly', 'srv.dup': 'This participant is already registered with the same email and name',
  'srv.track': 'The chosen track does not match the age or language', 'srv.net': 'Connection failed. Check your internet and try again',
  'mail.greet': 'Peace be upon you', 'mail.code': 'Code',
  'mail.subj.register': 'Registration confirmation code', 'mail.title.register': 'Confirm your registration', 'mail.intro.register': 'Welcome. Enter this code on the registration page to complete your registration in the competition.',
  'mail.subj.me': 'Sign-in code for your page', 'mail.title.me': 'Sign in to your competition page', 'mail.intro.me': 'Enter this code to see your status, your group and your results in the competition.',
  'mail.valid': 'Valid for 10 minutes', 'mail.preheader': 'Your code is {code} — valid for 10 minutes',
  'mail.warn': 'Do not share this code with anyone, even if they say they are from the competition team. If you did not request it, ignore this message and nothing will change.',
  'mail.contact': 'Questions', 'mail.contactNote': 'WhatsApp or phone call', 'mail.auto': 'This is an automatic message from the competition platform. Replies go to the association.',
});

// رسائل الخادم العربيّة ← مفاتيح الترجمة
const SRV_MAP = {
  'التسجيل مغلق حالياً': 'srv.closed', 'الرمز غير صحيح': 'srv.badCode', 'الرمز منتهي، اطلب رمزاً جديداً': 'srv.expired',
  'محاولات كثيرة، اطلب رمزاً جديداً': 'srv.tries', 'انتظر دقيقة قبل طلب رمز جديد': 'srv.wait', 'طلبات كثيرة لهذا البريد، حاول بعد ساعة': 'srv.hour',
  'طلبات كثيرة، حاول بعد قليل': 'srv.many', 'طلبات كثيرة': 'srv.many', 'تعذّر إرسال البريد، حاول بعد قليل': 'srv.mail',
  'هذا المشارك مسجّل مسبقاً بنفس البريد والاسم': 'srv.dup', 'مسجّل مسبقاً بنفس البريد والاسم': 'srv.dup',
  'المسار المختار لا يناسب العمر أو اللغة': 'srv.track', 'اكتب الاسم ثلاثياً على الأقلّ': 'err.name', 'اختر الجنس': 'err.gender',
  'اكتب عمراً صحيحاً': 'err.age', 'رقم الجوّال يبدأ بـ05 ومن ١٠ أرقام': 'err.phone', 'البريد الإلكترونيّ غير صحيح': 'err.email', 'البريد غير صحيح': 'err.email',
};

let LANG = 'ar';
const LANG_INFO = code => LANGS.find(l => l.code === code) || LANGS[0];
function t(key, vars) {
  let s = I18N.dict[LANG]?.[key];
  if (s == null) s = I18N.dict.en?.[key];
  if (s == null) s = I18N.dict.ar[key] ?? key;
  const v = vars ? { ...I18N.vars, ...vars } : I18N.vars;
  s = s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  return s;
}
// رسالة الخادم بلغة الصفحة
const tSrv = msg => (LANG === 'ar' && !SRV_MAP[msg]) ? msg : (SRV_MAP[msg] ? t(SRV_MAP[msg]) : (LANG === 'ar' ? msg : t('srv.net')));
// الأرقام: عربيّة هنديّة للعربيّة، ولاتينيّة لغيرها
const N = n => (n ?? '').toLocaleString(LANG === 'ar' ? 'ar-SA' : 'en-US');

function pickLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q && LANG_INFO(q).code === q) return q;
  let saved = null; try { saved = localStorage.getItem('ms_lang'); } catch {}
  if (saved && LANG_INFO(saved).code === saved) return saved;
  return 'ar';   // لا تبديل تلقائيّ: كثير من أجهزة السعوديّين بالإنجليزيّة — نعرض اقتراحاً بدلاً من ذلك
}
// لغة الجهاز إن كانت مدعومة وغير العربيّة (لاقتراحها مرّة واحدة)
function deviceLang() {
  const nav = (navigator.languages || [navigator.language || 'ar']).map(x => String(x).slice(0, 2).toLowerCase());
  const hit = nav.find(c => LANGS.some(l => l.code === c));
  return hit && hit !== 'ar' ? hit : null;
}
function loadLang(code) {
  if (I18N.dict[code]) return Promise.resolve();
  return new Promise(res => {
    const s = document.createElement('script');
    const v = (document.querySelector('script[src*="i18n.js"]')?.src.match(/\?v=\d+/) || [''])[0];
    s.src = `assets/lang/${code}.js${v}`; s.onload = res; s.onerror = res; document.head.appendChild(s);
  });
}
// يطبّق اللغة على عناصر الصفحة الثابتة
function applyI18n(root = document) {
  const li = LANG_INFO(LANG);
  document.documentElement.lang = LANG; document.documentElement.dir = li.dir;
  document.body.classList.toggle('ltr', li.dir === 'ltr');
  root.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach(el => el.dataset.i18nAttr.split(';').forEach(p => { const [a, k] = p.split(':'); el.setAttribute(a, t(k)); }));
  document.title = t('meta.title');
}
async function setLang(code, save = true) {
  await loadLang(code); if (code !== 'ar' && code !== 'en') await loadLang('en');
  LANG = I18N.dict[code] ? code : 'ar';
  if (save) { try { localStorage.setItem('ms_lang', LANG); } catch {} }
  applyI18n();
  document.dispatchEvent(new CustomEvent('langchange'));
}
