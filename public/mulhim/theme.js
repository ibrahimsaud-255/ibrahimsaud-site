/* ملهم: البتلة. مربع بثلاث زوايا دائرية ورابعة حادة، من روح شعارهم، تحمل كل برنامج */
/*scene*/
/* بتلة في SVG: الزاوية الحادة 0 أعلى اليسار، 1 أعلى اليمين، 2 أسفل اليمين، 3 أسفل اليسار */
const petal = (x, y, s, k, a) => { const r = s / 2, c = i => i === k; return `<path d="M${x + (c(0) ? 0 : r)} ${y}H${x + s - (c(1) ? 0 : r)}${c(1) ? '' : `A${r} ${r} 0 0 1 ${x + s} ${y + r}`}V${y + s - (c(2) ? 0 : r)}${c(2) ? '' : `A${r} ${r} 0 0 1 ${x + r} ${y + s}`}H${x + (c(3) ? 0 : r)}${c(3) ? '' : `A${r} ${r} 0 0 1 ${x} ${y + r}`}V${y + (c(0) ? 0 : r)}${c(0) ? '' : `A${r} ${r} 0 0 1 ${x + r} ${y}`}Z" ${a}/>`; };
/*end*/
/* [البرنامج، موضع الزاوية الحادة، اللون] */
const PT = { shabab: [2, 'n'], mulhima: [3, 's'], jahiz: [1, 'o'], ayadi: [0, 'l'], malhamun: [1, 'n'], ramadan: [2, 's'], tahil: [3, 'v'] };
const by = k => C.programs.find(p => p.slug === k), ptl = k => `<a class="pe k${PT[k][0]} ${PT[k][1]}" href="#/programs/${k}"><b>${esc(by(k).title)}</b></a>`, deco = (k, c) => `<i class="pe k${k} ${c}" aria-hidden="true"></i>`;
const nrow = n => `<a class="nr" href="#/news/${esc(n.slug)}"><span>${dt(n.date)}</span><b>${esc(n.title)}</b>${AR}</a>`;
const half = (k, t) => { const p = by(k); return `<a class="hf ${k}" href="#/programs/${k}"><small>${t}</small><h2>${esc(p.title.replace('برنامج ', ''))}</h2><p>${esc(p.summary)}</p><span class="more">تفاصيل البرنامج${AR}</span></a>`; };
P.home = () => {
  const s = C.settings, h = s.hero, a = s.about, g = s.stats[0], v = s.stats, j = by('jahiz');
  return `<div class="ms"><div class="tt"><p class="eb">${esc(h.eyebrow)}</p><h1>${title(h.title_html)}</h1><p class="lead">${esc(h.lead)}</p><div class="cta"><a class="btn" href="#/programs">كل البرامج</a><a class="btn line" href="#/join">سجّل اهتمامك</a></div></div>
  ${ptl('shabab')}${deco(0, 'o')}${ptl('ayadi')}${ptl('mulhima')}${ptl('jahiz')}${deco(3, 'n x')}${ptl('tahil')}${deco(1, 'l x')}${ptl('malhamun')}${deco(0, 's x')}${ptl('ramadan')}${deco(1, 'v x')}</div>
  <section class="vs"><div class="w"><h2>الرؤية</h2><p>${esc(a.vision)}</p>${more('#/about', 'الرسالة والأهداف')}</div></section>
  <section class="jz"><div class="w"><div class="hd"><small>لطلاب المرحلة الجامعية</small><h2>جاهز</h2><p>${esc(j.summary)}</p><a class="btn" href="#/programs/jahiz">عن البرنامج</a></div><ol>${j.steps.map((x, i) => `<li class="pe k${[2, 1, 3][i]}"><b>${esc(x)}</b></li>`).join('')}</ol></div></section>
  <div class="hv">${half('shabab', 'لقاء كل أسبوع')}${half('mulhima', 'للطالبات')}</div>
  <section class="vol"><div class="w"><p><b>${esc(v[1].value)}</b> متطوعاً قدّموا <b>${esc(v[2].value)}</b> ساعة في <b>${esc(v[3].value)}</b> فرصة تطوعية.</p><a class="btn" href="#/join">تطوّع معنا</a></div></section>
  <section class="nn"><div class="w">${sh('الأخبار', more('#/news', 'كل الأخبار'))}<div>${C.news.slice(0, 4).map(nrow).join('')}</div></div></section>
  <section class="gov"><div class="w"><div><h2>${esc(g.label)}</h2><p class="n">${esc(g.value)}</p><p>درجة امتياز، بحسب المنشور في خارطة الجمعيات الشبابية. ترخيص رقم ${esc(a.license)}.</p></div><div><h3>من وثائق الجمعية</h3><div class="rows" style="margin-block:14px 18px">${docsN(5)}</div><a class="btn w0" href="#/governance">كل الوثائق</a></div></div></section>${end}`;
};
const docsN = n => C.documents.slice(0, n).map(d => `<a class="row" href="${link(d.url)}" target="_blank" rel="noopener"><b>${esc(d.title)}</b><span>PDF</span></a>`).join('');
P.about = () => { const a = C.settings.about; return `<div class="w pg"><h1>عن ملهم</h1><p class="in">${esc(a.text)}</p><div class="two"><div><h2>الرؤية</h2><p>${esc(a.vision)}</p></div><div><h2>الرسالة</h2><p>${esc(a.mission)}</p></div></div><h2>الأهداف</h2><ul class="gl">${C.settings.goals.map((g, i) => `<li><i class="pe k${i} ${'nosl'[i]}" aria-hidden="true"></i>${esc(g)}</li>`).join('')}</ul></div>${end}`; };
P.governance = () => `<div class="w pg"><h1>الحوكمة</h1><p class="in">درجة الحوكمة ${esc(C.settings.stats[0].value)}، وترخيص الجمعية رقم ${esc(C.settings.about.license)}.</p><div class="rows">${docsN(99)}</div></div>${end}`;
P.programs = slug => {
  if (!slug) return `<div class="w pg"><h1>البرامج</h1><p class="in">سبعة برامج في القيم والمهارات والتأهيل لسوق العمل.</p><div class="pl">${C.programs.map(p => `<a href="#/programs/${esc(p.slug)}"><i class="pe k${PT[p.slug][0]} ${PT[p.slug][1]}" aria-hidden="true"></i><div><h2>${esc(p.title)}</h2><small>${esc(p.kind)}، ${esc(p.audience)}</small><p>${esc(p.summary)}</p></div></a>`).join('')}</div></div>${end}`;
  const p = by(slug); if (!p) return P.none(); const N = C.news.filter(n => n.program_id === slug), f = [['الفئة', p.audience], ['النوع', p.kind], ['الموعد', p.duration], ['المستفيدون', p.reach]].filter(x => x[1]);
  return `<div class="w pg split pd"><div class="pe k${PT[slug][0]} ${PT[slug][1]}"><h1>${esc(p.title)}</h1></div><div><div class="in" style="margin:0">${paras(p.body)}</div>${p.steps ? `<ul class="st">${p.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<dl class="facts">${f.map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl><div class="cta" style="margin-block-start:28px"><a class="btn" href="#/join/${esc(slug)}">أبلغوني عند فتح التسجيل</a><a class="btn line" href="#/programs">كل البرامج</a></div></div></div>${N.length ? `<section class="nn" style="padding-block-start:0"><div class="w">${sh('أخبار البرنامج')}<div>${N.map(nrow).join('')}</div></div></section>` : ''}${end}`;
};
P.news = slug => {
  if (!slug) return `<div class="w pg nn"><h1 style="margin-block-end:30px">الأخبار</h1><div>${C.news.map(nrow).join('')}</div></div>${end}`;
  const n = C.news.find(x => x.slug === slug); if (!n) return P.none(); return `<article class="w pg"><div class="art"><span class="meta">${dt(n.date)}</span><h1>${esc(n.title)}</h1><div class="in" style="margin:0">${paras(n.body)}</div><p style="margin-block-start:30px">${more(link(n.src), 'الخبر في موقع الجمعية')}</p></div></article>${end}`;
};
