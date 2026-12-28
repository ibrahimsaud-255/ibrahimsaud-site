/*
 * 31-home.js — الرئيسيّة بودجتات على نمط الآيفون (٦ ديسمبر ٢٠٢٦) — البادئة hw
 * ─────────────────────────────────────────────────────────────────────────
 * • S.home.layout = [{ k, s }] بالترتيب؛ s = 's' صغير (ربع) | 'm' متوسّط (نصف) | 'l' كبير (عرض كامل).
 * • «تعديل» (أو ضغطة مطوّلة على ودجت) ← تهتزّ: اسحب للترتيب، «−» يحذف، زرّ المقاس يدوّر صغير/متوسّط/كبير،
 *   و«+ ودجت» يفتح المعرض لإضافة ما حُذف. يُحفظ فوراً ويُزامَن.
 * • محتوى كلّ ودجت من statHTML / widgetHTML في 04-home (نفس البيانات)، والعادات هنا بلا صلوات.
 * يستبدل renderHome و homeCustomizeModal و homeResetWidgets (04-home). ⚠️ تعريفات فقط.
 */
const HW = { edit: false, drag: null };
const HW_SIZES = ['s', 'm', 'l'];
const HW_SIZE_NAME = { s: 'صغير', m: 'متوسّط', l: 'كبير' };
const HW_OFF = new Set(['upcoming_appts', 'focus']); // مرتبطة بتطبيقات متقاعدة
function hwDefs() { return HOME_WIDGETS.filter(w => !HW_OFF.has(w.key)); }
function hwDef(k) { return HOME_WIDGETS.find(w => w.key === k); }
function hwDefaultSize(w) { return w.size === 'stat' ? 's' : w.size === 'wide' ? 'l' : 'm'; }
function hwLayout() {
  const c = homeCfg();
  if (!Array.isArray(c.layout)) {
    const on = c.widgets || [];
    const ord = ['wide', 'stat', 'card'];
    c.layout = ord.flatMap(sz => hwDefs().filter(w => w.size === sz && on.includes(w.key)).map(w => ({ k: w.key, s: hwDefaultSize(w) })));
  }
  c.layout = c.layout.filter(x => hwDef(x.k) && !HW_OFF.has(x.k) && HW_SIZES.includes(x.s));
  return c.layout;
}
function hwSave() { const c = homeCfg(); c.widgets = c.layout.map(x => x.k); save(); }

function hwBody(k) {
  const w = hwDef(k); if (!w) return '';
  if (k === 'habits_list') return hwHabits();
  return w.size === 'stat' ? statHTML(k) : widgetHTML(k);
}
/* العادات في الرئيسيّة: الورد + ما بقي اليوم — بلا صلوات */
function hwHabits() {
  if (typeof hbSeedWird === 'function') hbSeedWird();
  const H = hb(); const left = H.list.filter(h => !habitDone(h.id)); const done = H.list.length - left.length;
  return `<div class="card"><h3>عادات اليوم <span style="color:var(--muted);font-weight:400;font-size:13px">${done}/${H.list.length}</span></h3>
    ${left.length ? left.slice(0, 5).map(h => `<div class="hb-row" style="--hc:${h.color}"><button class="hb-chk" onclick="toggleHabit('${h.id}')" aria-label="تمّ — ${esc(h.name)}"></button><span class="hb-ic">${iconHTML(h.icon, 'circle', 17)}</span><div class="hb-t" onclick="toggleHabit('${h.id}')"><b>${esc(h.name)}</b></div></div>`).join('')
      : '<p style="color:var(--good)">أنجزت عادات اليوم كلّها.</p>'}
    <button class="btn btn-ghost btn-sm" onclick="go('habits')" style="margin-top:8px">العادات</button></div>`;
}
function hwItem(x) {
  const size = HW_SIZE_NAME[x.s];
  return `<div class="hw hw-${x.s}" data-k="${x.k}">
    <div class="hw-in">${hwBody(x.k)}</div>
    ${HW.edit ? `<button class="hw-del" type="button" onclick="hwRemove('${x.k}')" aria-label="حذف ${esc(hwDef(x.k).label)}">−</button>
      <button class="hw-size" type="button" onclick="hwResize('${x.k}')" aria-label="المقاس: ${size} — اضغط للتغيير"><i data-lucide="${x.s === 'l' ? 'minimize-2' : 'maximize-2'}"></i> ${size}</button>` : ''}
  </div>`;
}

function renderHome() {
  const L = hwLayout(); const has = k => L.some(x => x.k === k);
  document.getElementById('main').innerHTML = `
    <div class="hero-card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap"><div><h1>أهلاً ${esc(S.settings.owner)}</h1><p>نظرة سريعة على أعمالك.</p></div>
      <div class="hw-acts">${HW.edit
        ? `<button class="glass-btn" onclick="hwGallery()"><i data-lucide="plus"></i> ودجت</button><button class="glass-btn" onclick="homeResetWidgets()"><i data-lucide="rotate-ccw"></i> الافتراضيّ</button><button class="glass-btn hw-done" onclick="hwEdit(false)">تم</button>`
        : `<button class="glass-btn" onclick="hwEdit(true)"><i data-lucide="grip"></i> تعديل</button>`}</div></div>
      <div class="quick">
        <button onclick="go('invoicing');docModal('invoice')"><i data-lucide="receipt-text"></i> فاتورة</button>
        <button onclick="go('sales');docModal('sale')"><i data-lucide="file-text"></i> عرض سعر</button>
        <button onclick="go('contacts');contactModal()"><i data-lucide="user-plus"></i> عميل</button>
        <button onclick="go('habits')"><i data-lucide="book-open"></i> الورد</button>
      </div></div>
    ${HW.edit ? '<p class="hw-hint">اسحب الودجت لترتيبه · «−» يحذفه · زرّ المقاس يكبّره ويصغّره · «+ ودجت» يرجّع ما حذفت</p>' : ''}
    <div class="hw-grid${HW.edit ? ' edit' : ''}" id="hwGrid">${L.map(hwItem).join('') || `<button class="hw-empty" onclick="hwEdit(true);hwGallery()"><i data-lucide="plus"></i> أضف ودجت</button>`}</div>`;
  applyWallpaper();
  if (has('huroof_goal') && typeof hrGoalLoadLive === 'function') hrGoalLoadLive(false);
  if (has('prayer')) { loadPrayer(); startPrayerTicker(); }
  if (has('kpi_visits')) loadHomeVisits();
  hwBind(); refreshIcons();
  if (has('revenue_6m') || has('kpi_collected')) incRefresh();
}
function hwEdit(on) { HW.edit = !!on; renderHome(); }
function hwRemove(k) { const c = homeCfg(); c.layout = hwLayout().filter(x => x.k !== k); hwSave(); renderHome(); }
function hwResize(k) { const x = hwLayout().find(y => y.k === k); if (!x) return; x.s = HW_SIZES[(HW_SIZES.indexOf(x.s) + 1) % 3]; hwSave(); renderHome(); }
function hwAdd(k) { const w = hwDef(k); if (!w) return; hwLayout().unshift({ k, s: hwDefaultSize(w) }); hwSave(); closeModal(); HW.edit = true; renderHome(); }
function homeResetWidgets() { S.home = { widgets: HOME_WIDGETS.filter(w => w.default).map(w => w.key), seededHuroofGoal: true }; hwLayout(); hwSave(); closeModal(); renderHome(); }
function homeCustomizeModal() { hwEdit(true); }
function hwGallery() {
  const on = new Set(hwLayout().map(x => x.k));
  const off = hwDefs().filter(w => !on.has(w.key));
  openModal('إضافة ودجت', off.length ? `<div class="hw-gal">${off.map(w => `<button type="button" onclick="hwAdd('${w.key}')"><i data-lucide="plus-circle"></i><span>${esc(w.label)}</span><small>${HW_SIZE_NAME[hwDefaultSize(w)]}</small></button>`).join('')}</div>`
    : '<p style="color:var(--muted)">كلّ الودجتات ظاهرة في الرئيسيّة.</p>', null);
  const sv = document.getElementById('mSave'); if (sv) sv.textContent = 'إغلاق';
  refreshIcons();
}

/* ═════════ السحب للترتيب + الضغطة المطوّلة ═════════ */
function hwBind() {
  const g = document.getElementById('hwGrid'); if (!g) return;
  g.onpointerdown = e => {
    const it = e.target.closest('.hw'); if (!it || e.button > 0) return;
    if (e.target.closest('.hw-del,.hw-size')) return;
    if (!HW.edit) {
      if (e.target.closest('button,a,input,select,textarea')) return;
      const t = setTimeout(() => { HW.drag = null; if (navigator.vibrate) navigator.vibrate(10); hwEdit(true); }, 550);
      const cancel = () => { clearTimeout(t); document.removeEventListener('pointerup', cancel); document.removeEventListener('pointermove', mv); };
      const x0 = e.clientX, y0 = e.clientY; const mv = ev => { if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) > 10) cancel(); };
      document.addEventListener('pointerup', cancel); document.addEventListener('pointermove', mv);
      return;
    }
    e.preventDefault();
    HW.drag = { it, x0: e.clientX, y0: e.clientY, moved: false };
    it.setPointerCapture && it.setPointerCapture(e.pointerId);
    document.addEventListener('pointermove', hwMove); document.addEventListener('pointerup', hwUp); document.addEventListener('pointercancel', hwUp);
  };
}
function hwMove(e) {
  const D = HW.drag; if (!D) return;
  const dx = e.clientX - D.x0, dy = e.clientY - D.y0;
  if (!D.moved && Math.abs(dx) + Math.abs(dy) < 6) return;
  D.moved = true; D.it.classList.add('hw-drag'); D.it.style.transform = `translate(${dx}px,${dy}px)`;
  D.it.style.pointerEvents = 'none';
  const over = document.elementFromPoint(e.clientX, e.clientY); D.it.style.pointerEvents = '';
  const tg = over && over.closest('.hw'); if (!tg || tg === D.it) return;
  const r = tg.getBoundingClientRect(); const g = D.it.parentElement;
  const before = (e.clientY < r.top + r.height / 2) || (Math.abs(e.clientY - (r.top + r.height / 2)) < r.height / 3 && e.clientX > r.left + r.width / 2); // RTL: اليمين أوّلاً
  const ref = D.it.getBoundingClientRect();
  g.insertBefore(D.it, before ? tg : tg.nextSibling);
  const nr = D.it.getBoundingClientRect(); D.x0 += nr.left - ref.left; D.y0 += nr.top - ref.top;
  D.it.style.transform = `translate(${e.clientX - D.x0}px,${e.clientY - D.y0}px)`;
}
function hwUp() {
  const D = HW.drag; HW.drag = null;
  document.removeEventListener('pointermove', hwMove); document.removeEventListener('pointerup', hwUp); document.removeEventListener('pointercancel', hwUp);
  if (!D || !D.moved) return;
  D.it.classList.remove('hw-drag'); D.it.style.transform = '';
  const order = [...document.querySelectorAll('#hwGrid .hw')].map(el => el.dataset.k);
  const L = hwLayout(); const c = homeCfg(); c.layout = order.map(k => L.find(x => x.k === k)).filter(Boolean); hwSave();
}
