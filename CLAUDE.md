# ibrahimsaud.com — دليل الانطلاق السريع

موقع إبراهيم سعود الشخصيّ + **النظام الداخليّ** (لوحة إدارة كلّ شيء، ومنها
منصّة حروف ودروس). هذا الملفّ نقطة البداية لأيّ مبرمج أو جلسة AI.

@AGENTS.md

## الحقائق الخمس التي تمنع الضياع

1. **Next.js تصدير ثابت → GitHub Pages**: `next.config.ts` فيه `output:"export"`.
   الدفع إلى `main` ينشر تلقائيّاً (`.github/workflows/deploy.yml`).
   **لا تعدّل `out/` أبداً** — يُعاد توليده.
2. **محتوى الموقع العامّ في `src/lib/site.ts`** (~900 سطر) — النصوص والبطاقات
   والروابط كلّها هناك، لا داخل المكوّنات.
3. **`src/app/` ≠ `public/app/`**: الأولى مسارات Next للموقع العامّ؛ الثانية
   **النظام الداخليّ**: `public/app/index.html` (HTML والتنسيق فقط، ~57KB) +
   منطقه في **`public/app/js/`** — سكربتات كلاسيكيّة تُحمَّل بترتيبها الرقميّ
   (`01-core` … `29-apple`، `30-docs`، `31-home` ثمّ `99-boot`). تحديث ٦ ديسمبر ٢٠٢٦: `30-docs.js` صفحة المستند
   (الفاتورة ≠ عرض السعر؛ PDF حقيقيّ بـhtml2canvas+jsPDF، «إرسال واتساب» بملفّ ورسالة جاهزة، الإيميل بملفّ مرفق
   عبر الدالّة `doc-mail`، و«باسم جهة» `d.billTo`)، و`31-home.js` ودجتات الرئيسيّة كالآيفون (`S.home.layout`)،
   وتنسيقهما في `assets/v6.css`. التطبيقات المتقاعدة (التقويم، الخرائط الذهنية، المنتجات، المشاريع) في
   `APPS_RETIRED` (02-shell) — الكود باقٍ وتُفعَّل لنسخة عميل بـ`S.settings.appsOn`. **التصميم = تصميم نظام الجمعيات بأزرق إبراهيم #2F66FF**: طبقات
   `public/app/assets/*.css` منسوخة من `public/charity/assets/` (org→brand→sidebar→apple→dark→contrast→hig) + `ibrahim.css` آخراً،
   والسلوك في `27-desk.js` (المكتب والـDock وgo) و`28-nav.js` (الشريط الجانبيّ والحساب) و`29-apple.js` (النوافذ والتنبيهات
   والفاتح/الداكن والخلفيّة #orgWall). أيقونات Icon Composer في `assets/apps/<مظهر>/<id>.webp` (DK_ART). «مساحة العمل» حُذفت. قاعدتان حديديّتان:
   - **نطاقٌ عامّ واحد**: ~٧٣٠ دالّة ومئات `onclick="..."` تناديها بالاسم —
     لا تحوّل الملفّات لوحدات ES ولا تغلّفها بدالّة، وإعادة تسمية دالّة تستلزم
     بحثاً في `js/` و`index.html` معاً.
   - **ملفّات النطاقات تعريفات فقط** (دوالّ + ثوابت خاملة)؛ كلّ جملة تنفّذ شيئاً
     عند التحميل مكانها `99-boot.js` بترتيبها — لأنّ الملفّ الأوّل لا يرى دوالّ
     ملفٍّ لم يُحمَّل بعد (كان الرفع يخفي هذا حين كانت سكربتاً واحداً).
   - اختبار آمن بلا دخول: `index.html?demo=1` يفتح اللوحة كاملة ويحفظ محلّيّاً فقط.
   - بعد تعديل أيّ ملفّ في `js/` ارفع `?v=` في وسوم index.html (كاش GitHub Pages).
   **«الاستوديو» ثلاثيّ الأبعاد** (`public/app/3d/` → `/app/3d/`): غرفة إبراهيم لو-بولي بـThree.js
   (`world.js` وحدة ES، مبنيّة بالكود بلا موديلات)، يقرأ S عبر `data.js` بتعريفات 01/04/05 نفسها
   **قراءة فقط**؛ الأشياء المضيئة تفتح النظام الحقيقيّ في إطار `index.html?embed=1&view=<شاشة>`
   (`deepView()` في 05-helpers). اختبار: `/app/3d/?demo=1&debug=1` (`W3DBG.view(x,z,yaw)` يرسم لقطة).
   بابه يُفضي إلى `campus.js` (الساحة + ٨ أماكن، لكلّ شاشة في RENDER «totem» يفتحها؛ أعمدة وادي المبيعات
   لكلّ شهر/عميل بمنصّات قفز) و`memories.js` (ممرّ الذكريات غرباً: `memories/memories.json` + مجلّد صور لكلّ
   مكان، صور منزوعة EXIF/GPS؛ كلّ محطّة «سيت» يُدخَل تبنيه `rooms.js` من مفتاح `room`) و`fun.js` (كرة، ألعاب ناريّة، إيقاع، قهوة). **وضع العرض** (`W3D.guest`): تلقائيّ لغير
   المسجّل وزرّ للمالك — أرقام توضيحيّة (`w3dSample`) والشاشات تشرح بدل فتح النظام.
   `arena.js` ساحة رماية جنوب المجلس (للّعب فقط): مسدس/كلاشنكوف (1/2/Q/R) بأصوات حقيقيّة من `sfx/*.wav` (مقصوصة
   من مكتبة إبراهيم «اصوات»)، روبوتات وأهداف وأشياء تتكسّر؛ الافتراضيّ بلا سلاح.
   صورة رابط واتساب `og.jpg` تُلتقط من العالم: `?shot=x,z,yaw,pitch,y` (كروم headless بمقاس 1200×630).
   الأشقّاء: `growth-apps.js` (بنك الأفكار) و`r.html` (غرفة مشروع للعميل) و`b.html`
   (خريطة ذهنية مشتركة برابط — تحمّل `19-freeform.js` وحده؛ الجدول والدوالّ في
   `supabase/shared_boards.sql`، ورفع صور الشريك عبر الدالّة الحافّة `board-upload`).
   **«المتعاونون»** (`24-collab.js`، بادئة `clb`): متعاونون من خارج المملكة (أوّلهم صهيب — المغرب) يبيعون
   عبر المؤسسة من بوابتهم `collab.html#<رمز>` + PIN: عرض سعر/رابط دفع ← اعتمادك (عرض رسميّ في S.sales + رابط Telr)
   ← دفع (فاتورة في S.invoices) ← حوالة STC Pay→Western Union. نسبة المؤسسة لكلّ متعاون (١٠٪ افتراضاً).
   الجداول `collab_*` (`supabase/collab.sql`) مالكٍ فقط، والبوابة عبر دوالّ `collab_*` بالرمز+PIN؛ الحساب المشترك
   `collab-calc.js`. ⚠️ `CB`/`cbLoad` محجوزة في 03-huroof — افحص التصادم قبل أيّ اسم عامّ جديد.
   **«نظام الجمعيات»** (`public/charity/` → `/charity/`؛ هويّته = شعار وأزرق #1003BD فقط فوق خلفيّات النظام ومكتب
   التطبيقات — لا شيء من رسو): اشتراك سنويّ ذاتيّ الخدمة (٧٩٩، تجربة ١٤ يوماً) من نسخة نظام رسو. **على Neon لا Supabase**
   (`services/charity/`، مشروع old-hill-68244483 فرانكفورت، فرعا production وstaging): `db/schema.sql` (org_id افتراضه `my_org()`
   + سياسة restrictive لكلّ جدول + الكتابة متوقّفة بعد انتهاء الاشتراك + `claim_membership()` بشرط بريد مؤكَّد)، وNeon Auth،
   وData API (RLS)، وحاوية media، والدالّة `functions/api.ts` (رفع الملفّات + الدفع). المتصفّح يحمّل `vendor/neon-client.js`
   (يُبنى من `client/entry.js` بواجهة supabase-js، فكود النظام لم يتغيّر)؛ localhost ← staging والموقع ← production
   (`CONFIG.neonBranches`). منطق الاشتراك في `js/29-saas.js`؛ «ملفّ الجمعيّة» (٧ خطوات في orgs.profile) و«الامتثال والإفصاح» (جاهزيّة /١٠٠ على معيار الشفافية + فحص لائحة ٢٠٢٦ + مواعيدها) في `js/30-compliance.js` — المقترح والبحث في `docs/نظام-الجمعيات/`؛ و«الموسم» لنظام الجمعيات الشبابية (فرق ملوّنة بتوزيع متوازن حسب المرحلة، بنك نقاط يمنح منه المشرف من جواله، شاشة ترتيب للبروجكتر) في `js/36-season.js` + `assets/season.css` وجداوله `db/season.sql` (seasons/season_members/season_points + المرحلة ٢: season_coins/season_items/season_schedule ودالّتا season_buy وseason_portal، صلاحيّة «البرامج»؛ staging فقط حتى الموافقة) — ومعه بنك العملات برقم المشارك، المتجر والبيع عند الكاونتر، الجدول، بطاقات المشاركين، و**«جوّالي»** `public/charity/season/` (index.html + jawwali.js/css): الطالب بخلفيّة لون مرحلته (ألوان حروف ودروس: ابتدائي #00C6FF، متوسط #FF9000، ثانوي #1A3365 — `season/walls/`) عبر `POST /season/me`، والميسّر (season_staff، رمز خاصّ، حدود صلاحيّات يتحقّق منها الخادم في season_staff_act) بالجرافيت عبر `POST /season/staff[/act]`؛ مواقيت الصلاة أمّ القرى محلّيّاً حسب settings.city وتنبيه بشاشة كاملة (ضع `season/adhan.mp3` لصوت الأذان وإلا نغمة)؛ `?demo=1[&as=staff]`؛ و**البرامج المستمرّة طوال السنة** (`db/season-year.sql`: `season_schedule.repeat_dow` نشاط أسبوعيّ متكرّر و`kind='trip'` رحلة، `settings.kind` summer|year؛ الواجهة تولّد المواعيد بـ`occ()`، وترتيب «هذا الشهر» teamsMonth/richMonth، ومستوى الحضور والأسابيع المتتالية من `attd`) و**مدير المتجر** (`perms.store`، `/season/item`) و**الرواتب** (`settings.salary`، تدفعها `payrollTick` في /cron) — والمصطلح «المشرف» لا «الميسّر»؛ وو**إشعارات «جوّالي» الحقيقيّة** (`db/season-push.sql`): Web Push بمفاتيح VAPID (في `.env.*` ومتغيّرات الدالّة)، اشتراك `/season/push/sub`، ومهمّة Neon كلّ دقيقة `triggers.push-tick` ← `/cron` في api.ts ترسل الأذان (أمّ القرى بمدينة الموسم) والنشاط قبل ١٠ دقائق والأخبار والعملات، مع سجلّ `season_push_log` يمنع التكرار؛ الواجهة `season/manifest.webmanifest` + `season/sw.js` (الآيفون يحتاج «إضافة إلى الشاشة الرئيسيّة»)؛ و**الجمعيّة التجريبيّة** على الإنتاج `db/demo-seed.sql` (الرابط shabab-demo، قابلة للإعادة)؛ و«جوّالي» المرحلة ٥ (`db/season-5.sql`): شاشة بداية «من أنت؟» (طالب بمرحلته/ميسّر ← مسح QR أو الرمز، الإدارة ← البريد في النظام)، رابط دخول مباشر `season/?c=&p=[&as=staff]` مطبوع QR على البطاقات، **شخصيّة رمزيّة بدل الصور** (`season/avatar.js` = `AV`، رسوم شباب بطابع سعوديّ، تُحفظ أرقام اختيارات في `avatar` jsonb عبر `/season/avatar`؛ والأساس الآن **مكتبة أفاتارات** `season/avatars/<مجموعة>/<nnn>.webp` + `manifest.json` (`{pk}`، ٢٦٤ رسماً مُنتقى؛ النسائيّة والمراجعة معزولة على سطح المكتب «الهوية/avater-مرتّب»، ورخص Envato) وملصق Memoji يلصقه صاحبه `{mj}`؛ **الشخصيّة دائرة في كلّ مكان** `.av{clip-path:circle(50%)}` والأقراص مقصوصة على دائرتها)، حضور بـ`/season/checkin` (مرّة يومياً + `settings.attend_coins`) وتبويب «الحضور» بالغائبين ورسالة واتساب لوليّ الأمر، «تقرير الأثر» للطباعة، و«تسليم الموسم» عند إنشاء موسم جديد؛ و«جوّالي» المرحلة ٣ (`db/season-wallet.sql`): Dock ثابت أوّله «الرئيسية»، «بطاقتي» على نمط توكّلنا بصورة خاصّة (data: داخل القاعدة لا التخزين العامّ) ورمز QR يمسحه الميسّر في «تحقّق» (`/season/member`)، البنك بحوالات بين المشاركين (`/season/transfer`، ١–١٠٠ و٥ يوميّاً، `settings.transfers`)، المتجر بصور ووصف، والريال برمز ساما (`season/riyal.svg`، مكتبة QR في `vendor/qrcode.min.js`)؛ و**«حقيبة الموسم»** من ملفّات «مدينة القيم» (`~/Desktop/نظام الجمعيات/ملفات_مدينة_القيم/00_اقرأني.md`، والخطّة `docs/نظام-الجمعيات/خطة-مدينة-القيم-والتسعير.md`): الاقتصاد `db/season-economy.sql` (عملة الموسم settings.currency والافتراض الريال، رصيد المشرف اليوميّ settings.daily/perms.daily، المخالفات perms.fine، الجمارك، رمز الضيف role=guest ينتهي ٤ فجراً، الطلب المسبق season_orders، season_coins.kind) والمدينة `db/season-city.sql` + `js/37-city.js` (المناطق والفترات settings.zones/periods، مولّد التدوير ← season_schedule kind=zone|break، حضور الفترة season_period_att و«وصلت» season_staff_att، الأحياء بمرحلة وشعار، لوحات الطباعة)؛ «يوم البرنامج» من ٤ فجراً (season_pday)؛ واللجان والماليّة والتسجيل `db/season-committees.sql` + `js/38-committees.js` (season_committees بخطّة tasks/kpis/needs، season_money إيراد/سلفة/مصروف بفاتورة/إرجاع ثمّ إقفال، season_excuses، season_regs ← الصفحة العامّة `season/register/?t=` برسوم وإيصال؛ «لجنتي» في جوّالي /season/committee)؛ والتقييم والإغلاق `db/season-eval.sql` + `js/39-close.js` (season_evals: تقييم فعاليّة بأسئلة سلوكيّة وملاحظة اليوم من «المتابعة» /season/eval، الدروس المستفادة settings.lessons تُورَّث، وثيقة الإغلاق، قوالب القياس القبليّ/البعديّ)؛ والدوري والشهادات والدليل `db/season-league.sql` + `js/40-league.js` + المشترك `season/league.js|css` (الاسم العامّ `LGE` لأنّ `LG` محجوز في 25-org-ledger؛ season_leagues/season_matches، نتيجة حيّة /season/league/act بصلاحيّة perms.sports، الشهادة `season/cert/?id=` هي نفسها صفحة التحقّق، ودليل وليّ الأمر `season/guide/?t=` بنفس رمز التسجيل)؛ و**ألعاب القاعة** `public/charity/games/` (خلية الحروف ٥×٥ ومن سيربح المليون للبروجكتر، يدخلها الميسّر برمزه؛ الأسئلة من بنك حروف ودروس في جدول `game_questions` (`db/games.sql`، ٣٧ ألفاً: منهج + ٢٥٣٨ ثقافيّاً، بلا RLS للقراءة) عبر `POST /season/questions` فقط — لا ملفّات أسئلة عامّة)؛ و**الاستبيانات** (تبويب في «الموسم»: قوالب، تحليل رضا وصافي توصية، تقرير للطباعة؛ `db/surveys.sql`) يجيبها الطالب والميسّر من «رأيك» في جوّالي ووليّ الأمر برابط `public/charity/survey/?t=`؛ و«المكتب» على نمط الآيفون (ترتيب/إخفاء/سحب لكلّ موظّف في S.settings.desk) في `js/31-desk.js` (والـDock ثابت أسفل كلّ صفحة وأوّله أيقونة «المكتب» — لا شريط تبويبات)؛ وأيقونات التطبيقات رسوم متعدّدة الطبقات مصيَّرة بمحرّك آبل نفسه (`ictool` داخل Icon Composer في Xcode) في `assets/apps/<default|dark|clear|tint-*>/<id>.webp` — المصدر ملفّات `.icon` في «الهوية/أيقونات-آبل» على سطح المكتب، و`appIcon()` في 31-desk.js، والشريط الجانبيّ زجاج عائم بمجموعات والحساب أعلاه (`js/33-nav.js` + `assets/sidebar.css`)، ونظام تصميم آبل `assets/apple.css` (أزرار كبسوليّة، قوائم مجمّعة، حقول رماديّة، Segmented، Switch على الجوال، نوافذ Sheet، عناوين كبيرة) + سلوكه `js/34-apple.js` (openModal بزرّ إغلاق دائريّ وسحب للأسفل، والعنوان الكبير) + لوحة المهام فاتحة `assets/board-apple.css` + الوضع الداكن `assets/dark.css` (html.ap-dark) + طبقة التباين `assets/contrast.css` (كلّ نصّ ≥4.5:1 مع الزجاج والخلفيّة تحته في الوضعين؛ في الداكن `--accent` للنصّ و`--accent-fill` لتعبئة تحت نصّ أبيض) وحجم النصّ (zoom عبر --ap-z، يتبع Dynamic Type) من «المظهر والنص» في قائمة الحساب + تنبيهات آبل `apConfirm/apPrompt/apAlert` بدل confirm/prompt/alert (لا تُستعمل نوافذ المتصفّح)، وطبقة إمكانيّة الوصول `assets/hig.css` (لمس ٤٤، خطّ ≥١١، لا تمرير أفقيّ للتبويبات على الجوال، تقليل الحركة/الشفافية/زيادة التباين)؛ و**«موقع الجمعيّة»** (مثل سلّة: خطوات قصيرة ← نشر) في `js/32-website.js` + الموقع العامّ `public/charity/site/` (قوالب: noor/athar/waqar تلوين للهيكل الأساسيّ، وكلّ قالب جديد هيكله الخاصّ في `site/t/<id>.js+css` يسجّل نفسه بـ`SiteT` ويستعمل `SiteKit` — حاليّاً sahifa/mashrabiya/arqam، صورها المصغّرة `site/t/thumbs/<id>(-m).webp`؛ الخطوط من Google Fonts بمفاتيح FONTS في site.js وWS_FONTS في 32-website.js (متطابقة)؛ `?s=<slug>` أو نطاق الجمعيّة، `?demo=1&t=&f=` للعرض، `?preview=1` معاينة بـpostMessage، وارفع `TV` في site.js و`WS_SITE_V` مع أيّ تعديل في site/)؛ ربط النطاق الخاصّ = Cloudflare for SaaS (`services/charity/sites-worker/` + مسار `/site-domain` في api.ts، معطّل حتى توضع مفاتيح CF) — بياناته من `db/site.sql` (`orgs.slug/domain`، `site_public`، `site_submit`) عبر مساري الدالّة العامّين `GET /site` و`POST /site/submit`؛ الدفع عبر وسيط تلر، والسعر الفعليّ أصناف `charity-year[@400|@max|@f150|@f400|@fmax]` في `shop_products` (باقات بعدد المشاركين + سعر المؤسّسين لأوّل ٢٠، `db/pricing.sql` وPLANS في api.ts وCONFIG.plan.tiers وcharityTiers — الدراسة `docs/نظام-الجمعيات/دراسة-التسعير.md`)
   بمشروع Supabase الموقع. الأسرار في `services/charity/.env.*` (خارج git). بريد المصادقة عبر Resend SMTP من noreply@ibrahimsaud.com (`scripts/smtp.sh`). `supabase/charity/` = الأصل التاريخيّ قبل Neon.
   **الفوترة**: مفتاح واحد «نوع الفاتورة» في الإعدادات (`S.settings.vat.enabled`، `taxOn()`):
   عاديّة = بلا ضريبة ولا QR؛ ضريبيّة = ١٥٪ تلقائياً، والفاتورة مسودّة حتى «إصدار»
   (`issueInvoice` ← `d.issued={no,at}` من `counters.taxInvoice`) ثم تُقفل — التصحيح بإشعار
   دائن. بيانات المنشأة مصدرها الإعدادات وحدها (`sellerInfo`/`officialInfo`)، والمبالغ تُقرَّب
   بـ`r2`. الربط مع الهيئة (المرحلة الثانية) غير مفعّل: محرّكه المُختبَر في تاريخ ريبو حروف (24b48cc).
   **إصدار عرض سعر من خارج اللوحة**: كلّ عرض سعر يصدر من النظام، لا PDF مستقلّ. `select public.quote_issue('{"ref":…,"client":…,"items":[…],"notes":…}')`
   عبر موصل Supabase (`supabase/quote-issue.sql`) ← رقم متسلسل في S.sales + عميل + رمز؛ العميل يفتحه في `/quote/?t=<رمز>` (نفس printDocHTML، و`&raw=1` للطباعة إلى PDF)،
   وفي اللوحة «المزيد ← رابط العميل». المشغّل `app_state_keep_quotes` يحمي العرض من حفظ لوحة قديمة مفتوحة (`S.apiSeen`).
   **«رسائل واتساب»** (`32-outreach.js`، بادئة `wsr`): جهات نراسلها، زرّ يفتح محادثة الجهة والرسالة مكتوبة ← «أرسلتها» تجعل العرض «مُرسل» وتحدّد المتابعة (٣ أيام ثم ١٠).
   البيانات في جدول `outreach` فقط (`supabase/outreach.sql`، مالك) — لا تكتب أسماء الجهات ولا أرقامها في الريبو العامّ.
   **أنواع الدخل** (`33-income.js`، بادئة `inc`): سلبي أخضر / أعمال حرة أزرق / وظيفة برتقالي في الرئيسيّة ولوحات البيانات. التصنيف من `extKey`
   لا من هويّة الفاتورة (ويصحَّح بـ`inv.incType`)؛ اشتراكات حروف من `admin/funnel`؛ الراتب في `S.income` خارج دفتر المؤسسة ويُحسب بعد تأكيد وصوله — لا تكتب أرقامه في الريبو العامّ.
   **نماذج الجمعيات المقترحة** (`public/{tamooh,ajyalona,areeb,tamkeen,abaq,basmah,jeel,ajyal,almajd,mulhim}/`): مولَّدة من `~/جمعيات-العروض` (خاصّ) — عدّل المصدر هناك لا هنا.
   **المتجر الرقميّ** `/shop/` (غير معلَن، noindex؛ `/store/` صفحة الباقات شيء آخر): محتوى الصفحات في
   `src/lib/shop.ts`، والسعر الحقيقيّ والملفّات في جدول `shop_products` (الصفحة تقرأ السعر حيّاً)؛ الدفع
   والتنزيل عبر الدالّة الحافّة `shop` (تلر + حاوية خاصّة + ربط جهاز برمز على البريد). الدليل `docs/المتجر-الرقمي.md`.
4. **`public/` يحوي أيضاً ~٨ مواقع مصغّرة مستقلّة** تتجاوز Next كلّياً
   (`ilogistics/`، `nama-demo/`، `takween/`، `blog/`، `register/`، `gate/`…) —
   تُنشر كما هي. منها `podcast-studio/` (noindex): تأثيث استوديو بودكاست 3D على
   مخطط عميل، محرّكه منسوخ من `app/3d/world.js`؛ المنتجات وروابط أمازون والتوزيع في `products.js`
   (`AMAZON.tag` = معرّف المسوّق)، والأثاث نماذج ABO مضغوطة بـgltf-transform (meshopt+webp).
   و`kedan/` (noindex): معاينة نظام إدارة ملتقى لشركة كدان بستايل لوحة التحكم (`app.js` + `style.css`، بيانات وهمية في المتصفح فقط)؛ و`kedan/design/` صفحة ملفات التصميم وحزمتها (zip بخط IBM Plex لا ثمانية — أعد توليدها عند تعديل النظام).
   و`wessal-design/` (noindex): معاينة تصميم وصال وحزمة ملفاته للمبرمجين (zip)؛ نسخة منشورة، مصدرها الحزمة نفسها.
   و`areeb-design/` (noindex): حزمة تصميم جمعية أريب لفريقهم التقني، ودليلها `SKILL.md` يقرأه كلود؛ بعد أي تعديل شغّل `build/pages.py` ثم `build/check.js` ثم `build/zip.py`. زر التحميل `#dsn` في `areeb/index.html` و`areeb/system/index.html`، و`areeb/` مولَّد من `~/جمعيات-العروض` فأضف الزر هناك أيضاً.
   و`wafi-design/` (noindex): مثلها لوافي؛ الصفحات يولّدها `build/pages.py` داخل الـzip فعدّل هناك لا في `preview/`.
5. **جسر حروف**: تبويب «حروف» في اللوحة (والأدمن React في
   `src/app/admin/huroof-schools/`) ينادي `https://huroofduroos.com/api/admin/*`
   بترويسة `x-system-token` = **جلسة Supabase هذا المشروع** (لا سرّ ثابت)؛
   خادم حروف يطابق البريد مع `EXTERNAL_ADMIN_EMAILS` عنده. تغيير مشروع
   Supabase هنا أو البريد المسموح هناك = اللوحة تنكسر بصمت.

## Supabase (rrerwhhxrjyzmnnjsfev)

- المفتاح في الصفحات علنيّ (`sb_publishable_`) — الحماية الحقيقيّة RLS.
- منذ ٢٧ سبتمبر ٢٠٢٦: **كلّ سياسات الكتابة مقصورة على بريد المالك**
  (هجرة `lockdown_owner_only_policies`). أيّ جدول جديد يأخذ سياسة مالكٍ
  مثلها — لا `to authenticated using(true)` أبداً.
- `supabase/*.sql` تعريفات تاريخيّة؛ `supabase/lockdown-storage.sql` قفل
  التخزين (يُلصق في SQL Editor). الدوالّ الحافّة في `supabase/functions/`
  (النشرة، تنسيق المدوّنة…).

## أوامر

```bash
npm run dev        # تطوير محلّيّ
npm run build      # يبني out/ (يتحقّق قبل الدفع)
./deploy.sh        # بناء + commit + push → GitHub Pages ينشر
```

## أي تصميم جديد

اقرأ مهارة `ibrahim-style` أولاً، ومعها `.claude/skills/ibrahim-style/site-and-dashboard.md` لكلّ مشروع فيه موقع ولوحة تحكم:
الموقع العامّ فاتح ثابت بلا خيارات ولا Dock، واللوحة وحدها تتغيّر خلفيتها ومظهرها، وقائمتها الجانبية ثابتة عند النزول.

## وثائق أعمق

`DEPLOY.md` (Pages + DNS) · `طريقة-الاستخدام.md` و`دليل-تعديل-الموقع.md`
(أدلّة التشغيل) · `docs/NEWSLETTER_SETUP.md` · `public/gate/README.md`
