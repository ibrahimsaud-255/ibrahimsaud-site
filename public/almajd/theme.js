/* المجد: خمسة مسارات للنادي، وخمسة مسارات في مضمار واحد. الدوائر من رؤوس الأشخاص في الشعار */
/*scene*/
const LN = [['القيادة', '#4B4189', '#FFFFFF', '#F17381'], ['التمكين', '#8A80BC', '#17112F', '#70C7B6'], ['الرياضة', '#70C7B6', '#17112F', '#F17381'], ['الثقافة', '#F17381', '#17112F', '#4B4189'], ['العمل التطوعي', '#F9C9C4', '#17112F', '#8A80BC']];
const lane = (i, o) => { const r = o.r + i * (o.w + o.g); return { r, d: `M${o.x} ${o.cy - r}H${o.cx}A${r} ${r} 0 0 1 ${o.cx} ${o.cy + r}H${o.x}` }; };
const track = (o, at) => LN.map((l, i) => { const { r, d } = lane(i, o); return `<path d="${d}" fill="none" stroke="${l[1]}" stroke-width="${o.w}"/>${o.label ? `<text x="${o.cx - 6}" y="${o.cy + r + o.w * .2}" direction="rtl" font-size="${o.w * .56}" font-weight="900" fill="${l[2]}" stroke="none">${l[0]}</text>` : ''}${at ? `<circle class="hd" r="${o.w * .33}" fill="${l[3]}" stroke="#fff" stroke-width="${o.w * .13}" style="offset-path:path('${d}');offset-distance:${at[i]}%;--i:${i}"/>` : ''}`; }).join('');
/*end*/
const PICK = new Set(), TR = o => track({ x: -60, cx: 345, cy: 300, r: 62, w: 43, g: 7, label: 1, ...o }, [31, 45, 36, 52, 42]);
const names = () => LN.map(l => l[0]).filter(n => PICK.has(n)), join = a => a.length > 1 ? a.slice(0, -1).join('، ') + ' و' + a.at(-1) : a[0] || '';
const said = () => { const n = names(); return n.length ? `<p>اخترت: <b>${join(n)}</b></p><a class="btn" href="#/join">سجّل اهتمامك</a>` : ''; };
const picker = () => `<div class="lanes" role="group" aria-label="مسارات النادي">${LN.map(([n, c, k, d]) => `<button type="button" data-lane="${n}" aria-pressed="${PICK.has(n)}" style="--c:${c};--k:${k};--d:${d}"><i aria-hidden="true"></i><b>${n}</b></button>`).join('')}</div><div class="said" aria-live="polite">${said()}</div>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-lane]'); if (!b) return; const n = b.dataset.lane; PICK.has(n) ? PICK.delete(n) : PICK.add(n); b.setAttribute('aria-pressed', PICK.has(n)); document.querySelector('.said').innerHTML = said(); });
const club = () => C.programs[0];
P.home = () => {
  const s = C.settings, h = s.hero, p = club();
  return `<div class="hm"><svg class="tk" viewBox="0 0 640 600" preserveAspectRatio="xMinYMid meet" role="img" aria-label="مضمار بخمسة مسارات: القيادة، التمكين، الرياضة، الثقافة، العمل التطوعي">${TR()}</svg><div class="w"><div><p class="eb">${esc(h.eyebrow)}</p><h1>${title(h.title_html)}</h1><p class="lead">${esc(h.lead)}</p><div class="cta"><a class="btn" href="#/programs">عن النادي</a><a class="btn line" href="#/join">سجّل اهتمامك</a></div></div></div></div>
  <section class="pk"><div class="w"><h2>وش مسارك؟</h2><p class="hint">اختر مساراً أو أكثر.</p></div>${picker()}</section>
  <section class="say"><div class="w"><p>${esc(p.summary)}</p>${more('#/programs', p.title)}</div></section>
  <section class="nm"><div class="w"><dl>${s.stats.map((x, i) => `<div style="--c:${LN[i + 1][1]}"><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join('')}</dl></div></section>
  <section class="wh"><div class="w"><img src="img/logo-full.png" width="466" height="384" alt="شعار جمعية المجد الشبابية"><div><h2>عن المجد</h2><p class="big">${esc(s.about.text)}</p>${more('#/contact', 'العنوان والتواصل')}</div></div></section>${end}`;
};
const facts = () => { const s = C.settings; return `<dl class="facts" style="margin-block-start:0">${[['رقم التسجيل', s.about.license], ['التأسيس', '2024'], ['المقر', s.contact.address]].map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>`; };
P.about = () => `<div class="w pg"><h1>عن المجد</h1><div class="split" style="margin-block-start:28px"><p class="in" style="margin:0">${esc(C.settings.about.text)}</p>${facts()}</div></div>${end}`;
P.governance = () => `<div class="w pg"><h1>بيانات الجمعية</h1><p class="in">وثائق الجمعية تُضاف من النظام الداخلي وتظهر في هذه الصفحة.</p>${facts()}</div>`;
P.news = () => `<div class="w pg"><h1>الأخبار</h1><p class="in">أخبار الجمعية تُضاف من النظام الداخلي وتظهر في هذه الصفحة.</p><a class="btn" href="#/">الرئيسية</a></div>`;
P.programs = slug => {
  const p = club(); if (slug && slug !== p.slug) return P.none();
  return `<div class="cl"><svg class="tk" viewBox="0 0 640 600" preserveAspectRatio="xMinYMid slice" aria-hidden="true">${TR({ label: 0 })}</svg><div class="w"><h1>${esc(p.title)}</h1></div></div><div class="w pg split"><div class="in" style="margin:0">${paras(p.body)}</div><dl class="facts" style="margin:0">${[['النوع', p.kind], ['الموعد', p.duration], ['المستفيدون', p.audience], ['المكان', 'حفر الباطن']].map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl></div><section class="pk"><div class="w"><h2>مسارات النادي</h2></div>${picker()}</section>${end}`;
};
const join0 = P.join; P.join = s => { const n = names(); return n.length ? join0(s).replace('maxlength="2000"></textarea>', `maxlength="2000">المسارات التي تهمني: ${join(n)}</textarea>`) : join0(s); };
