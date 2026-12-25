/*
 * 30-docs.js — المستند (فاتورة / عرض سعر) بعد تحديث ٦ ديسمبر ٢٠٢٦ — البادئة dc
 * ─────────────────────────────────────────────────────────────────────────
 * • الفاتورة ≠ عرض السعر: شارة نوع واضحة، والطباعة (12-sales printDocHTML) صفحة فاتورة رسميّة بلا غلاف.
 * • «إرسال واتساب»: يولّد PDF حقيقيّاً من صفحة الطباعة نفسها (html2canvas + jsPDF، يُحمَّلان عند الحاجة)
 *   ثمّ ورقة جاهزة: «مشاركة» (واتساب مع الملفّ على الجوال) أو تنزيل + فتح المحادثة برسالة جاهزة.
 * • «إرسال بالإيميل»: الملفّ مرفقاً عبر الدالّة الحافّة doc-mail (Resend، المالك فقط).
 * • «فاتورة باسم جهة»: d.billTo = { name, vat, cr, address, attn, email } — جمعيّة/شركة تدفع عن العميل.
 * • الجوال: زرّان كبيران أعلى الصفحة والباقي في «المزيد».
 * يستبدل openDoc و sendWhatsApp و sendEmail (14-accounting) — آخر تعريف هو المعتمد. ⚠️ تعريفات فقط.
 */
const DC_LIBS = {
  h2c: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  pdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
};
function dcLoad(src) {
  return new Promise((ok, no) => {
    if (document.querySelector('script[data-dc="' + src + '"]')) { const t = setInterval(() => { if ((src === DC_LIBS.h2c && window.html2canvas) || (src === DC_LIBS.pdf && window.jspdf)) { clearInterval(t); ok(); } }, 60); return; }
    const s = document.createElement('script'); s.src = src; s.async = true; s.dataset.dc = src; s.onload = () => ok(); s.onerror = () => no(new Error('تعذّر تحميل مكتبة PDF — تأكّد من الاتصال'));
    document.head.appendChild(s);
  });
}
function dcFind(type, id) { return (type === 'invoice' ? S.invoices : type === 'credit' ? (S.credits || []) : S.sales).find(x => x.id === id); }
function dcKind(type, d) { return type === 'invoice' ? (d && d.vat ? 'فاتورة ضريبية' : 'فاتورة') : type === 'credit' ? 'إشعار دائن' : 'عرض سعر'; }
function dcName(d) { return (d && d.billTo && d.billTo.name) || resolveClientName(d); }
function dcContact(d) { return S.contacts.find(c => c.id === (d && d.contactId)) || {}; }
function dcPhone(d) {
  let p = String(dcContact(d).phone || '').replace(/[^0-9]/g, '');
  if (p.startsWith('00')) p = p.slice(2);
  if (p.startsWith('05')) p = '966' + p.slice(1); else if (p.startsWith('5') && p.length === 9) p = '966' + p;
  return p;
}
function dcBusy(on, msg) {
  let el = document.getElementById('dcBusy');
  if (!on) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'dcBusy'; el.className = 'doc-busy'; document.body.appendChild(el); }
  el.innerHTML = `<div><i data-lucide="loader"></i> ${esc(msg || 'لحظة…')}</div>`; refreshIcons();
}
function dcToast(m) { if (typeof rToast === 'function') rToast(m); else alert(m); }

/* ═════════ PDF حقيقيّ من صفحة الطباعة ═════════ */
async function docPDF(type, id) {
  await dcLoad(DC_LIBS.h2c); await dcLoad(DC_LIBS.pdf);
  const html = printDocHTML(type, id);
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;visibility:hidden';
  document.body.appendChild(f);
  try {
    const doc = f.contentWindow.document; doc.open(); doc.write(html); doc.close();
    // الحروف العربيّة تتقطّع مع letter-spacing في html2canvas — نلغيه، ونزيل هوامش المعاينة
    const st = doc.createElement('style');
    st.textContent = '*{letter-spacing:0!important}button{display:none!important}html,body{background:#fff!important}.page{margin:0!important;box-shadow:none!important}';
    doc.head.appendChild(st);
    // «ر.س» تتداخل حروفها في html2canvas — تُكتب «ريال» في الملفّ
    const tw = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT); while (tw.nextNode()) if (tw.currentNode.data.includes('ر.س')) tw.currentNode.data = tw.currentNode.data.replaceAll('ر.س', 'ريال');
    await new Promise(r => setTimeout(r, 120));
    try { await doc.fonts.ready; } catch (e) {}
    await Promise.all([...doc.images].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 4000); })));
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const pages = [...doc.querySelectorAll('.page')];
    let first = true;
    for (const pg of pages) {
      const c = await window.html2canvas(pg, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: 794 });
      // صفحة أطول من A4 (بنود كثيرة) تُقطَّع على صفحات
      const sliceH = Math.round(c.width * 297 / 210);
      for (let y = 0; y < c.height - 4; y += sliceH) {
        const h = Math.min(sliceH, c.height - y);
        const part = document.createElement('canvas'); part.width = c.width; part.height = sliceH;
        const cx = part.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, part.width, part.height); cx.drawImage(c, 0, y, c.width, h, 0, 0, c.width, h);
        if (!first) pdf.addPage(); first = false;
        pdf.addImage(part.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
    }
    const d = dcFind(type, id);
    pdf.setProperties({ title: dcKind(type, d) + ' ' + (type === 'invoice' && taxDraft(d) ? 'مسودّة' : docNo(type, d)), author: S.settings.brand || '' });
    return pdf.output('blob');
  } finally { f.remove(); }
}
function dcDownload(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function docSavePDF(type, id) {
  dcBusy(true, 'تجهيز ملفّ PDF…');
  try { const b = await docPDF(type, id); dcDownload(b, docFileName(type, id) + '.pdf'); }
  catch (e) { alert('تعذّر إنشاء PDF: ' + e.message + '\nجرّب «طباعة» ثمّ «حفظ PDF».'); }
  finally { dcBusy(false); }
}

/* ═════════ رسالة جاهزة ═════════ */
function docMessage(type, id) {
  const d = dcFind(type, id); if (!d) return '';
  const s = S.settings; const name = dcName(d); const no = type === 'invoice' && taxDraft(d) ? '' : docNo(type, d);
  const total = money(invTotal(d)); const brand = s.brand || '';
  if (type === 'invoice') {
    const due = invDue(d);
    return `السلام عليكم ${name}،\n\nمرفق لكم فاتورة${d.vat ? ' ضريبية' : ''} رقم ${no} من ${brand} بمبلغ ${total}.\n`
      + (due <= 0.004 ? `الفاتورة مدفوعة بالكامل — شكراً لكم.` : `المبلغ المستحق: ${money(due)}${d.payUrl ? `\nرابط الدفع: ${d.payUrl}` : ''}`)
      + `\n\nمع التحية،\n${s.owner || brand}`;
  }
  if (type === 'credit') return `السلام عليكم ${name}،\n\nمرفق إشعار دائن رقم ${no} بمبلغ ${total}.\n\nمع التحية،\n${s.owner || brand}`;
  return `السلام عليكم ${name}،\n\nمرفق لكم عرض السعر رقم ${no} بمبلغ ${total}${d.expiry ? ` (صالح حتى ${d.expiry})` : ''}.\nبانتظار موافقتكم، ويسعدنا أيّ استفسار.\n\nمع التحية،\n${s.owner || brand}`;
}
function dcMailHTML(type, id, text) {
  const s = S.settings; const d = dcFind(type, id);
  const body = esc(text).replace(/\n/g, '<br>');
  return `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#f5f5f7;padding:24px">
    <div style="max-width:560px;margin:auto;background:#fff;border-radius:16px;padding:28px;color:#1d1d1f;line-height:1.9;font-size:15px">
      <div style="font-weight:bold;color:#2F66FF;margin-bottom:12px">${esc(s.brand || '')}</div>
      ${body}
      <div style="margin-top:18px;padding:12px 14px;border-radius:12px;background:#f5f5f7;font-size:13px;color:#555">
        ${esc(dcKind(type, d))} ${esc(type === 'invoice' && taxDraft(d) ? '' : docNo(type, d))} — مرفقة بصيغة PDF.
      </div>
    </div></div>`;
}

/* ═════════ واتساب: PDF + رسالة جاهزة ═════════ */
async function sendWhatsApp(type, id) {
  const d = dcFind(type, id); if (!d) return;
  if (type === 'invoice' && taxDraft(d)) { if (!confirm('الفاتورة مسودّة لم تُصدر بعد — ترسلها كما هي؟')) return; }
  dcBusy(true, 'تجهيز الملفّ للإرسال…');
  let blob;
  try { blob = await docPDF(type, id); }
  catch (e) { dcBusy(false); alert('تعذّر إنشاء PDF: ' + e.message); return; }
  dcBusy(false);
  const fname = docFileName(type, id) + '.pdf';
  const file = new File([blob], fname, { type: 'application/pdf' });
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  const phone = dcPhone(d);
  window._dcSend = { type, id, blob, file, fname, phone };
  openModal('إرسال ' + dcKind(type, d), `
    <div class="doc-billto" style="margin:0 0 12px;display:flex;align-items:center;gap:10px"><i data-lucide="file-text"></i><div><b>${esc(fname)}</b><br><span style="color:var(--muted)">${Math.max(1, Math.round(blob.size / 1024))} ك.ب · ${esc(dcName(d))}${phone ? ' · <span dir="ltr">+' + esc(phone) + '</span>' : ''}</span></div></div>
    <div class="field"><label>الرسالة</label><textarea id="dc_msg" rows="7">${esc(docMessage(type, id))}</textarea></div>
    <div class="doc-send" style="margin:4px 0 0">
      ${canShare ? `<button class="btn btn-wa" onclick="dcShareNow()"><i data-lucide="send"></i> مشاركة إلى واتساب</button>` : ''}
      <button class="btn ${canShare ? 'btn-ghost' : 'btn-wa'}" onclick="dcWaFallback()"><i data-lucide="message-circle"></i> ${canShare ? 'تنزيل + فتح المحادثة' : 'تنزيل الملفّ وفتح واتساب'}</button>
    </div>
    <p class="r-hint" style="margin-top:10px">${canShare ? 'على الجوال: «مشاركة» ثمّ اختر واتساب والمحادثة — يصل الملفّ والرسالة معاً.' : 'يتنزّل الملفّ وتنفتح محادثة العميل برسالة جاهزة — اسحب الملفّ إلى المحادثة (أو 📎).'}${phone ? '' : '<br><b>لا يوجد رقم جوال للعميل</b> — ستختار المحادثة بنفسك.'}</p>`, null);
  const sv = document.getElementById('mSave'); if (sv) sv.style.display = 'none';
  refreshIcons();
}
async function dcShareNow() {
  const x = window._dcSend; if (!x) return; const text = (document.getElementById('dc_msg') || {}).value || '';
  try { await navigator.share({ files: [x.file], text }); dcSent(x); closeModal(); }
  catch (e) { if (e && e.name === 'AbortError') return; dcWaFallback(); }
}
function dcWaFallback() {
  const x = window._dcSend; if (!x) return; const text = (document.getElementById('dc_msg') || {}).value || '';
  dcDownload(x.blob, x.fname);
  try { navigator.clipboard && navigator.clipboard.writeText(text); } catch (e) {}
  window.open('https://wa.me/' + (x.phone || '') + '?text=' + encodeURIComponent(text), '_blank');
  dcSent(x); closeModal();
}
function dcSent(x) {
  const d = dcFind(x.type, x.id); if (!d) return;
  if (x.type === 'sale' && d.status === 'draft') d.status = 'sent';
  (d.sentLog = d.sentLog || []).push({ at: new Date().toISOString(), via: 'whatsapp' }); save();
  if (CUR === 'invoicing' || CUR === 'sales') openDoc(x.type, x.id);
}

/* ═════════ الإيميل: PDF مرفق عبر doc-mail ═════════ */
function sendEmail(type, id) {
  const d = dcFind(type, id); if (!d) return; const ct = dcContact(d);
  const to = (d.billTo && d.billTo.email) || ct.email || '';
  const subj = `${dcKind(type, d)} ${type === 'invoice' && taxDraft(d) ? '' : docNo(type, d)} — ${S.settings.brand || ''}`;
  openModal('إرسال بالإيميل', `
    <div class="field"><label>إلى</label><input id="dm_to" type="email" dir="ltr" value="${esc(to)}" placeholder="name@example.com"></div>
    <div class="field"><label>العنوان</label><input id="dm_subj" value="${esc(subj)}"></div>
    <div class="field"><label>الرسالة</label><textarea id="dm_msg" rows="7">${esc(docMessage(type, id))}</textarea></div>
    <p class="r-hint">يُرسَل من بريد المؤسّسة والملفّ PDF مرفقاً، والردّ يصلك على بريدك.</p>`, async () => {
      const g = i => document.getElementById(i).value.trim();
      const em = g('dm_to'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { alert('أدخل بريداً صحيحاً'); return; }
      if (typeof WS_DEMO !== 'undefined' && WS_DEMO) { alert('وضع العرض — لا إرسال حقيقيّ.'); return; }
      dcBusy(true, 'تجهيز الملفّ والإرسال…');
      try {
        const blob = await docPDF(type, id);
        const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
        const { data, error } = await sb.functions.invoke('doc-mail', { body: { to: em, subject: g('dm_subj'), html: dcMailHTML(type, id, document.getElementById('dm_msg').value), pdfBase64: b64, filename: docFileName(type, id) } });
        if (error || (data && data.error)) throw new Error((data && data.error) || error.message);
        if (ct.id && !ct.email) ct.email = em;
        if (type === 'sale' && d.status === 'draft') d.status = 'sent';
        (d.sentLog = d.sentLog || []).push({ at: new Date().toISOString(), via: 'email', to: em }); save();
        dcBusy(false); closeModal(); dcToast('أُرسل إلى ' + em); openDoc(type, id);
      } catch (e) {
        dcBusy(false);
        if (confirm('تعذّر الإرسال المباشر (' + e.message + ').\nأفتح برنامج البريد مع تنزيل الملفّ لترفقه بنفسك؟')) {
          try { dcDownload(await docPDF(type, id), docFileName(type, id) + '.pdf'); } catch (e2) {}
          location.href = 'mailto:' + em + '?subject=' + encodeURIComponent(g('dm_subj')) + '&body=' + encodeURIComponent(document.getElementById('dm_msg').value);
        }
      }
    });
  const sv = document.getElementById('mSave'); if (sv) sv.innerHTML = 'إرسال';
}

/* ═════════ «فاتورة باسم جهة» ═════════ */
function billToModal(type, id) {
  const d = dcFind(type, id); if (!d) return;
  if (d.issued) { alert('فاتورة ضريبيّة صادرة — لا يتغيّر اسم المشتري فيها. أصدر إشعاراً دائناً ثمّ فاتورة جديدة باسم الجهة.'); return; }
  const b = d.billTo || {};
  openModal('الفاتورة باسم جهة', `
    <div class="badge-note" style="margin-bottom:12px"><i data-lucide="building-2"></i><div>للعميل اللي يبغى الفاتورة باسم جمعيّة أو شركة أو جهة تدفع عنه. يظهر اسم الجهة «فاتورة إلى» واسم العميل «عناية».</div></div>
    <div class="field"><label>اسم الجهة</label><input id="bt_name" value="${esc(b.name || '')}" placeholder="مثال: جمعية الدعوة والإرشاد منارات العطاء"></div>
    <div class="row2"><div class="field"><label>الرقم الضريبيّ (اختياريّ)</label><input id="bt_vat" dir="ltr" inputmode="numeric" value="${esc(b.vat || '')}" placeholder="3xxxxxxxxxxxxx3"></div>
    <div class="field"><label>السجلّ / رقم الترخيص (اختياريّ)</label><input id="bt_cr" dir="ltr" value="${esc(b.cr || '')}"></div></div>
    <div class="field"><label>العنوان / المدينة (اختياريّ)</label><input id="bt_addr" value="${esc(b.address || '')}" placeholder="الرياض"></div>
    <div class="row2"><div class="field"><label>عناية (الشخص)</label><input id="bt_attn" value="${esc(b.attn || resolveClientName(d))}"></div>
    <div class="field"><label>بريد الجهة (اختياريّ)</label><input id="bt_email" type="email" dir="ltr" value="${esc(b.email || '')}"></div></div>`,
    () => {
      const g = i => document.getElementById(i).value.trim();
      const vat = g('bt_vat'); if (vat && !/^3\d{13}3$/.test(vat)) { alert('الرقم الضريبيّ ١٥ رقماً يبدأ وينتهي بـ3 (أو اتركه فارغاً)'); return; }
      const nb = { name: g('bt_name'), vat, cr: g('bt_cr'), address: g('bt_addr'), attn: g('bt_attn'), email: g('bt_email') };
      if (nb.name) d.billTo = nb; else delete d.billTo;
      save(); closeModal(); openDoc(type, id); dcToast(nb.name ? 'صارت الفاتورة باسم ' + nb.name : 'رجعت باسم العميل');
    }, d.billTo ? () => { delete d.billTo; save(); closeModal(); openDoc(type, id); } : null);
  const del = document.getElementById('mDel'); if (del) del.textContent = 'إرجاعها باسم العميل';
}

/* ═════════ صفحة المستند ═════════ */
function dcMenu(items) {
  return `<details class="doc-more"><summary class="btn btn-ghost"><i data-lucide="ellipsis"></i> المزيد</summary><div class="doc-more-menu" onclick="this.parentElement.open=false">${items.join('')}</div></details>`;
}
/* رابط خاصّ يفتح به العميل العرض وينزّله PDF — الصفحة /quote/ والدالّة quote_link */
async function copyQuoteLink(id) {
  await saveCloud();
  const { data, error } = await sb.rpc('quote_link', { p_id: id });
  if (error || !data) { alert('تعذّر إنشاء الرابط: ' + ((error && error.message) || '')); return; }
  const u = 'https://ibrahimsaud.com/quote/?t=' + data;
  try { await navigator.clipboard.writeText(u); dcToast('نُسخ رابط العرض'); } catch (e) { prompt('انسخ الرابط:', u); }
}
function openDoc(type, id) {
  const isInv = type === 'invoice'; const k = isInv ? 'invoices' : 'sales'; const d = S[k].find(x => x.id === id); if (!d) { renderDocs(type); return; }
  const s = S.settings; const ct = S.contacts.find(c => c.id === d.contactId) || {};
  const gross = docGross(d); const lineSub = docLineSubtotal(d); const sub = lineSub; const discTotal = gross - lineSub; const ovr = docOverallDisc(d); const tax = invVat(d); const total = invTotal(d);
  const paid = invPaid(d); const due = invDue(d);
  const stages = docStages(type); const curIdx = stages.findIndex(x => x.k === d.status); const cancelled = d.status === 'cancel';
  const bar = cancelled ? `<div class="statusbar"><div class="st active" style="background:var(--bad);color:#fff">ملغى</div></div>` :
    `<div class="statusbar">${stages.map((st, i) => `<div class="st ${i === curIdx ? 'active' : (i < curIdx ? 'done' : '')}">${st.l}</div>`).join('')}</div>`;
  const draft = isInv && taxDraft(d);
  // الأساسيّ (كبير): واتساب + PDF
  const send = `<div class="doc-send">
      <button class="btn btn-wa" onclick="sendWhatsApp('${type}','${id}')"><i data-lucide="message-circle"></i> إرسال ${isInv ? 'الفاتورة' : 'العرض'} واتساب</button>
      <button class="btn btn-gold" onclick="docSavePDF('${type}','${id}')"><i data-lucide="file-down"></i> تنزيل PDF</button></div>`;
  const acts = [], more = [];
  if (!isInv) {
    if (!cancelled) {
      if (d.status === 'draft' || d.status === 'sent') acts.push(`<button class="btn btn-ghost" onclick="setDocStatus('sale','${id}','sale')"><i data-lucide="check-check"></i> العميل وافق</button>`);
      if (d.status === 'sale' && !d.invoiceId) acts.push(`<button class="btn btn-gold" onclick="toInvoice('${id}')"><i data-lucide="receipt-text"></i> حوّله فاتورة</button>`);
    }
    if (d.invoiceId && S.invoices.some(x => x.id === d.invoiceId)) acts.push(`<button class="btn btn-ghost" onclick="openDoc('invoice','${d.invoiceId}')"><i data-lucide="receipt-text"></i> فتح الفاتورة</button>`);
  } else {
    if (draft) acts.push(`<button class="btn btn-gold" onclick="issueInvoice('${id}')"><i data-lucide="stamp"></i> إصدار الفاتورة</button>`);
    if (due > 0) acts.push(`<button class="btn btn-ghost" onclick="paymentModal('${id}')"><i data-lucide="wallet"></i> تسجيل دفعة</button>`);
    if (!d.issued) acts.push(`<button class="btn btn-ghost" onclick="billToModal('invoice','${id}')"><i data-lucide="building-2"></i> ${d.billTo ? 'تغيير الجهة' : 'باسم جهة'}</button>`);
  }
  more.push(`<button onclick="sendEmail('${type}','${id}')"><i data-lucide="mail"></i> إرسال بالإيميل (PDF مرفق)</button>`);
  if (!isInv && !cancelled) more.push(`<button onclick="copyQuoteLink('${id}')"><i data-lucide="link"></i> رابط العميل</button>`);
  more.push(`<button onclick="printDoc('${type}','${id}')"><i data-lucide="printer"></i> طباعة</button>`);
  if (!(isInv && d.issued)) more.push(`<button onclick="docModal('${type}','${id}',null,()=>openDoc('${type}','${id}'))"><i data-lucide="pencil"></i> تعديل</button>`);
  more.push(`<button onclick="copyDocText('${type}','${id}')"><i data-lucide="copy"></i> نسخ النصّ</button>`);
  if (isInv && !draft) more.push(`<button onclick="creditFromInvoice('${id}')"><i data-lucide="rotate-ccw"></i> إشعار دائن</button>`);
  if (!isInv && d.status === 'draft') more.push(`<button onclick="setDocStatus('sale','${id}','sent')"><i data-lucide="send"></i> عُلِّم كمُرسل</button>`);
  if (!isInv && !cancelled) more.push(`<button class="del" onclick="setDocStatus('${type}','${id}','cancel')"><i data-lucide="x-circle"></i> إلغاء العرض</button>`);
  if (!isInv && cancelled) more.push(`<button onclick="setDocStatus('${type}','${id}','draft')"><i data-lucide="undo-2"></i> إرجاع لعرض سعر</button>`);
  if (!(isInv && d.issued)) more.push(`<button class="del" onclick="delDoc('${type}','${id}')"><i data-lucide="trash-2"></i> حذف</button>`);
  const kindCls = isInv ? 'inv' : 'quote';
  const sent = (d.sentLog || []).slice(-1)[0];
  const bt = d.billTo && d.billTo.name ? d.billTo : null;
  document.getElementById('main').innerHTML = `
    <div class="page-head"><h1><button class="link-btn" onclick="renderDocs('${type}')">← ${isInv ? 'الفواتير' : 'عروض الأسعار'}</button></h1></div>
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:-4px 0 12px"><span class="doc-kind ${kindCls}"><i data-lucide="${isInv ? 'receipt-text' : 'file-text'}" style="width:15px;height:15px"></i> ${esc(dcKind(type, d))}${isInv && due <= 0.004 && total > 0 && !draft ? ' · مدفوعة' : ''}</span>
      <b style="font-size:18px">${draft ? 'مسودّة' : esc(docNo(type, d))}</b>${sent ? `<span style="font-size:12px;color:var(--muted)">أُرسلت ${esc(sent.via === 'email' ? 'بالإيميل' : 'واتساب')} ${esc(String(sent.at).slice(0, 10))}</span>` : ''}</div>
    ${bar}
    ${draft ? `<div class="badge-note" style="margin-bottom:16px"><i data-lucide="file-pen"></i><div>مسودّة — عدّلها كما تشاء، ثم اضغط <b>«إصدار الفاتورة»</b>. بعد الإصدار تأخذ رقمها وتُقفل.</div></div>` : ''}
    ${isInv && d.issued ? `<div class="badge-note" style="margin-bottom:16px"><i data-lucide="lock"></i><div>فاتورة صادرة ${esc(riyadhStamp(d.issued.at).date)} — مقفلة. للتصحيح: «إشعار دائن».</div></div>` : ''}
    ${send}
    <div class="doc-acts">${acts.join('')}${dcMenu(more)}</div>
    <div class="card">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:14px;margin-bottom:14px">
        <div><div style="color:var(--muted);font-size:13px">${isInv ? 'فاتورة إلى' : 'عرض سعر إلى'}</div>
          <div style="font-weight:800;font-size:17px">${bt ? esc(bt.name) : (d.contactId ? `<button class="link-btn" style="font-size:17px;padding:0" onclick="openClient('${d.contactId}')">${esc(resolveClientName(d))}</button>` : esc(resolveClientName(d)))}</div>
          ${bt ? `<div style="color:var(--muted);font-size:13px">عناية: ${esc(bt.attn || resolveClientName(d))}${bt.vat ? ' · الرقم الضريبي ' + esc(bt.vat) : ''}${bt.cr ? ' · السجل ' + esc(bt.cr) : ''}</div>` : (ct.vat ? `<div style="color:var(--muted);font-size:13px">الرقم الضريبي: ${esc(ct.vat)}</div>` : '')}</div>
        <div style="text-align:left;font-size:13px;color:var(--muted)">
          <div>التاريخ: ${d.date || '—'}</div>
          ${!isInv && d.expiry ? `<div>صالح حتى: ${esc(d.expiry)}</div>` : ''}</div>
      </div>
      <table><thead><tr><th>الوصف</th><th>كمية</th><th>السعر</th><th>خصم</th><th>المجموع</th></tr></thead><tbody>
      ${(d.items || []).map(it => `<tr><td><b>${esc(it.desc)}</b>${it.details ? `<div style="font-size:12px;color:var(--muted)">${esc(it.details)}</div>` : ''}</td><td>${it.qty}</td><td>${money(it.price)}</td><td>${it.discount ? it.discount + '%' : '—'}</td><td>${money(lineTotal(it))}</td></tr>`).join('')}
      </tbody></table>
      <div class="totals" style="margin-top:14px">
        <div class="line"><span>المجموع الفرعي</span><span>${money(sub)}</span></div>
        ${discTotal > 0.001 ? `<div class="line" style="color:var(--good)"><span>خصم البنود</span><span>- ${money(discTotal)}</span></div>` : ''}
        ${ovr > 0.001 ? `<div class="line" style="color:var(--good)"><span>خصم إجمالي</span><span>- ${money(ovr)}</span></div>` : ''}
        ${d.vat ? `<div class="line"><span>ضريبة القيمة المضافة ١٥٪</span><span>${money(tax)}</span></div>` : ''}
        <div class="line grand"><span>${d.vat ? 'الإجمالي شامل الضريبة' : 'الإجمالي'}</span><span>${money(total)}</span></div>
        ${isInv && invCredits(d) > 0 ? `<div class="line"><span>إشعارات دائنة</span><span style="color:var(--good)">- ${money(invCredits(d))}</span></div>` : ''}
        ${isInv && paid > 0 ? `<div class="line"><span>المدفوع</span><span style="color:var(--good)">${money(paid)}</span></div>` : ''}
        ${isInv && due > 0 ? `<div class="line"><span>المتبقي</span><span style="color:var(--warn);font-weight:800">${money(due)}</span></div>` : ''}
      </div>
      ${d.notes ? `<div style="margin-top:14px;color:var(--muted);white-space:pre-wrap">${esc(isInv ? d.notes : resolveQuoteNotes(d, d.notes))}</div>` : ''}
    </div>
    ${isInv && d.payments && d.payments.length ? `<div class="card" style="margin-top:16px"><h3><i data-lucide="wallet"></i> الدفعات</h3>
      ${d.payments.map((p, i) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:.5px solid var(--line)"><span>${esc(p.date)} · ${esc(p.method || '')}</span><span>${money(p.amount)} <button class="link-btn del" onclick="rmPayment('${id}',${i})" aria-label="حذف الدفعة">×</button></span></div>`).join('')}</div>` : ''}
    ${isInv ? (() => { const cns = (S.credits || []).filter(c => c.invoiceId === id); return cns.length ? `<div class="card" style="margin-top:16px"><h3><i data-lucide="rotate-ccw"></i> إشعارات دائنة مرتبطة</h3>${cns.map(c => `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:.5px solid var(--line)"><button class="link-btn" onclick="openCredit('${c.id}')">CN-${String(c.number).padStart(5, '0')}</button><span>${money(invTotal(c))}</span></div>`).join('')}</div>` : ''; })() : ''}`;
  refreshIcons();
}
