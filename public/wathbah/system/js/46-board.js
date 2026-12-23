/* 46-board.js — بوابة عضو المجلس والجمعية العمومية (البادئة bod)، ولوحة «المجلس» للمدير.
   العضو يدخل بحسابه فيرى ما يخصه فقط: ما ينتظره، اجتماعاته، توقيعاته، قرارات المجلس، إفصاحه، وملفه. القواعد في 45-board-rules.js */
const BOD = { tab: {} };
const isPortal = () => !!ME && !!ME.assembly_id && (ME.role === 'admin' || (ME.apps || []).includes('board'));
const isPortalOnly = () => !!ME && ME.role !== 'admin' && (ME.apps || []).length === 1 && ME.apps[0] === 'board';
const BOD_DOCK = ['bmeet', 'bsign', 'bboard', 'bme'];
const BOD_APPS = [
  { id: 'bmeet', name: 'اجتماعاتي', icon: 'presentation', art: 'calendar', c: '#FF6A5C,#DA2525' }, { id: 'bsign', name: 'التوقيعات', icon: 'pen-line', art: 'mail', c: '#8EA4C8,#45597F' },
  { id: 'bdec', name: 'متابعة القرارات', short: 'القرارات', icon: 'gavel', art: 'tasks', c: '#23B5A8,#0B6B64' }, { id: 'bboard', name: 'المجلس والأعضاء', short: 'المجلس', icon: 'landmark', art: 'governance', c: '#B08CFF,#6A3FD6' },
  { id: 'bdisc', name: 'الإفصاح السنوي', short: 'الإفصاح', icon: 'shield-check', art: 'comply', c: '#3FD0A8,#0B7F86' }, { id: 'bperf', name: 'الخطة والإنجاز', short: 'الخطة', icon: 'target', c: '#F2A65A,#C2551B', on: () => !!((FEAT.board || {}).plan || {}).on && (BOD.a ? BOD.a.on_board : /مجلس/.test(ME.title || '')) },
  { id: 'bme', name: 'ملفي وعضويتي', short: 'ملفي', icon: 'id-card', art: 'myhr', c: '#7BC6FF,#2F7FD0' }].map(a => Object.assign(a, { portal: 1 }));
const BOD_RENDER = { bmeet: () => bodPage(bodMeets), bsign: () => bodPage(bodSigns), bdec: () => bodPage(bodDecs), bboard: () => bodPage(bodBoard), bdisc: () => bodPage(bodDisc), bperf: () => bodPage(bodPerf), bme: () => bodPage(bodMe) };
RUSO_APPS.push(...BOD_APPS); ALL_APPS.push('board'); APP_LABELS.board = 'بوابة عضو المجلس'; NV_GROUPS.splice(1, 0, ['المجلس', BOD_APPS.map(a => a.id)]); DK_ORDER_DEF.unshift('bdec', 'bdisc', 'bperf');

/* النصوص الافتراضية، ويعدّلها المدير من لوحة التحكم */
const BOD_ORG = 'جمعية وثبة لتنمية الشباب والنشء';
const BOD_TXT = {
  policy: `أقر أنا الموضح بياناتي أعلاه بأنني قد اطلعت على سياسة تعارض المصالح الخاصة بـ «${BOD_ORG}»، وبناءً عليه أوافق وأقر وألتزم بما فيها، وأتعهد بعدم الحصول على أي مكاسب أو أرباح شخصية بطريقة مباشرة أو غير مباشرة مستفيداً من موقعي، وبعدم استخدام أي معلومات تخص الجمعية أو أصولها أو مواردها لأغراضي الشخصية أو لأقاربي حتى الدرجة الرابعة أو أصدقائي، أو استغلالها لأي منفعة أخرى.`,
  secrecy: `أتعهد بالمحافظة على سرية ما أطلع عليه من وثائق ومداولات وبيانات تخص ${BOD_ORG} ومستفيديها، وألا أفصح عنها لأي طرف إلا بإذن مكتوب أو بموجب نظام، أثناء عضويتي وبعدها.`,
  conduct: `أتعهد بالالتزام بميثاق السلوك في ${BOD_ORG}: أداء مهام العضوية بأمانة، وحضور الاجتماعات أو الاعتذار عنها مسبقاً، وتقديم مصلحة الجمعية، واحترام قرارات المجلس وزملائي فيه.`,
};
const BOD_Q = ['هل تملك مصلحة مالية في أي جهة تتعامل مع الجمعية؟', 'هل يملك أحد أفراد عائلتك مصلحة مالية في أي جهة تتعامل مع الجمعية؟', 'هل تشغل منصباً أو عضوية في جهة أخرى غير الجمعية؟', 'هل يشغل أحد أفراد عائلتك منصباً أو عضوية في جهة لها علاقة بالجمعية؟', 'هل قُدّمت لك أو لأحد أفراد عائلتك هدية من جهة لها صلة بالجمعية؟'];
const bodTxt = k => (((BOD.set || {}).texts || {})[k] || '').trim() || BOD_TXT[k];

/* ═════════ البيانات ═════════ */
async function bodDo(name, args) {
  if (RUSO_LIVE && !RUSO_DEMO) { const { data, error } = await sb.rpc('board_' + name, args); if (error) throw error; return data; }
  const d = demoDB(), r = boardAct(name, args, { me: ME, all: t => d[t] || [], id: rid, now: new Date().toISOString(), today: today(), save: (t, x) => { d[t] = d[t] || []; const i = d[t].findIndex(y => y.id === x.id); if (i < 0) d[t].push(x); else d[t][i] = x; return x; } }); demoSave(d); return r;
}
async function bodSetLoad() { const r = (await RDB.list('site_settings', { eq: { key: 'board' } }).catch(() => []))[0]; return BOD.set = FEAT.board = (r && r.value) || {}; }
async function bodLoad() {
  const L = t => RDB.list(t).catch(() => []); await bodSetLoad();
  const [A, M, D, T, U, X, N, C, G, K] = await Promise.all(['assembly_members', 'meetings', 'decisions', 'board_terms', 'member_subs', 'disclosures', 'member_notes', 'correspondence', 'signatures', 'member_categories'].map(L)), a = A.find(x => x.id === ME.assembly_id); BOD.a = a; if (!a) return false;
  const ms = boardMeetings(a, M).sort((x, y) => String(y.date).localeCompare(String(x.date))), ids = new Set(ms.map(m => m.id));
  Object.assign(BOD, { A: A.filter(x => x.status !== 'withdrawn').sort(bodOrd), M: ms, D: D.filter(d => ids.has(d.meeting_id) || d.owner === ME.id), t: T.slice().sort((x, y) => String(y.end).localeCompare(String(x.end)))[0], U: U.filter(u => u.member_id2 === a.id), X: X.filter(x => x.member_id === ME.id), N: N.filter(n => n.member_id === ME.id), C: C.filter(c => c.signer === ME.id && c.status !== 'draft'), sig: (G.find(g => g.member_id === ME.id) || {}).url || '', cat: K.find(k => k.title === a.category) });
  return true;
}
async function bodPage(fn) {
  const main = document.getElementById('main'), v = CUR; main.innerHTML = '<div class="r-page"><div class="r-skel"></div></div>'; const ok = await bodLoad(); if (CUR !== v) return;
  main.innerHTML = ok ? await fn() : `<div class="r-page">${rEmpty('user-x', 'حسابك غير مربوط بسجل عضوية. راجع إدارة الجمعية.')}</div>`; refreshIcons(); if (typeof apTitle === 'function') apTitle();
}
async function bodRun(name, args, msg) { try { await bodDo(name, args); closeModal(); rToast(msg); await (RENDER[CUR] || renderHome)(); return true; } catch (e) { rToast(e.message, 1); return false; } }
// الرئيس أولاً ثم النائب ثم بقية الأعضاء
const bodOrd = (a, b) => { const k = x => x.role === BOARD_CHAIR ? 0 : /^نائب/.test(x.role || '') ? 1 : 2; return k(a) - k(b) || (a.sort || 99) - (b.sort || 99); };
const bodChair = () => BOD.a.on_board && BOD.a.role === BOARD_CHAIR, bodYear = () => +today().slice(0, 4);
const bodDone = () => BOD.X.find(x => +x.year === bodYear()), bodToSign = () => bodChair() && (BOD.set.minutes || {}).on ? BOD.M.filter(m => m.status === 'sign') : [], bodLetters = () => BOD.C.filter(c => c.status === 'pending');
const bodPast = m => !['planned', 'cancelled'].includes(m.status), bodName = m => m.title || 'اجتماع ' + MEET_BODY[m.body] + ' ' + (m.number || '');
const bodHead = (t, s, b) => `<div class="page-head"><div><h1>${t}</h1>${s ? `<p class="r-sub">${s}</p>` : ''}</div>${b || ''}</div>`;
const bodCard = (ic, t, inner, btn) => `<div class="card r-card"><div class="r-card-h"><h3><i data-lucide="${ic}"></i> ${t}</h3>${btn || ''}</div>${inner}</div>`;
const bodRow = (t, s, end, act, ic) => `<${act ? `button onclick="${act}"` : 'div'} class="r-row${act ? ' ac-alert' : ''} bod-row">${ic ? `<i data-lucide="${ic}"></i>` : ''}<span class="ft-t"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${end || ''}</${act ? 'button' : 'div'}>`;
const bodDl = rows => `<dl class="r-dl bod-dl">${rows.filter(r => r[1] !== '' && r[1] != null).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
const bodPhoto = (a, s) => a.photo_url ? `<img class="bod-ph" src="${esc(a.photo_url)}" alt="" style="width:${s}px;height:${s}px" loading="lazy">` : `<span class="bod-ph" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .4)}px">${esc(initials(a.name))}</span>`;
const bodPresent = m => { const x = boardAttend(BOD.a, m); return !x || !String(x.present || '').trim() ? '' : /^(نعم|حضر|حاضر)/.test(String(x.present).trim()) ? 'حضرت' : 'لم تحضر'; };
const bodAttBadge = m => { const p = bodPresent(m); return bodPast(m) ? `<span class="r-badge" style="--c:${p === 'حضرت' ? '#2E9E5B' : p ? '#C97A08' : '#7B8494'}">${p || 'الحضور غير مسجّل'}</span>` : erpBadge(MEET_ST, m.status); };

/* ═════════ الرئيسية ═════════ */
function bodNeeds() {
  const a = BOD.a, n = [];
  bodLetters().forEach(c => n.push(['pen-line', 'خطاب بانتظار توقيعك', esc(c.subject), "go('bsign')"])); bodToSign().forEach(m => n.push(['stamp', 'محضر بانتظار توقيعك', esc(bodName(m)), "go('bsign')"]));
  if (!bodDone()) n.push(['shield-check', 'إقرار تعارض المصالح لسنة ' + bodYear(), 'مطلوب مرة كل سنة، ويأخذ دقيقتين', "go('bdisc')"]);
  if (!(a.acks || {}).secrecy) n.push(['lock', 'تعهد السرية', 'اقرأه ووافق عليه', "bodAck('secrecy')"]); if (!(a.acks || {}).conduct) n.push(['scroll-text', 'ميثاق السلوك', 'اقرأه ووافق عليه', "bodAck('conduct')"]);
  BOD.D.filter(d => d.owner === ME.id && d.status === 'open').forEach(d => n.push(['gavel', 'قرار مسند لك', esc(String(d.text).slice(0, 80)), "go('bdec')"])); BOD.U.filter(u => u.status === 'due').forEach(u => n.push(['receipt', 'اشتراك ' + u.year, sar(u.amount) + ' ريال', "go('bme')"])); return n;
}
function bodStats() { const P = BOD.M.filter(m => bodPast(m) && bodPresent(m)), yes = P.filter(m => bodPresent(m) === 'حضرت').length, done = BOD.D.filter(d => d.status === 'done').length, late = BOD.D.filter(d => d.status === 'open' && d.due && d.due < today()).length, left = BOD.t && BOD.a.on_board ? Math.max(0, daysTo(BOD.t.end)) : null; return { att: P.length ? yes + ' من ' + P.length : '—', done: BOD.D.length ? done : '—', late: BOD.D.length ? late : '—', left: left == null ? '—' : left }; }
function bodHomeHTML() {
  const a = BOD.a, need = bodNeeds(), s = bodStats(), h = new Date().getHours(), next = BOD.M.filter(m => m.status === 'planned' && m.date >= today()).pop();
  return `<div class="r-page wt-home bod"><div class="bod-hi card r-card">${bodPhoto(a, 72)}<div><p>${h < 12 ? 'صباح الخير' : 'مساء الخير'}</p><h1>${esc(a.name)}</h1><span>${esc(a.role)}${BOD.t && a.on_board ? '، ' + esc(BOD.t.title) : ''}</span></div></div>
  <div class="r-kpis">${kpi('user-check', s.att, 'حضوري للاجتماعات')}${kpi('circle-check', s.done, 'قرارات نُفّذت')}${kpi('clock-alert', s.late, 'قرارات متأخرة')}${a.on_board ? kpi('hourglass', s.left, 'يوماً باقية في الدورة') : kpi('id-card', esc(a.number || '—'), 'رقم العضوية')}</div>
  <div class="r-grid2">${bodCard('bell', 'يحتاج منك', need.map(([i, t, x, g]) => bodRow(t, x, '<i data-lucide="chevron-left" class="r-chev"></i>', g, i)).join('') || '<p class="r-sub">لا شيء مطلوب منك الآن.</p>')}
  ${bodCard('calendar-clock', 'الاجتماع القادم', next ? `<button class="bod-next" onclick="bodOpen('${next.id}')"><b>${esc(bodName(next))}</b><span>${fmtD(next.date)}${next.time ? '، الساعة <bdi>' + esc(next.time) + '</bdi>' : ''}</span><span>${esc(next.location || '')}</span><em>${daysTo(next.date) ? 'بعد ' + daysTo(next.date) + ' يوماً' : 'اليوم'}</em></button>` : '<p class="r-sub">لا يوجد اجتماع مجدول. يظهر هنا فور تحديد موعده.</p>', `<button class="link-btn" onclick="go('bmeet')">كل الاجتماعات</button>`)}</div>
  ${bodCard('landmark', 'مجلس الإدارة', `<div class="bod-strip">${BOD.A.filter(x => x.on_board).map(x => `<div>${bodPhoto(x, 60)}<b>${esc(x.name)}</b><small>${esc(x.role)}</small></div>`).join('')}</div>`, `<button class="link-btn" onclick="go('bboard')">المجلس والأعضاء</button>`)}</div>`;
}
if (typeof bodHomeBase === 'undefined') { window.bodHomeBase = renderHome; renderHome = function () { return isPortalOnly() ? bodPage(bodHomeHTML) : bodHomeBase(); }; }

/* ═════════ الاجتماعات ═════════ */
function bodMeets() {
  if (BOD.open) { const m = BOD.M.find(x => x.id === BOD.open); if (m) return bodMeet(m); BOD.open = null; }
  const up = BOD.M.filter(m => m.status === 'planned' && m.date >= today()).reverse(), past = BOD.M.filter(m => !up.includes(m)), row = m => bodRow(esc(bodName(m)), `${fmtD(m.date)}${m.ref ? ' · <bdi>' + esc(m.ref) + '</bdi>' : ''} · ${MEET_BODY[m.body]}`, bodAttBadge(m) + '<i data-lucide="chevron-left" class="r-chev"></i>', `bodOpen('${m.id}')`);
  return `<div class="r-page bod">${bodHead('اجتماعاتي', '', past.length ? '<button class="btn btn-ghost" onclick="bodPrintPart()"><i data-lucide="printer"></i> سجل مشاركتي</button>' : '')}${bodCard('calendar-clock', 'القادمة', up.map(row).join('') || '<p class="r-sub">لا اجتماعات قادمة.</p>')}${bodCard('history', 'السابقة', past.map(row).join('') || '<p class="r-sub">لا اجتماعات سابقة.</p>')}</div>`;
}
function bodOpen(id) { BOD.open = id; go('bmeet'); }
function bodBack() { BOD.open = null; go('bmeet'); }
const bodVotes = d => ['yes', 'no', 'abstain'].some(k => d[k] !== undefined && d[k] !== null && d[k] !== '') ? `مع ${+d.yes || 0}، ضد ${+d.no || 0}، ممتنع ${+d.abstain || 0}` : '';
const bodDecBadge = d => erpBadge(DEC_ST, d.status === 'open' && d.due && d.due < today() ? 'late' : d.status);
function bodMeet(m) {
  const D = BOD.D.filter(d => d.meeting_id === m.id), P = (m.attendees || []).filter(x => x.name), docs = (m.documents || []).filter(x => x.url), n = BOD.N.find(x => x.meeting_id === m.id), s = m.minutes_signed, diff = m.planned_at && m.planned_at !== m.date, when = (d, t) => fmtD(d) + (t ? '، <bdi>' + esc(t) + '</bdi>' : '');
  const sign = bodToSign().includes(m) ? `<button class="btn btn-gold" onclick="bodSignMin('${m.id}')"><i data-lucide="pen-line"></i> توقيع المحضر</button>` : '';
  return `<div class="r-page bod"><button class="link-btn bod-back" onclick="bodBack()"><i data-lucide="chevron-right"></i> اجتماعاتي</button>${bodHead(esc(bodName(m)), MEET_BODY[m.body], sign)}
  <div class="r-grid2">${bodCard('info', 'بيانات الاجتماع', bodDl([['الحالة', erpBadge(MEET_ST, m.status)], ['رقم المحضر', m.ref ? `<bdi>${esc(m.ref)}</bdi>` : ''], ['الدعوة', esc(m.call || '')], [bodPast(m) ? 'انعقد في' : 'الموعد', when(m.date, m.time)], ['التاريخ الهجري', wtHijri(m.date)], ['الموعد المجدول', diff ? when(m.planned_at, m.planned_time) : ''], ['المكان', /^https?:/.test(m.location || '') ? linkChip({ url: m.location, title: 'رابط الاجتماع' }) : esc(m.location || '')], ['تاريخ الدعوة', m.notice_at ? fmtD(m.notice_at) + (bodNotice(m) ? '، ضمن المهلة النظامية' : '، أقل من المهلة') : ''], ['النصاب', !bodPast(m) ? '' : P.length ? (m.quorum ? 'مكتمل' : 'غير مكتمل') : 'لم يُحتسب'], ['حضوري', bodPast(m) ? bodPresent(m) || 'غير مسجّل' : '']]))}
  ${bodCard('list-ordered', 'جدول الأعمال والوثائق', (m.agenda ? `<p class="bod-pre">${esc(m.agenda)}</p>` : '<p class="r-sub">لا توجد بنود مسجّلة.</p>') + (docs.length ? `<div class="bod-docs">${docs.map(x => linkChip({ url: x.url, title: x.title || 'وثيقة' })).join('')}</div>` : ''))}</div>
  <div class="r-grid2">${bodCard('users', 'الحضور', P.map(x => bodRow(esc(x.name), esc(x.role || ''), `<span class="r-sub">${esc(x.present || '—')}</span>`)).join('') || '<p class="r-sub">لا يوجد حضور مسجّل.</p>')}${bodCard('gavel', 'القرارات', D.map(d => bodRow(esc(d.text), [bodVotes(d), d.due ? 'التنفيذ قبل ' + fmtD(d.due) : ''].filter(Boolean).join(' · '), bodDecBadge(d))).join('') || '<p class="r-sub">لا توجد قرارات.</p>')}</div>
  ${bodPast(m) ? bodCard('file-text', 'المحضر', `${m.minutes ? `<p class="bod-pre">${esc(m.minutes)}</p>` : ''}${s ? `<p class="r-sub">وقّعه ${esc(s.name)}${s.role ? '، ' + esc(s.role) : ''} في ${fmtD(s.at)}.</p>` : m.status === 'sign' ? '<p class="r-sub">بانتظار توقيع رئيس المجلس.</p>' : '<p class="r-sub">لم يُعتمد بعد.</p>'}<div class="bod-acts">${m.minutes_url ? `<a class="btn btn-ghost" href="${esc(m.minutes_url)}" target="_blank" rel="noopener"><i data-lucide="download"></i> المحضر (PDF)</a>` : ''}<button class="btn btn-ghost" onclick="bodPrintMeet('${m.id}')"><i data-lucide="printer"></i> طباعة</button></div>`) : ''}
  ${bodCard('notebook-pen', 'ملاحظتي الخاصة', `<div class="field"><textarea id="bodNote" rows="4" aria-label="ملاحظتي الخاصة" placeholder="اكتب ما تريد تذكّره عن هذا الاجتماع">${esc(n ? n.text : '')}</textarea></div><div class="bod-acts"><button class="btn btn-gold" onclick="bodRun('note',{meeting_id:'${m.id}',text:document.getElementById('bodNote').value},'حُفظت الملاحظة')">حفظ</button><span class="r-sub">لا تظهر لغيرك في النظام.</span></div>`)}</div>`;
}
function bodNotice(m) { return m.notice_ok !== undefined && m.notice_ok !== null ? !!m.notice_ok : (new Date(m.planned_at || m.date) - new Date(m.notice_at)) / 864e5 >= (+(BOD.set || {}).notice || 15); }
function bodPrintMeet(id) { ERP.rows.meetings = BOD.M; ERP.rows.decisions = BOD.D; meetPrint(id); }
function bodPrintPart() { acPrintDoc('سجل مشاركة عضو', `<p><b>${esc(BOD.a.name)}</b>، ${esc(BOD.a.role)}، رقم العضوية ${esc(BOD.a.number || '')}</p><table><thead><tr><th>الاجتماع</th><th>الجهة</th><th>التاريخ</th><th>الحضور</th></tr></thead><tbody>${BOD.M.filter(bodPast).map(m => `<tr><td>${esc(bodName(m))}</td><td>${MEET_BODY[m.body]}</td><td>${fmtD(m.date)}</td><td>${bodPresent(m) || 'غير مسجّل'}</td></tr>`).join('')}</tbody></table>`, ''); }

/* ═════════ التوقيعات ═════════ */
function bodSigns() {
  const L = bodLetters(), M = bodToSign(), old = BOD.C.filter(c => c.status !== 'pending'), oldM = BOD.M.filter(m => (m.minutes_signed || {}).by === ME.id), off = !(BOD.set.letters || {}).on;
  return `<div class="r-page bod">${bodHead('التوقيعات', 'الخطابات والمحاضر المحالة إليك')}${(L.length || M.length) && !BOD.sig ? `<div class="card r-card bod-warn"><i data-lucide="signature"></i><span>لم تحفظ توقيعك بعد. احفظه مرة واحدة ثم وقّع.</span><button class="btn btn-gold" onclick="bodPad()">حفظ توقيعي</button></div>` : ''}
  ${bodCard('pen-line', 'بانتظار توقيعك', L.map(c => `<div class="bod-item"><div class="ft-t"><b>${esc(c.subject)}</b><small>إلى ${esc(c.party)} · <bdi>${esc(c.own_ref || '')}</bdi> · ${fmtD(c.date)}</small></div><div class="bod-acts"><button class="btn btn-ghost" onclick="bodLetter('${c.id}')">قراءة</button><button class="btn btn-gold" ${off || !bodChair() ? 'disabled' : ''} onclick="bodSignLet('${c.id}')">توقيع</button></div></div>`).join('') + M.map(m => `<div class="bod-item"><div class="ft-t"><b>محضر ${esc(bodName(m))}</b><small>${fmtD(m.date)}</small></div><div class="bod-acts"><button class="btn btn-ghost" onclick="bodOpen('${m.id}')">قراءة</button><button class="btn btn-gold" onclick="bodSignMin('${m.id}')">توقيع</button></div></div>`).join('') || '<p class="r-sub">لا شيء ينتظر توقيعك.</p>')}
  ${bodCard('history', 'وقّعتها سابقاً', old.map(c => bodRow(esc(c.subject), esc(c.party) + ' · ' + fmtD(c.signed_at || c.date), erpBadge(MAIL_ST, c.status), `bodLetter('${c.id}')`)).join('') + oldM.map(m => bodRow('محضر ' + esc(bodName(m)), fmtD(m.minutes_signed.at), '', `bodOpen('${m.id}')`)).join('') || '<p class="r-sub">لا توقيعات سابقة.</p>')}</div>`;
}
function bodLetter(id) {
  const c = BOD.C.find(x => x.id === id), p = c.status === 'pending'; ERP.rows.correspondence = BOD.C;
  openModal(esc(c.subject), `<p class="r-sub">إلى ${esc(c.party)} · <bdi>${esc(c.own_ref || '')}</bdi> · ${fmtD(c.date)}</p><div class="bod-letter">${wtRich(c.body)}</div><div class="bod-acts">${c.url ? `<a class="btn btn-ghost" href="${esc(c.url)}" target="_blank" rel="noopener">المرفق</a>` : ''}<button class="btn btn-ghost" type="button" onclick="wtMailPrint('${c.id}')">طباعة</button>${p ? `<button class="btn btn-ghost" type="button" onclick="bodReturn('${c.id}')">إرجاع للتعديل</button>` : ''}</div>`, p && bodChair() && (BOD.set.letters || {}).on ? () => bodSignLet(id) : closeModal);
  const b = document.getElementById('mSave'); if (b) b.textContent = p && bodChair() && (BOD.set.letters || {}).on ? 'توقيع' : 'إغلاق';
}
async function bodReturn(id) { const note = await apPrompt('سبب الإرجاع'); if (note) bodRun('return_letter', { id, note }, 'أُعيد الخطاب للإدارة'); }
async function bodSignLet(id) { if (!BOD.sig) { bodPad(() => bodSignLet(id)); return; } if (await apConfirm('توقيع الخطاب باسمك؟ بعد التوقيع لا يتعدّل نصه.')) bodRun('sign_letter', { id }, 'وُقّع الخطاب'); }
async function bodSignMin(id) { if (!BOD.sig) { bodPad(() => bodSignMin(id)); return; } if (await apConfirm('توقيع المحضر واعتماده؟ بعد التوقيع لا يتعدّل.')) bodRun('sign_minutes', { id }, 'اعتُمد المحضر'); }
/* لوحة التوقيع: بالإصبع أو الفأرة */
function bodPad(then) {
  openModal('توقيعي', `<p class="r-sub">وقّع داخل المربع. يُستعمل على الخطابات والمحاضر التي توقّعها أنت فقط.</p><canvas id="bodCv" class="bod-cv" width="900" height="360" aria-label="مساحة التوقيع"></canvas><button type="button" class="link-btn" id="bodClr">مسح</button>`, async () => {
    if (!ink) { rToast('وقّع داخل المربع أولاً', 1); return; } const o = document.createElement('canvas'); o.width = 600; o.height = 240; o.getContext('2d').drawImage(cv, 0, 0, 600, 240);
    try { await bodDo('signature', { url: o.toDataURL('image/png') }); closeModal(); rToast('حُفظ توقيعك'); await (RENDER[CUR] || renderHome)(); if (then) then(); } catch (e) { rToast(e.message, 1); } });
  const cv = document.getElementById('bodCv'), g = cv.getContext('2d'); let on = false, ink = false; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#1B2A63';
  const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * 900 / b.width, (e.clientY - b.top) * 360 / b.height]; };
  cv.onpointerdown = e => { on = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} g.beginPath(); g.moveTo(...at(e)); }; cv.onpointermove = e => { if (!on) return; ink = true; g.lineTo(...at(e)); g.stroke(); }; cv.onpointerup = cv.onpointercancel = () => { on = false; }; document.getElementById('bodClr').onclick = () => { g.clearRect(0, 0, 900, 360); ink = false; };
}

/* ═════════ القرارات والمجلس والخطة ═════════ */
function bodDecs() {
  const f = BOD.tab.dec || 'all', late = d => d.status === 'open' && d.due && d.due < today(), F = { all: () => true, open: d => d.status === 'open' && !late(d), late, done: d => d.status === 'done' }, R = BOD.D.filter(F[f]).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
  return `<div class="r-page bod">${bodHead('متابعة القرارات', 'ما قرره المجلس وأين وصل تنفيذه')}${BOD.D.length ? rTabs('bdec', [['all', 'الكل'], ['open', 'قيد التنفيذ'], ['late', 'متأخرة'], ['done', 'نُفّذت']].map(([id, name]) => ({ id, name, n: BOD.D.filter(F[id]).length })), f, 'bodDecTab') : ''}
  <div class="card r-card">${R.map(d => { const m = BOD.M.find(x => x.id === d.meeting_id); return bodRow((d.number ? esc(d.number) + '. ' : '') + esc(d.text), [m ? esc(bodName(m)) + '، ' + fmtD(m.date) : '', d.owner ? 'المسؤول: ' + esc(memberName(d.owner)) : '', d.due ? 'قبل ' + fmtD(d.due) : '', bodVotes(d), esc(d.followup || '')].filter(Boolean).join(' · '), bodDecBadge(d)); }).join('') || rEmpty('gavel', BOD.D.length ? 'لا قرارات في هذا القسم.' : 'لا قرارات مسجّلة بعد. تظهر هنا قرارات كل اجتماع وحالة تنفيذها.')}</div></div>`;
}
function bodDecTab(t) { BOD.tab.dec = t; go('bdec'); }
function bodBoard() {
  const a = BOD.a, t = BOD.t, B = BOD.A.filter(x => x.on_board), G = BOD.A.filter(x => !x.on_board), pc = t ? Math.round(Math.min(1, Math.max(0, (new Date(today()) - new Date(t.start)) / (new Date(t.end) - new Date(t.start)))) * 100) : 0, ck = a.acks || {};
  return `<div class="r-page bod">${bodHead('المجلس والأعضاء', t ? esc(t.title) : '')}
  ${t ? bodCard('calendar-range', 'الدورة الحالية', `<div class="bod-term"><span>${fmtD(t.start)}</span><div class="r-mini"><span style="width:${pc}%"></span></div><span>${fmtD(t.end)}</span></div>${bodDl([['المقاعد', `${B.length} من ${t.seats}`], ['خطاب التشكيل', t.letter_no ? `<bdi>${esc(t.letter_no)}</bdi>` : ''], ['مقعدي', a.on_board ? esc(a.role) + (a.absences ? '، غياب متتالٍ ' + a.absences : '، بلا غياب متتالٍ') : '']])}${t.url ? `<div class="bod-acts">${linkChip({ url: t.url, title: 'خطاب التشكيل' })}</div>` : ''}`) : ''}
  <h2 class="bod-h">مجلس الإدارة</h2><div class="bod-grid">${B.map(x => `<div class="card r-card bod-m${x.id === a.id ? ' me' : ''}">${bodPhoto(x, 84)}<b>${esc(x.name)}</b><span>${esc(x.role)}</span><small><bdi>${esc(x.number || '')}</bdi></small></div>`).join('')}</div>
  ${G.length ? bodCard('users', 'أعضاء الجمعية العمومية', G.map(x => bodRow(esc(x.name), `<bdi>${esc(x.number || '')}</bdi>`, x.joined ? `<span class="r-sub">منذ ${fmtD(x.joined)}</span>` : '')).join('')) : ''}
  ${bodCard('scroll-text', 'تعهداتي', [['secrecy', 'تعهد السرية', 'lock'], ['conduct', 'ميثاق السلوك', 'scroll-text']].map(([k, n, i]) => bodRow(n, ck[k] ? 'وافقت عليه في ' + fmtD(ck[k]) : 'لم توافق عليه بعد', ck[k] ? '<span class="r-badge" style="--c:#2E9E5B">تم</span>' : '<span class="r-badge" style="--c:#C97A08">مطلوب</span>', `bodAck('${k}')`, i)).join(''))}</div>`;
}
function bodAck(k) { const at = (BOD.a.acks || {})[k]; openModal(k === 'secrecy' ? 'تعهد السرية' : 'ميثاق السلوك', `<p class="bod-pre">${esc(bodTxt(k))}</p>${at ? `<p class="r-sub">وافقت عليه في ${fmtD(at)}.</p>` : ''}`, at ? closeModal : () => bodRun('ack', { kind: k }, 'سُجّلت موافقتك')); document.getElementById('mSave').textContent = at ? 'إغلاق' : 'قرأته وأوافق عليه'; }
async function bodPerf() {
  const [O, I, V, K] = await Promise.all(['objectives', 'initiatives', 'activities', 'kpis'].map(t => RDB.list(t).catch(() => []))), avg = L => L.length ? Math.round(L.reduce((n, x) => n + (+x.progress || 0), 0) / L.length) : 0, late = V.filter(x => !['done', 'stopped'].includes(x.status) && x.end && x.end < today()).length;
  return `<div class="r-page bod">${bodHead('الخطة والإنجاز', 'ملخص للمجلس')}<div class="r-kpis">${kpi('target', avg(I) + '%', 'إنجاز المبادرات')}${kpi('flag', I.length, 'مبادرة')}${kpi('circle-check', V.filter(x => x.status === 'done').length + ' من ' + V.length, 'نشاط منجز')}${kpi('clock-alert', late, 'نشاط متأخر')}</div>
  ${bodCard('target', 'الأهداف', O.map(o => { const p = avg(I.filter(i => i.objective_id === o.id)); return `<div class="bod-obj"><b>${esc(o.title)}</b>${wtPct(p)}</div>`; }).join('') || '<p class="r-sub">لا أهداف مسجّلة.</p>')}
  ${bodCard('gauge', 'المؤشرات', K.filter(k => k.home || (k.readings || []).length).slice(0, 12).map(k => { const r = (k.readings || []).slice(-1)[0]; return bodRow(esc(k.title), 'المستهدف ' + esc(k.target ?? '—') + (k.unit === 'pct' ? '%' : ''), `<b>${r ? esc(r.v) + (k.unit === 'pct' ? '%' : '') : 'بلا قراءة'}</b>`); }).join('') || '<p class="r-sub">لا قراءات بعد.</p>')}</div>`;
}

/* ═════════ الإفصاح السنوي ═════════ */
function bodDisc() {
  const x = bodDone(), a = BOD.a, H = BOD.X.slice().sort((p, q) => q.year - p.year);
  const form = `${bodDl([['الاسم', esc(a.name)], ['الصفة', esc(a.role)], ['السنة', bodYear()]])}<p class="bod-pre">${esc(bodTxt('policy'))}</p><h4>أجب عن الأسئلة</h4>${BOD_Q.map((q, i) => `<fieldset class="bod-q"><legend>${q}</legend><div class="bod-yn"><label><input type="radio" name="bq${i}" value="0" onchange="bodYn(${i})"> لا</label><label><input type="radio" name="bq${i}" value="1" onchange="bodYn(${i})"> نعم</label></div><div class="field" id="bn${i}" hidden><textarea rows="2" aria-label="التفاصيل" placeholder="اكتب التفاصيل: الجهة، ونوع العلاقة"></textarea></div></fieldset>`).join('')}
    <label class="r-check bod-agree"><input type="checkbox" id="bodAgree"> قرأت السياسة، وإجاباتي صحيحة حسب علمي</label><div class="bod-acts"><button class="btn btn-gold" onclick="bodSend()"><i data-lucide="pen-line"></i> توقيع الإقرار</button></div>`;
  return `<div class="r-page bod">${bodHead('الإفصاح السنوي', 'إقرار تعارض المصالح')}${x ? `<div class="card r-card bod-warn ok"><i data-lucide="circle-check"></i><span>قدّمت إقرار سنة ${x.year} في ${fmtD(x.signed_at)}.</span></div>` : bodCard('shield-check', 'إقرار سنة ' + bodYear(), form)}
  ${bodCard('history', 'إقراراتي', H.map(d => bodRow('إقرار ' + d.year, d.has_conflict ? 'أفصحت عن مصلحة' : 'لا يوجد تعارض', `<span class="r-sub">${fmtD(d.signed_at)}</span>`, `bodPrintDisc('${d.id}')`, 'printer')).join('') || '<p class="r-sub">لا إقرارات سابقة.</p>')}</div>`;
}
function bodYn(i) { document.getElementById('bn' + i).hidden = document.querySelector(`[name=bq${i}]:checked`).value !== '1'; }
async function bodSend() {
  const answers = BOD_Q.map((q, i) => { const c = document.querySelector(`[name=bq${i}]:checked`); return { q, yes: c ? c.value === '1' : null, note: c && c.value === '1' ? document.querySelector('#bn' + i + ' textarea').value : '' }; });
  if (answers.some(x => x.yes === null)) { rToast('أجب عن كل الأسئلة', 1); return; } if (!fval('bodAgree')) { rToast('وافق على صحة الإقرار أولاً', 1); return; } if (await apConfirm('توقيع الإقرار؟ بعد التوقيع لا يتعدّل.')) bodRun('disclose', { agree: true, answers, text: bodTxt('policy') }, 'سُجّل إقرارك');
}
function bodDiscHTML(d) { return `<p><b>${esc(d.name)}</b>، ${esc(d.capacity || '')}، سنة ${d.year}</p><p>${esc(d.text || '')}</p>${(d.answers || []).length ? `<table><thead><tr><th>السؤال</th><th>الإجابة</th><th>التفاصيل</th></tr></thead><tbody>${d.answers.map(q => `<tr><td>${esc(q.q)}</td><td>${q.yes ? 'نعم' : 'لا'}</td><td>${esc(q.note || '')}</td></tr>`).join('')}</tbody></table>` : `<p>${esc(d.details || 'لا يوجد تعارض')}</p>`}<p>وُقّع في ${fmtD(d.signed_at)}</p>${d.signed_sig ? `<img src="${esc(d.signed_sig)}" alt="" style="height:70px">` : ''}`; }
function bodPrintDisc(id) { const d = BOD.X.find(x => x.id === id); acPrintDoc('إقرار تعارض المصالح', bodDiscHTML(d), ''); }

/* ═════════ ملفي ═════════ */
function bodVote(a) { const c = BOD.cat || {}, y = bodYear(), why = []; if (c.vote === false) why.push('فئة العضوية بلا حق تصويت'); if (a.status !== 'active') why.push('العضوية غير سارية'); if (c.sub !== false && !BOD.U.some(u => +u.year === y && ['paid', 'waived'].includes(u.status))) why.push('اشتراك السنة غير مسدّد'); if (c.months && a.joined) { const d = new Date(a.joined); d.setMonth(d.getMonth() + c.months); if (d > new Date()) why.push('لم تكتمل ' + c.months + ' أشهر على العضوية'); } return why; }
function bodQR(t) { try { const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(t))); q.make(); return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch (e) { return ''; } }
function bodMe() {
  const a = BOD.a, w = bodVote(a), ST = { active: 'فعّالة', withdrawn: 'منسحب', suspended: 'موقوفة' };
  return `<div class="r-page bod">${bodHead('ملفي وعضويتي')}
  <div class="bod-id"><div class="bod-id-t"><img src="./assets/logo-white.png" alt=""><span>بطاقة عضوية</span></div><div class="bod-id-b">${bodPhoto(a, 76)}<div><b>${esc(a.name)}</b><span>${esc(a.role)}</span><small><bdi>${esc(a.number || '')}</bdi> · ${esc(a.category || '')} · ${ST[a.status] || ''}</small><small>عضو منذ ${fmtD(a.joined)}</small></div><div class="bod-qr" aria-hidden="true">${bodQR(a.number || '')}</div></div></div>
  <div class="r-grid2">${bodCard('user-round', 'بياناتي', bodDl([['الجوال', a.phone ? `<bdi>${esc(a.phone)}</bdi>` : '—'], ['البريد', a.email ? `<bdi>${esc(a.email)}</bdi>` : '—'], ['رقم الهوية', a.national_id ? `<bdi>${esc(a.national_id)}</bdi>` : ''], ['المؤهل', esc(a.edu || '—')], ['التخصص', esc(a.specialization || '—')], ['المهنة', esc(a.profession || '—')], ['المدينة', esc(a.city || '—')], ['العنوان', esc(a.address || '')], ['عضو مؤسس', a.founder ? 'نعم' : '']]), '<button class="link-btn" onclick="bodEdit()">تعديل</button>')}
  ${bodCard('id-card', 'العضوية', bodDl([['الفئة', esc(a.category || '')], ['الحالة', ST[a.status] || ''], ['تاريخ الانضمام', fmtD(a.joined)], ['التصويت', w.length ? 'غير مؤهل حالياً: ' + w.join('، ') : 'مؤهل للتصويت']]) + (a.history || []).map(h => bodRow(esc(h.t), esc(h.st || ''), `<span class="r-sub">${fmtD(h.at)}</span>`)).join(''))}</div>
  <div class="r-grid2">${bodCard('receipt', 'اشتراكاتي', BOD.U.map(u => bodRow('اشتراك ' + u.year, sar(u.amount) + ' ريال' + (u.due ? ' · الاستحقاق ' + fmtD(u.due) : ''), erpBadge(SB_ST, u.status))).join('') || '<p class="r-sub">لا اشتراكات مسجّلة.</p>', BOD.U.length ? '<button class="link-btn" onclick="bodPrintSubs()">كشف</button>' : '')}
  ${bodCard('folder-open', 'وثائقي', (a.files || []).map(f => `<a class="r-row ac-alert bod-row" href="${esc(f.url)}" target="_blank" rel="noopener"><i data-lucide="file"></i><span class="ft-t"><b>${esc(f.title)}</b></span></a>`).join('') || '<p class="r-sub">لا وثائق مرفوعة.</p>')}</div>
  ${bodCard('signature', 'توقيعي', (BOD.sig ? `<img class="wt-sig" src="${esc(BOD.sig)}" alt="توقيعي">` : '<p class="r-sub">لا يوجد توقيع محفوظ.</p>') + `<div class="bod-acts"><button class="btn btn-ghost" onclick="bodPad()">${BOD.sig ? 'تغيير التوقيع' : 'حفظ توقيعي'}</button></div>`)}</div>`;
}
function bodEdit() {
  const a = BOD.a, f = (k, l, x = '') => `<div class="field"><label for="be_${k}">${l}</label><input id="be_${k}" value="${esc(a[k] || '')}" ${x}></div>`;
  openModal('تعديل بياناتي', f('phone', 'الجوال', 'dir="ltr" inputmode="tel"') + f('specialization', 'التخصص') + f('profession', 'المهنة') + f('city', 'المدينة') + f('address', 'العنوان') + '<p class="r-hint">الاسم والبريد ورقم الهوية تعدّلها إدارة الجمعية.</p>', () => bodRun('profile', Object.fromEntries(['phone', 'specialization', 'profession', 'city', 'address'].map(k => [k, fval('be_' + k)])), 'حُفظت بياناتك'));
}
function bodPrintSubs() { acPrintDoc('كشف اشتراكات العضوية', `<p><b>${esc(BOD.a.name)}</b>، رقم العضوية ${esc(BOD.a.number || '')}</p><table><thead><tr><th>السنة</th><th>المبلغ</th><th>الاستحقاق</th><th>الحالة</th></tr></thead><tbody>${BOD.U.map(u => `<tr><td>${u.year}</td><td>${sar(u.amount)}</td><td>${fmtD(u.due)}</td><td>${(SB_ST[u.status] || {}).t || ''}</td></tr>`).join('')}</tbody></table>`, ''); }

/* ═════════ جهة الإدارة: الاجتماعات والقرارات ═════════ */
MEET_ST.sign = EST('بانتظار توقيع الرئيس', '#C97A08');
Object.assign(ERP_T.meetings, {
  title: r => r.title || 'اجتماع ' + MEET_BODY[r.body] + ' ' + (r.number || ''), search: ['title', 'ref', 'agenda', 'location'],
  cols: [['الاجتماع', r => `<b>${esc(bodName(r))}</b><div class="r-sub"><bdi>${esc(r.ref || '')}</bdi></div>`], ['الجهة', r => MEET_BODY[r.body] || r.body], ['التاريخ', r => fmtD(r.date)], ['المكان', r => esc(r.location || '—')], ['الحالة', r => erpBadge(MEET_ST, r.status)]],
  fields: [['body', 'الجهة', 'select', MEET_BODY], ['title', 'العنوان', 'text'], ['number', 'رقم الاجتماع', 'text'], ['date', 'التاريخ', 'date'], ['time', 'الساعة', 'text'], ['location', 'المكان أو رابط الاجتماع', 'text'], ['notice_at', 'تاريخ إرسال الدعوة', 'date'], ['planned_at', 'الموعد المجدول (إن اختلف)', 'date'], ['attendees', 'المدعوون والحضور', 'list-obj', [['name', 'الاسم'], ['role', 'الصفة'], ['present', 'حضر؟ (نعم/لا)']]], ['quorum', 'اكتمل النصاب', 'bool'], ['agenda', 'جدول الأعمال', 'textarea'], ['documents', 'وثائق الاجتماع', 'list-obj', [['title', 'الاسم'], ['url', 'الرابط']]], ['minutes', 'نص المحضر', 'textarea'], ['minutes_url', 'ملف المحضر', 'url'], ['center_due', 'آخر موعد لرفعه للمركز', 'date'], ['center_at', 'رُفع للمركز في', 'date']],
  defaults: () => ({ body: 'board', status: 'planned', date: today(), notice_at: today(), attendees: (ERP.rows.assembly_members || []).filter(a => a.on_board && a.status === 'active').sort(bodOrd).map(a => ({ name: a.name, role: a.role, present: '' })) }),
  flow: r => r.status === 'planned' ? [{ to: 'held', label: 'انعقد الاجتماع' }, { to: 'cancelled', label: 'إلغاء الاجتماع', ghost: 1, confirm: 'إلغاء الاجتماع؟' }] : r.status === 'held' ? [((FEAT.board || {}).minutes || {}).on ? { to: 'sign', label: 'إرسال لتوقيع الرئيس', check: x => (x.attendees || []).some(p => String(p.present || '').trim()) ? '' : 'سجّل الحضور أولاً' } : { to: 'minutes', label: 'اعتماد المحضر' }] : r.status === 'sign' ? [{ to: 'held', label: 'إرجاع للتعديل', ghost: 1 }] : [],
});
{ const F = ERP_T.decisions.fields; F.splice(5, 0, ['yes', 'مع', 'num'], ['no', 'ضد', 'num'], ['abstain', 'ممتنع', 'num']); const C = ERP_T.correspondence.fields; C.splice(C.findIndex(f => f[0] === 'assigned_to'), 0, ['signer', 'يوقّعه (اتركه فارغاً للمدير التنفيذي)', 'member']); }
Object.assign(ERP_T.disclosures, { acts: r => r.answers ? `<button class="btn btn-ghost" onclick="acPrintDoc('إقرار تعارض المصالح', bodDiscHTML(ERP.rows.disclosures.find(x=>x.id==='${r.id}')), '')"><i data-lucide="printer"></i> طباعة الإقرار</button>` : '' });
{ const F = ERP_T.assembly_members.fields; F.splice(F.findIndex(f => f[0] === 'joined'), 0, ['edu', 'المؤهل', 'text'], ['specialization', 'التخصص', 'text'], ['profession', 'المهنة', 'text'], ['city', 'المدينة', 'text'], ['address', 'العنوان', 'text']);
  ERP_T.assembly_members.view = r => `<h4>سجل العضوية</h4>${(r.history || []).map(h => `<div class="r-row"><span>${esc(h.t)}، ${esc(h.st || '')}</span><span class="r-sub">${fmtD(h.at)}</span></div>`).join('') || '<p class="r-sub">لا سجل.</p>'}<h4>التعهدات</h4>${[['secrecy', 'تعهد السرية'], ['conduct', 'ميثاق السلوك']].map(([k, n]) => `<div class="r-row"><span>${n}</span><span class="r-sub">${(r.acks || {})[k] ? 'وافق في ' + fmtD(r.acks[k]) : 'لم يوافق بعد'}</span></div>`).join('')}`; }

/* ═════════ لوحة التحكم ← المجلس ═════════ */
CTL_TABS.splice(2, 0, { id: 'board', name: 'المجلس', icon: 'landmark' });
async function bodCtl() {
  const [A, X] = await Promise.all(['assembly_members', 'disclosures'].map(t => RDB.list(t).catch(() => []))), s = await bodSetLoad(), y = bodYear(); await loadOrg();
  const row = a => { const m = ORG.members.find(x => x.assembly_id === a.id), k = a.acks || {}, n = (k.secrecy ? 1 : 0) + (k.conduct ? 1 : 0), d = m && X.some(x => x.member_id === m.id && +x.year === y), chip = (ok, t) => `<span class="r-badge" style="--c:${ok ? '#2E9E5B' : '#C97A08'}">${t}</span>`; return `<div class="bod-item">${bodPhoto(a, 44)}<div class="ft-t"><b>${esc(a.name)}</b><small>${esc(a.role)}</small></div><div class="bod-chips">${chip(m && m.user_id, !m ? 'بلا حساب' : m.user_id ? 'حسابه فعّال' : 'لم يفعّل حسابه')}${chip(n === 2, 'التعهدات ' + n + ' من 2')}${chip(d, d ? 'أفصح ' + y : 'لم يفصح ' + y)}</div><button class="btn btn-ghost btn-sm" onclick="${m ? `ctlInvite('${m.id}')` : `bodAccount('${a.id}')`}">${m ? 'رابط التفعيل' : 'إنشاء حساب'}</button></div>`; };
  const sw = (k, t, d) => { const v = s[k] || {}; return `<div class="bod-set"><label class="ft-row"><span class="ft-t"><b>${t}</b><small>${d}</small></span><input type="checkbox" role="switch" class="ft-sw" id="bs_${k}"${v.on ? ' checked' : ''}></label><div class="row2"><div class="field"><label for="bs_${k}_no">رقم قرار المجلس</label><input id="bs_${k}_no" value="${esc(v.no || '')}"></div><div class="field"><label for="bs_${k}_d">تاريخه</label><input type="date" id="bs_${k}_d" value="${esc(v.date || '')}"></div></div></div>`; };
  const live = A.filter(a => a.status === 'active').sort(bodOrd);
  return `<div class="bod">${bodCard('landmark', 'حسابات مجلس الإدارة', live.filter(a => a.on_board).map(row).join('') || '<p class="r-sub">أضف الأعضاء من «المجلس والحوكمة».</p>')}${bodCard('users', 'حسابات الجمعية العمومية', live.filter(a => !a.on_board).map(row).join('') || '<p class="r-sub">لا أعضاء.</p>')}
  <div class="card r-card"><h3>صلاحيات المجلس في بوابته</h3><p class="r-sub">كل صلاحية تحتاج رقم قرار المجلس وتاريخه.</p>${sw('letters', 'توقيع الخطابات', 'رئيس المجلس يوقّع الخطابات المحالة إليه')}${sw('minutes', 'توقيع المحاضر', 'المحضر لا يُعتمد إلا بتوقيع رئيس المجلس')}${sw('plan', 'الاطلاع على الخطة والإنجاز', 'ملخص الأهداف والمبادرات والمؤشرات لأعضاء المجلس')}
  <div class="field"><label for="bs_notice">مهلة الدعوة للاجتماع (بالأيام)</label><input type="number" id="bs_notice" min="0" value="${+s.notice || 15}"></div>
  <details class="bod-more"><summary>نصوص التعهدات والإقرار</summary>${[['policy', 'إقرار تعارض المصالح'], ['secrecy', 'تعهد السرية'], ['conduct', 'ميثاق السلوك']].map(([k, n]) => `<div class="field"><label for="bs_t_${k}">${n}</label><textarea id="bs_t_${k}" rows="5">${esc(bodTxt(k))}</textarea></div>`).join('')}</details><div class="bod-acts"><button class="btn btn-gold" onclick="bodSetSave()">حفظ</button></div></div></div>`;
}
async function bodSetSave() {
  const v = Object.assign({}, BOD.set); for (const k of ['letters', 'minutes', 'plan']) { v[k] = { on: fval('bs_' + k), no: fval('bs_' + k + '_no'), date: fval('bs_' + k + '_d') }; if (v[k].on && (!v[k].no || !v[k].date)) { rToast('اكتب رقم قرار المجلس وتاريخه لكل صلاحية مفعّلة', 1); return; } }
  v.notice = +fval('bs_notice') || 15; v.texts = {}; for (const k in BOD_TXT) { const t = fval('bs_t_' + k); if (t && t !== BOD_TXT[k]) v.texts[k] = t; } try { await RDB.upsertSetting('board', v); BOD.set = FEAT.board = v; rToast('حُفظت الإعدادات'); } catch (e) { rToast(e.message, 1); }
}
async function bodAccount(id) {
  const a = (await RDB.list('assembly_members')).find(x => x.id === id); if (!a.email) { rToast('أضف بريد العضو في سجله أولاً', 1); return; } if (!await apConfirm('إنشاء حساب لـ' + a.name + '؟ يرى بوابة الأعضاء فقط.')) return;
  try { await RDB.insert('members', { name: a.name, title: a.role, dept: 'board', role: 'staff', email: a.email, phone: a.phone || '', active: true, apps: ['board'], apps_custom: false, assembly_id: a.id }); rToast('أُنشئ الحساب. أرسل له رابط التفعيل.'); renderControl(); } catch (e) { rToast(e.message, 1); }
}
