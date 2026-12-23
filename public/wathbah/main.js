/* موقع وثبة. المحتوى من النظام (/api/public)، وإن لم يوجد خادم فمن content.json */
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const link = u => /^(https?:\/\/|\/media\/|img\/|docs\/|mailto:|tel:)/.test(u || '') ? esc(u) : '#', src = u => /^(https:\/\/|\/media\/|img\/|data:image\/)/.test(u || '') ? esc(u) : 'img/logo.png';
const dt = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('ar-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }) : '', paras = t => String(t || '').split(/\n{2,}/).map(p => `<p>${esc(p).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" rel="noopener">$1</a>').replace(/\n/g, '<br>')}</p>`).join('');
const AR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>', COL = ['--coral', '--teal', '--sun', '--plum', '--coral'], col = i => `style="--c:var(${COL[i % 5]})"`;
let C, LIVE = false;
const more = (h, t) => `<a class="more" href="${h}">${t}${AR}</a>`, sh = (t, m = '') => `<div class="sh"><h2>${t}</h2>${m}</div>`;
const prog = (p, i) => `<a href="#/programs/${esc(p.slug)}" ${col(i)}><div class="im"><img src="${src(p.cover_url)}" alt="" loading="lazy"></div><h3>${esc(p.title)}</h3><small>${esc(p.registration_open ? 'التسجيل مفتوح' : p.status_label || '')}</small><p>${esc(p.summary)}</p></a>`;
const newsC = n => `<a href="#/news/${esc(n.slug || n.id)}"><div class="im"><img src="${src(n.cover_url)}" alt="" loading="lazy"></div><span class="meta">${dt(n.date)}</span><h3>${esc(n.title)}</h3></a>`;
const vid = v => `<button type="button" data-yt="${esc(v.id)}" data-t="${esc(v.title)}"><div class="th"><img src="img/yt-${esc(v.id)}.jpg" onerror="this.src='https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg'" alt="" loading="lazy"></div><b>${esc(v.title)}</b></button>`;
const docs = () => C.documents.map(d => `<a class="row" href="${link(d.url)}" target="_blank" rel="noopener"><b>${esc(d.title)}</b><span>${d.year ? esc(d.year) + ' هـ، ' : ''}PDF</span></a>`).join('');
const end = `<section class="end"><div class="w"><div><h2>خذ مكانك في القفزة الجاية</h2><p>سجّل ابنك في برامجنا، أو تطوّع معنا، أو افتح باب شراكة.</p></div><div class="cta"><a class="btn" href="#/join">انضم إلينا</a><a class="btn line" href="${'#/contact'}">تواصل معنا</a></div></div></section>`;
/* الأعمدة الصاعدة: الصورة، الارتفاع، موضع القص */
const LEAP = [['h-majlis.jpg', 42, '22% 40%', '--sun'], ['h-medal.jpg', 54, '50% 40%', '--teal'], ['h-rider.jpg', 70, '58% 30%', '--coral'], ['h-nibras.jpg', 88, '34% 30%', '--plum']];
const title = h => esc(h).replace(/&lt;(\/?em|br)&gt;/g, '<$1>');
const P = {
  home() {
    const s = C.settings, h = s.hero || {}, a = s.about || {}, g = (s.stats || [])[0];
    return `<div class="w hero"><div class="t"><p class="eb">${esc(h.eyebrow)}</p><h1>${title(h.title_html)}</h1><p class="lead">${esc(h.lead)}</p><div class="cta"><a class="btn" href="#/programs">تعرّف على البرامج</a><a class="btn line" href="#/join">انضم إلينا</a></div></div>
    <div class="leap" role="img" aria-label="مشاركون في أنشطة الجمعية: مجلس، وتقنية، وفروسية، ورياضة">${LEAP.map((l, i) => `<div style="--h:${l[1]}%;--i:${i};--p:${l[2]};--c:var(${l[3]})"><img src="img/${l[0]}" alt=""></div>`).join('')}</div></div>
    <div class="strip"><div class="w"><dl>${(s.stats || []).slice(0, 4).map(x => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl></div></div>
    <section><div class="w">${sh('البرامج', more('#/programs', 'كل البرامج'))}<div class="pr">${C.programs.filter(p => p.featured !== false).slice(0, 5).map(prog).join('')}</div></div></section>
    <section class="about"><div class="w"><div><h2>بيئة يحبها الشاب، وقيمة تبقى معه</h2><p class="big">${esc(a.text)}</p>${more('#/about', 'عن وثبة')}</div><div class="arch" ${col(1)}><img src="img/h-group.jpg" alt="منتسبو نادي بناء وعطاء في معايدة فرحة عطاء" loading="lazy"></div></div></section>
    ${(s.videos || []).length ? `<section><div class="w">${sh('من الميدان', `<a class="more" href="${link((s.social || {}).youtube)}" target="_blank" rel="noopener">قناة يوتيوب${AR}</a>`)}<div class="vids">${s.videos.slice(0, 5).map(vid).join('')}</div></div></section>` : ''}
    <section style="padding-block-start:0"><div class="w">${sh('الأخبار', more('#/news', 'كل الأخبار'))}<div class="nw">${C.news.slice(0, 3).map(newsC).join('')}</div></div></section>
    <section class="gov"><div class="w"><div><h2>${esc((g || {}).label)}</h2><p class="n">${esc((g || {}).value)}</p><p>جمعية مرخصة من المركز الوطني لتنمية القطاع غير الربحي برقم ${esc(a.license)}.</p></div><div><h3>وثائق معلنة</h3><div class="rows" style="margin-block:14px 18px">${docs()}</div><a class="btn w0" href="#/governance">المجلس والوثائق</a></div></div></section>
    ${C.partners.length ? `<section><div class="w">${sh('شركاء وثبة')}<div class="pts">${C.partners.map(p => `<img src="${src(p.logo_url)}" alt="${esc(p.name)}">`).join('')}</div></div></section>` : ''}${end}`;
  },
  about() {
    const s = C.settings, a = s.about || {};
    return `<div class="w pg"><h1>عن وثبة</h1><p class="in">${esc(a.text)}</p><div class="two"><div><h2>الرؤية</h2><p>${esc(a.vision)}</p></div><div><h2>الرسالة</h2><p>${esc(a.mission)}</p></div></div><h2>قيمنا</h2><ul class="vals">${(s.values || []).map(v => `<li>${esc(v)}</li>`).join('')}</ul><h2 style="margin-block-end:20px">فريق العمل</h2><div class="ppl">${(s.team || []).map(t => `<div><b>${esc(t.name)}</b>${esc(t.role)}</div>`).join('')}</div></div>${end}`;
  },
  programs(slug) {
    if (!slug) return `<div class="w pg"><h1>البرامج</h1><p class="in">أندية وبرامج للنشء والشباب على مدار السنة.</p><div class="pr">${C.programs.map(prog).join('')}</div></div>${end}`;
    const p = C.programs.find(x => x.slug === slug); if (!p) return P.none(); const f = [['الفئة', p.audience], ['الحالة', p.registration_open ? 'التسجيل مفتوح' : p.status_label], ['الموعد', p.duration], ['البداية', dt(p.start_date)], ['المكان', p.location], ['بالشراكة مع', p.partner]].filter(x => x[1]), N = C.news.filter(n => n.program_id && (n.program_id === p.id || n.program_id === 'pg-' + p.slug));
    return `<div class="w pg split"><div class="arch" ${col(C.programs.indexOf(p))}><img src="${src(p.cover_url)}" alt="" style="width:100%;height:100%;object-fit:cover"></div><div><header><h1>${esc(p.title)}</h1></header><div class="in" style="margin-block-end:0">${paras(p.body || p.summary)}</div><dl class="facts">${f.map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl><p style="margin-block-start:28px"><a class="btn" href="#/join/${esc(p.slug)}">${p.registration_open ? 'سجّل الآن' : 'أبلغوني عند فتح التسجيل'}</a></p></div></div>${N.length ? `<section style="padding-block-start:0"><div class="w">${sh('أخبار البرنامج')}<div class="nw">${N.slice(0, 3).map(newsC).join('')}</div></div></section>` : ''}`;
  },
  news(slug) {
    if (!slug) return `<div class="w pg"><h1 style="margin-block-end:40px">الأخبار</h1><div class="nw">${C.news.map(newsC).join('')}</div></div>`; const n = C.news.find(x => (x.slug || x.id) === slug); if (!n) return P.none();
    return `<article class="w pg"><div class="art"><span class="meta">${dt(n.date)}</span><h1>${esc(n.title)}</h1><img class="cv" src="${src(n.cover_url)}" alt="">${paras(n.body)}<p style="margin-block-start:36px">${more('#/news', 'كل الأخبار')}</p></div></article>`;
  },
  governance() { const g = (C.settings.stats || [])[0] || {}; return `<div class="w pg"><h1>الحوكمة</h1><p class="in">ترخيص رقم ${esc((C.settings.about || {}).license)} من المركز الوطني لتنمية القطاع غير الربحي. ${esc(g.label)}: ${esc(g.value)}</p><h2 style="margin-block-end:20px">مجلس الإدارة</h2><div class="ppl">${C.assembly.map(t => `<div><b>${esc(t.name)}</b>${esc(t.role)}</div>`).join('')}</div><h2 style="margin-block:64px 20px">الوثائق</h2><div class="rows">${docs()}</div></div>`; },
  join(slug) {
    const kinds = [['registration', 'تسجيل في برنامج'], ['volunteer', 'تطوع'], ['partnership', 'شراكة']];
    return `<div class="w pg split"><div><h1>انضم إلينا</h1><p class="in">اختر ما يناسبك واترك رقمك، ويتواصل معك فريق الجمعية.</p></div>${form(`<label>أرغب في<select name="kind">${kinds.map(k => `<option value="${k[0]}">${k[1]}</option>`).join('')}</select></label><label data-k="registration">البرنامج<select name="ref_title">${C.programs.map(p => `<option${p.slug === slug ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label><label data-k="registration">عمر المشارك<input name="age" inputmode="numeric" maxlength="2"></label>`)}</div>`;
  },
  contact() {
    const c = C.settings.contact || {}, s = C.settings.social || {}, sp = C.settings.support || {}, tel = String(c.phone || '').replace(/^0/, '+966');
    return `<div class="w pg split"><div><h1>تواصل معنا</h1><div class="rows" style="margin-block-start:28px"><a class="row" href="tel:${esc(tel)}"><b>الهاتف</b><span dir="ltr">${esc(c.phone)}</span></a><a class="row" href="mailto:${esc(c.email)}"><b>البريد</b><span dir="ltr">${esc(c.email)}</span></a>${c.map || c.map_embed ? `<a class="row" href="${link(c.map || c.map_embed)}" target="_blank" rel="noopener"><b>الموقع</b><span>${esc(c.address)}</span></a>` : ''}${sp.donate_url ? `<a class="row" href="${link(sp.donate_url)}" target="_blank" rel="noopener"><b>حساب التبرعات</b><span>الصفحة الرسمية</span></a>` : ''}${[['x', 'إكس'], ['instagram', 'إنستقرام'], ['youtube', 'يوتيوب'], ['snapchat', 'سناب شات']].filter(x => s[x[0]]).map(x => `<a class="row" href="${link(s[x[0]])}" target="_blank" rel="noopener"><b>${x[1]}</b><span>زيارة الحساب</span></a>`).join('')}</div></div>${form('<input type="hidden" name="kind" value="contact">', 1)}</div>`;
  },
  page(id) { const p = (C.site_pages || []).find(x => x.id === id); return p ? `<article class="w pg"><div class="art"><h1>${esc(p.title)}</h1>${p.cover_url ? `<img class="cv" src="${src(p.cover_url)}" alt="">` : ''}${paras(p.body)}</div></article>` : P.none(); },
  form(id) {
    const f = (C.site_forms || []).find(x => x.id === id); if (!f) return P.none();
    return `<div class="w pg split"><div><h1>${esc(f.title)}</h1><div class="in">${paras(f.body)}</div></div>${form(`<input type="hidden" name="kind" value="form"><input type="hidden" name="ref_title" value="${esc(f.title)}">${(f.questions || []).map((q, i) => { const o = String(q.o || '').split(/[،,]/).map(x => x.trim()).filter(Boolean); return `<label>${esc(q.q)}${o.length ? `<select name="q:${i}:${esc(q.q)}"><option></option>${o.map(x => `<option>${esc(x)}</option>`).join('')}</select>` : `<input name="q:${i}:${esc(q.q)}" maxlength="500">`}</label>`; }).join('')}`)}</div>`;
  },
  none: () => `<div class="w pg"><h1>الصفحة غير موجودة</h1><p class="in">ربما تغيّر رابطها.</p><a class="btn" href="#/">الرئيسية</a></div>`,
};
const form = (x, msg) => `<form novalidate>${x}<label>الاسم<input name="name" required maxlength="120" autocomplete="name"></label><label>الجوال<input name="phone" required inputmode="tel" dir="ltr" maxlength="20" autocomplete="tel" style="text-align:right"></label><label>${msg ? 'الرسالة' : 'ملاحظة (اختياري)'}<textarea name="message" maxlength="2000"${msg ? ' required' : ''}></textarea></label><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn">إرسال</button><p class="msg" role="status"></p></form>`;
/* مدّ الكلمات (ـــ) في العناوين الكبيرة: موضع واحد مناسب في الكلمة، والقارئ الآلي يقرأ النص الأصلي */
const JN = 'بتثجحخسشصضطظعغفقكلمنهيئ', stretch = (w, n) => {
  const m = w.match(/^([وفبك]?ال|لل)?(.*)$/), a = m[1] || '', L = [...m[2]]; if (w.includes('ـ') || L.length < 3 || /[^\u0621-\u064a]/.test(m[2])) return w;
  let at = -1, best = 0; for (let i = 0; i < L.length - 1; i++) { const c = L[i], x = L[i + 1], z = i === L.length - 2; if (!JN.includes(c) || x === 'ء' || (c === 'ل' && 'اأإآ'.includes(x))) continue;
    const v = 'سشصض'.includes(c) && !z ? 4 : z && 'ةهدذ'.includes(x) ? 5 : 'اأإآ'.includes(x) ? 5 : z ? 4 : 'رزو'.includes(x) ? 3 : 1; if (v >= best) { best = v; at = i; } }
  return best < 3 ? w : a + L.slice(0, at + 1).join('') + 'ـ'.repeat(n) + L.slice(at + 1).join('');
};
function stretchHeads(root) {
  root.querySelectorAll('h1,h2,.pr h3,.vals li').forEach(h => {
    if (h.closest('.art') || h.dataset.k) return; h.dataset.k = 1; const full = h.textContent.replace(/ـ/g, ''), big = !h.matches('h3'), n = big ? 3 : 2;
    const tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
    nodes.forEach(t => { const w = t.data.split(' '); let left = w.length > 4 ? 2 : 1; for (let i = w.length - 1; i >= 0 && left; i--) { const s = stretch(w[i], n); if (s !== w[i]) { w[i] = s; left--; i--; } } t.data = w.join(' '); });
    if (h.textContent !== full && h.tagName !== 'LI') h.setAttribute('aria-label', full.trim());
  });
}
/* توازن الشعارات: نقصّ الفراغ حول كل شعار ثم نعطي الجميع مساحة بصرية متساوية */
function evenLogos() {
  document.querySelectorAll('.pts img').forEach(im => {
    const size = () => { im.style.height = Math.min(90, Math.max(44, 100 / Math.sqrt(im.naturalWidth / im.naturalHeight))) + 'px'; im.style.visibility = ''; };
    const go = () => {
      if (im.dataset.ok || !im.naturalWidth) return size(); im.dataset.ok = 1; const W = Math.min(600, im.naturalWidth), H = Math.round(W * im.naturalHeight / im.naturalWidth), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); let d;
      try { x.drawImage(im, 0, 0, W, H); d = x.getImageData(0, 0, W, H).data; } catch { return size(); } let a = W, b = H, r = -1, e = -1;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 24 && Math.min(d[i], d[i + 1], d[i + 2]) < 235) { const px = i / 4 % W, py = i / 4 / W | 0; if (px < a) a = px; if (px > r) r = px; if (py < b) b = py; if (py > e) e = py; }
      const w = r - a + 1, h = e - b + 1; if (w < 8 || h < 8 || w * h > .9 * W * H) return size(); const k = im.naturalWidth / W, o = document.createElement('canvas'); o.width = w * k; o.height = h * k; o.getContext('2d').drawImage(im, a * k, b * k, w * k, h * k, 0, 0, o.width, o.height); im.addEventListener('load', size, { once: true }); im.src = o.toDataURL('image/png');
    };
    im.style.visibility = 'hidden'; im.onerror = () => { im.style.visibility = ''; }; im.complete ? go() : im.addEventListener('load', go, { once: true });
  });
}
async function send(e) {
  e.preventDefault(); const f = e.target, m = f.querySelector('.msg'), d = Object.fromEntries(new FormData(f)), say = (t, bad) => { m.textContent = t; m.classList.toggle('bad', !!bad); };
  if (!d.name.trim()) { say('اكتب الاسم', 1); return f.elements.name.focus(); } if (!/^[+\d٠-٩\s-]{9,}$/.test(d.phone)) { say('اكتب رقم جوال صحيحاً', 1); return f.elements.phone.focus(); } if (f.elements.message.required && !d.message.trim()) { say('اكتب رسالتك', 1); return f.elements.message.focus(); }
  if (!LIVE) return say('هذه نسخة معاينة، والطلبات لا تُرسل منها.', 1);
  d.phone = d.phone.replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)); const payload = {}; Object.keys(d).forEach(k => { if (k.startsWith('q:')) { payload[k.replace(/^q:\d+:/, '')] = d[k]; delete d[k]; } }); if (d.age) payload['العمر'] = d.age; delete d.age; if (d.kind !== 'registration' && d.kind !== 'form') d.ref_title = '';
  const b = f.querySelector('.btn'); b.disabled = true; try { const r = await fetch('/api/public/submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...d, payload }) }), j = await r.json(); if (!r.ok) throw new Error(j.error); f.reset(); say('وصلنا طلبك، وسنتواصل معك قريباً.'); } catch (x) { say(x.message || 'تعذّر الإرسال. حاول مرة أخرى.', 1); } b.disabled = false;
}
function route(first) {
  const [, pg = '', id] = location.hash.split('/'), k = pg || 'home', fn = Object.hasOwn(P, k) && k !== 'none' ? P[k] : P.none; let a; try { a = id && decodeURIComponent(id); } catch { a = id; } $('#main').innerHTML = fn(a);
  document.querySelectorAll('nav a').forEach(x => x.getAttribute('href') === '#/' + pg ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current')); $('nav').classList.remove('on'); $('.burger').setAttribute('aria-expanded', 'false');
  const h = $('#main h1'); document.title = (k === 'home' || !h ? '' : h.textContent + '، ') + 'جمعية وثبة لتنمية الشباب والنشء'; if (!first) { scrollTo({ top: 0, behavior: 'instant' }); $('#main').focus({ preventScroll: true }); }
  stretchHeads($('main')); evenLogos(); const f = $('#main form'); if (f) { f.addEventListener('submit', send); const s = f.elements.kind, sync = () => f.querySelectorAll('[data-k]').forEach(x => x.hidden = x.dataset.k !== s.value); f.querySelectorAll('[data-k]').forEach(x => x.style.display = ''); if (s.tagName === 'SELECT') { s.onchange = sync; sync(); } }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-yt]'); if (b) { const d = document.createElement('dialog'); d.setAttribute('aria-label', b.dataset.t); d.innerHTML = `<div class="bar"><b>${esc(b.dataset.t)}</b><button type="button">إغلاق</button></div><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1&rel=0" title="${esc(b.dataset.t)}" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`; $('#layer').append(d); d.querySelector('button').onclick = () => d.close(); d.onclose = () => d.remove(); d.onclick = x => { if (x.target === d) d.close(); }; d.showModal(); }
  if (e.target.closest('.burger')) { const on = $('nav').classList.toggle('on'); $('.burger').setAttribute('aria-expanded', on); }
});
function foot() {
  const c = C.settings.contact || {}, a = C.settings.about || {}, x = C.site_pages || [], f = C.site_forms || [];
  $('#foot').innerHTML = `<div class="w"><div><h3>جمعية وثبة لتنمية الشباب والنشء</h3><p>${esc(c.address)}</p></div><div><h3>الموقع</h3><a href="#/about">عن وثبة</a><a href="#/programs">البرامج</a><a href="#/news">الأخبار</a>${x.map(p => `<a href="#/page/${esc(p.id)}">${esc(p.title)}</a>`).join('')}${f.map(p => `<a href="#/form/${esc(p.id)}">${esc(p.title)}</a>`).join('')}</div><div><h3>التواصل</h3><a href="tel:${esc(String(c.phone || '').replace(/^0/, '+966'))}"><span dir="ltr">${esc(c.phone)}</span></a><a href="mailto:${esc(c.email)}">${esc(c.email)}</a><a href="${LIVE ? '/system/' : 'system/?demo=1'}">دخول الموظفين</a></div><p class="lic">ترخيص المركز الوطني لتنمية القطاع غير الربحي رقم ${esc(a.license)}</p></div>`;
  const p = (C.site_popups || []).find(p => !p.until || p.until >= new Date().toISOString().slice(0, 10)); if (p) $('#note').innerHTML = `<b>${esc(p.title)}</b> ${esc(p.body)} ${p.url ? `<a href="${link(p.url)}">${esc(p.label || 'التفاصيل')}</a>` : ''}`; else if (!LIVE) $('#note').textContent = 'نسخة معاينة لموقع جمعية وثبة الجديد';
}
(async () => {
  const get = async u => { const r = await fetch(u); if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw 0; return r.json(); };
  C = await get('content.json?v=my07a7la'); try { if (!window.WT_PREVIEW) { const d = await get('/api/public'); if (d.settings) { C = { ...C, ...d, settings: { ...C.settings, ...d.settings }, assembly: d.board && d.board.length ? d.board : C.assembly }; LIVE = true; } } } catch {}
  C.news.sort((a, b) => a.date < b.date ? 1 : -1); C.programs.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0)); foot(); route(true); addEventListener('hashchange', () => route());
})();
