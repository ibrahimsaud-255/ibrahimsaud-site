/* 43-shell.js — ما يخص وثبة من الغلاف: الدخول، القائمة، الرئيسية، إدارة الموقع. آخر تعريف هو المعتمد */
ALL_APPS.push('plan', 'marketing', 'branches', 'archive'); ALL_APPS.splice(ALL_APPS.indexOf('grants'), 1);
Object.assign(APP_LABELS, { plan: 'الخطة والمشاريع', mail: 'الخطابات', donors: 'الداعمون', marketing: 'التسويق', branches: 'الفروع', archive: 'أرشيف النظام السابق' }); delete APP_LABELS.grants;
RUSO_APPS.push({ id: 'control', name: 'لوحة التحكم', short: 'التحكم', icon: 'sliders-horizontal', c: '#8A7C93,#43204A', app: 'team' });
NV_GROUPS.splice(0, NV_GROUPS.length, ['', ['home', 'desktop']], ['العمل اليومي', ['tasks', 'calendar', 'mail', 'inbox', 'library', 'boards']], ['الجمعية', ['plan', 'donors', 'governance', 'orgfile', 'comply', 'branches']], ['الموقع والإعلام', ['site', 'sitetools', 'marketing']], ['الناس', ['beneficiaries', 'aid', 'volunteers', 'attendance', 'myhr', 'hr', 'hrplus']], ['المال', ['finance', 'ledger', 'requests', 'procurement', 'treasury', 'assets']], ['الإدارة', ['team', 'control', 'archive']]);
DK_DOCK_DEF.splice(0, 9, 'tasks', 'mail', 'calendar', 'plan'); DK_ORDER_DEF.splice(0, 40, 'home', 'donors', 'governance', 'site', 'inbox', 'team', 'control', '_wall');
/* بيانات الجمعية تُفتح من لوحة التحكم فلا تتكرر كتطبيق */
const WT_NOAPP = ['orgfile'];
function appVisible(a) { if (a.portal) return isPortal() && (!a.on || a.on()); if (isPortalOnly()) return a.id === 'home'; return !WT_NOAPP.includes(a.id) && featOn(a.id) && (!a.app || can(a.app)); }
if (typeof goBase === 'undefined') { window.goBase = go; go = function (v) { const a = RUSO_APPS.find(x => x.id === v); if (isPortalOnly() && !['home', 'desktop'].includes(v) && !(a && appVisible(a))) v = v === 'settings' ? 'bme' : 'home'; goBase(a && !['home', 'orgfile'].includes(v) && !appVisible(a) ? 'home' : v); }; }

function saasBar() {} function saasStatus() { return { state: 'active', days: 999 }; } async function saasCheckReturn() {} function saasShowSignup() {}
function saasPrice() { return ''; }
async function saasReloadOrg() { const { data, error } = await sb.from('orgs').select('*').limit(1).single(); if (error) throw error; SAAS_ORG = data; saasApplyProfile(data); CONFIG.brandLogo = './assets/logo.png'; }
async function enterApp(user) {
  if (USER && user && USER.id === user.id) return; USER = user; lmsg('جارٍ الدخول');
  try {
    const { data: m, error } = await sb.from('members').select('*').eq('id', user.member_id).maybeSingle(); if (error) throw error; if (!m) throw new Error('حسابك غير مضاف في الفريق');
    ME = m; await saasReloadOrg(); await loadCloud(); migrateData(); saasApplyProfile(SAAS_ORG); CONFIG.brandLogo = './assets/logo.png'; save(); await loadOrg(); await featLoad(); await bodSetLoad();
  } catch (e) { USER = null; lerr(e.message || String(e)); lmsg(''); return; }
  lmsg(''); showShell();
}
async function bootstrap() {
  const q = new URLSearchParams(location.search); if (q.get('demo') || window.WT_DEMO_ONLY) { const o = demoDB(); if (o && (!(o.members || []).some(m => m.assembly_id) || ((o.kpis || [])[0] || { readings: [] }).readings.length === 2)) localStorage.removeItem(DEMO_KEY); /* نسخة تجريبية أقدم من بوابة المجلس */ await enterRusoDemo(); await featLoad(); await bodSetLoad(); renderNav(); go(dkLanding()); return; }
  if (q.get('token')) { RECOVERY_MODE = true; showReset(); return; }
  const { data } = await sb.auth.getSession(); if (data && data.session) await enterApp(data.session.user); else { const e = document.getElementById('em'); if (e) e.focus(); }
}
async function doSetNewPassword() {
  const p1 = document.getElementById('np1').value, p2 = document.getElementById('np2').value; rerr(''); if (p1.length < 10) return rerr('كلمة المرور 10 أحرف على الأقل.'); if (p1 !== p2) return rerr('كلمتا المرور غير متطابقتين.');
  busy('btnReset', true); const { error } = await sb.auth.resetPasswordWithToken(new URLSearchParams(location.search).get('token') || '', p1); busy('btnReset', false); if (error) return rerr(error.message);
  RECOVERY_MODE = false; history.replaceState(null, '', location.pathname); document.getElementById('resetView').classList.add('hidden'); document.getElementById('loginView').classList.remove('hidden'); lmsg('حُفظت كلمة المرور. ادخل بها الآن.');
}
function mailPrint(id) { wtMailPrint(id); }

/* ═════════ الرئيسية ═════════ */
function homeStats(need, T, evs, now) {
  const wk = iso7(now), late = T.filter(t => t.due_date && t.due_date < now).length, e = evs.filter(x => { const d = String(x.start).slice(0, 10); return d >= now && d <= wk; }).length;
  const st = (ic, n, t, g, bad) => `<button class="r-kpi${bad ? ' bad' : ''}" onclick="${g}"><i data-lucide="${ic}"></i><b>${n}</b><span>${t}</span></button>`;
  return `<div class="r-kpis wt-stats">${st('bell', need, 'ينتظر إجراءك', "document.querySelector('.wt-home .r-grid2').scrollIntoView({behavior:'smooth'})")}${can('tasks') && featOn('tasks') ? st('list-checks', T.length, isManager() ? 'مهمة مفتوحة' : 'مهمة عندك', "go('tasks')") + st('alarm-clock', late, 'مهمة متأخرة', "go('tasks')", late) : ''}${featOn('calendar') ? st('calendar-days', e, 'موعد خلال أسبوع', "go('calendar')") : ''}</div>`;
}
const iso7 = d => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + 7); return x.toISOString().slice(0, 10); };
async function renderHome() {
  const main = document.getElementById('main'); main.innerHTML = '<div class="r-page"><div class="r-skel"></div></div>'; const L = (t, ok, o) => ok ? RDB.list(t, o).catch(() => []) : Promise.resolve([]);
  const [tasks, mails, dons, subs, acts, kp, evs] = await Promise.all([L('org_tasks', can('tasks') && featOn('tasks')), L('correspondence', can('mail') && featOn('mail')), L('donors', can('donors') && featOn('donors')), L('submissions', can('inbox') && featOn('inbox')), L('activities', can('plan') && featOn('plan')), L('kpis', can('plan') && featOn('plan:kpis')), L('org_events', featOn('calendar'))]);
  const now = today(), h = new Date().getHours(), open = tasks.filter(t => t.status !== 'done' && !t.archived), mine = open.filter(t => t.assignee === ME.id || (t.members || []).includes(ME.id)).sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9'));
  const need = []; const add = (i, t, s, g) => need.push({ i, t, s, g });
  if (isAdmin()) mails.filter(m => m.status === 'pending' && (!m.signer || m.signer === ME.id)).forEach(m => add('pen-line', 'توقيع خطاب: ' + m.subject, m.party, `wtOpen('mail','correspondence','${m.id}')`));
  mails.filter(m => m.direction === 'in' && m.status === 'open' && (m.assigned_to === ME.id || isAdmin())).forEach(m => add('mail-open', 'خطاب وارد: ' + m.subject, m.party, `wtOpen('mail','correspondence','${m.id}')`));
  if (isManager()) open.filter(t => t.status === 'review' && (isAdmin() || t.dept === ME.dept)).forEach(t => add('eye', 'مراجعة مهمة: ' + t.title, memberName(t.assignee), "go('tasks')"));
  dons.filter(d => d.next_at && d.next_at <= now && d.stage !== 'closed' && (isAdmin() || d.owner === ME.id)).forEach(d => add('phone-call', 'متابعة ' + d.name, d.next_step || '', `wtOpen('donors','donors','${d.id}')`));
  if (isAdmin()) (await RDB.list('agent_drafts').catch(() => [])).filter(d => d.status === 'draft').forEach(d => add('file-pen-line', 'مراجعة مسودة: ' + d.title, 'كتبها المساعد', `agFrom('${d.id}')`));
  const ns = subs.filter(s => s.status === 'new').length; if (ns) add('inbox', 'طلبات جديدة من الموقع: ' + ns, 'تسجيل وتطوع وتواصل', "go('inbox')");
  const next = evs.map(e => ({ d: String(e.start).slice(0, 10), t: e.title })).concat(acts.filter(a => !['done', 'stopped'].includes(a.status) && a.end).map(a => ({ d: a.end, t: a.title }))).filter(e => e.d >= now).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 6), K = kp.filter(k => k.home).slice(0, 8);
  const card = (ic, t, btn, inner) => `<div class="card r-card"><div class="r-card-h"><h3><i data-lucide="${ic}"></i> ${t}</h3>${btn}</div>${inner}</div>`;
  main.innerHTML = `<div class="r-page wt-home"><div class="page-head"><div><h1>${h < 12 ? 'صباح الخير' : 'مساء الخير'}، ${esc(ME.name.replace(/^(د|م|أ)\.\s*/, '').split(' ')[0])}</h1><p class="r-sub">${wtHijri(now)}</p></div>${can('mail') && featOn('mail') ? '<button class="btn btn-ghost" onclick="wtLetterNew()"><i data-lucide="mail-plus"></i> خطاب جديد</button>' : ''}${can('tasks') ? '<button class="btn btn-gold" onclick="taskModal()"><i data-lucide="plus"></i> مهمة جديدة</button>' : ''}</div>
  ${homeStats(need.length, isManager() ? open : mine, evs, now)}
  <div class="r-grid2">${card('bell', 'ينتظرك', '', need.slice(0, 7).map(n => `<button class="r-row ac-alert" onclick="${n.g}"><i data-lucide="${n.i}"></i><span class="ft-t"><b>${esc(n.t)}</b><small>${esc(n.s)}</small></span></button>`).join('') + (need.length > 7 ? `<p class="r-sub">و${need.length - 7} غيرها</p>` : '') || '<p class="r-sub">لا شيء ينتظرك الآن.</p>')}
  ${card('list-checks', 'مهامي', `<button class="link-btn" onclick="go('tasks')">كل المهام</button>`, mine.slice(0, 7).map(t => `<button class="r-row ac-alert" onclick="taskModal('${t.id}')"><span>${esc(t.title)}</span><span class="r-sub" style="color:${t.due_date && t.due_date < now ? 'var(--bad)' : ''}">${t.due_date ? fmtD(t.due_date) : 'بلا موعد'}</span></button>`).join('') || `<p class="r-sub">لا مهام مسندة لك.${isAdmin() && open.length ? ` في الجمعية ${open.length} مهمة مفتوحة.` : ''}</p>`)}</div>
  ${can('plan') && featOn('plan:kpis') && featOn('plan') ? card('gauge', 'مؤشرات الجمعية', `<button class="link-btn" onclick="wtOpen('plan','kpis')">المؤشرات</button>`, wtKpis(K)) : ''}
  ${card('calendar-days', 'القادم', `<button class="link-btn" onclick="go('calendar')">التقويم</button>`, next.map(e => `<div class="r-row"><span>${esc(e.t)}</span><span class="r-sub">${fmtD(e.d)}</span></div>`).join('') || '<p class="r-sub">لا مواعيد قادمة.</p>')}</div>`;
  refreshIcons();
}

/* ═════════ إدارة الموقع ═════════ */
async function siteAutoSeed() {} async function siteImport() {}
function paintSite() {
  const tab = SITE.tab, d = SITE_TABLES[tab]; let body;
  if (tab === 'settings') body = siteSettingsHTML().replace('الكلمة الذهبية', 'الكلمة الملونة').replace('صورة الواجهة', 'صورة العمود الأطول في الواجهة').replace('<div class="r-hint">أول رقمين يظهران أيضاً على صورة الواجهة.</div>', '<div class="r-hint">أول رقم يظهر أيضاً في قسم الحوكمة.</div>').replace(/<div class="field"><label>الأرقام حتى/, '<div class="field" hidden><label>الأرقام حتى').replace('رابط تضمين خرائط Google (اختياري)', 'رابط الموقع في خرائط Google').replace('رابط التبرع الإلكتروني (منصة إحسان / متجر)', 'رابط التبرع الإلكتروني (اختياري، مثل صفحتكم في إحسان)'); else { const rows = SITE.rows[tab] || [];
    body = `<div class="r-filters"><button class="btn btn-gold btn-sm" onclick="siteEdit('${tab}')"><i data-lucide="plus"></i> إضافة</button></div><div class="r-list">${rows.map(r => `<button class="r-item" onclick="siteEdit('${tab}','${r.id}')"><span class="r-thumb">${d.img && r[d.img] ? `<img src="${esc(absImg(r[d.img]))}" alt="" loading="lazy">` : `<i data-lucide="${d.icon}"></i>`}</span><span class="r-item-t"><b>${esc(r[d.title] || '')}</b><small>${esc(d.sub(r) || '')}</small></span>${r.published === false ? '<span class="r-chip" style="--c:#7B8494">مخفي</span>' : ''}<i data-lucide="chevron-left" class="r-chev"></i></button>`).join('') || rEmpty(d.icon, 'لا عناصر بعد.')}</div>`; }
  document.getElementById('main').innerHTML = `<div class="r-page"><div class="page-head"><div><h1>إدارة الموقع</h1><p class="r-sub">ما تحفظه هنا يظهر في الموقع مباشرة.</p></div><a class="btn btn-ghost" href="${webBase()}" target="_blank" rel="noopener"><i data-lucide="external-link"></i> فتح الموقع</a></div>${rTabs('site', siteTabs(), tab, 'siteGo')}<div>${body}</div></div>`; refreshIcons();
}
/* نصوص «عن وثبة» والمقاطع مع إعدادات الموقع */
if (typeof siteSettingsBase === 'undefined') {
  window.siteSettingsBase = siteSettingsHTML; window.siteSaveBase = siteSaveSettings;
  siteSettingsHTML = function () {
    const s = SITE.settings, a = s.about || {}, ta = (id, l, v, n) => `<div class="field"><label>${l}</label><textarea id="${id}" rows="${n}">${esc(v || '')}</textarea></div>`;
    const box = `<div class="card r-card"><h3><i data-lucide="info"></i> عن الجمعية</h3>${ta('wa_text', 'التعريف', a.text, 4)}${ta('wa_vision', 'الرؤية', a.vision, 2)}${ta('wa_mission', 'الرسالة', a.mission, 3)}${ta('wa_values', 'القيم، كل قيمة في سطر', (s.values || []).join('\n'), 4)}${ta('wa_serv', 'مجالات العمل، كل مجال في سطر', (s.services || []).join('\n'), 3)}${ta('wa_priv', 'سياسة الخصوصية (افصل الفقرات بسطر فارغ)', s.privacy, 6)}</div>
    <div class="card r-card"><h3><i data-lucide="clapperboard"></i> الفريق والمقاطع</h3>${ta('wa_team', 'فريق العمل: الاسم - المنصب، كل شخص في سطر', (s.team || []).map(t => t.name + ' - ' + t.role).join('\n'), 5)}${ta('wa_vids', 'مقاطع يوتيوب: العنوان - الرابط، كل مقطع في سطر', (s.videos || []).map(v => v.title + ' - https://youtu.be/' + v.id).join('\n'), 6)}</div>`;
    return siteSettingsBase().replace('<div class="r-grid2">', '<div class="r-grid2">' + box);
  };
  siteSaveSettings = async function () {
    const lines = id => document.getElementById(id).value.split('\n').map(x => x.trim()).filter(Boolean), cut = l => { const i = l.lastIndexOf(' - '); return i < 0 ? [l, ''] : [l.slice(0, i).trim(), l.slice(i + 3).trim()]; };
    const videos = lines('wa_vids').map(l => { const [title, u] = cut(l), id = (u.match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/) || [])[1]; return { title, id }; }); if (videos.some(v => !v.id)) { rToast('أحد روابط يوتيوب غير صحيح', 1); return; }
    try {
      await RDB.upsertSetting('about', Object.assign({}, SITE.settings.about, { text: fval('wa_text'), vision: fval('wa_vision'), mission: fval('wa_mission') })); await RDB.upsertSetting('values', lines('wa_values')); await RDB.upsertSetting('services', lines('wa_serv')); await RDB.upsertSetting('privacy', fval('wa_priv'));
      await RDB.upsertSetting('team', lines('wa_team').map(l => { const [name, role] = cut(l); return { name, role }; })); await RDB.upsertSetting('videos', videos); await siteSaveBase();
    } catch (e) { rToast(e.message, 1); }
  };
}
/* وثائق الموقع: رفع PDF مباشرة، أو لصق رابط */
if (typeof fieldHTMLBase === 'undefined') {
  { const u = SITE_TABLES.documents.fields.find(x => x[0] === 'url'); u[1] = 'ملف الوثيقة'; u[4] = u[3] = 'ارفع PDF أو الصق رابطاً. قبل الرفع: تأكد أن الملف بلا أرقام هويات أو جوالات، فتغطيتها بمستطيل لا تحذفها.'; }
  window.fieldHTMLBase = fieldHTML;
  fieldHTML = function (f, v) { const h = fieldHTMLBase(f, v); return f[0] === 'url' && SITE.tab === 'documents' && CUR === 'site' ? h.replace('<div class="r-hint">', '<label class="btn btn-ghost btn-sm" style="margin-top:6px"><i data-lucide="upload"></i> رفع PDF<input type="file" accept="application/pdf" hidden onchange="siteDocUpload(this)"></label><div class="r-hint">') : h; };
}
async function siteDocUpload(inp) {
  const f = inp.files[0]; if (!f) return; if (RUSO_DEMO) { rToast('الرفع لا يعمل في نسخة التجربة', 1); return; } if (!/\.pdf$/i.test(f.name)) { rToast('ارفع ملف PDF', 1); return; } if (f.size > 25e6) { rToast('الحد الأعلى 25 ميغابايت', 1); return; } rToast('جارٍ رفع الملف…');
  try { const r = await fetch('/api/upload?public=1&name=' + encodeURIComponent(f.name), { method: 'POST', credentials: 'same-origin', body: f }), j = await r.json(); if (!r.ok) throw new Error(j.error); document.getElementById('sf_url').value = j.url; rToast('رُفع الملف. اضغط حفظ لينشر.'); } catch (e) { rToast('تعذّر الرفع: ' + e.message, 1); }
}
Object.assign(SUB_KINDS, { form: { t: 'رد على نموذج', i: 'clipboard-list' } });
