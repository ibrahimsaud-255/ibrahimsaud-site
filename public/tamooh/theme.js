/* صفحات طموح الخاصة فوق محرك الموقع */
const TINT = ['#F4E8E1', '#ECECF6', '#E9EEF3', '#F7F1E4', '#EFE9F2', '#E8F1EE'], tint = p => TINT[(+p.slug.slice(1) * 5) % 6];
const STG = [['', 'كل الأعمار'], ['kids', 'قبل المدرسة'], ['prim', 'الابتدائية'], ['mid', 'المتوسطة'], ['sec', 'الثانوية'], ['uni', 'الجامعة وما بعدها'], ['mom', 'الأمهات والمربيات']];
const mark = p => p.cover_url ? `<img src="${src(p.cover_url)}" alt="" loading="lazy">` : `<b>${esc(p.title)}</b>`;
const tile = p => `<a href="#/programs/${esc(p.slug)}"><div class="lo" style="--c:${tint(p)}">${mark(p)}</div><div><h3>${esc(p.title)}</h3><small>${esc(p.audience || p.status_label)}</small></div></a>`;
let STAGE = ''; const inStage = () => C.programs.filter(p => !STAGE || p.stages.includes(STAGE));
const ages = () => `<div class="ages" role="group" aria-label="المرحلة">${STG.map(([k, t]) => `<button type="button" data-stage="${k}" aria-pressed="${k === STAGE}">${t}</button>`).join('')}</div>`;
const list = n => { const L = inStage(); return `<p class="cnt" aria-live="polite">${STAGE ? `${L.length} برنامجاً ذُكرت فيها هذه المرحلة` : `${L.length} برنامجاً`}</p><div class="tl">${L.slice(0, n).map(tile).join('')}</div>`; };
document.addEventListener('click', e => { const b = e.target.closest('[data-stage]'); if (!b) return; STAGE = b.dataset.stage; document.querySelectorAll('[data-stage]').forEach(x => x.setAttribute('aria-pressed', x.dataset.stage === STAGE)); const L = document.querySelector('[data-list]'); L.innerHTML = list(+L.dataset.list); });
/* المدار: موضع كل برنامج ومقاسه */
const ORB = [['b20', 50, 9, 21], ['b39', 84, 24, 23], ['b13', 92, 58, 19], ['b2', 73, 87, 22], ['b12', 38, 91, 18], ['b5', 9, 71, 21], ['b61', 13, 32, 20]];
P.home = () => {
  const s = C.settings, h = s.hero, a = s.about, g = s.stats[0];
  return `<div class="w th"><div><p class="eb">${esc(h.eyebrow)}</p><h1>${title(h.title_html)}</h1><p class="lead">${esc(h.lead)}</p><div class="cta"><a class="btn" href="#/programs">تصفحي البرامج</a><a class="btn line" href="#/join">انضمي إلينا</a></div></div>
  <div class="orb"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="r" cx="50" cy="50" r="31"/><path class="trace" pathLength="1" d="M50 9A41 41 0 1 1 9 50"/><circle class="d" cx="9" cy="50" r="1.3"/></svg><img class="lg" src="img/logo.png" alt="">${ORB.map(([k, x, y, z], i) => { const p = C.programs.find(q => q.slug === k); return `<a href="#/programs/${k}" aria-label="${esc(p.title)}" style="--x:${x}%;--y:${y}%;--s:${z}%;--i:${i};--c:${TINT[i % 6]}"><img src="${src(p.cover_url)}" alt=""></a>`; }).join('')}</div></div>
  <div class="strip"><div class="w"><dl>${s.stats.map(x => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl></div></div>
  <section class="find"><div class="w">${sh('وش يناسب عمرها؟', more('#/programs', 'كل البرامج'))}${ages()}<div data-list="8">${list(8)}</div></div></section>
  <section><div class="w ab"><div><h2>عن طموح</h2><p class="big">${esc(a.text)}</p>${more('#/about', 'الرؤية والرسالة')}</div><ul>${s.values.map(v => `<li>${esc(v)}</li>`).join('')}</ul></div></section>
  <section style="padding-block-start:0"><div class="w">${sh('الأخبار', more('#/news', 'كل الأخبار'))}<div class="nw">${C.news.slice(0, 3).map(newsC).join('')}</div></div></section>
  <section class="gov"><div class="w"><div><h2>${esc(g.label)}</h2><p class="n">${esc(g.value)}</p><p>بحسب خارطة الجمعيات الشبابية.</p></div><div><div class="rows">${docs()}</div></div></div></section>${end}`;
};
const about0 = P.about; P.about = () => about0().replace(/<h2 style="margin-block-end:20px">فريق العمل<\/h2><div class="ppl"><\/div>/, '');
P.governance = () => `<div class="w pg"><h1>الحوكمة</h1><p class="in">${esc(C.settings.stats[0].label)} ${esc(C.settings.stats[0].value)}، والجمعية مسجلة برقم ${esc(C.settings.about.license)}.</p><h2 style="margin-block:0 20px">اللوائح والسياسات</h2><div class="rows">${docs()}</div></div>`;
P.programs = slug => {
  if (!slug) return `<div class="w pg"><h1>البرامج</h1><p class="in">اختاري المرحلة وشوفي ما يناسبها.</p>${ages()}<div data-list="99">${list(99)}</div></div>${end}`;
  const p = C.programs.find(x => x.slug === slug); if (!p) return P.none(); const f = [['الأعمار', p.audience], ['النوع', p.status_label], ['استفاد منه', p.reach ? p.reach.toLocaleString('en') + ' مستفيدة' : '']].filter(x => x[1]);
  return `<div class="w pg split"><div class="arch" style="--c:${tint(p)}">${mark(p)}</div><div><header><h1>${esc(p.title)}</h1></header><div class="in" style="margin-block-end:0">${paras(p.body)}</div><dl class="facts">${f.map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl><div class="cta" style="margin-block-start:28px"><a class="btn" href="#/join/${esc(p.slug)}">سجّلي اهتمامك</a><a class="btn line" href="#/programs">كل البرامج</a></div></div></div>`;
};
