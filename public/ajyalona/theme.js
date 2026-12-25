/* أجيالنا: الفكرة علامة الطول على الجدار. رمز الشعار ثلاثة خطوط بثلاثة أطوال، وكل قمة تقابل مرحلة في أكاديمية ق */
const TOP = [['0.6%', 'الثانوي'], ['18.4%', 'المتوسط'], ['28.2%', 'آخر الابتدائي']];
const GR = [['رابع', 'رابع ابتدائي'], ['خامس', 'خامس ابتدائي'], ['سادس', 'سادس ابتدائي'], ['أول', 'أول متوسط'], ['ثاني', 'ثاني متوسط'], ['ثالث', 'ثالث متوسط'], ['أول', 'أول ثانوي'], ['ثاني', 'ثاني ثانوي'], ['ثالث', 'ثالث ثانوي']];
let G = 3;
/* خط قلم رصاص: مستقيم فيه اهتزاز خفيف ثابت */
const pen = (h, k) => { const w = k % 2 ? 1.6 : -1.6, y = f => (200 - h * f).toFixed(1); return `<path vector-effect="non-scaling-stroke" d="M10 200C${10 + w} ${y(.3)} ${10 - w} ${y(.65)} 10 ${y(1)}M2 ${200 - h + 1}L18 ${200 - h - 1}"/>`; };
const pick = () => `<p aria-live="polite"><b>${GR[G][1]}</b> مكانه في أكاديمية ق.</p><a class="btn" href="#/join/qaf">سجّل اهتمامه</a>`;
const wall = () => `<div class="grades" role="group" aria-label="الصف الدراسي">${GR.map((g, i) => `<button type="button" data-g="${i}" aria-pressed="${i === G}" aria-label="${g[1]}"><svg viewBox="0 0 20 204" preserveAspectRatio="none" aria-hidden="true">${pen(64 + i * 16.5, i)}</svg><span>${g[0]}</span></button>`).join('')}<i>ابتدائي</i><i>متوسط</i><i>ثانوي</i></div>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; G = +b.dataset.g; document.querySelectorAll('[data-g]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.g === G)); $('.pick').innerHTML = pick(); });
const windowBox = () => `<div class="win"><div class="in-win"><img src="img/nawafidh.webp" alt="شعار نوافذ"></div><i class="s1"></i><i class="s2"></i></div>`;
const tape = () => `<div class="tape" role="img" aria-label="90 في أكاديمية ق، و300 في نوافذ، و500 مستفيد كل سنة"><div class="band">${[...Array(51)].map((_, i) => `<i${i % 5 ? '' : ' class="b"'}></i>`).join('')}</div>${[[90, 'مستفيداً من أكاديمية ق', 18], [300, 'مستفيد من نوافذ', 60], [500, 'مستفيد في السنة', 100]].map(x => `<div class="m" style="--at:${x[2]}%"><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>`;
P.home = () => {
  const h = C.settings.hero, q = bySlug('qaf'), n = bySlug('nawafidh');
  return `<div class="hw"><div class="w"><div class="ht"><p class="eb">${esc(h.eyebrow)}</p><h1>${title(h.title_html)}</h1><p class="lead">${esc(h.lead)}</p><div class="cta"><a class="btn" href="#/programs/qaf">أكاديمية ق</a><a class="btn line" href="#/programs/nawafidh">لقاء نوافذ</a></div></div>
  <div class="meas"><img src="img/logo.png" alt="رمز جمعية أجيالنا: ثلاثة خطوط بأطوال متدرجة">${TOP.map((t, i) => `<span style="--y:${t[0]};--i:${i}"><em>${t[1]}</em></span>`).join('')}<div class="jamb" aria-hidden="true"></div></div></div></div>
  <section class="qf"><div class="w"><div class="qh"><img src="img/qaf.webp" alt="أكاديمية ق"><div><h2>وين وصل ابنك؟</h2><p>${esc(q.summary)}</p></div></div>${wall()}<div class="pick">${pick()}</div></div></section>
  <section class="nf"><div class="w">${windowBox()}<div><h2>نافذة على تجربة غيرك</h2><p>${esc(n.body)}</p>${more('#/programs/nawafidh', 'عن لقاء نوافذ')}</div></div></section>
  <section class="tp"><div class="w"><h2>قياسنا بالأرقام</h2>${tape()}</div></section>
  <section class="ab"><div class="w"><h2>من أبها منذ 2019</h2><div><p class="big">${esc(C.settings.about.text)}</p>${more('#/about', 'من نحن')}</div></div></section>${fin}`;
};
const fin = `<section class="end"><div class="w"><div><h2>علامته الجاية عندنا</h2><p>سجّل ابنك في الأكاديمية، أو تطوّع معنا، أو اقترح ضيفاً للقاء نوافذ.</p></div><div class="cta"><a class="btn" href="#/join">انضم إلينا</a><a class="btn line" href="#/contact">تواصل معنا</a></div></div></section>`;
P.about = () => `<div class="w pg split"><div><h1>من نحن</h1><p class="in">${esc(C.settings.about.text)}</p>${more('#/programs', 'البرامج')}</div><div><img class="full" src="img/logo-full.png" alt="شعار جمعية أجيالنا الشبابية">${record()}</div></div>${fin}`;
P.programs = slug => {
  const q = bySlug('qaf'), n = bySlug('nawafidh');
  if (!slug) return `<div class="w pg"><h1>البرامج</h1><p class="in">أكاديمية للطالب، ولقاء مفتوح للشباب.</p><div class="duo"><a class="d1" href="#/programs/qaf"><img src="img/qaf.webp" alt=""><div><h2>${esc(q.title)}</h2><p>${esc(q.summary)}</p></div></a><a class="d2" href="#/programs/nawafidh"><img src="img/nawafidh.webp" alt=""><div><h2>${esc(n.title)}</h2><p>${esc(n.summary)}</p></div></a></div></div>${fin}`;
  if (slug === 'qaf') return `<div class="w pg split"><div class="pl"><img src="img/qaf.webp" alt="شعار أكاديمية ق"></div><div><h1>${esc(q.title)}</h1><div class="in" style="margin-block-end:0">${paras(q.body)}</div>${facts([['المراحل', q.audience], ['النوع', q.status_label], ['استفاد منها', q.reach + ' مستفيداً']])}</div></div><section class="qf" style="padding-block-start:0"><div class="w"><h2>اختر صفه</h2>${wall()}<div class="pick">${pick()}</div></div></section>`;
  if (slug === 'nawafidh') return `<section class="nf solo"><div class="w">${windowBox()}<div><h1>${esc(n.title)}</h1><p>${esc(n.body)}</p>${facts([['النوع', n.status_label], ['الموعد', 'لقاء دوري'], ['استفاد منه', n.reach + ' مستفيد']])}<div class="cta"><a class="btn w0" href="#/join/nawafidh">بلّغوني باللقاء القادم</a><a class="btn line" href="#/contact">اقترح ضيفاً</a></div></div></div></section>`;
  return P.none();
};
P.join = slug => `<div class="w pg split"><div><h1>انضم إلينا</h1><p class="in">اختر ما يناسبك واترك رقمك، ويتواصل معك فريق الجمعية.</p></div>${form(`<label>أرغب في<select name="kind"><option value="registration">تسجيل في برنامج</option><option value="volunteer">تطوع</option><option value="partnership">شراكة</option></select></label><label data-k="registration">البرنامج<select name="ref_title">${C.programs.map(p => `<option${p.slug === slug ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label><label data-k="registration">الصف<select name="grade">${GR.map((g, i) => `<option${i === G && slug === 'qaf' ? ' selected' : ''}>${g[1]}</option>`).join('')}<option${slug === 'qaf' ? '' : ' selected'}>غير ذلك</option></select></label>`)}</div>`;
/* النافذة تنفتح حين تصل إليها */
const io = new IntersectionObserver(L => L.forEach(x => x.isIntersecting && x.target.classList.add('open')), { threshold: .45 }), route0 = route;
route = f => { route0(f); document.querySelectorAll('.win').forEach(x => io.observe(x)); };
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
