/* أريب: أعمدة الشعار الأربعة بترتيبها من اليمين، وكل عمود مرحلة. العمود ينفتح على ما يناسب صاحبه */
const BAR = [
  { t: 'المتوسط', c: 'g', h: 'بداية الطريق', l: [['irtiqa', 'ارتقاء', 'لقاء كل أسبوع في بيئة قيمية ومهارية وتعليمية.']] },
  { t: 'الثانوي', c: 'd', h: 'سنوات القرار', l: [['beat', 'بيئة أريب', 'جلسات معرفية وتطوع وفعاليات لطالب الثانوي.'], ['irtiqa', 'ارتقاء', 'لقاء كل أسبوع مع شباب في مرحلته.'], ['', 'اختبار القدرات', 'تأهل فيه مع الجمعية 2,406 طلاب.']] },
  { t: 'الجامعة', c: 'o', h: 'مهارة وتجربة', l: [['irtiqa', 'ارتقاء', 'لقاءات أسبوعية للجامعيين.'], ['', 'التدريب', 'تدريب في جهات عمل بتخصصات مختلفة.']] },
  { t: 'بعد التخرج', c: 'b', h: 'أول خطوة في العمل', l: [['irtiqa', 'ارتقاء', 'يستمر اللقاء مع الخريجين.'], ['', 'التدريب', 'تدريب لحديثي التخرج في جهات عمل.']] }];
let B = 1;
const bars = () => `<div class="bars">${BAR.map((b, i) => `<div class="bar ${b.c}${i === B ? ' on' : ''}"><button type="button" data-b="${i}" aria-expanded="${i === B}" aria-controls="b${i}">${b.t}</button><div class="in" id="b${i}"><p class="k">${b.h}</p><ul>${b.l.map(x => `<li>${x[0] ? `<a href="#/programs/${x[0]}">${x[1]}</a>` : `<b>${x[1]}</b>`}<span>${x[2]}</span></li>`).join('')}</ul><a class="go" href="#/join/${b.l[0][0]}" data-st="${i}">سجّل اهتمامك${AR}</a></div></div>`).join('')}</div>`;
document.addEventListener('click', e => { const s = e.target.closest('[data-st]'); if (s) B = +s.dataset.st; const b = e.target.closest('[data-b]'); if (!b) return; B = +b.dataset.b; document.querySelectorAll('.bar').forEach((x, i) => { x.classList.toggle('on', i === B); x.querySelector('button').setAttribute('aria-expanded', i === B); }); });
/* خط لكل طالب: العدد المرسوم هو العدد المنشور بالضبط */
const QUD = 2406;
function field(cv, now) {
  const W = cv.clientWidth, sm = W < 600, sx = sm ? 7 : 11.8, sy = sm ? 13 : 21, w = sm ? 3.4 : 5.4, hh = sm ? 9 : 15, n = Math.floor(W / sx), rows = Math.ceil(QUD / n), k = devicePixelRatio || 1; cv.style.height = rows * sy + 'px'; cv.width = W * k; cv.height = rows * sy * k; const x = cv.getContext('2d'); x.scale(k, k);
  const col = ['#7ACB60', '#E88027', '#7FAECB', '#F3F7F5']; let at = 0; const quick = now || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const step = () => { const to = Math.min(QUD, at + (quick ? QUD : 90)); for (; at < to; at++) { const c = at % n, r = at / n | 0, px = W - (c + 1) * sx + (sx - w) / 2, py = r * sy; x.fillStyle = col[(c * 7 + r * 3 + (c * r) % 5) % 11 > 3 ? 0 : (c + r) % 4]; x.beginPath(); x.roundRect(px, py, w, hh, [w, 0, w, 0]); x.fill(); } if (at < QUD) requestAnimationFrame(step); }; step();
}
const ticks = (n, c) => `<div class="tk ${c}" aria-hidden="true">${'<i></i>'.repeat(n)}</div>`;
const nums = () => `<div class="nums"><div><b>3,603</b><span>مستفيد من برامج الجمعية</span></div><div><b>20</b><span>طالباً جامعياً وحديث تخرج تدربوا في جهات عمل</span>${ticks(20, 'o')}</div><div><b>18</b><span>شراكة مفعّلة في مجالات مختلفة</span>${ticks(18, 'b')}</div></div>`;
const pg = (p, c, L) => `<a class="pgm ${c}" href="#/programs/${p.slug}"><div class="lf"><b>${p.reach}</b><span>مستفيداً</span></div><div><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p><ul>${L.map(x => `<li>${x}</li>`).join('')}</ul></div></a>`;
const L1 = ['لقاء أسبوعي', 'منهجية «بارع»', 'من المتوسط إلى الخريجين'], L2 = ['جلسات معرفية', 'أنشطة تطوعية', 'فعاليات محفزة'], both = () => pg(bySlug('irtiqa'), 'g', L1) + pg(bySlug('beat'), 'd', L2);
const fin = `<section class="end"><div class="w"><div><h2>أي عمود عمودك؟</h2><p>سجّل في برنامج، أو تطوّع معنا، أو افتح باب شراكة لجهتك.</p></div><div class="cta"><a class="btn" href="#/join">انضم إلينا</a><a class="btn line" href="#/contact">تواصل معنا</a></div></div></section>`;
P.home = () => {
  const h = C.settings.hero;
  return `<div class="w hb"><h1>${title(h.title_html)}</h1><p class="lead">${esc(h.lead)}</p></div><div class="w">${bars()}</div>
  <section class="qd"><div class="w"><div class="qt"><p class="n">2,406</p><div><h2>طالب ثانوي تأهلوا لاختبار القدرات</h2><p>كل خط هنا طالب.</p></div></div><canvas role="img" aria-label="2406 خطاً، خط لكل طالب تأهل لاختبار القدرات"></canvas>${nums()}</div></section>
  <section><div class="w">${sh('البرامج', more('#/programs', 'كل المراحل'))}<div class="pgs">${both()}</div></div></section>${fin}`;
};
P.about = () => `<div class="w pg split"><div><h1>من نحن</h1><p class="in">${esc(C.settings.about.text)}</p>${more('#/programs', 'البرامج')}</div><div><img class="full" src="img/logo-full.png" alt="شعار جمعية أريب الشبابية">${record()}</div></div>${fin}`;
P.programs = slug => {
  if (!slug) return `<div class="w pg"><h1>البرامج</h1><p class="in">اختر مرحلتك وشوف وش يناسبك.</p>${bars()}<div class="pgs" style="margin-block-start:80px">${both()}</div></div>${fin}`;
  const p = bySlug(slug); if (!p) return P.none(); const g = slug === 'irtiqa';
  return `<div class="w pg one"><div class="lf ${g ? 'g' : 'd'}"><b>${p.reach}</b><span>مستفيداً</span></div><div><h1>${esc(p.title)}</h1><div class="in" style="margin-block-end:0">${paras(p.body)}</div>${facts([['المراحل', p.audience], ['النوع', p.status_label], ['اللقاء', g ? 'أسبوعي' : ''], ['المنهجية', g ? 'بارع' : ''], ['القيم', g ? '' : 'العطاء والمواطنة']])}<h2>${g ? 'ثلاث بيئات في لقاء واحد' : 'وش فيها'}</h2><ul class="big3">${(g ? ['قيمية', 'مهارية', 'تعليمية'] : L2).map(x => `<li>${x}</li>`).join('')}</ul><div class="cta"><a class="btn" href="#/join/${slug}">سجّل اهتمامك</a><a class="btn line" href="#/programs">كل البرامج</a></div></div></div>`;
};
P.join = slug => `<div class="w pg split"><div><h1>انضم إلينا</h1><p class="in">اختر ما يناسبك واترك رقمك، ويتواصل معك فريق الجمعية.</p></div>${form(`<label>أرغب في<select name="kind"><option value="registration">تسجيل في برنامج</option><option value="volunteer">تطوع</option><option value="partnership">شراكة</option></select></label><label data-k="registration">البرنامج<select name="ref_title">${C.programs.map(p => `<option${p.slug === slug ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label><label data-k="registration">المرحلة<select name="stage">${BAR.map((b, i) => `<option${i === B ? ' selected' : ''}>${b.t}</option>`).join('')}</select></label>`)}</div>`;
const io = new IntersectionObserver(L => L.forEach(x => { if (x.isIntersecting) { io.unobserve(x.target); field(x.target); } }), { rootMargin: '0px 0px -10% 0px' }), route0 = route;
route = f => { route0(f); const c = $('canvas'); if (c) { const W = c.clientWidth, sm = W < 600; c.style.height = Math.ceil(QUD / Math.floor(W / (sm ? 7 : 11.8))) * (sm ? 13 : 21) + 'px'; io.observe(c); } };
let RW = innerWidth; addEventListener('resize', () => { if (innerWidth !== RW) { RW = innerWidth; const c = $('canvas'); if (c) field(c, 1); } });
/* صفحات مشتركة البنية: التواصل والتسجيل وبيانات الجمعية والتذييل، وتخفي ما لم يُنشر */
const facts = f => `<dl class="facts">${f.filter(x => x[1]).map(x => `<div><dt>${x[0]}</dt><dd>${x[2] ? `<span dir="ltr">${esc(x[1])}</span>` : esc(x[1])}</dd></div>`).join('')}</dl>`;
const wa = () => 'https://wa.me/966' + String(C.settings.contact.whatsapp).replace(/^0/, ''), bySlug = s => C.programs.find(p => p.slug === s), num = n => Number(n).toLocaleString('en');
const record = () => { const a = C.settings.about, c = C.settings.contact; return facts([['الاسم', C.settings.name], ['رقم التسجيل', a.license], ['سنة التأسيس', a.year], ['المجال', a.field], ['المقر', c.address]]); };
P.news = () => P.none();
P.governance = () => `<div class="w pg"><h1>بيانات الجمعية</h1><p class="in">البيانات المسجلة والمنشورة عن الجمعية.</p><div class="rec">${record()}</div></div>`;
P.contact = () => {
  const c = C.settings.contact, s = C.settings.social;
  return `<div class="w pg split"><div><h1>تواصل معنا</h1><div class="rows" style="margin-block-start:28px"><a class="row" href="${wa()}" target="_blank" rel="noopener"><b>واتساب</b><span dir="ltr">${esc(c.whatsapp)}</span></a><a class="row" href="tel:+966${esc(c.phone.replace(/^0/, ''))}"><b>الهاتف</b><span dir="ltr">${esc(c.phone)}</span></a><a class="row" href="mailto:${esc(c.email)}"><b>البريد</b><span dir="ltr">${esc(c.email)}</span></a><div class="row"><b>المقر</b><span>${esc(c.address)}</span></div>${[['x', 'إكس'], ['instagram', 'إنستقرام']].filter(x => s[x[0]]).map(x => `<a class="row" href="${link(s[x[0]])}" target="_blank" rel="noopener"><b>${x[1]}</b><span>زيارة الحساب</span></a>`).join('')}</div></div>${form('<input type="hidden" name="kind" value="contact">', 1)}</div>`;
};
foot = () => {
  const c = C.settings.contact, a = C.settings.about;
  $('#foot').innerHTML = `<div class="w"><div><h3>${esc(C.settings.name)}</h3><p>${esc(c.address)}</p></div><div><h3>الموقع</h3><a href="#/about">من نحن</a><a href="#/programs">البرامج</a><a href="#/governance">بيانات الجمعية</a></div><div><h3>التواصل</h3><a href="tel:+966${esc(c.phone.replace(/^0/, ''))}"><span dir="ltr">${esc(c.phone)}</span></a><a href="mailto:${esc(c.email)}">${esc(c.email)}</a><a href="system/?demo=1">دخول فريق العمل</a></div><p class="lic">مسجلة برقم ${esc(a.license)}</p></div>`;
  $('#note').textContent = `نموذج مقترح من إبراهيم سعود لـ${C.settings.name}، وليس الموقع الرسمي`;
};
