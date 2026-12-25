/* صفحات بصمة الخاصة فوق محرك الموقع */
/* خلفية البطاقة، لون النص، لون البصمة، شفافيتها، ولون البصمة على الواجهة الفاتحة */
const SK = { navy: ['#0E3A47', '#FFFFFF', '#2BAFAF', .48, 'linear-gradient(160deg,#2BAFAF,#1A6075 55%,#0E3A47)'], green: ['#A6D24B', '#17300A', '#6C9A1B', .62, 'linear-gradient(160deg,#A6D24B,#6C9A1B 60%,#3E6A2A)'], orange: ['#EF7B1D', '#2B1503', '#B9510A', .55, 'linear-gradient(160deg,#F6A04F,#EF7B1D 45%,#B9510A)'], teal: ['#3DBDBB', '#04272E', '#17808A', .6, 'linear-gradient(160deg,#7ED6D3,#2BAFAF 45%,#17687A)'], mist: ['#DCEFEF', '#0E3440', '#1A6075', .36, 'linear-gradient(160deg,#95C535,#2BAFAF 45%,#1A6075)'] };
const sk = p => { const [b, k, f, o] = SK[p.color]; return `--b:${b};--k:${k};--f:${f};--o:${o};--m:url(img/print-${p.print}.webp)`; };
const fp = '<span class="fp" aria-hidden="true"></span>', word = p => esc(p.word).replace(/&lt;br&gt;/g, '<br>');
const card = p => `<a href="#/programs/${esc(p.slug)}" style="${sk(p)}">${fp}<small>${esc(p.audience)}</small><h3 aria-label="${esc(p.title)}">${word(p)}</h3><p>${esc(p.summary)}</p></a>`;
const stage = p => `<span class="fp" aria-hidden="true" style="--f:${SK[p.color][4]};--m:url(img/print-${p.print}.webp)"></span><a href="#/programs/${esc(p.slug)}" style="${sk(p)}"><b>${esc(p.title)}</b><span>${esc(p.audience)}، ${p.reach} مستفيد${p.reach < 100 ? 'اً' : ''}</span></a>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-pk]'); if (!b) return; document.querySelectorAll('[data-pk]').forEach(x => x.setAttribute('aria-pressed', x === b)); document.querySelector('.stage').innerHTML = stage(C.programs.find(p => p.slug === b.dataset.pk)); });
P.home = () => {
  const s = C.settings, h = s.hero;
  return `<div class="bh"><div class="w"><div class="t"><p class="eb">${esc(h.eyebrow)}</p><h1>${title(h.title_html)}</h1><p class="lead">${esc(h.lead)}</p><div class="pick" role="group" aria-label="برامج الجمعية">${C.programs.map((p, i) => `<button type="button" data-pk="${esc(p.slug)}" aria-pressed="${!i}" style="${sk(p)}">${esc(p.title)}</button>`).join('')}</div><div class="cta"><a class="btn" href="#/join">انضم إلينا</a><a class="btn line" href="#/programs">كل البرامج</a></div></div><div class="stage" aria-live="polite">${stage(C.programs[0])}</div></div></div>
  <section><div class="w">${sh('خمسة برامج، خمس بصمات')}<div class="gr">${C.programs.map(card).join('')}</div></div></section>
  <section class="sl" style="--f:#7ED6D3;--m:url(img/print-loop2.webp)">${fp}<div class="w"><div><h2>الصلاة غذاء الروح</h2><p class="big">أوسع برامج الجمعية: 600 مستفيد. يعزز قيمة الصلاة في المجتمع، وخاصة بين طلاب المدارس.</p>${more('#/programs/salah', 'عن البرنامج')}</div><ul>${['سفراء الصلاة', 'معرض لتعظيم الصلاة', 'دورات تدريبية', 'لقاءات إثرائية واستضافات', 'مسابقات', 'رسائل ومنشورات'].map(x => `<li>${x}</li>`).join('')}</ul></div></section>
  <section><div class="w wh"><div><h2>عن بصمة</h2><p class="big">${esc(s.about.text)}</p>${more('#/about', 'بيانات الجمعية')}</div><img src="img/full.png" alt="شعار جمعية بصمة الشبابية"></div></section>${end}`;
};
const facts = f => `<dl class="facts">${f.filter(x => x[1]).map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>`;
P.about = () => { const a = C.settings.about; return `<div class="w pg wh"><div><h1 style="font-size:clamp(36px,5vw,60px);font-weight:900;color:var(--plum)">عن بصمة</h1><p class="in" style="margin-block-end:28px">${esc(a.text)}</p>${facts([['الاسم', 'جمعية بصمة الشبابية'], ['التأسيس', '2026'], ['رقم التسجيل', a.license], ['المقر', C.settings.contact.address]])}</div><img src="img/full.png" alt="شعار جمعية بصمة الشبابية"></div>${end}`; };
P.programs = slug => {
  if (!slug) return `<div class="w pg"><h1>البرامج</h1><p class="in">خمسة برامج لطلاب المدارس وشباب الجامعة والمتطوعين.</p><div class="gr">${C.programs.map(card).join('')}</div></div>${end}`;
  const p = C.programs.find(x => x.slug === slug); if (!p) return P.none();
  return `<div class="w pg split"><div class="cv1" style="${sk(p)}" aria-hidden="true">${fp}<b>${word(p)}</b></div><div><header><h1>${esc(p.title)}</h1></header><div class="in" style="margin-block-end:0">${paras(p.body)}</div>${facts([['الفئة', p.audience], ['النوع', p.status_label], ['المستفيدون', p.reach]])}<div class="cta" style="margin-block-start:28px"><a class="btn" href="#/join/${esc(p.slug)}">سجّل اهتمامك</a><a class="btn line" href="#/programs">كل البرامج</a></div></div></div>`;
};
/* لا أخبار ولا لوائح منشورة لهم، فلا نعرض لها صفحات */
P.news = P.governance = () => P.none();
const contact0 = P.contact; P.contact = () => contact0().replace('<b>الهاتف</b>', '<b>الجوال</b>').replace(/<a class="row" href="mailto/, `<a class="row" href="https://wa.me/message/H26ZWZHR4YDTC1" target="_blank" rel="noopener"><b>واتساب</b><span>فتح المحادثة</span></a>$&`).replace('</div></div><form', `<div class="row"><b>المقر</b><span style="max-width:34ch">${esc(C.settings.contact.address)}</span></div></div></div><form`);
