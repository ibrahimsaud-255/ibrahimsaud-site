/* 41-features.js — خصائص النظام: كل الخصائص موجودة، والمدير يُظهر أو يخفي من «لوحة التحكم».
   الإخفاء لا يحذف بيانات. الافتراضي (on) يحدده المدير. */
const FEAT = { over: {}, q: '' };
/* [المعرّف، الاسم، الوصف، ظاهر؟، استخدامها السابق]. المعرّف «تطبيق» أو «تطبيق:تبويب» */
const FEAT_GROUPS = [
  ['العمل اليومي', [
    ['tasks', 'المهام', 'لوحة المهام والتكليف والمتابعة', 1, ''], ['calendar', 'التقويم', 'مواعيد الجمعية ومواعيدك', 1, ''], ['mail', 'الخطابات', 'الصادر والوارد والتوقيع', 1, ''],
    ['mail:mail_templates', 'قوالب الخطابات', 'نصوص جاهزة تبدأ منها الخطاب', 1, ''], ['mail:referrals', 'الإحالات', 'تحويل المعاملة بين الإدارات', 0, ''],
    ['inbox', 'الوارد من الموقع', 'طلبات التسجيل والتطوع والتواصل', 1, ''], ['library', 'مكتبة الملفات', 'روابط الملفات حسب الإدارة', 0, ''], ['boards', 'الخرائط الذهنية', 'لوحات رسم وأفكار', 0, '']]],
  ['الخطة والمشاريع', [
    ['plan', 'الخطة التشغيلية', 'الأهداف والمبادرات والأنشطة', 1, ''], ['plan:kpis', 'مؤشرات الأداء', 'مؤشرات مختصرة بقراءاتها', 1, ''], ['plan:projects', 'المشاريع', 'المدة والميزانية والإنجاز', 1, ''],
    ['plan:plan_periods', 'الخطط التكتيكية', 'خطط الوحدات بين الهدف والنشاط', 0, ''], ['plan:okr_objectives', 'الأهداف والنتائج (OKR)', 'أهداف ربع سنوية ونتائجها', 0, ''], ['plan:timelogs', 'تتبع الوقت', 'ساعات العمل على المشاريع', 0, '']]],
  ['الداعمون والموارد', [
    ['donors', 'الداعمون', 'سجل الجهات المانحة ومتابعتها', 1, ''], ['donors:grants', 'طلبات المنح', 'من التجهيز حتى التقرير الختامي', 1, ''], ['donors:partnerships', 'الشراكات', 'المذكرات وتواريخ انتهائها', 1, ''],
    ['donors:donations', 'التبرعات', 'تسجيل التبرعات وإيصالاتها', 0, ''], ['donors:don_campaigns', 'حملات التبرع', 'هدف الحملة وما تحقق', 0, ''], ['donors:leads', 'العملاء المحتملون', 'فرص خارج قائمة المانحين', 0, '']]],
  ['المجلس والحوكمة', [
    ['governance', 'المجلس والجمعية العمومية', 'الأعضاء والاجتماعات والمحاضر', 1, ''], ['governance:decisions', 'القرارات', 'متابعة تنفيذ قرارات المجلس', 1, ''], ['governance:member_subs', 'اشتراكات الأعضاء', 'الرسوم السنوية وسدادها', 0, ''],
    ['governance:disclosures', 'تعارض المصالح', 'الإقرارات السنوية', 1, ''], ['governance:compliance', 'تقويم الالتزامات', 'مواعيد الرفع للجهات الرسمية', 0, ''], ['governance:member_categories', 'فئات العضوية', 'الفئات وحقوقها', 0, ''], ['governance:board_terms', 'دورات المجلس', 'المدد وخطاب التشكيل', 0, ''],
    ['comply', 'الامتثال والإفصاح', 'جاهزية معيار الشفافية', 0, '']]],
  ['الموقع', [['site', 'إدارة الموقع', 'الأخبار والبرامج والوثائق والأرقام', 1, ''], ['sitetools', 'أدوات الموقع', 'صفحات إضافية ونماذج واستبيانات ونافذة إعلان', 0, '']]],
  ['الموظفون', [
    ['team', 'الفريق والصلاحيات', 'الحسابات وما يراه كل موظف', 1, ''], ['attendance', 'الحضور والانصراف', 'سجل الدوام والورديات والعطل', 0, ''], ['myhr', 'طلباتي الإدارية', 'إجازة واستئذان وخطاب تعريف', 0, ''], ['hr', 'الموارد البشرية', 'الملفات والوثائق والتقييم والمخالصة', 0, ''],
    ['hrplus', 'التوظيف والتطوير', 'وظائف وتدريب وأهداف ومزايا وجزاءات ومكافآت', 0, '']]],
  ['المال', [
    ['finance', 'المالية', 'السندات والموازنة وقائمة الأنشطة', 0, ''], ['ledger', 'المحاسبة', 'القيود ودليل الحسابات والقوائم', 0, ''], ['requests', 'طلبات الصرف', 'يرفعها الموظف وتعتمدها الإدارة', 0, ''], ['procurement', 'المشتريات', 'طلب الشراء وعروض الموردين', 0, ''],
    ['treasury', 'الخزينة', 'مراكز التكلفة والشيكات والمتكررات والضريبة', 0, ''], ['assets', 'الأصول', 'العقود والصيانة والتأمين والجرد', 0, '']]],
  ['المستفيدون والتطوع', [['beneficiaries', 'المستفيدون', 'التسجيل والحضور والشهادات', 0, ''], ['volunteers', 'التطوع', 'المتطوعون وساعاتهم', 0, ''], ['aid', 'المساعدات', 'طلبات الدعم وصرفها', 0, '']]],
  ['إضافات', [['marketing', 'التسويق', 'الحملات والمنشورات والحسابات والمنافسات', 0, ''], ['branches', 'الفروع', 'بيانات فروع الجمعية', 0, ''], ['archive', 'أرشيف النظام السابق', 'السجلات القديمة كما كانت، للرجوع', 0, '']]],
];
const FEAT_DEF = Object.fromEntries(FEAT_GROUPS.flatMap(g => g[1]).map(f => [f[0], !!f[3]]));
/* خاصية فرعية لا تظهر إلا إذا كان تطبيقها ظاهراً */
function featOn(id) { const o = FEAT.over[id], on = o === undefined ? (FEAT_DEF[id] === undefined ? true : FEAT_DEF[id]) : !!o; return on && (!id.includes(':') || featOn(id.split(':')[0])); }
async function featLoad() { const r = (await RDB.list('site_settings', { eq: { key: 'features' } }).catch(() => []))[0]; FEAT.over = (r && r.value) || {}; featApply(); }
function featApply() { Object.entries(ERP_MODS).forEach(([k, M]) => { M.all = M.all || M.tabs.slice(); M.tabs = M.all.filter(t => featOn(k + ':' + t)); }); }
async function featSet(id, on, el) {
  const prev = FEAT.over; FEAT.over = Object.assign({}, prev, { [id]: !!on });
  try { await RDB.upsertSetting('features', FEAT.over); featApply(); renderNav(); rTabbar(); document.querySelectorAll('.ft-sub[data-p="' + id + '"]').forEach(x => x.classList.toggle('off', !on)); rToast(on ? 'ظهرت في النظام' : 'أُخفيت، وبياناتها محفوظة'); featCount(); }
  catch (e) { FEAT.over = prev; if (el) el.checked = !on; rToast(e.message, 1); }
}
async function featReset() {
  if (!await apConfirm('إرجاع الخصائص إلى الاختيار الأول؟ البيانات تبقى كما هي.')) return;
  try { await RDB.upsertSetting('features', {}); FEAT.over = {}; featApply(); renderNav(); rTabbar(); ctlPaint(); rToast('رجعت الخصائص للاختيار الأول'); } catch (e) { rToast(e.message, 1); }
}
function featCount() { const all = FEAT_GROUPS.flatMap(g => g[1]).map(f => f[0]), n = all.filter(featOn).length, e = document.getElementById('ftCount'); if (e) e.textContent = `${n} ظاهرة · ${all.length - n} مخفية`; }
const FT_G_IC = { 'العمل اليومي': 'sun', 'الخطة والمشاريع': 'map', 'الداعمون والموارد': 'hand-coins', 'المجلس والحوكمة': 'landmark', 'الموقع': 'globe', 'الموظفون': 'users', 'المال': 'wallet', 'المستفيدون والتطوع': 'heart-handshake', 'إضافات': 'layout-grid' };
/* التطبيق بأيقونته نفسها في المكتب، والخاصية الفرعية بأيقونة صغيرة هادئة */
function featIcon(id) {
  if (id.includes(':')) return `<span class="ft-ic s"><i data-lucide="${(ERP_T[id.split(':')[1]] || {}).icon || 'circle'}"></i></span>`;
  const a = RUSO_APPS.find(x => x.id === id) || (ERP_MODS[id] ? { id, icon: ERP_MODS[id].icon, c: ERP_MODS[id].c } : { id, icon: id === 'sitetools' ? 'wrench' : 'square', c: '#8E8E93,#636366' }); return `<span class="ft-ic">${appIcon(a)}</span>`;
}
function featHTML() {
  const row = ([id, name, desc, , was]) => { const sub = id.includes(':'), p = id.split(':')[0]; return `<label class="ft-row${sub ? ' ft-sub' : ''}${sub && !featOn(p) ? ' off' : ''}"${sub ? ` data-p="${p}"` : ''} data-s="${esc(name + ' ' + desc)}">${featIcon(id)}<span class="ft-t"><b>${name}</b><small>${desc}${was ? ` · <i>${was}</i>` : ''}</small></span><input type="checkbox" role="switch" class="ft-sw" ${(FEAT.over[id] === undefined ? FEAT_DEF[id] : FEAT.over[id]) ? 'checked' : ''} onchange="featSet('${id}',this.checked,this)" aria-label="إظهار ${name}"></label>`; };
  return `<div class="ft-top"><input type="search" placeholder="ابحث عن خاصية" aria-label="ابحث عن خاصية" oninput="featFind(this.value)"><span class="r-sub" id="ftCount"></span><button class="btn btn-ghost btn-sm" onclick="featReset()">الاختيار الأول</button></div>
    <p class="r-sub ft-note">شغّل ما تحتاجه وأخفِ الباقي. الإخفاء للجميع ولا يحذف أي بيانات.</p>
    <div class="ft-grid">${FEAT_GROUPS.map(([t, a]) => `<section class="card r-card ft-g"><h3><i data-lucide="${FT_G_IC[t] || 'layout-grid'}"></i>${t}</h3>${a.map(row).join('')}</section>`).join('')}</div>`;
}
function featFind(q) { q = q.trim(); document.querySelectorAll('.ft-row').forEach(r => r.hidden = !!q && !r.dataset.s.includes(q)); document.querySelectorAll('.ft-g').forEach(g => g.hidden = !g.querySelector('.ft-row:not([hidden])')); }

/* ═════════ لوحة التحكم (للمدير) ═════════ */
const CTL = { tab: 'features', log: [] };
const CTL_TABS = [{ id: 'features', name: 'الخصائص', icon: 'toggle-right' }, { id: 'accounts', name: 'حسابات الدخول', icon: 'key-round' }, { id: 'sign', name: 'التوقيع', icon: 'pen-line' }, { id: 'log', name: 'سجل النشاط', icon: 'history' }, { id: 'data', name: 'البيانات', icon: 'database' }];
async function renderControl() {
  if (!isAdmin()) { go('home'); return; } document.getElementById('main').innerHTML = '<div class="r-page"><div class="r-skel"></div></div>';
  if (CTL.tab === 'log') CTL.log = await RDB.list('audit').catch(() => []); if (CTL.tab === 'sign') CTL.sig = await RDB.list('signatures').catch(() => []); if (CTL.tab === 'accounts') await loadOrg(); if (CTL.tab === 'board') CTL.board = await bodCtl(); if (CTL.tab === 'agent') CTL.agent = await agCtl(); ctlPaint();
}
function ctlGo(t) { CTL.tab = t; renderControl(); }
const CTL_ACT = { insert: 'أضاف', update: 'عدّل', delete: 'حذف', login: 'دخل النظام', activate: 'فعّل حسابه', invite: 'أصدر رابط تفعيل', upload: 'رفع ملفاً', backup: 'نزّل نسخة احتياطية', agent_on: 'أصدر مفتاح المساعد', agent_off: 'أوقف المساعد' };
const ctlTbl = t => ({ org_tasks: 'مهمة', members: 'موظف', correspondence: 'خطاب', site_settings: 'إعداداً', app_state: '', news: 'خبر', programs: 'برنامج', donors: 'داعم', auth: '', files: '', all: '', task_comments: 'تعليق', vouchers: 'سند', documents: 'وثيقة', agent_drafts: 'مسودة' })[t] ?? ((ERP_T[t] || {}).single || t);
function ctlPaint() {
  const T = CTL.tab, body = T === 'features' ? featHTML() : T === 'board' ? CTL.board : T === 'agent' ? CTL.agent : T === 'accounts' ? `<div class="card r-card"><p class="r-sub">كل موظف يضع كلمة مروره بنفسه من رابط تفعيل خاص به. الرابط لمرة واحدة ويصلح سبعة أيام.</p>${ORG.members.filter(m => m.active !== false).map(m => `<div class="r-row">${avatar(m, 34)}<span class="ft-t"><b>${esc(m.name)}</b><small dir="ltr">${esc(m.email || 'بلا بريد')}</small></span>${m.user_id ? '<span class="r-chip" style="--c:#22c55e">فعّال</span>' : '<span class="r-chip" style="--c:#f59e0b">لم يُفعَّل</span>'}<button class="btn btn-ghost btn-sm" ${m.email ? '' : 'disabled'} onclick="ctlInvite('${m.id}')">رابط التفعيل</button></div>`).join('')}</div>`
    : T === 'sign' ? `<div class="card r-card"><h3>توقيعك على الخطابات</h3><p class="r-sub">يظهر في الخطاب بعد أن تضغط «توقيع» عليه، وبعدها لا يتعدّل نصه.</p>${(() => { const s = (CTL.sig || []).find(x => x.member_id === ME.id); return (s && s.url ? `<img class="wt-sig" src="${esc(s.url)}" alt="توقيعك الحالي">` : '<p class="r-sub">لا يوجد توقيع محفوظ.</p>') + `<label class="btn btn-gold"><i data-lucide="upload"></i> رفع صورة التوقيع<input type="file" accept="image/png,image/webp,image/jpeg" hidden onchange="ctlSign(this)"></label>`; })()}</div>`
    : T === 'log' ? `<div class="card r-card">${CTL.log.filter(l => l.tbl !== 'app_state').slice(0, 200).map(l => `<div class="r-row"><span><b>${esc(l.name || 'النظام')}</b> ${CTL_ACT[l.action] || l.action} ${esc(ctlTbl(l.tbl))}</span><span class="r-sub" style="margin-inline-start:auto">${new Date(l.at).toLocaleString('ar-u-ca-gregory-nu-latn', { dateStyle: 'medium', timeStyle: 'short' })}</span></div>`).join('') || rEmpty('history', 'لا نشاط بعد.')}</div>`
    : `<div class="r-grid2"><div class="card r-card"><h3>نسخة احتياطية</h3><p class="r-sub">ملف واحد فيه كل سجلات الجمعية. احفظه في مكان آمن لأن فيه بيانات شخصية.</p>${RUSO_DEMO ? '<p class="r-sub">متاحة في النظام الفعلي.</p>' : '<a class="btn btn-gold" href="/api/backup" download><i data-lucide="download"></i> تنزيل النسخة</a>'}</div><div class="card r-card"><h3>بيانات الجمعية</h3><p class="r-sub">الاسم والترخيص والبنك وحدود الصرف، وتظهر في المطبوعات.</p><button class="btn btn-ghost" onclick="go('orgfile')">فتح البيانات</button></div></div>`;
  document.getElementById('main').innerHTML = `<div class="r-page"><div class="page-head"><div><h1>لوحة التحكم</h1></div></div>${rTabs('ctl', CTL_TABS, T, 'ctlGo')}<div>${body}</div></div>`; refreshIcons(); featCount();
}
async function ctlInvite(id) {
  if (RUSO_DEMO) { rToast('متاح في النظام الفعلي'); return; }
  const r = await fetch('/api/auth/invite', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ member_id: id }) }), j = await r.json(); if (!r.ok) { rToast(j.error, 1); return; }
  const u = CONFIG.websiteUrl.replace(/\/$/, '') + j.url; openModal('رابط التفعيل', `<p class="r-sub">أرسله إلى ${esc(memberName(id))} وحده. من يفتحه يضع كلمة المرور.</p><div class="field"><input readonly dir="ltr" value="${esc(u)}" onclick="this.select()" id="ctlUrl"></div>`, async () => { try { await navigator.clipboard.writeText(u); rToast('نُسخ الرابط'); closeModal(); } catch (e) { document.getElementById('ctlUrl').select(); rToast('انسخ الرابط من الخانة'); } }); const b = document.getElementById('mSave'); if (b) b.textContent = 'نسخ الرابط';
}
async function ctlSign(inp) { try { const url = await wtUploadFile(inp.files[0], 'mail'), old = (CTL.sig || []).find(x => x.member_id === ME.id); if (old) await RDB.update('signatures', old.id, { url }); else await RDB.insert('signatures', { member_id: ME.id, url }); rToast('حُفظ التوقيع'); renderControl(); } catch (e) { rToast(e.message, 1); } }

/* رفع الملفات الخاصة: تُحفظ على خادم الجمعية ولا تُفتح إلا بعد الدخول وبالصلاحية */
async function wtUploadFile(f, app) {
  if (!f) throw new Error('لم تختر ملفاً'); if (f.size > 25e6) throw new Error('الحد الأعلى 25 ميجابايت');
  if (RUSO_DEMO) { if (f.size > 4e5) throw new Error('النسخة التجريبية تقبل ملفات صغيرة فقط'); return await new Promise(r => { const x = new FileReader(); x.onload = () => r(x.result); x.readAsDataURL(f); }); }
  const r = await fetch('/api/upload?app=' + encodeURIComponent(app || '') + '&name=' + encodeURIComponent(f.name), { method: 'POST', body: f }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j.url;
}
async function wtUpload(inp, id) { try { rToast('جارٍ الرفع'); const M = ERP_MODS[ERP.mod]; document.getElementById(id).value = await wtUploadFile(inp.files[0], CUR === ERP.mod && M && typeof M.app === 'string' ? M.app : ''); rToast('رُفع الملف. اضغط حفظ.'); } catch (e) { rToast(e.message, 1); } inp.value = ''; }
