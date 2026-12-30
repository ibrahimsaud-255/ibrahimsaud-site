#!/usr/bin/env python3
"""يولّد صفحات preview/. التشغيل من مجلد الحزمة: python3 build/pages.py"""
import pathlib
OUT = pathlib.Path(__file__).resolve().parent.parent / 'preview'
I = lambda n: f'<svg class="ar-i" aria-hidden="true"><use href="#ar-{n}"/></svg>'

def head(title, dash):
    k = 'dash' if dash else 'site'
    return f'''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title} | أريب</title>
<meta name="robots" content="noindex,nofollow"><link rel="icon" href="../assets/favicon.png">
<link rel="stylesheet" href="../css/fonts.css">
<link rel="stylesheet" href="../tokens/tokens.css">
<link rel="stylesheet" href="../css/areeb-base.css">
<link rel="stylesheet" href="../css/areeb-{k}.css">
<script src="../js/areeb-ui.js" data-assets="../"{' data-dash' if dash else ''}></script>
</head>
<body class="ar-{k}">
<script src="../js/ar-icons.js"></script>
<a class="ar-skip" href="#main">تخطَّ إلى المحتوى</a>
'''

# ───────── الموقع العام ─────────
def site(name, title, body, cur='', end=True):
    links = [('site-home', 'الرئيسية'), ('site-program', 'البرامج')]
    nav = ''.join(f'<a href="{h}.html"{" aria-current=page" if h == cur else ""}>{t}</a>' for h, t in links)
    e = '''<section class="ar-end"><div class="ar-w"><div><h2>أي عمود عمودك؟</h2><p>سجّل في برنامج، أو تطوّع معنا، أو افتح باب شراكة لجهتك.</p></div><div class="ar-cta"><a class="ar-btn" href="site-join.html">انضم إلينا</a><a class="ar-btn line" href="site-join.html">تواصل معنا</a></div></div></section>
''' if end else ''
    (OUT / f'{name}.html').write_text(head(title, False) + f'''<header class="ar-top"><div class="ar-w">
  <a class="ar-logo" href="site-home.html"><img src="../assets/logo.png" alt="" width="54" height="50"><span>جمعية أريب<small>الشبابية بحائل</small></span></a>
  <button class="ar-burger" type="button" aria-expanded="false" aria-controls="nav" aria-label="القائمة">{I('menu')}</button>
  <nav class="ar-nav" id="nav" aria-label="الرئيسية">{nav}<a class="ar-btn" href="site-join.html">انضم إلينا</a></nav>
</div></header>
<main id="main" tabindex="-1">
{body}
{e}</main>
<footer class="ar-foot"><div class="ar-w">
  <div><h2>جمعية أريب الشبابية</h2><p>حائل، حي سماح، شارع حنظلة بن ربيعة</p></div>
  <div><h2>الموقع</h2><a href="site-home.html">الرئيسية</a><a href="site-program.html">البرامج</a></div>
  <div><h2>التواصل</h2><a href="mailto:info@aribyouth.org.sa">info@aribyouth.org.sa</a><a href="dash-home.html">دخول فريق العمل</a></div>
  <p class="lic">مسجلة برقم 5229</p>
</div></footer>
</body></html>
''', encoding='utf-8')

BARS = [
 ('g', 'المتوسط', 'بداية الطريق', [('ارتقاء', 1, 'لقاء كل أسبوع في بيئة قيمية ومهارية وتعليمية.')]),
 ('d', 'الثانوي', 'سنوات القرار', [('بيئة أريب', 1, 'جلسات معرفية وتطوع وفعاليات لطالب الثانوي.'), ('ارتقاء', 1, 'لقاء كل أسبوع مع شباب في مرحلته.'), ('اختبار القدرات', 0, 'تأهل فيه مع الجمعية 2,406 طلاب.')]),
 ('o', 'الجامعة', 'مهارة وتجربة', [('ارتقاء', 1, 'لقاءات أسبوعية للجامعيين.'), ('التدريب', 0, 'تدريب في جهات عمل بتخصصات مختلفة.')]),
 ('b', 'بعد التخرج', 'أول خطوة في العمل', [('ارتقاء', 1, 'يستمر اللقاء مع الخريجين.'), ('التدريب', 0, 'تدريب لحديثي التخرج في جهات عمل.')])]
def cols(on=1):
    o = '<div class="ar-cols">\n'
    for i, (c, t, k, L) in enumerate(BARS):
        li = ''.join('<li>' + (f'<a href="site-program.html">{a}</a>' if h else f'<b>{a}</b>') + f'<span>{s}</span></li>' for a, h, s in L)
        o += f'  <div class="ar-col {c}{" on" if i == on else ""}"><button type="button" aria-expanded="{str(i == on).lower()}" aria-controls="col{i}">{t}</button>\n    <div class="ar-col-in" id="col{i}"><p>{k}</p><ul>{li}</ul><a class="go" href="site-join.html">سجّل اهتمامك{I("arrow-left")}</a></div></div>\n'
    return o + '</div>'
ticks = lambda n, c: f'<div class="ar-ticks {c}" aria-hidden="true">{"<i></i>" * n}</div>'
def pg(c, n, t, p, L):
    return f'<a class="ar-pg" href="site-program.html"><div class="ar-leaf {c}"><b>{n}</b><span>مستفيداً</span></div><div><h3>{t}</h3><p>{p}</p><ul>{"".join(f"<li>{x}</li>" for x in L)}</ul></div></a>'

site('site-home', 'الرئيسية', f'''<div class="ar-w ar-hero"><h1>من المتوسط <em>إلى ما بعد التخرج</em></h1><p class="ar-lead">جمعية شبابية في حائل، تمشي مع الشاب أربع مراحل. اختر مرحلتك.</p></div>
<div class="ar-w">{cols()}</div>
<section class="ar-sec ar-field"><div class="ar-w">
  <div class="ar-field-t"><p class="n">2,406</p><div><h2>طالب ثانوي تأهلوا لاختبار القدرات</h2><p>كل خط هنا طالب.</p></div></div>
  <canvas data-ar-lines="2406" role="img" aria-label="2406 خطاً، خط لكل طالب تأهل لاختبار القدرات"></canvas>
  <div class="ar-nums"><div><b>3,603</b><span>مستفيد من برامج الجمعية</span></div><div><b>20</b><span>طالباً جامعياً وحديث تخرج تدربوا في جهات عمل</span>{ticks(20, 'o')}</div><div><b>18</b><span>شراكة مفعّلة في مجالات مختلفة</span>{ticks(18, 'b')}</div></div>
</div></section>
<section class="ar-sec"><div class="ar-w">
  <div class="ar-sh"><h2>البرامج</h2><a class="ar-more" href="site-program.html">كل المراحل{I('arrow-left')}</a></div>
  <div class="ar-pgs">
  {pg('g', 92, 'ارتقاء', 'لقاءات أسبوعية للشباب من المتوسط إلى الخريجين، تبني الشخصية قيمياً ومهارياً وتعليمياً على منهجية «بارع».', ['لقاء أسبوعي', 'منهجية «بارع»', 'من المتوسط إلى الخريجين'])}
  {pg('d', 32, 'بيئة أريب', 'حزمة من البرامج والأنشطة تبني شخصية طالب الثانوي، وتعزز فيه قيمتي العطاء والمواطنة.', ['جلسات معرفية', 'أنشطة تطوعية', 'فعاليات محفزة'])}
  </div>
</div></section>''', 'site-home')

site('site-program', 'ارتقاء', '''<div class="ar-w ar-page ar-one">
  <div class="ar-leaf g"><b>92</b><span>مستفيداً</span></div>
  <div><h1>ارتقاء</h1><p class="ar-lead">لقاءات أسبوعية تستند إلى منهجية «بارع» المحكمة، لبناء شخصية متكاملة في كل جوانب الحياة.</p>
    <dl class="ar-facts"><div><dt>المراحل</dt><dd>المتوسط، والثانوي، والجامعة، والخريجون</dd></div><div><dt>النوع</dt><dd>برنامج قيمي</dd></div><div><dt>اللقاء</dt><dd>أسبوعي</dd></div><div><dt>المنهجية</dt><dd>بارع</dd></div></dl>
    <h2>ثلاث بيئات في لقاء واحد</h2><ul class="ar-three"><li>قيمية</li><li>مهارية</li><li>تعليمية</li></ul>
    <div class="ar-cta"><a class="ar-btn" href="site-join.html">سجّل اهتمامك</a><a class="ar-btn line" href="site-home.html">كل البرامج</a></div></div>
</div>''', 'site-program')

site('site-join', 'انضم إلينا', '''<div class="ar-w ar-page ar-split">
  <div><h1>انضم إلينا</h1><p class="ar-lead">اختر ما يناسبك واترك رقمك، ويتواصل معك فريق الجمعية.</p></div>
  <form class="ar-form" id="join" novalidate>
    <label>أرغب في<select name="kind"><option>تسجيل في برنامج</option><option>تطوع</option><option>شراكة</option></select></label>
    <label>المرحلة<select name="stage"><option>المتوسط</option><option selected>الثانوي</option><option>الجامعة</option><option>بعد التخرج</option></select></label>
    <label>الاسم<input name="name" autocomplete="name" required aria-describedby="e-name"></label><p class="ar-err" id="e-name" hidden>اكتب اسمك.</p>
    <label>الجوال<input name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" pattern="05[0-9]{8}" required aria-describedby="e-phone"></label><p class="ar-err" id="e-phone" hidden>اكتب رقماً من عشر خانات يبدأ بـ05.</p>
    <button class="ar-btn">إرسال</button><p class="ar-msg" role="status"></p>
  </form>
</div>
<script>
/* معاينة: اربط الإرسال بخادمكم مكان السطر المعلّم */
document.getElementById('join').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target; let first;
  for (const n of ['name', 'phone']) { const i = f.elements[n], bad = !i.checkValidity(); i.setAttribute('aria-invalid', bad); document.getElementById('e-' + n).hidden = !bad; if (bad && !first) first = i; }
  if (first) return first.focus();
  f.querySelector('.ar-msg').textContent = 'هذه معاينة، ولم يُرسل شيء.'; /* ← fetch هنا */
});
</script>''', end=False)

# ───────── لوحة العمل ─────────
NAV = [('', [('dash-home', 'house', 'الرئيسية'), ('dash-desk', 'layout-grid', 'المكتب')]),
 ('العمل اليومي', [('dash-tasks', 'list-checks', 'المهام'), ('', 'calendar-days', 'التقويم'), ('dash-letters', 'mails', 'الخطابات'), ('', 'inbox', 'الوارد')]),
 ('الجمعية', [('', 'map', 'الخطة'), ('', 'handshake', 'الداعمون'), ('', 'landmark', 'المجلس والحوكمة')]),
 ('الموقع والإعلام', [('', 'globe', 'إدارة الموقع')]),
 ('الإدارة', [('', 'users', 'الفريق والصلاحيات'), ('components', 'sliders-horizontal', 'مكوّنات التصميم')])]
OFF = 'data-ar-toast="هذه الشاشة خارج المعاينة"'
def link(h, cur=''):
    return f'href="{h}.html"' + (' aria-current="page"' if h == cur else '') if h else f'href="#" {OFF}'
def dash(name, title, body, sub='', acts='', extra=''):
    side = ''
    for g, L in NAV:
        side += (f'<h2>{g}</h2>' if g else '') + ''.join(f'<a {link(h, name)}>{I(i)}{t}</a>' for h, i, t in L)
    img = lambda n: f'<img src="../assets/apps/{n}.webp" alt="" width="58" height="58">'
    dock = [('dash-desk', 'المكتب', img('desktop')), ('dash-tasks', 'المهام', img('tasks')), ('dash-letters', 'الخطابات', img('mail')), ('', 'التقويم', img('calendar')), ('', 'الخطة', f'<span class="ar-tile">{I("map")}</span>')]
    dk = ''.join(f'<li><a {link(h, name)} aria-label="{t}">{x}</a></li>' for h, t, x in dock)
    (OUT / f'{name}.html').write_text(head(title, True) + f'''<div class="ar-wall"></div>
<aside class="ar-side" id="side" aria-label="القائمة">
  <div class="ar-side-logo"><img class="lt" src="../assets/logo.png" alt="جمعية أريب الشبابية" width="112" height="104"><img class="dk" src="../assets/logo-white.png" alt="جمعية أريب الشبابية" width="112" height="104">النظام الداخلي</div>
  <div class="ar-me"><span class="ar-av" aria-hidden="true">م</span><span><b>المدير التنفيذي</b><small>حساب تجريبي</small></span></div>
  <nav aria-label="الأقسام">{side}</nav>
</aside>
<header class="ar-bar">
  <button class="ar-ib ar-menu-b" type="button" data-ar-menu aria-expanded="false" aria-controls="side" aria-label="القائمة">{I('menu')}</button><b>{title}</b>
  <time datetime="2026-12-30">الأربعاء، 30 ديسمبر</time>
  <button class="ar-ib" type="button" data-ar-open="look" aria-label="الخلفية والمظهر">{I('image')}</button>
</header>
<main class="ar-main" id="main" tabindex="-1">
<div class="ar-head"><div><h1>{sub or title}</h1>{'<span class="ar-chip">21 رجب 1448 هـ</span>' if name == 'dash-home' else ''}</div><div class="ar-acts">{acts}</div></div>
{body}
</main>
<nav class="ar-dock" aria-label="التطبيقات المثبتة"><ul>{dk}</ul></nav>
<dialog id="look" aria-labelledby="look-t"><header><h2 id="look-t">الخلفية والمظهر</h2><button class="ar-ib" type="button" data-ar-close aria-label="إغلاق">{I('x')}</button></header>
  <div class="ar-walls" data-ar-walls></div>
  <div class="ar-seg" role="group" aria-label="المظهر"><button type="button" data-ar-set="light">فاتح</button><button type="button" data-ar-set="dark">داكن</button></div></dialog>
{extra}
</body></html>
''', encoding='utf-8')

def prog(n, c): return f'<div class="ar-prog {c}" aria-hidden="true">' + ''.join(f'<i{" class=on" if i < n else ""}></i>' for i in range(10)) + '</div>'
row = lambda i, t, s: f'<a class="ar-row" href="#" {OFF}>{I(i)}<span class="grow"><b>{t}</b><small>{s}</small></span></a>'
kpi = lambda i, n, t, c='': f'<a class="ar-kpi {c}" href="dash-tasks.html">{I(i)}<b>{n}</b><span>{t}</span></a>'
ind = lambda t, s, n, c, st, sl: f'<div class="ar-row"><span class="grow"><b>{t}</b><small>{s}</small></span>{prog(n, c)}<span class="ar-st {st}">{sl}</span></div>'
dash('dash-home', 'الرئيسية', f'''<div class="ar-kpis">{kpi('bell', 4, 'ينتظر إجراءك')}{kpi('list-checks', 5, 'مهمة مفتوحة')}{kpi('alarm-clock', 1, 'مهمة متأخرة', 'bad')}{kpi('calendar-days', 1, 'موعد خلال أسبوع')}</div>
<div class="ar-grid">
<section class="ar-card"><header>{I('bell')}<h2>ينتظرك</h2></header>{row('pencil', 'توقيع خطاب: طلب شراكة', 'شركة محلية (مثال)')}{row('mail-open', 'خطاب وارد: طلب تنفيذ برنامج', 'مدرسة (مثال)')}{row('eye', 'مراجعة مهمة: تصميم إعلان التسجيل', 'أخصائي الإعلام')}{row('phone-call', 'متابعة مؤسسة مانحة (مثال)', 'إرسال الملف التعريفي')}</section>
<section class="ar-card"><header>{I('list-checks')}<h2>مهامي</h2><a href="dash-tasks.html">كل المهام</a></header>{row('check', 'تجهيز عرض الشراكة', '31 ديسمبر 2026')}{row('check', 'اعتماد خطة المحتوى', '3 يناير 2027')}</section>
</div>
<section class="ar-card"><header>{I('gauge')}<h2>مؤشرات الجمعية</h2></header>
{ind('طلاب في ارتقاء', '92 من 100', 9, 'g', 'ok', 'قريب من هدفه')}{ind('متدربون في جهات عمل', '20 من 30 (هدف مثال)', 6, 'o', 'wait', 'في الطريق')}{ind('شراكات جديدة', '38% من الهدف (مثال)', 3, 'o', 'bad', 'يحتاج متابعة')}</section>''',
 'صباح الخير', f'<a class="ar-b soft" href="dash-letters.html">{I("mails")}خطاب جديد</a><a class="ar-b" href="dash-tasks.html">{I("plus")}مهمة جديدة</a>')

img = lambda n: f'<img src="../assets/apps/{n}.webp" alt="" width="64" height="64">'
apps = [('dash-home', img('home'), 'الرئيسية', 0), ('dash-tasks', img('tasks'), 'المهام', 0), ('dash-letters', img('mail'), 'الخطابات', 0), ('', img('calendar'), 'التقويم', 0), ('', img('inbox'), 'الوارد', 2), ('', img('w-programs'), 'البرامج', 0), ('', img('beneficiaries'), 'المستفيدون', 0), ('', img('volunteers'), 'المتطوعون', 0), ('', f'<span class="ar-tile o">{I("handshake")}</span>', 'الداعمون', 0), ('', img('finance'), 'المالية', 0), ('', img('hr'), 'الموارد البشرية', 0), ('', img('governance'), 'الحوكمة', 0), ('', img('library'), 'المكتبة', 0), ('', img('site'), 'إدارة الموقع', 0), ('', img('team'), 'الفريق', 0)]
dash('dash-desk', 'المكتب', '<div class="ar-desk">' + ''.join(f'<a class="ar-app" {link(h)}>{x}' + (f'<span class="ar-badge">{n}<span class="ar-sr"> جديد</span></span>' if n else '') + f'<span>{t}</span></a>' for h, x, t, n in apps) + '</div>',
 acts=f'<button class="ar-b soft" type="button" data-ar-open="look">{I("image")}الخلفية</button>')

task = lambda t, st, sl, a: f'<article class="ar-task"><p>{t}</p><div><span class="ar-st {st}">{sl}</span><span class="ar-av" aria-hidden="true">{a}</span></div></article>'
lane = lambda c, t, L: f'<section class="ar-lane {c}"><h2>{t}<span>{len(L)}</span></h2>{"".join(L)}</section>'
dash('dash-tasks', 'المهام', '<div class="ar-board" tabindex="0" role="region" aria-label="أعمدة المهام">'
 + lane('b', 'جديدة', [task('تجهيز عرض الشراكة', 'wait', '31 ديسمبر', 'س'), task('اعتماد خطة المحتوى', '', '3 يناير', 'م'), task('متابعة طلب المنحة', 'bad', 'متأخرة: 28 ديسمبر', 'ن')])
 + lane('d', 'قيد التنفيذ', [task('خطة لقاءات ارتقاء', '', '5 يناير', 'خ')])
 + lane('o', 'بانتظار المراجعة', [task('تصميم إعلان التسجيل', 'wait', '30 ديسمبر', 'ع')])
 + lane('g', 'منجزة', [task('تقرير الأثر', 'ok', 'أُنجزت 25 ديسمبر', 'م')]) + '</div>',
 acts=f'<button class="ar-b" type="button" data-ar-open="new">{I("plus")}مهمة جديدة</button>',
 extra=f'''<dialog id="new" aria-labelledby="new-t"><header><h2 id="new-t">مهمة جديدة</h2><button class="ar-ib" type="button" data-ar-close aria-label="إغلاق">{I('x')}</button></header>
<form class="ar-fields" novalidate><label>العنوان<input class="ar-in" name="t" required aria-describedby="e-t"></label><p class="ar-err" id="e-t" hidden>اكتب عنوان المهمة.</p><button class="ar-b">إضافة</button></form></dialog>
<script>
document.querySelector('#new form').addEventListener('submit', e => {{
  e.preventDefault(); const i = e.target.t, v = i.value.trim(); i.setAttribute('aria-invalid', !v); document.getElementById('e-t').hidden = !!v; if (!v) return i.focus();
  const lane = document.querySelector('.ar-lane'), a = lane.querySelector('.ar-task').cloneNode(true), s = a.querySelector('.ar-st');
  a.querySelector('p').textContent = v; s.className = 'ar-st'; s.textContent = 'بلا موعد'; a.querySelector('.ar-av').textContent = 'م'; lane.append(a);
  lane.querySelector('h2 span').textContent = lane.querySelectorAll('.ar-task').length; e.target.reset(); e.target.closest('dialog').close(); AreebUI.toast('أُضيفت المهمة');
}});
</script>''')

L = [('و-2026-0001', '29 ديسمبر 2026', 'مدرسة (مثال)', 'طلب تنفيذ برنامج', 'info', 'وارد قيد المتابعة', 'in'), ('ص-2026-0005', '29 ديسمبر 2026', 'صندوق مجتمعي (مثال)', 'خطاب تعهد بالمساهمة', 'wait', 'بانتظار التوقيع', 'out'), ('ص-2026-0002', '28 ديسمبر 2026', 'مدرسة (مثال)', 'شكر على التعاون', 'ok', 'أُرسل', 'out'), ('ص-2026-0003', '27 ديسمبر 2026', 'شركة محلية (مثال)', 'طلب شراكة', 'wait', 'بانتظار التوقيع', 'out'), ('ص-2026-0004', '26 ديسمبر 2026', 'جهة حكومية (مثال)', 'دعوة لحضور الختام', '', 'مسودة', 'out')]
dash('dash-letters', 'الخطابات', f'''<div class="ar-tools"><div class="ar-seg" id="kind" role="group" aria-label="النوع"><button type="button" data-v="" aria-pressed="true">الكل</button><button type="button" data-v="out" aria-pressed="false">صادر</button><button type="button" data-v="in" aria-pressed="false">وارد</button></div><input class="ar-in" id="q" type="search" placeholder="ابحث بالجهة أو الموضوع" aria-label="بحث في الخطابات"><output id="count">5 خطابات</output></div>
<div class="ar-tbl" tabindex="0" role="region" aria-label="جدول الخطابات"><table><thead><tr><th scope="col">الرقم</th><th scope="col">التاريخ</th><th scope="col">الجهة</th><th scope="col">الموضوع</th><th scope="col">الحالة</th></tr></thead><tbody>'''
 + ''.join(f'<tr data-k="{k}"><td><b>{n}</b></td><td>{d}</td><td>{o}</td><td>{t}</td><td><span class="ar-st {c}">{s}</span></td></tr>' for n, d, o, t, c, s, k in L)
 + '''</tbody></table><p class="ar-empty" id="none" hidden>لا يوجد خطاب بهذا البحث.</p></div>''',
 acts=f'<button class="ar-b" type="button" {OFF}>{I("plus")}خطاب جديد</button>',
 extra='''<script>
{ let k = ''; const q = document.getElementById('q'), R = [...document.querySelectorAll('tbody tr')];
  const run = () => { const v = q.value.trim(); let n = 0; R.forEach(r => { const ok = (!k || r.dataset.k === k) && r.textContent.includes(v); r.hidden = !ok; n += ok; }); document.getElementById('count').textContent = n === 1 ? 'خطاب واحد' : n === 2 ? 'خطابان' : n + ' خطابات'; document.getElementById('none').hidden = n > 0; };
  q.addEventListener('input', run); document.getElementById('kind').addEventListener('ar:pick', e => { k = e.detail; run(); }); }
</script>''')

sw = lambda v, n, t, f: f'<div style="background:var({v});color:{f};padding:16px;border-radius:44px 0 44px 0;min-height:112px;display:grid;align-content:center;justify-items:center;text-align:center"><b>{n}</b><span class="ar-num">{t}</span></div>'
dash('components', 'مكوّنات التصميم', f'''<section class="ar-card"><header><h2>ألوان الشعار، كل لون مرحلة</h2></header><div class="ar-kpis" style="margin:0">{sw('--ar-green', 'المتوسط', '#61B946', '#0A2624')}{sw('--ar-deep', 'الثانوي', '#0F3734', '#fff')}{sw('--ar-orange', 'الجامعة', '#E88027', '#0A2624')}{sw('--ar-blue', 'بعد التخرج', '#426E8C', '#fff')}</div></section>
<section class="ar-card"><header><h2>الأزرار</h2></header><div class="ar-acts"><button class="ar-b" type="button">{I('plus')}أساسي</button><button class="ar-b quiet" type="button">ثانوي</button><button class="ar-b danger" type="button">حذف</button></div></section>
<section class="ar-card"><header><h2>الحالات</h2></header><div class="ar-acts"><span class="ar-st">مسودة</span><span class="ar-st info">قيد المتابعة</span><span class="ar-st wait">بانتظار التوقيع</span><span class="ar-st ok">مكتمل</span><span class="ar-st bad">متأخر</span></div></section>
<section class="ar-card"><header><h2>التقدّم بخطوط الشعار</h2></header><div class="ar-row"><span class="grow"><b>طلاب في ارتقاء</b><small>92 من 100</small></span>{prog(9, 'g')}</div></section>
<section class="ar-card"><header><h2>الحقول والاختيار</h2></header><div class="ar-fields" style="max-width:480px"><label>اسم الجهة<input class="ar-in"></label><label>الجوال<input class="ar-in" aria-invalid="true" aria-describedby="e-x" dir="ltr" value="05"></label><p class="ar-err" id="e-x">اكتب رقماً من عشر خانات يبدأ بـ05.</p><div class="ar-seg" role="group" aria-label="مثال اختيار"><button type="button" aria-pressed="true">أسبوع</button><button type="button" aria-pressed="false">شهر</button><button type="button" aria-pressed="false">سنة</button></div></div></section>
<section class="ar-card"><header><h2>نافذة وتنبيه</h2></header><div class="ar-acts"><button class="ar-b quiet" type="button" data-ar-open="look">افتح نافذة</button><button class="ar-b quiet" type="button" data-ar-toast="حُفظت التغييرات">أظهر تنبيهاً</button></div></section>''')
print('done:', *sorted(p.name for p in OUT.glob('*.html')))
