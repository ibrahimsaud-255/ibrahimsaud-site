/* 45-board-rules.js — ما يفعله عضو المجلس من بوابته، بقواعده. الملف نفسه يشغّله الخادم (server.mjs) والنسخة التجريبية، فلا تختلف القواعد.
   ctx: { me, all(table), save(table,row), id(), now, today } */
const BOARD_CHAIR = 'رئيس مجلس الإدارة';
const boardNorm = s => String(s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
function boardAct(name, a, ctx) {
  const no = m => { const e = new Error(m); e.rule = 1; throw e; }, { me, all, save, now, today } = ctx, txt = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const M = all('assembly_members').find(x => x.id === me.assembly_id && me.assembly_id && x.status !== 'withdrawn'); if (!M || !(me.apps || []).concat(me.role === 'admin' ? 'board' : []).includes('board')) no('هذه الصفحة لأعضاء المجلس والجمعية العمومية');
  const set = (all('site_settings').find(x => x.key === 'board') || {}).value || {}, chair = !!M.on_board && M.role === BOARD_CHAIR, sig = (all('signatures').find(x => x.member_id === me.id) || {}).url || '';
  if (name === 'ack') { if (!['secrecy', 'conduct'].includes(a.kind)) no('تعهد غير معروف'); if ((M.acks || {})[a.kind]) return M; return save('assembly_members', { ...M, acks: { ...(M.acks || {}), [a.kind]: now } }); }
  if (name === 'profile') {
    const phone = txt(a.phone, 20); if (phone && !/^[+\d][\d\s-]{7,16}$/.test(phone)) no('رقم الجوال غير صحيح');
    const r = save('assembly_members', { ...M, phone, city: txt(a.city, 60), address: txt(a.address, 200), specialization: txt(a.specialization, 120), profession: txt(a.profession, 120) }), u = all('members').find(x => x.id === me.id); if (u) save('members', { ...u, phone }); return r;
  }
  if (name === 'note') { const m = boardMeetings(M, all('meetings')).find(x => x.id === a.meeting_id); if (!m) no('الاجتماع غير موجود'); const o = all('member_notes').find(x => x.member_id === me.id && x.meeting_id === m.id); return save('member_notes', { created_at: now, ...(o || { id: ctx.id() }), member_id: me.id, meeting_id: m.id, text: txt(a.text, 5000), at: now }); }
  if (name === 'signature') { const u = String(a.url || ''); if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(u) || u.length > 2e5) no('التوقيع غير صالح'); const o = all('signatures').find(x => x.member_id === me.id); return save('signatures', { created_at: now, ...(o || { id: ctx.id() }), member_id: me.id, url: u }); }
  if (name === 'disclose') {
    if (a.agree !== true) no('اقرأ التعهد ووافق عليه أولاً'); const year = +today.slice(0, 4); if (all('disclosures').some(d => d.member_id === me.id && +d.year === year)) no('قدّمت إقرار هذه السنة');
    const q = (Array.isArray(a.answers) ? a.answers : []).slice(0, 20).map(x => ({ q: txt(x.q, 400), yes: x.yes, note: txt(x.note, 1000) })); if (!q.length || q.some(x => typeof x.yes !== 'boolean')) no('أجب عن كل الأسئلة'); if (q.some(x => x.yes && !x.note)) no('اكتب التفاصيل عند كل إجابة بنعم');
    return save('disclosures', { id: ctx.id(), created_at: now, member_id: me.id, name: M.name, capacity: M.role, year, answers: q, has_conflict: q.some(x => x.yes), details: q.filter(x => x.yes).map(x => x.q + ' ' + x.note).join('\n'), text: txt(a.text, 6000), signed_at: today, signed_by: me.id, signed_ts: now, signed_sig: sig });
  }
  if (name === 'sign_minutes') {
    const m = all('meetings').find(x => x.id === a.id); if (!m || m.status !== 'sign') no('لا يوجد محضر بانتظار التوقيع'); if (!chair) no('توقيع المحضر لرئيس المجلس'); if (!(set.minutes || {}).on) no('توقيع المحاضر من البوابة غير مفعّل'); if (!sig) no('احفظ توقيعك أولاً من صفحة ملفي');
    return save('meetings', { ...m, status: 'minutes', minutes_signed: { by: me.id, name: M.name, role: M.role, at: now, sig } });
  }
  if (name === 'sign_letter') {
    const l = all('correspondence').find(x => x.id === a.id); if (!l || l.signer !== me.id || l.status !== 'pending') no('لا يوجد خطاب بانتظار توقيعك'); if (!chair) no('توقيع الخطابات لرئيس المجلس'); if (!(set.letters || {}).on) no('توقيع الخطابات من البوابة غير مفعّل'); if (!sig) no('احفظ توقيعك أولاً من صفحة ملفي');
    return save('correspondence', { ...l, status: 'signed', signed_by: me.id, signed_name: M.name + '، ' + M.role, signed_at: now, signed_sig: sig });
  }
  if (name === 'return_letter') { const l = all('correspondence').find(x => x.id === a.id), why = txt(a.note, 500); if (!l || l.signer !== me.id || l.status !== 'pending') no('لا يوجد خطاب بانتظار توقيعك'); if (!why) no('اكتب سبب الإرجاع'); return save('correspondence', { ...l, status: 'draft', log: (l.log || []).concat({ t: 'أعاده ' + M.role + ' للتعديل', by: me.id, at: now, note: why }) }); }
  no('إجراء غير معروف');
}
/* الاجتماعات التي يحق للعضو رؤيتها: عضو المجلس يرى المجلس والجمعية العمومية، وعضو الجمعية يرى اجتماعاتها، واللجان لمن هو في قائمة حضورها */
function boardAttend(M, m) { return (m.attendees || []).find(x => boardNorm(x.name) === boardNorm(M.name)); }
function boardMeetings(M, rows) { return rows.filter(m => m.body === 'assembly' || M.on_board && m.body === 'board' || !!boardAttend(M, m)); }
