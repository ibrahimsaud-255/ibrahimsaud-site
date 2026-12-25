/* تمكين: في كلمة الشعار خمس نقاط ذهبية، وعندهم خمس فئات. كل نقطة تقول جملتها وتوصل صاحبها إلى برنامجه */
const WHO = [
  { a: 'شاب', b: 'أدوّر صحبة طيبة', c: 'شاب يدوّر صحبة', p: ['afaq', 'athar'], x: 72.1, y: 29.7 },
  { a: 'شاب', b: 'أبغى مهارة جديدة', c: 'شاب يبغى مهارة', p: ['ruqi'], x: 71.7, y: 38 },
  { a: 'طالب ثانوي', b: 'محتار في تخصصي', c: 'محتار في التخصص', p: ['masari'], x: 35, y: 84.5 },
  { a: 'فتاة', b: 'أبني شخصيتي', c: 'فتاة', p: ['sumow'], x: 34.7, y: 92 },
  { s: 'لغتي الإشارة', b: 'وأبغى أشارك', c: 'أصم أو ضعيف سمع', p: ['tawasul'], x: 12.1, y: 59.9 }];
const MORE = { afaq: ['#155A9C', 'الشباب', 'لقاءات وأنشطة تجمع التربية والترفيه الهادف، وتكوّن الصحبة الصالحة.'], athar: ['#326BA6', 'الشباب', 'بيئات شبابية تعزز القيم والانتماء، وتبني شخصية مؤثرة في مجتمعها.'], tawasul: ['#2B1F5C', 'الصم وضعاف السمع', 'برامج قرآنية وثقافية ومهارية وترفيهية بلغة الإشارة.'], sumow: ['#B4452F', 'الفتيات', 'لقاءات وورش تبني شخصية الفتاة وتصقل مهاراتها وثقتها.'], ruqi: ['#3A6A5E', 'الشباب', 'دورات يقدمها مختصون في المجالات الحديثة والمهنية.'], masari: ['#1E5B74', 'طلاب الثانوي', 'لقاءات مباشرة مع مختصين وممارسين قبل اختيار التخصص.'] };
let W5 = 0;
const say = () => `${WHO[W5].s || 'أنا ' + WHO[W5].a}<em>${WHO[W5].b}</em>`;
const found = () => WHO[W5].p.map(k => { const p = bySlug(k); return `<a href="#/programs/${k}" style="--c:${MORE[k][0]}"><i><img src="img/${k}.webp" alt=""></i><span><small>مكانك في</small><b>${esc(p.title)}</b></span></a>`; }).join('');
const chips = () => `<div class="who" role="group" aria-label="من أنت؟">${WHO.map((w, i) => `<button type="button" data-w="${i}" aria-pressed="${i === W5}">${w.c}</button>`).join('')}</div>`;
const word = () => `<div class="word"><img src="img/logo.png" alt="كلمة تمكين بخط عربي، ونقاطها الخمس ذهبية">${WHO.map((w, i) => `<button type="button" class="dot" data-w="${i}" aria-pressed="${i === W5}" aria-label="${w.c}" style="left:${w.x}%;top:${w.y}%"></button>`).join('')}</div>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; W5 = +b.dataset.w; document.querySelectorAll('[data-w]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.w === W5)); const h = $('.say'); h.innerHTML = say(); h.removeAttribute('aria-label'); delete h.dataset.k; stretchHeads(h.parentNode); $('.found').innerHTML = found(); });
/* مساحة المعيّن بقدر عدد المستفيدين */
const size = n => Math.round(Math.sqrt(n / 1000) * 92), rows6 = () => `<div class="six">${C.programs.map(p => `<a href="#/programs/${p.slug}" style="--c:${MORE[p.slug][0]}"><img src="img/${p.slug}.webp" alt="" loading="lazy"><div><h3>${esc(p.title)}</h3><p>${MORE[p.slug][2]}</p></div><small>${MORE[p.slug][1]}</small><div class="n"><i style="--z:${size(p.reach)}px"></i><b>${num(p.reach)}</b></div></a>`).join('')}</div>`;
const fin = `<section class="end"><div class="w"><div><h2>النقطة الجاية لك</h2><p>سجّل في برنامج، أو تطوّع معنا، أو افتح باب شراكة لجهتك.</p></div><div class="cta"><a class="btn" href="#/join">انضم إلينا</a><a class="btn line" href="#/contact">تواصل معنا</a></div></div></section>`;
const waves = '<svg class="wv" viewBox="0 0 400 400" aria-hidden="true"><path d="M60 200a140 140 0 0 1 280 0" stroke="#F7941D"/><path d="M20 200a180 180 0 0 1 360 0" stroke="#EF5A4A"/><path d="M-20 200a220 220 0 0 1 440 0" stroke="#7F9CD0"/></svg>';
P.home = () => {
  const t = bySlug('tawasul');
  return `<div class="ivory"><div class="w hq"><div class="q"><h1 class="say">${say()}</h1>${chips()}<div class="found" aria-live="polite">${found()}</div></div>${word()}</div></div>
  <section class="ls"><div class="w"><div class="sh"><h2>ستة برامج، كل واحد له ناسه</h2></div><p class="note6">حجم النقطة بقدر عدد المستفيدين من البرنامج.</p>${rows6()}</div></section>
  <section class="tw"><div class="w"><div class="tl2">${waves}<i><img src="img/tawasul.webp" alt="شعار برنامج تواصل"></i></div><div><h2>هنا الكلام بالإشارة</h2><p>برنامج تواصل للصم وضعاف السمع، بإشراف مختصين ومترجمي لغة إشارة معتمدين. قرآن وثقافة ومهارة وترفيه، واندماج في المجتمع.</p><div class="cta"><a class="btn w0" href="${wa()}" target="_blank" rel="noopener">راسلنا كتابة بالواتساب</a><a class="btn line" href="#/programs/tawasul">عن البرنامج</a></div></div></div></section>
  <section class="yr"><div class="w"><p class="n">5,556</p><div><h2>مستفيداً في السنة</h2><p>${esc(C.settings.about.text)}</p>${more('#/about', 'من نحن')}</div></div></section>${fin}`;
};
P.about = () => `<div class="w pg split"><div><h1>من نحن</h1><p class="in">${esc(C.settings.about.text)}</p>${more('#/programs', 'البرامج')}</div><div><img class="full" src="img/logo-full.png" alt="شعار جمعية تمكين شبابية">${record()}</div></div>${fin}`;
P.programs = slug => {
  if (!slug) return `<div class="w pg"><h1>البرامج</h1><p class="in">ستة برامج للشباب والفتيات وطلاب الثانوي والصم وضعاف السمع. حجم النقطة بقدر عدد المستفيدين.</p>${rows6()}</div>${fin}`;
  const p = bySlug(slug); if (!p) return P.none(); const m = MORE[slug], next = C.programs[(C.programs.indexOf(p) + 1) % C.programs.length];
  return `<div class="pp" style="--c:${m[0]}"><div class="w"><div class="big"><i><img src="img/${slug}.webp" alt="شعار برنامج ${esc(p.title)}"></i></div><div><h1>${esc(p.title)}</h1><div class="bd">${paras(p.body)}</div>${facts([['لمن', m[1]], ['النوع', p.status_label], ['استفاد منه', num(p.reach) + (p.reach < 100 ? ' مستفيداً' : ' مستفيد')]])}<div class="cta"><a class="btn w0" href="#/join/${slug}">سجّل اهتمامك</a>${slug === 'tawasul' ? `<a class="btn line" href="${wa()}" target="_blank" rel="noopener">راسلنا كتابة بالواتساب</a>` : ''}</div></div></div></div><div class="w nx"><a href="#/programs">كل البرامج</a><a href="#/programs/${next.slug}">التالي: ${esc(next.title)}${AR}</a></div>`;
};
P.join = slug => `<div class="w pg split"><div><h1>انضم إلينا</h1><p class="in">اختر ما يناسبك واترك رقمك، ويتواصل معك فريق الجمعية.</p></div>${form(`<label>أرغب في<select name="kind"><option value="registration">تسجيل في برنامج</option><option value="volunteer">تطوع</option><option value="partnership">شراكة</option></select></label><label data-k="registration">البرنامج<select name="ref_title">${C.programs.map(p => `<option${p.slug === slug ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label><label>كيف نتواصل معك<select name="reach_by"><option>مكالمة</option><option${slug === 'tawasul' ? ' selected' : ''}>رسالة مكتوبة</option></select></label>`)}</div>`;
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
