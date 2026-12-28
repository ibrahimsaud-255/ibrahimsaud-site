/*
 * 33-income.js — أنواع الدخل بالألوان (٢٩ ديسمبر ٢٠٢٦) — البادئة inc
 * ─────────────────────────────────────────────────────────────────────────
 * ثلاثة أنواع، والهدف أن يكبر الأخضر حتى يغني عن البرتقاليّ:
 *   passive أخضر  = اشتراكات حروف + المتاجر (برامج، دورات، اشتراك الجمعيات) + ما يُسجَّل يدويّاً (آب ستور…)
 *   free    أزرق  = شغل العملاء: كلّ دفعة فاتورة ليست من متجر
 *   job     برتقاليّ = الراتب الصافي بعد التأمينات، ويُحسب فقط بعد أن يؤكّد المالك وصوله
 * • التصنيف من مصدر البيع (extKey) لا من هويّة الفاتورة: فواتير بهويّة «حروف» أغلبها شغل عملاء.
 *   ويصحَّح يدويّاً من نافذة الشهر (inv.incType).
 * • S.income = {job, salaries[], skipped[], entries[], hr:{'YYYY-MM':مبلغ}, hrAt}. الراتب شخصيّ: لا يدخل دفتر المؤسسة (acc).
 * ⚠️ الريبو عامّ: لا تكتب أرقام الراتب هنا. ⚠️ تعريفات فقط.
 */
const INC_TYPES = {
  passive: { name: 'دخل سلبي', hint: 'اشتراكات وتطبيقات ودورات' },
  free: { name: 'أعمال حرة', hint: 'شغل العملاء' },
  job: { name: 'الوظيفة', hint: 'الراتب الصافي' },
};
const INC_ORDER = ['passive', 'free', 'job']; // الأخضر على خطّ الأساس ليُقارَن نموّه شهراً بشهر
const INC_BUSY = { hr: false };

function incData() {
  if (!S.income || typeof S.income !== 'object') S.income = {};
  const I = S.income;
  ['salaries', 'skipped', 'entries'].forEach(k => { if (!Array.isArray(I[k])) I[k] = []; });
  if (!I.hr || typeof I.hr !== 'object') I.hr = {};
  return I;
}
const incNum = n => Math.round(Number(n) || 0).toLocaleString('en-US');
const incAmt = n => { const v = r2(n); return v % 1 ? num2(v) : v.toLocaleString('en-US'); }; // بلا «.00» إلا إن كان فيه هللات
const incMonthName = (ym, year) => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString('ar-EG-u-nu-latn', year ? { month: 'long', year: 'numeric' } : { month: 'long' });
function incMonthsBack(count) { const now = new Date(); return Array.from({ length: count }, (_, i) => ymKey(new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1))); }

/* ═════════ الراتب والتأمينات ═════════
 * الاشتراك على (الأساسيّ + بدل السكن) فقط، بحدّ أعلى ٤٥ ألفاً.
 * من سُجّل قبل ٣ يوليو ٢٠٢٤: ٩٪ معاشات + ٠٫٧٥٪ ساند. ومن سُجّل بعده: المعاشات تزيد ٠٫٥٪ كلّ يوليو حتى ١١٪. */
function incGosiRate(plan, date) {
  if (plan !== 'new') return 9.75;
  const d = date || today();
  return d < '2027-07-01' ? 10.75 : d < '2028-07-01' ? 11.25 : 11.75;
}
function incSalaryCalc(j, date) {
  const basic = Number(j && j.basic) || 0, housing = Number(j && j.housing) || 0, other = Number(j && j.other) || 0;
  const rate = incGosiRate(j && j.plan, date), gross = r2(basic + housing + other);
  const gosi = r2(Math.min(45000, basic + housing) * rate / 100);
  return { gross, rate, gosi, net: r2(gross - gosi) };
}
/* الشهور التي حلّ يوم راتبها ولم يؤكّدها المالك */
function incSalaryDue() {
  const I = incData(), j = I.job;
  if (!j || !j.start || j.ended) return [];
  const out = [], t = today(), d = new Date(+j.start.slice(0, 4), +j.start.slice(5, 7) - 1, 1);
  for (let i = 0; i < 36; i++, d.setMonth(d.getMonth() + 1)) {
    const ym = ymKey(d), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const date = ym + '-' + _pad2(Math.min(Number(j.payDay) || 27, last));
    if (date > t) break;
    if (!I.salaries.some(s => s.ym === ym) && !I.skipped.includes(ym)) out.push({ ym, date });
  }
  return out;
}

/* ═════════ بنود الشهر ═════════ */
function incInvType(inv) { return INC_TYPES[inv.incType] ? inv.incType : inv.extKey ? 'passive' : 'free'; }
function incItems(ym) {
  const I = incData(), out = [], shop = {};
  (S.invoices || []).forEach(inv => {
    const pays = (inv.payments && inv.payments.length) ? inv.payments : (inv.status === 'paid' ? [{ date: inv.paidDate || inv.date, amount: invTotal(inv) }] : []);
    const amount = pays.filter(p => (p.date || '').slice(0, 7) === ym).reduce((a, p) => a + Number(p.amount || 0), 0);
    if (!amount) return;
    const type = incInvType(inv), desc = ((inv.items || [])[0] || {}).desc || '';
    if (inv.extKey) { // طلبات المتاجر تُجمع بالمنتج: «برنامج … × ٤»
      const k = type + '|' + desc; const o = shop[k] || (shop[k] = { type, name: desc || inv.source, sub: inv.source || '', amount: 0, n: 0 });
      if (!o.n++) out.push(o); o.amount += amount;
    } else out.push({ type, name: resolveClientName(inv), sub: desc, amount, invId: inv.id });
  });
  if (I.hr[ym] > 0) out.push({ type: 'passive', name: 'اشتراكات حروف ودروس', sub: 'تلقائي · بدون اشتراكات آبل', amount: Number(I.hr[ym]) });
  I.entries.filter(e => (e.date || '').slice(0, 7) === ym).forEach(e => out.push({ type: INC_TYPES[e.type] ? e.type : 'passive', name: e.name, sub: e.date, amount: Number(e.amount) || 0, entryId: e.id }));
  I.salaries.filter(s => (s.date || '').slice(0, 7) === ym).forEach(s => out.push({ type: 'job', name: 'راتب ' + incMonthName(s.ym), sub: s.date, amount: Number(s.amount) || 0, salaryId: s.id }));
  return out;
}
function incMonth(ym) {
  const m = { ym, passive: 0, free: 0, job: 0, total: 0 };
  incItems(ym).forEach(x => { m[x.type] += x.amount; m.total += x.amount; });
  INC_ORDER.concat('total').forEach(k => { m[k] = r2(m[k]); });
  return m;
}

/* ═════════ اشتراكات حروف من خادمها ═════════
 * مسار «رحلة العميل» يعطي إيراد آخر N يوماً (حتى ١٨٠)، فإيراد الشهر = فرق نافذتين متتاليتين.
 * المجموع لا يتكرّر ولا ينقص، لكنّ طلباً في ساعات أوّل يوم من الشهر قد يُنسب للشهر الذي قبله. */
async function incSyncHuroof() {
  if (/[?&]demo=/.test(location.search) || typeof USER === 'undefined' || !USER || INC_BUSY.hr) return;
  const I = incData();
  if (I.hrAt && Date.now() - I.hrAt < 6 * 3600000) return;
  INC_BUSY.hr = true;
  try {
    const now = Date.now(), all = incMonthsBack(6).reverse(), known = all.slice(2).every(ym => I.hr[ym] != null);
    const wins = (known ? all.slice(0, 2) : all).map(ym => ({ ym, days: Math.floor((now - new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1)) / 864e5) }));
    const got = {}; let prev = 0;
    for (const w of wins) {
      if (w.days > 180) { got[w.ym] = I.hr[w.ym] || 0; continue; }
      let sum = 0;
      if (w.days > 0) { const f = await hrApi('admin/funnel?days=' + w.days); if (!f || !f.stages || f.stages.revenue == null) return; sum = Number(f.stages.revenue) || 0; }
      got[w.ym] = r2(Math.max(0, sum - prev)); prev = sum;
    }
    const D = incData(); Object.assign(D.hr, got); D.hrAt = now; save();
    if (CUR === 'dashboards') rerender(); // الرئيسيّة تتحدّث وحدها من save()
  } catch (e) { console.warn('incSyncHuroof', e); } finally { INC_BUSY.hr = false; }
}
function incRefresh() { try { extAutoSync(); } catch (e) {} incSyncHuroof(); }

/* ═════════ العرض ═════════ */
function incBar(m) { return `<div class="inc-bar" aria-hidden="true">${INC_ORDER.filter(k => m[k] > 0).map(k => `<i class="inc-${k}" style="flex-grow:${m[k]}"></i>`).join('')}</div>`; }
function incStatHTML() {
  const m = incMonth(today().slice(0, 7));
  return `<div class="stat inc-stat"><span class="ic"><i data-lucide="wallet"></i></span><div class="v">${incNum(m.total)} ${esc(S.settings.currency)}</div><div class="l">دخل ${esc(incMonthName(m.ym))} حتى الآن</div></div>`;
}
/* الهدف في سطر واحد: كم يغطّي الدخل السلبيّ من الراتب. بلا راتب مسجّل يصير السطر زرّاً لتسجيله. */
function incGoalHTML(cur) {
  const j = incData().job;
  if (!j) return `<button type="button" class="inc-goal ask" onclick="incJobModal()"><span>أضف راتبك</span><i data-lucide="chevron-left"></i></button>`;
  const net = j.ended ? 0 : incSalaryCalc(j).net, base = net || cur.total;
  if (!base) return '';
  return `<div class="inc-goal"><span>${net ? 'السلبي يغطي من راتبك' : 'السلبي من دخلك'}</span><b>${Math.round(cur.passive / base * 100)}%</b></div>`;
}
/* بطاقة هادئة: رقم واحد كبير، ثلاثة أنواع، سطر الهدف، وأعمدة بلا أرقام (الضغط على الشهر يفتح تفاصيله) */
function incCardHTML(count) {
  const ms = incMonthsBack(count || 6).map(incMonth), cur = ms[ms.length - 1], max = Math.max(1, ...ms.map(m => m.total));
  const due = incSalaryDue()[0];
  return `<div class="card inc-card" style="grid-column:span 2;min-width:300px"><div class="inc-box">
    <div class="inc-top"><div><span>دخل ${esc(incMonthName(cur.ym))}</span><b>${incNum(cur.total)} ${esc(S.settings.currency)}</b></div><button type="button" class="inc-add" onclick="incEntryModal()" aria-label="إضافة دخل" title="إضافة دخل"><i data-lucide="plus"></i></button></div>
    ${cur.total ? incBar(cur) : ''}
    <div class="inc-legend">${INC_ORDER.map(k => `<div><span><i class="inc-dot inc-${k}"></i>${INC_TYPES[k].name}</span><b>${incNum(cur[k])}</b></div>`).join('')}</div>
    ${due ? `<button type="button" class="inc-goal ask" onclick="incSalaryConfirm('${due.ym}')"><span>وصل راتب ${esc(incMonthName(due.ym))}؟</span><i data-lucide="chevron-left"></i></button>` : incGoalHTML(cur)}
    <div class="inc-plot">${ms.map(m => `<button type="button" class="inc-col${m === cur ? ' now' : ''}" onclick="incMonthModal('${m.ym}')" title="${esc(incMonthName(m.ym, true))}: ${incNum(m.total)}" aria-label="تفاصيل ${esc(incMonthName(m.ym, true))}: المجموع ${incNum(m.total)}، ${INC_ORDER.map(k => INC_TYPES[k].name + ' ' + incNum(m[k])).join('، ')}">
      <span class="inc-stack" style="--h:${(m.total / max).toFixed(3)}">${INC_ORDER.filter(k => m[k] > 0).map(k => `<i class="inc-${k}" style="flex-grow:${m[k]}"></i>`).join('')}</span>
      <small>${esc(incMonthName(m.ym))}</small></button>`).join('')}</div>
  </div></div>`;
}
function incRepaint() { if (CUR === 'home' || CUR === 'dashboards') rerender(); }

function incMonthModal(ym) {
  const m = incMonth(ym), items = incItems(ym);
  openModal('دخل ' + esc(incMonthName(ym, true)), `
    <div class="inc-total">${incAmt(m.total)} ${esc(S.settings.currency)}</div>${m.total ? incBar(m) : ''}
    ${items.length ? '' : '<p class="inc-none">لا دخل مسجل في هذا الشهر.</p>'}${INC_ORDER.map(k => { const L = items.filter(x => x.type === k); return !L.length ? '' : `<div class="inc-grp"><h4><span><i class="inc-dot inc-${k}"></i>${INC_TYPES[k].name}</span><b>${incAmt(m[k])}</b></h4>
      ${L.map(x => {
        const row = `<span><b>${esc(x.name)}${x.n > 1 ? ' × ' + x.n : ''}</b><small>${esc(x.sub || '')}</small></span><em>${incAmt(x.amount)}</em>`;
        const act = x.invId ? `<button class="btn btn-ghost btn-sm" onclick="incSetType('${x.invId}','${k === 'free' ? 'passive' : 'free'}','${ym}')">انقله ${k === 'free' ? 'للدخل السلبي' : 'للأعمال الحرة'}</button>`
          : x.entryId ? `<button class="btn btn-ghost btn-sm" onclick="incEntryModal('${x.entryId}')">تعديل</button>`
          : x.salaryId ? `<button class="btn btn-ghost btn-sm" onclick="incSalaryConfirm('','${x.salaryId}')">تعديل</button>` : '';
        return act ? `<details class="inc-item"><summary class="inc-row">${row}<i data-lucide="chevron-down"></i></summary>${act}</details>` : `<div class="inc-row">${row}</div>`;
      }).join('')}</div>`; }).join('')}`, null);
  const sv = document.getElementById('mSave'); if (sv) sv.textContent = 'إغلاق';
  refreshIcons();
}
function incSetType(id, type, ym) { const inv = S.invoices.find(x => x.id === id); if (!inv) return; inv.incType = type; save(); incRepaint(); incMonthModal(ym); }

function incEntryModal(id) {
  const I = incData(), e = I.entries.find(x => x.id === id) || { type: 'passive', name: '', amount: '', date: today() };
  openModal(id ? 'تعديل دخل' : 'تسجيل دخل', `
    ${id ? '' : '<p class="inc-none">الفواتير والمتجر وحروف تنحسب تلقائياً.</p>'}
    <div class="field"><label>المصدر</label><input id="in_name" list="in_src" value="${esc(e.name)}" placeholder="مثال: آب ستور"><datalist id="in_src"><option>آب ستور</option><option>قوقل بلاي</option><option>اشتراكات حروف (آبل)</option><option>أرباح المحتوى</option></datalist></div>
    <div class="row2 inc-2"><div class="field"><label>المبلغ بالريال</label><input id="in_amt" type="number" inputmode="decimal" min="0" value="${esc(e.amount)}"></div>
      <div class="field"><label>التاريخ</label><input id="in_date" type="date" value="${esc(e.date)}"></div></div>
    <div class="field"><label>النوع</label><select id="in_type">${['passive', 'free'].map(t => `<option value="${t}" ${e.type === t ? 'selected' : ''}>${INC_TYPES[t].name}</option>`).join('')}</select></div>
    ${id ? '' : '<button type="button" class="inc-link" onclick="incJobModal()">إعدادات الراتب</button>'}`,
    () => {
      const g = i => document.getElementById(i).value; const amount = r2(g('in_amt')), name = g('in_name').trim(), date = g('in_date');
      if (!name) { alert('اكتب مصدر الدخل'); return; } if (amount <= 0) { alert('اكتب مبلغاً صحيحاً'); return; } if (!date) { alert('اختر التاريخ'); return; }
      const v = { name, amount, date, type: g('in_type') };
      if (id) Object.assign(e, v); else incData().entries.push({ id: 'in_' + uid(), ...v });
      save(); closeModal(); incRepaint();
    }, id ? () => { incData().entries = incData().entries.filter(x => x.id !== id); save(); closeModal(); incRepaint(); } : null);
}

function incJobRead() {
  const g = i => document.getElementById(i).value;
  return { basic: Number(g('ij_basic')) || 0, housing: Number(g('ij_house')) || 0, other: Number(g('ij_other')) || 0, plan: g('ij_plan'), payDay: Math.min(31, Math.max(1, parseInt(g('ij_day'), 10) || 27)), start: g('ij_start'), ended: g('ij_state') === 'ended' };
}
function incJobPreview() {
  const c = incSalaryCalc(incJobRead()), el = document.getElementById('ij_out'); if (!el) return;
  el.innerHTML = `<div><span>إجمالي الراتب</span><b>${money(c.gross)}</b></div><div><span>خصم التأمينات (${c.rate}% من الأساسي والسكن)</span><b>− ${money(c.gosi)}</b></div><div class="net"><span>المتوقع يوصل حسابك</span><b>${money(c.net)}</b></div>`;
}
function incJobModal() {
  const j = incData().job || { basic: '', housing: '', other: '', plan: 'old', payDay: 27, start: today().slice(0, 7) };
  const num = (id, l, v) => `<div class="field"><label>${l}</label><input id="${id}" type="number" inputmode="decimal" min="0" value="${esc(v)}" oninput="incJobPreview()"></div>`;
  openModal('راتب الوظيفة', `
    <div class="row2 inc-2">${num('ij_basic', 'الراتب الأساسي', j.basic)}${num('ij_house', 'بدل السكن', j.housing)}</div>
    ${num('ij_other', 'بدلات أخرى (نقل وغيره)', j.other)}
    <div class="field"><label>أول تسجيل لك في التأمينات</label><select id="ij_plan" onchange="incJobPreview()"><option value="old" ${j.plan !== 'new' ? 'selected' : ''}>قبل ٣ يوليو ٢٠٢٤</option><option value="new" ${j.plan === 'new' ? 'selected' : ''}>بعد ٣ يوليو ٢٠٢٤</option></select></div>
    <div class="inc-calc" id="ij_out"></div>
    <details class="inc-more"><summary>خيارات أكثر</summary>
    <div class="row2 inc-2"><div class="field"><label>يوم نزول الراتب</label><input id="ij_day" type="number" min="1" max="31" value="${esc(j.payDay)}"></div>
      <div class="field"><label>أول شهر</label><input id="ij_start" type="month" value="${esc(j.start)}"></div></div>
    <div class="field"><label>الحالة</label><select id="ij_state"><option value="on">على رأس العمل</option><option value="ended" ${j.ended ? 'selected' : ''}>انتهت الوظيفة</option></select></div></details>`,
    () => { const v = incJobRead(); if (v.basic <= 0) { alert('اكتب الراتب الأساسي'); return; } if (!/^\d{4}-\d{2}$/.test(v.start)) { alert('اختر أول شهر'); return; } incData().job = v; save(); closeModal(); incRepaint(); });
  incJobPreview();
}
function incSalaryConfirm(ym, id) {
  const I = incData(), old = I.salaries.find(s => s.id === id); if (old) ym = old.ym;
  const due = incSalaryDue().find(d => d.ym === ym), date = old ? old.date : (due ? due.date : today());
  openModal('راتب ' + esc(incMonthName(ym, true)), `
    <div class="field"><label>المبلغ اللي وصل حسابك</label><input id="is_amt" type="number" inputmode="decimal" min="0" value="${old ? esc(old.amount) : incSalaryCalc(I.job, date).net}"></div>
    <div class="field"><label>تاريخ الوصول</label><input id="is_date" type="date" value="${esc(date)}"></div>
    <p class="inc-none">المبلغ المكتوب تقديري بعد خصم التأمينات. لو وصلك رقم مختلف اكتبه مثل ما هو.</p>
    ${old ? '' : `<button type="button" class="inc-link" onclick="closeModal();incSalarySkip('${ym}')">ما فيه راتب هذا الشهر</button>`}`,
    () => {
      const amount = r2(document.getElementById('is_amt').value), d = document.getElementById('is_date').value;
      if (amount <= 0) { alert('اكتب مبلغاً صحيحاً'); return; } if (!d) { alert('اختر التاريخ'); return; }
      if (old) Object.assign(old, { amount, date: d }); else incData().salaries.push({ id: 'sl_' + uid(), ym, amount, date: d });
      save(); closeModal(); incRepaint();
    }, old ? () => { incData().salaries = incData().salaries.filter(s => s.id !== id); save(); closeModal(); incRepaint(); } : null);
}
function incSalarySkip(ym) { const I = incData(); if (!I.skipped.includes(ym)) I.skipped.push(ym); save(); incRepaint(); }
