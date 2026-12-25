/* صفحات عبق الخاصة فوق محرك الموقع */
const petal = (l, w) => `M0 0C${-w * .9} ${-l * .22} ${-w * 1.15} ${-l * .66} 0 ${-l}C${w * 1.15} ${-l * .66} ${w * .9} ${-l * .22} 0 0Z`;
const vein = (l, w) => `M0 0C${-w * .55} ${-l * .26} ${-w * .78} ${-l * .62} ${-w * .06} ${-l * .9}`;
/* زاوية، طول، نصف عرض، لون، وموضع النص على البتلة */
function fan(cls, W, H, back, P, z) {
  const o = `--ox:${W / 2}px;--oy:${H + 26}px`, at = `translate(${W / 2} ${H + 26})`, rad = a => a * Math.PI / 180;
  return `<svg class="fan ${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${P.map(p => p[5] + ' ' + p[6]).join('، ')}"><defs><linearGradient id="g1${cls}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4F3A14"/><stop offset="1" stop-color="#876729"/></linearGradient><linearGradient id="g2${cls}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#B08A3C"/><stop offset="1" stop-color="#EBD6A6"/></linearGradient><linearGradient id="g3${cls}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#0E1622"/><stop offset="1" stop-color="#33455C"/></linearGradient></defs>
  ${back.map(([a, l, w], i) => `<g class="p" style="--a:${a}deg;--i:${i};${o}"><g transform="${at}"><path d="${petal(l, w)}" fill="none" stroke="#D9BF87" stroke-opacity=".5" stroke-width="1.6"/></g></g>`).join('')}
  ${P.map(([a, l, w, g], i) => `<g class="p" style="--a:${a}deg;--i:${i + 1};${o}"><g transform="${at}"><path d="${petal(l, w)}" fill="url(#g${g}${cls})" stroke="#E9D6AB" stroke-opacity="${g === 3 ? .75 : .25}" stroke-width="2"/><path d="${vein(l, w)}" fill="none" stroke="${g === 2 ? '#7A5B1D' : '#E9D6AB'}" stroke-opacity=".45" stroke-width="2.5" stroke-linecap="round"/></g></g>`).join('')}
  ${P.map(([a, l, , g, k, n, t, i]) => { const x = W / 2 + Math.sin(rad(a)) * l * k, y = H + 26 - Math.cos(rad(a)) * l * k; return `<g class="tx${g === 2 ? ' dk' : ''}"><text class="n" x="${x}" y="${y}" font-size="${i || z[0]}" direction="ltr">${n}</text>${t.split('|').map((q, i) => `<text class="l" x="${x}" y="${y + z[1] * (1.75 + i * 1.4)}" font-size="${z[1]}">${q}</text>`).join('')}</g>`; }).join('')}</svg>`;
}
const F5 = (W, H, z, A, L, Wd, b) => [W, H, b, [[-A[1], L[2], Wd[2], 3, .66, '70', 'متطوعاً|مؤهلاً'], [A[1], L[2], Wd[2], 3, .66, '12', 'مبادرة|ميدانية'], [-A[0], L[1], Wd[1], 1, .66, '600', 'طالب وطالبة|تدربوا على القدرات'], [A[0], L[1], Wd[1], 1, .66, '2,500', 'ساعة|تدريبية'], [0, L[0], Wd[0], 2, .56, '5,000', 'مستفيد|ومستفيدة', z[0] * .86]], z];
const fans = () => fan('d', ...F5(1240, 500, [50, 19], [36, 69], [490, 505, 560], [130, 120, 104], [[-18, 500, 66], [18, 500, 66], [-53, 545, 70], [53, 545, 70], [-83, 600, 60], [83, 600, 60]])) + fan('m', ...F5(390, 400, [27, 13], [31, 59], [405, 350, 262], [74, 63, 50], [[-15, 375, 34], [15, 375, 34], [-46, 300, 34], [46, 300, 34], [-78, 215, 28], [78, 215, 28]]));
const leaf = p => `<a class="lf" href="#/programs/${esc(p.slug)}"><small>${esc(p.stage)}</small><h3>${esc(p.word)}</h3><p>${esc(p.summary)}</p><b>${p.reach.toLocaleString('en')} مستفيداً</b></a>`;
const club = p => `<a class="cl" href="#/programs/${esc(p.slug)}"><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p><div><div class="n">${p.reach.toLocaleString('en')}</div><small>مستفيد ومستفيدة</small></div></a>`;
const LF = '<svg viewBox="0 0 96 62" aria-hidden="true"><path d="M96 58C70 62 22 52 0 4c42-6 82 14 96 54z"/></svg>';
const DONE = [['تدريب القدرات العامة لطلاب وطالبات بيشة', [['600', 'طالب وطالبة'], ['2,500', 'ساعة تدريبية']]], ['مشروع عبق التطوعي', [['70', 'متطوعاً مؤهلاً'], ['12', 'مبادرة ميدانية'], ['10', 'دورات تدريبية']]], ['نادي عبق الشبابي', [['5,000', 'مستفيد ومستفيدة']]], ['شراكات في التدريب والتطوع والتمكين المهني', [['+20', 'شراكة فعالة'], ['6', 'شراكات مجتمعية مميزة']]]];
const stem = () => `<section class="stem"><div class="w">${sh('أثر عبق')}<ol>${DONE.map(([t, f]) => `<li>${LF}<h3>${t}</h3><dl class="fg">${f.map(x => `<div><dt>${x[1]}</dt><dd>${x[0]}</dd></div>`).join('')}</dl></li>`).join('')}</ol></div></section>`;
P.home = () => {
  const s = C.settings, h = s.hero, [a, w, n] = C.programs;
  return `<div class="bl"><div class="w t"><p class="eb">${esc(h.eyebrow)}</p><h1>${title(h.title_html)}</h1><p class="lead">${esc(h.lead)}</p><div class="cta"><a class="btn" href="#/programs">تعرّف على البرامج</a><a class="btn line" href="#/join">انضم إلينا</a></div></div>${fans()}</div>
  <section><div class="w">${sh('لكل مرحلة برنامجها')}<div class="lv">${leaf(a)}${leaf(w)}</div>${club(n)}</div></section>
  ${stem()}
  <section><div class="w wh"><img src="img/full.png" alt="شعار جمعية عبق الشبابية"><div><h2>عن عبق</h2><p class="big">${esc(s.about.text)}</p>${more('#/about', 'بيانات الجمعية')}</div></div></section>${end}`;
};
const facts = f => `<dl class="facts">${f.filter(x => x[1]).map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>`;
P.about = () => { const a = C.settings.about; return `<div class="w pg"><h1>عن عبق</h1><p class="in" style="margin-block-end:28px">${esc(a.text)}</p><div style="max-width:760px">${facts([['الاسم', 'جمعية عبق الشبابية'], ['التأسيس', '2019'], ['رقم التسجيل', a.license], ['المقر', C.settings.contact.address]])}</div></div>${stem()}${end}`; };
P.programs = slug => {
  if (!slug) { const [a, w, n] = C.programs; return `<div class="w pg"><h1>البرامج</h1><p class="in">برنامج للمتوسطة، وبرنامج للثانوية، ونادٍ للشباب.</p><div class="lv">${leaf(a)}${leaf(w)}</div>${club(n)}</div>${end}`; }
  const i = C.programs.findIndex(x => x.slug === slug), p = C.programs[i]; if (!p) return P.none(); const [b, f] = [['#EFE3C6', '#141E2C'], ['#141E2C', '#D9BF87'], ['#D9BF87', '#141E2C']][i];
  return `<div class="w pg split"><div class="leafp" style="--b:${b};--f:${f}" aria-hidden="true"><b>${esc(p.word)}</b></div><div><header><h1>${esc(p.title)}</h1></header><div class="in" style="margin-block-end:0">${paras(p.body)}</div>${facts([['الفئة', p.audience], ['النوع', p.status_label], ['المستفيدون', p.reach.toLocaleString('en')]])}<div class="cta" style="margin-block-start:28px"><a class="btn" href="#/join/${esc(p.slug)}">سجّل اهتمامك</a><a class="btn line" href="#/programs">كل البرامج</a></div></div></div>`;
};
/* لا أخبار ولا لوائح منشورة لهم، فلا نعرض لها صفحات */
P.news = P.governance = () => P.none();
const contact0 = P.contact; P.contact = () => { const c = C.settings.contact; return contact0().replace('<b>الهاتف</b>', '<b>الجوال</b>').replace(/<a class="row" href="mailto/, `<a class="row" href="https://wa.me/966${c.whatsapp.slice(1)}" target="_blank" rel="noopener"><b>واتساب</b><span dir="ltr">${esc(c.whatsapp)}</span></a>$&`).replace('</div></div><form', `<div class="row"><b>المقر</b><span style="max-width:34ch">${esc(c.address)}</span></div></div></div><form`); };
