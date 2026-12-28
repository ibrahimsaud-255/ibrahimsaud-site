/*
 * 32-outreach.js — «رسائل واتساب»: جهات نراسلها، ولكلٍّ رسالة جاهزة وزرّ إرسال واحد (البادئة wsr)
 * ─────────────────────────────────────────────────────────────────────────
 * الزرّ يفتح محادثة الجهة والرسالة مكتوبة، وإبراهيم يضغط إرسال في واتساب. لا نعرف من المتصفّح أنّها أُرسلت،
 * فنسأله بعدها: «أرسلتها؟» ← تُسجَّل، ويصير عرض السعر «مُرسل»، ويظهر موعد المتابعة (٣ أيام ثم ١٠).
 * البيانات في جدول outreach (supabase/outreach.sql، مالك فقط) — لا أسماء ولا أرقام في هذا الملفّ، الريبو عامّ.
 * ⚠️ تعريفات فقط. الشكل في assets/outreach.css.
 */
const WSR = { rows: [], loaded: false, err: '', tab: 'todo' };
const WSR_DAYS = [0, 3, 10];
const WSR_STEP = ['الرسالة الأولى', 'المتابعة الأولى', 'المتابعة الأخيرة'];
function wsrDemo() {
  const m = ['السلام عليكم، هذا نص تجريبي للرسالة الأولى.\nhttps://ibrahimsaud.com/', 'السلام عليكم، هذا نص تجريبي للمتابعة.', 'السلام عليكم، هذا نص تجريبي للمتابعة الأخيرة.'];
  const ago = n => new Date(Date.now() - n * 864e5).toISOString();
  const r = (id, name, x) => Object.assign({ id, name, city: 'الرياض', phone: '0500000000', email: 'info@example.com', site: '', links: [{ t: 'الموقع', u: 'https://ibrahimsaud.com/' }], msgs: m.slice(), mail: { subject: 'نص تجريبي', body: 'نص تجريبي' }, notes: [], sent: [], reply: '' }, x);
  return [r('d1', 'جهة تجريبية أولى', { notes: ['ملاحظة تجريبية تظهر قبل الإرسال.'] }), r('d2', 'جهة تجريبية ثانية', { email: '', mail: null }), r('d3', 'جهة تجريبية ثالثة', { sent: [{ at: ago(4), via: 'wa', step: 0 }] }), r('d4', 'جهة تجريبية رابعة', { sent: [{ at: ago(1), via: 'wa', step: 0 }] })];
}
async function wsrLoad() {
  WSR.err = '';
  if (WS_DEMO) { if (!WSR.rows.length) WSR.rows = wsrDemo(); WSR.loaded = true; return; }
  const { data, error } = await sb.from('outreach').select('*').order('pos');
  if (error) WSR.err = error.message; else WSR.rows = data || [];
  WSR.loaded = true;
}
function wsrRow(id) { return WSR.rows.find(r => r.id === id); }
function wsrPhone(p) { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('05')) d = '966' + d.slice(1); else if (d.startsWith('5') && d.length === 9) d = '966' + d; return d; }
function wsrWa(r) { return r.sent.filter(x => x.via === 'wa'); }
/* الخطوة القادمة: {step, due} أو null (ردّوا أو اكتملت المتابعات) */
function wsrNext(r) {
  if (r.reply) return null; const wa = wsrWa(r), step = wa.length; if (step >= r.msgs.length) return null;
  return { step, due: step ? new Date(new Date(wa[0].at).getTime() + WSR_DAYS[step] * 864e5) : null };
}
function wsrDue(r) { const n = wsrNext(r); return !!n && (!n.due || n.due.toLocaleDateString('en-CA') <= new Date().toLocaleDateString('en-CA')); }
function wsrDate(d) { d = new Date(d); return d.getDate() + ' ' + AR_MONTHS[d.getMonth()]; }
function wsrPend(id, via) { const k = 'wsr_pend'; let o = {}; try { o = JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) {} if (via === undefined) return o[id] || ''; if (via) o[id] = via; else delete o[id]; try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} }
async function wsrSave(r, patch) {
  if (!WS_DEMO) {
    const { data, error } = await sb.from('outreach').update(Object.assign({ updated_at: new Date().toISOString() }, patch)).eq('id', r.id).select('id');
    if (error || !data || !data.length) { rToast('ما انحفظ. تأكّد من الاتصال وحاول مرّة ثانية.', true); return false; }
  }
  Object.assign(r, patch); return true;
}
function wsrOpened(id, via) { wsrPend(id, via); setTimeout(wsrDraw, 400); }
async function wsrMark(id, ok) {
  const r = wsrRow(id), via = wsrPend(id); if (!r || !via) return;
  if (ok) {
    const step = via === 'wa' ? wsrWa(r).length : 0, at = new Date().toISOString();
    if (!await wsrSave(r, { sent: r.sent.concat({ at, via, step }) })) return;
    const d = S.sales.find(x => x.id === r.sale_id);
    if (d && !step) { if (d.status === 'draft') d.status = 'sent'; (d.sentLog = d.sentLog || []).push({ at, via: via === 'wa' ? 'whatsapp' : 'email' }); save(); }
    rToast('تسجّلت: ' + r.name);
  }
  wsrPend(id, ''); wsrDraw();
}
async function wsrUndo(id) { const r = wsrRow(id); if (r && await wsrSave(r, { sent: r.sent.slice(0, -1) })) { closeModal(); wsrDraw(); rToast('رجعت لحالتها قبل آخر إرسال'); } }
async function wsrReply(id) { const r = wsrRow(id); if (r && await wsrSave(r, { reply: r.reply ? '' : 'yes' })) { closeModal(); wsrDraw(); } }
function wsrGmail(r) {
  const q = { view: 'cm', fs: 1, to: r.email, su: r.mail.subject, body: r.mail.body }; if (typeof USER !== 'undefined' && USER && USER.email) q.authuser = USER.email;
  return 'https://mail.google.com/mail/?' + Object.entries(q).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
}
function wsrEdit(id) {
  const r = wsrRow(id); if (!r) return; const n = wsrNext(r), step = n ? n.step : r.msgs.length - 1;
  openModal(esc(r.name), `
    <div class="field"><label for="wsr_ph">رقم الواتساب</label><input id="wsr_ph" dir="ltr" inputmode="tel" value="${esc(r.phone)}"></div>
    ${r.msgs.map((m, i) => i < step ? '' : `<div class="field"><label for="wsr_m${i}">${WSR_STEP[i]}</label><textarea id="wsr_m${i}" rows="${i ? 4 : 12}">${esc(m)}</textarea></div>`).join('')}
    ${r.mail ? `<div class="field"><label for="wsr_b">نص الإيميل</label><textarea id="wsr_b" rows="10">${esc(r.mail.body)}</textarea></div>` : ''}
    ${r.sent.length ? `<p class="r-hint">${r.sent.map(x => `${x.via === 'wa' ? WSR_STEP[x.step] + ' واتساب' : 'إيميل'}: ${wsrDate(x.at)}`).join('<br>')}</p>
      <div class="wsr-acts"><button type="button" class="btn btn-ghost" onclick="wsrReply('${r.id}')">${r.reply ? 'إلغاء «ردّوا»' : 'ردّوا عليّ'}</button><button type="button" class="btn btn-ghost" onclick="wsrUndo('${r.id}')">تراجع عن آخر إرسال</button></div>` : ''}`, async () => {
      const v = i => { const e = document.getElementById(i); return e ? e.value.trim() : null; };
      const phone = v('wsr_ph'); if (!/^9665\d{8}$/.test(wsrPhone(phone))) { rToast('رقم الجوال غير صحيح', true); return; }
      const p = { phone, msgs: r.msgs.map((m, i) => v('wsr_m' + i) || m) }; if (r.mail) p.mail = Object.assign({}, r.mail, { body: v('wsr_b') || r.mail.body });
      if (await wsrSave(r, p)) { closeModal(); wsrDraw(); rToast('انحفظ التعديل'); }
    });
}
function wsrCard(r) {
  const n = wsrNext(r), due = wsrDue(r), pend = wsrPend(r.id), mailed = r.sent.some(x => x.via === 'mail'), last = r.sent[r.sent.length - 1];
  const st = r.reply ? 'ردّوا عليك' : last ? `آخر إرسال ${wsrDate(last.at)}${n && !due ? ` · المتابعة ${wsrDate(n.due)}` : ''}` : '';
  const wa = n && due ? `<a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/${wsrPhone(r.phone)}?text=${encodeURIComponent(r.msgs[n.step])}" onclick="wsrOpened('${r.id}','wa')"><i data-lucide="message-circle"></i> ${n.step ? 'إرسال المتابعة على واتساب' : 'إرسال على واتساب'}</a>` : '';
  const mail = r.mail && r.email && !mailed && !r.reply ? `<a class="btn btn-ghost" target="_blank" rel="noopener" href="${esc(wsrGmail(r))}" onclick="wsrOpened('${r.id}','mail')"><i data-lucide="mail"></i> إيميل</a>` : '';
  return `<article class="card wsr-c">
    ${r.site ? `<img src="${esc(r.site)}og.jpg" alt="" width="1200" height="630" loading="lazy" onerror="this.remove()">` : ''}
    <div class="wsr-b"><h3>${esc(r.name)}</h3>
      <p class="wsr-m">${esc(r.city)} · <bdi dir="ltr">${esc(r.phone)}</bdi>${st ? `<br><b>${st}</b>` : ''}</p>
      ${pend ? `<div class="wsr-q" role="status"><b>${pend === 'wa' ? 'أرسلتها في واتساب؟' : 'أرسلت الإيميل؟'}</b><button class="btn btn-gold" onclick="wsrMark('${r.id}',1)">نعم، أرسلتها</button><button class="btn btn-ghost" onclick="wsrMark('${r.id}',0)">لا</button></div>`
        : `<div class="wsr-acts">${wa}${mail}<button class="btn btn-ghost" onclick="wsrEdit('${r.id}')"><i data-lucide="pencil"></i> الرسالة</button></div>`}
      ${!last && r.notes.length ? `<ul class="wsr-n">${r.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="wsr-l">${r.links.map(l => `<a href="${esc(l.u)}" target="_blank" rel="noopener">${esc(l.t)}</a>`).join('')}</p>
    </div></article>`;
}
function wsrTab(t) { WSR.tab = t; wsrDraw(); }
function wsrDraw() {
  if (CUR !== 'outreach') return;
  const main = document.getElementById('main'), head = '<div class="page-head"><h1>رسائل واتساب</h1></div>';
  if (WSR.err) { main.innerHTML = head + `<div class="card">تعذّر تحميل الرسائل. <button class="btn btn-ghost" onclick="WSR.loaded=false;renderOutreach()">إعادة المحاولة</button></div>`; return; }
  const todo = WSR.rows.filter(r => wsrDue(r) || wsrPend(r.id)), rest = WSR.rows.filter(r => !todo.includes(r)), list = WSR.tab === 'todo' ? todo : rest;
  main.innerHTML = head + `<div class="wsr-t" role="group" aria-label="عرض">${[['todo', 'للإرسال الآن', todo.length], ['rest', 'أُرسلت', rest.length]].map(([k, t, c]) => `<button class="btn ${WSR.tab === k ? 'btn-gold' : 'btn-ghost'}" aria-pressed="${WSR.tab === k}" onclick="wsrTab('${k}')">${t} (${c})</button>`).join('')}</div>
    <div class="wsr-g">${list.map(wsrCard).join('') || emptyBox('message-circle', WSR.tab === 'todo' ? 'ما فيه رسائل للإرسال اليوم.' : 'ما أُرسل شيء بعد.')}</div>`;
  refreshIcons();
}
async function renderOutreach() {
  if (!WSR.loaded) { document.getElementById('main').innerHTML = '<div class="page-head"><h1>رسائل واتساب</h1></div><p>جارٍ التحميل…</p>'; try { await wsrLoad(); } catch (e) { WSR.err = 'net'; WSR.loaded = true; } }
  wsrDraw();
}
