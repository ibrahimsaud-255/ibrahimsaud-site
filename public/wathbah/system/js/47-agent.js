/* 47-agent.js — لوحة التحكم ← المساعد: مسودات مساعد كلود ومراجعتها، ومفتاح ربطه بالنظام.
   المساعد يكتب مسودات فقط (server/agent.mjs)، والاعتماد يتم من هنا بحساب المدير. */
const AG = { drafts: [], info: null, key: '', url: '' }, AG_KIND = { week: 'تقرير أسبوعي', plan: 'تقدم الخطة', donor: 'للداعمين', minutes: 'محضر اجتماع', other: 'مستند' };
CTL_TABS.splice(3, 0, { id: 'agent', name: 'المساعد', icon: 'bot' });
const agSt = d => ({ draft: 'تنتظر المراجعة', done: 'معتمدة', dropped: 'مستبعدة' })[d.status] || '';
async function agCtl() {
  const [d, i] = await Promise.all([RDB.list('agent_drafts').catch(() => []), RUSO_DEMO ? { data: { info: null, url: 'https://wathbah.org.sa/mcp' } } : sb.rpc('agent_info', {}).catch(() => ({}))]);
  AG.drafts = d.sort((a, b) => (a.status === 'draft' ? 0 : 1) - (b.status === 'draft' ? 0 : 1) || String(b.created_at).localeCompare(String(a.created_at))); if (i.data) { AG.info = i.data.info; AG.url = i.data.url; }
  if (AG.open) { const id = AG.open; AG.open = ''; setTimeout(() => agOpen(id), 60); }
  const f = v => new Date(v).toLocaleString('ar-u-ca-gregory-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }), I = AG.info;
  return `<div class="card r-card"><h3>المسودات</h3><p class="r-sub">يكتبها المساعد وتراجعها أنت. مسودات الخطابات تجدها في تطبيق الخطابات.</p>${AG.drafts.slice(0, 60).map(x => `<button class="r-row ac-alert" onclick="agOpen('${x.id}')"><i data-lucide="${x.kind === 'minutes' ? 'landmark' : 'file-text'}"></i><span class="ft-t"><b>${esc(x.title)}</b><small>${AG_KIND[x.kind] || ''}، ${f(x.created_at)}</small></span><span class="r-badge" style="--c:${x.status === 'draft' ? '#C97A08' : x.status === 'done' ? '#2E9E5B' : '#7B8494'}">${agSt(x)}</span></button>`).join('') || rEmpty('bot', 'لا مسودات بعد.')}</div>
  <div class="card r-card"><h3>ربط كلود بالنظام</h3><p class="r-sub">المساعد يقرأ ويكتب مسودات فقط. لا يوقّع ولا يعتمد ولا يرسل ولا يحذف، ولا تصله أرقام الهويات والجوالات.</p>
  ${I ? `<div class="r-row"><span class="ft-t"><b>مربوط</b><small>أصدر المفتاح ${esc(I.name)} في ${f(I.at)}. ${I.last ? 'آخر استخدام ' + f(I.last) : 'لم يُستخدم بعد'}.</small></span><button class="btn btn-ghost btn-sm" onclick="agOff()">إيقاف</button></div>` : '<p class="r-sub">غير مربوط الآن.</p>'}
  <ol class="ag-steps"><li>اضغط «إصدار مفتاح» وانسخ العنوان والمفتاح.</li><li>في كلود افتح Customize ثم Connectors، واختر Add custom connector، والصق العنوان.</li><li>في Sign-in method اختر API key، والصق المفتاح، واجعل الإرسال عبر Authorization من نوع Bearer.</li></ol>
  <div class="bod-acts"><button class="btn btn-gold" onclick="agKey()">${I ? 'إصدار مفتاح جديد' : 'إصدار مفتاح'}</button></div></div>`;
}
function agFrom(id) { AG.open = id; CTL.tab = 'agent'; go('control'); }
async function agKey() {
  if (RUSO_DEMO) { rToast('متاح في النظام الفعلي'); return; } if (AG.info && !await apConfirm('إصدار مفتاح جديد؟ المفتاح الحالي يتوقف فوراً.')) return;
  const { data, error } = await sb.rpc('agent_key', {}); if (error) { rToast(error.message, 1); return; }
  openModal('مفتاح المساعد', `<p class="r-sub">يظهر المفتاح مرة واحدة. الصقه في كلود ولا ترسله لأحد.</p><div class="field"><label for="agUrl">العنوان</label><input readonly dir="ltr" id="agUrl" value="${esc(data.url)}" onclick="this.select()"></div><div class="field"><label for="agK">المفتاح</label><input readonly dir="ltr" id="agK" value="${esc(data.key)}" onclick="this.select()"></div>`, async () => { try { await navigator.clipboard.writeText(data.key); rToast('نُسخ المفتاح'); } catch (e) { document.getElementById('agK').select(); rToast('انسخ المفتاح من الخانة'); } });
  const b = document.getElementById('mSave'); if (b) b.textContent = 'نسخ المفتاح'; renderControl();
}
async function agOff() { if (!await apConfirm('إيقاف المساعد؟ يتوقف اتصاله بالنظام فوراً، والمسودات تبقى.')) return; const { error } = await sb.rpc('agent_off', {}); if (error) rToast(error.message, 1); else { rToast('أُوقف المساعد'); renderControl(); } }
/* نص المسودة: عناوين ونقاط وعريض فقط، وكل النص مُهرَّب */
function agHTML(t) {
  let ul = 0; const out = []; for (const raw of String(t || '').split('\n')) { const l = esc(raw.trim()).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), li = /^[-•]\s+/.test(l); if (ul && !li) { out.push('</ul>'); ul = 0; } if (!l) continue; if (li) { if (!ul) { out.push('<ul>'); ul = 1; } out.push('<li>' + l.replace(/^[-•]\s+/, '') + '</li>'); } else if (/^#{1,4}\s/.test(l)) out.push('<h3>' + l.replace(/^#+\s*/, '') + '</h3>'); else out.push('<p>' + l + '</p>'); } if (ul) out.push('</ul>'); return out.join('');
}
function agOpen(id) {
  const d = AG.drafts.find(x => x.id === id); if (!d) { rToast('المسودة غير موجودة', 1); return; } const on = d.status === 'draft', min = d.kind === 'minutes', T = d.tasks || [], D = d.decisions || [];
  const people = s => `<select id="ag_a${s.i}"><option value="">بلا مسؤول</option>${ORG.members.filter(m => m.active !== false && m.dept !== 'board').map(m => `<option value="${m.id}"${m.id === s.assignee ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select>`;
  openModal(d.title, `<div class="ag-doc">${agHTML(d.body)}</div>
  ${D.length ? `<h4>القرارات</h4>${D.map((x, i) => `<label class="ag-pick"><input type="checkbox" id="ag_d${i}" ${on ? 'checked' : 'disabled'}><span>${esc(x)}</span></label>`).join('')}` : ''}
  ${T.length ? `<h4>المهام المقترحة</h4>${T.map((x, i) => `<div class="ag-task"><label class="ag-pick"><input type="checkbox" id="ag_t${i}" ${on ? 'checked' : 'disabled'}><span>${esc(x.title)}${x.due ? `<small>${fmtD(x.due)}</small>` : ''}</span></label>${on ? people({ ...x, i }) : ''}</div>`).join('')}` : ''}
  ${on ? `<details class="bod-more"><summary>تعديل النص</summary><textarea id="agBody" rows="12" aria-label="نص المسودة">${esc(d.body)}</textarea><button class="btn btn-ghost" onclick="agEdit('${d.id}')">حفظ التعديل</button></details>` : ''}
  <div class="bod-acts"><button class="btn btn-ghost" onclick="agPrint('${d.id}')"><i data-lucide="printer"></i> طباعة أو PDF</button>${on ? `<button class="btn btn-ghost" onclick="agDrop('${d.id}')">استبعاد</button>` : ''}</div>`, on ? () => agDone(d.id) : null);
  const b = document.getElementById('mSave'); if (b) { if (on) b.textContent = min ? 'اعتماد وإضافة للاجتماع' : 'اعتماد'; else b.remove(); } refreshIcons();
}
async function agEdit(id) { const d = AG.drafts.find(x => x.id === id), body = fval('agBody'); if (!body) { rToast('النص فارغ', 1); return; } try { await RDB.update('agent_drafts', id, { body }); d.body = body; rToast('حُفظ التعديل'); agOpen(id); } catch (e) { rToast(e.message, 1); } }
async function agDone(id) {
  const d = AG.drafts.find(x => x.id === id), on = k => (document.getElementById(k) || {}).checked, T = (d.tasks || []).map((t, i) => ({ ...t, ok: on('ag_t' + i), who: fval('ag_a' + i) })).filter(t => t.ok), D = (d.decisions || []).filter((x, i) => on('ag_d' + i)); let body = fval('agBody') || d.body;
  const b = document.getElementById('mSave'); if (b) b.disabled = true;
  try {
    if (d.kind === 'minutes') {
      const m = (await RDB.list('meetings')).find(x => x.id === d.meeting_id); if (!m) throw new Error('الاجتماع غير موجود'); if (m.minutes_signed) throw new Error('محضر هذا الاجتماع موقّع ولا يتعدّل');
      if (m.minutes && m.minutes !== body && !await apConfirm('للاجتماع نص محضر محفوظ. استبداله بهذه المسودة؟')) { if (b) b.disabled = false; return; }
      await RDB.update('meetings', m.id, { minutes: body.replace(/\*\*/g, '').replace(/^#+\s*/gm, '') }); const n = (await RDB.list('decisions')).filter(x => x.meeting_id === m.id); for (const [i, t] of D.entries()) if (!n.some(x => x.text === t)) await RDB.insert('decisions', { meeting_id: m.id, number: String(n.length + i + 1), text: t, status: 'open' });
    }
    for (const t of T) { const w = ORG.members.find(m => m.id === t.who); await RDB.insert('org_tasks', { title: t.title, description: 'من: ' + d.title, dept: (w || ME).dept, assignee: t.who || null, created_by: ME.id, status: 'todo', priority: 'normal', due_date: t.due || null, links: [], labels: [], checklists: [], members: [], cover: '', archived: false, log: [] }); }
    await RDB.update('agent_drafts', id, { body, status: 'done', reviewed_by: ME.id, reviewed_at: new Date().toISOString() }); closeModal(); rToast(d.kind === 'minutes' ? 'أُضيف المحضر للاجتماع' + (T.length ? '، وأُنشئت ' + T.length + ' مهام' : '') : 'اعتُمدت'); renderControl();
  } catch (e) { rToast(e.message, 1); if (b) b.disabled = false; }
}
async function agDrop(id) { if (!await apConfirm('استبعاد هذه المسودة؟')) return; try { await RDB.update('agent_drafts', id, { status: 'dropped', reviewed_by: ME.id }); closeModal(); renderControl(); } catch (e) { rToast(e.message, 1); } }
function agPrint(id) { const d = AG.drafts.find(x => x.id === id); acPrintDoc(d.title, `${d.status === 'draft' ? '<p class="r-sub">مسودة لم تُعتمد</p>' : ''}${agHTML(d.body)}${(d.decisions || []).length ? '<h3>القرارات</h3><ol>' + d.decisions.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>' : ''}`, ''); }
if (typeof agSeedBase === 'undefined' && typeof demoSeed === 'function') { window.agSeedBase = demoSeed; demoSeed = () => { const s = agSeedBase(), m = (s.meetings || []).find(x => !x.minutes_signed && x.status !== 'planned'); s.agent_drafts = [{ id: 'ag1', kind: 'week', title: 'أعمال الأسبوع (مثال)', status: 'draft', created_at: new Date().toISOString(), decisions: [], tasks: [], body: '## ما أُنجز\n- اكتمل ملف التعريف للداعمين\n- أُرسل خطاب شكر لمدرسة (مثال)\n## ما تأخر\n- مراجعة دليل التشغيل، تأخرت أربعة أيام\n## يحتاج قرارك\n- خطاب طلب الشراكة ينتظر توقيعك' }]; return s; }; }
