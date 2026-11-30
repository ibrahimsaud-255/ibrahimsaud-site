/* site.js — الصفحة العامّة: المسارات + التسجيل بخطوات + صفحة المشارك
 * كلّ البيانات عبر API (core.js): الخادم الحقيقيّ إن رُبط، وإلا الوضع التجريبيّ في المتصفّح.
 * كلّ النصوص عبر t() من i18n.js (العربيّة الفصحى مرجعاً + ١١ لغة).
 */
window.siteMain = async () => {
  let P = { regOpen: true, centers: ['ثادق'], phase: 1, counts: {} };
  const RTL = () => LANG_INFO(LANG).dir === 'rtl';
  const TT = (id, f) => t(`track.${id}.${f}`);
  const EMAIL_RX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const toLatin = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const fail = e => toast(tSrv(e.message), 'info');
  const alignIn = () => `text-align:${RTL() ? 'right' : 'left'}`;
  I18N.vars = {
    phone: `<a href="https://wa.me/966${CONFIG.phone.slice(1)}" target="_blank" rel="noopener" dir="ltr">${CONFIG.phone}</a>`,
    email: `<a href="mailto:${CONFIG.email}" dir="ltr">${CONFIG.email}</a>`,
  };

  /* ═════════ اللغة ═════════ */
  await setLang(pickLang(), false);
  function paintStatic() {
    $('#langName').textContent = LANG_INFO(LANG).name;
    $('#langCode').textContent = LANG === 'ar' ? 'ع' : LANG === 'ur' ? 'اردو' : LANG.toUpperCase();
    $('#stTracks').textContent = N(TRACKS.length); $('#stWeeks').textContent = N(8); $('#stExams').textContent = N(DEFAULT_EXAMS.length);
    $('#stSeats').textContent = N(TRACKS.reduce((a, x) => a + x.target, 0));
    $$('.pillar .pi').forEach((el, k) => el.textContent = N(k + 1));
    $('#phaseList').innerHTML = CONFIG.phases.map((p, i) => `<li><span class="n">${N(i + 1)}</span><div><h3>${t(`phase.${i + 1}.name`)}</h3><p>${t(`phase.${i + 1}.weeks`)}</p></div></li>`).join('');
    paintTracks();
    if (CONFIG.demo) {
      const b = $('#demoBar'); b.classList.remove('hidden');
      b.innerHTML = `${ic('info')} <span>${t('demo.bar')}</span> <a href="${IN_ARTIFACT ? '#admin' : 'admin.html'}"><button>${t('demo.admin')}</button></a>`;
      $('svg', b).style.cssText = 'width:16px;height:16px';
    }
  }
  document.addEventListener('langchange', paintStatic);

  // قائمة اللغات: كلّ لغة باسمها وخطّها
  function openLangs() {
    const s = document.createElement('div'); s.className = 'lang-sheet';
    s.innerHTML = `<div class="lang-card" role="dialog" aria-modal="true"><div class="lang-top"><div><h3>${t('lang.title')}</h3><p>${t('lang.sub')}</p></div><button class="icon-btn" data-x aria-label="${t('btn.close')}">${ic('x')}</button></div>
      <div class="lang-list">${LANGS.map(l => `<button data-l="${l.code}" class="${l.code === LANG ? 'on' : ''}" lang="${l.code}" dir="${l.dir}"><b>${l.name}</b><small>${l.code === 'en' ? '' : l.en}</small></button>`).join('')}</div>
      ${LANG !== 'ar' ? `<p class="lang-note">${t('lang.note')}</p>` : ''}</div>`;
    document.body.appendChild(s);
    const close = () => s.remove();
    s.onclick = e => { if (e.target === s || e.target.closest('[data-x]')) close(); };
    $$('[data-l]', s).forEach(b => b.onclick = async () => { close(); await setLang(b.dataset.l); hideHint(); const u = new URL(location); u.searchParams.delete('lang'); history.replaceState(null, '', u); });
  }
  $('#langBtn').onclick = openLangs;

  // اقتراح لغة الجهاز مرّة واحدة (لا تبديل تلقائيّ)
  const hideHint = () => { $('#langHint').classList.add('hidden'); try { localStorage.setItem('ms_lang_hint', '1'); } catch {} };
  (async () => {
    let seen = null; try { seen = localStorage.getItem('ms_lang_hint') || localStorage.getItem('ms_lang'); } catch {}
    const dl = deviceLang(); if (seen || !dl || LANG !== 'ar') return;
    await loadLang(dl); await loadLang('en');
    const d = I18N.dict[dl] || {}, e = I18N.dict.en;
    const h = $('#langHint');
    h.innerHTML = `<span>${ic('info')} ${(d['lang.sub'] || e['lang.sub'])}</span><button class="btn btn-sm btn-primary" data-use>${LANG_INFO(dl).name}</button><button class="icon-btn" data-no aria-label="${t('btn.close')}">${ic('x')}</button>`;
    h.setAttribute('dir', LANG_INFO(dl).dir); h.classList.remove('hidden');
    $('[data-use]', h).onclick = async () => { hideHint(); await setLang(dl); };
    $('[data-no]', h).onclick = hideHint;
  })();

  /* ═════════ المسارات ═════════ */
  function paintTracks() {
    $('#trackGrid').innerHTML = TRACKS.map((x, i) => {
      const c = +(P.counts[x.id] || 0);
      return `<article class="track" style="--tc:${x.color};animation-delay:${i * 60}ms">
        <span class="tn">${t('track.n', { n: N(x.id) })}</span>
        <h3>${TT(x.id, 'name')}</h3>
        <p class="who">${TT(x.id, 'who')}</p>
        <div class="big num">${N(x.amount)}<small>${t('track.unit')}</small></div>
        <p class="plan">${TT(x.id, 'plan')}</p>
        <div><div class="meter"><span style="width:${Math.min(100, pct(c, x.target))}%"></span></div>
        <div class="seat"><span>${t('track.reg', { n: N(c) })}</span><span>${t('track.target', { n: N(x.target) })}</span></div></div>
      </article>`;
    }).join('');
  }
  paintStatic();
  const ready = API.publicInfo().then(x => { P = x; paintTracks(); }).catch(() => {});

  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (!g) return;
    e.preventDefault(); g.dataset.go === 'reg' ? openReg() : openMe();
  });
  if (location.hash === '#register') ready.then(openReg);
  if (location.hash === '#me') openMe();

  /* ═════════ هيكل الشاشة الكاملة ═════════ */
  function flow(title) {
    const f = document.createElement('div'); f.className = 'flow';
    f.innerHTML = `<div class="flow-top"><button class="icon-btn" data-back aria-label="${t('btn.back')}">${ic(RTL() ? 'chevR' : 'chevL')}</button><div class="ttl">${title}</div><button class="icon-btn" data-close aria-label="${t('btn.close')}">${ic('x')}</button></div>
      <div class="flow-prog"><span style="width:0"></span></div><div class="flow-body"></div><div class="flow-foot hidden"><div class="in"></div></div>`;
    document.body.appendChild(f); document.body.style.overflow = 'hidden';
    const api = {
      el: f, body: $('.flow-body', f),
      close() { f.remove(); document.body.style.overflow = ''; history.replaceState(null, '', location.pathname + location.search); },
      prog(v) { $('.flow-prog span', f).style.width = v + '%'; },
      foot(html) { const ft = $('.flow-foot', f); ft.classList.toggle('hidden', !html); $('.in', ft).innerHTML = html || ''; },
      render(html) { api.body.innerHTML = `<div class="flow-in">${html}</div>`; api.body.scrollTop = 0; },
      onBack: null,
    };
    $('[data-close]', f).onclick = () => api.close();
    $('[data-back]', f).onclick = () => api.onBack ? api.onBack() : api.close();
    return api;
  }
  // زرّ ينتظر طلباً للخادم: يُعطَّل ويكتب «لحظة…» حتى يرجع الجواب
  async function busy(btn, fn) {
    if (!btn || btn.disabled) return; const x = btn.innerHTML; btn.disabled = true; btn.innerHTML = t('busy');
    try { return await fn(); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = x; } }
  }

  // مربّعات الرمز (٦ أرقام): لصق، انتقال تلقائيّ، وإرسال عند الاكتمال
  function otpBoxes(root, onFull) {
    const ins = $$('.otp input', root); ins[0].focus();
    ins.forEach((el, k) => {
      el.oninput = () => { el.value = toLatin(el.value).replace(/\D/g, '').slice(-1); if (el.value && ins[k + 1]) ins[k + 1].focus(); if (ins.every(x => x.value)) onFull(); };
      el.onkeydown = e => { if (e.key === 'Backspace' && !el.value && ins[k - 1]) ins[k - 1].focus(); };
      el.onpaste = e => { const v = toLatin(e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (v.length === 6) { e.preventDefault(); v.split('').forEach((c, j) => ins[j].value = c); onFull(); } };
    });
    return { code: () => ins.map(x => x.value).join(''), clear: () => { ins.forEach(x => x.value = ''); ins[0].focus(); } };
  }
  const OTP6 = () => `<div class="otp" dir="ltr">${[0, 1, 2, 3, 4, 5].map(() => `<input inputmode="numeric" maxlength="1" autocomplete="one-time-code" aria-label="${t('otp.digit')}">`).join('')}</div>`;

  /* ═════════ التسجيل ═════════ */
  function openReg() {
    if (!P.regOpen) { toast(t('reg.closed'), 'info'); return; }
    history.replaceState(null, '', location.pathname + location.search + '#register');
    const F = flow(t('reg.title'));
    const d = { forWho: 'self', name: '', gender: '', age: '', arabic: LANG === 'ar' ? 'yes' : 'no', nationality: t('f.natDefault'), center: P.centers[0], phone: '', email: '', guardian: '', memorized: '0', goal: '', track: null, lang: LANG };
    const steps = [who, info, level, verify];
    let i = 0;
    const go = n => { i = n; F.prog(((i + 1) / (steps.length + 1)) * 100); steps[i](); };
    F.onBack = () => i ? go(i - 1) : F.close();
    go(0);

    function who() {
      F.render(`<h2>${t('who.h')}</h2><p class="muted">${t('who.p')}</p>
        <div class="choices">
          <button class="choice ${d.forWho === 'self' ? 'on' : ''}" data-v="self"><span class="dot"></span><span><b>${t('who.self')}</b><small>${t('who.selfSub')}</small></span></button>
          <button class="choice ${d.forWho === 'child' ? 'on' : ''}" data-v="child"><span class="dot"></span><span><b>${t('who.child')}</b><small>${t('who.childSub')}</small></span></button>
        </div>`);
      $$('.choice', F.body).forEach(c => c.onclick = () => { d.forWho = c.dataset.v; go(1); });
      F.foot('');
    }

    function info() {
      const child = d.forWho === 'child', og = child ? ' ' + t('f.ofGuardian') : '';
      const hint = t('f.nameHint');
      F.render(`<h2>${child ? t('info.hChild') : t('info.hSelf')}</h2><p class="muted">${t('info.p')}</p>
        <div class="field"><label for="f-name">${child ? t('f.nameChild') : t('f.name')}</label><input class="input" id="f-name" autocomplete="name" value="${esc(d.name)}" placeholder="${esc(t('f.namePh'))}">${hint ? `<span class="hint">${hint}</span>` : ''}</div>
        <div class="field"><span class="label">${t('f.gender')}</span><div class="seg block" id="f-gender"><button data-v="m" class="${d.gender === 'm' ? 'on' : ''}">${t('f.m')}</button><button data-v="f" class="${d.gender === 'f' ? 'on' : ''}">${t('f.f')}</button></div></div>
        <div class="row">
          <div class="field"><label for="f-age">${t('f.age')}</label><input class="input num" id="f-age" type="number" inputmode="numeric" min="4" max="99" value="${esc(d.age)}" placeholder="${esc(t('f.agePh'))}"></div>
          <div class="field"><label for="f-center">${t('f.center')}</label><select class="input" id="f-center">${P.centers.map(c => `<option ${c === d.center ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        </div>
        <div class="field"><span class="label">${t('f.arabic')}</span><div class="seg block" id="f-ar"><button data-v="yes" class="${d.arabic === 'yes' ? 'on' : ''}">${t('f.yes')}</button><button data-v="no" class="${d.arabic === 'no' ? 'on' : ''}">${t('f.no')}</button></div></div>
        <div class="field"><label for="f-nat">${t('f.nat')}</label><input class="input" id="f-nat" value="${esc(d.nationality)}"></div>
        ${child ? `<div class="field"><label for="f-g">${t('f.guardian')}</label><input class="input" id="f-g" value="${esc(d.guardian)}"></div>` : ''}
        <div class="field"><label for="f-phone">${t('f.phone')}${og}</label><input class="input num" id="f-phone" type="tel" inputmode="tel" dir="ltr" style="${alignIn()}" value="${esc(d.phone)}" placeholder="05XXXXXXXX"></div>
        <div class="field"><label for="f-email">${t('f.email')}${og}</label><input class="input" id="f-email" type="email" inputmode="email" dir="ltr" style="${alignIn()}" value="${esc(d.email)}" placeholder="name@example.com"><span class="hint">${t('f.emailHint')}</span></div>`);
      $$('#f-gender button,#f-ar button', F.body).forEach(b => b.onclick = () => { $$('button', b.parentNode).forEach(x => x.classList.toggle('on', x === b)); });
      F.foot(`<button class="btn btn-lg btn-primary" id="next">${t('btn.next')}</button>`);
      $('#next').onclick = () => {
        d.name = $('#f-name').value.trim().replace(/\s+/g, ' '); d.gender = $('#f-gender .on')?.dataset.v || ''; d.age = toLatin($('#f-age').value);
        d.center = $('#f-center').value; d.arabic = $('#f-ar .on')?.dataset.v || 'yes'; d.nationality = $('#f-nat').value.trim();
        d.guardian = $('#f-g')?.value.trim() || ''; d.phone = toLatin($('#f-phone').value).replace(/\D/g, ''); d.email = $('#f-email').value.trim().toLowerCase();
        const err = d.name.split(' ').length < 3 ? 'err.name' : !d.gender ? 'err.gender' : !(+d.age >= 4 && +d.age <= 99) ? 'err.age'
          : !/^05\d{8}$/.test(d.phone) ? 'err.phone' : !EMAIL_RX.test(d.email) ? 'err.email' : '';
        if (err) return toast(t(err), 'info');
        if (d.trackTouched && !eligibleTracks(d).includes(d.track)) d.trackTouched = false;   // تغيّر العمر بعد اختيار المسار
        go(2);
      };
    }

    function level() {
      const opts = ['0', '10', '20', '42'];
      const goals = ['10', '42', '50', '100'];
      const draw = () => {
        const sug = d.goal ? suggestTrack(d) : null;
        const elig = eligibleTracks(d);
        if (sug && !d.trackTouched) d.track = sug.id;
        F.render(`<h2>${t('level.h')}</h2><p class="muted">${t('level.p')}</p>
          <div class="field"><label for="f-mem">${t('mem.label')}</label><select class="input" id="f-mem">${opts.map(v => `<option value="${v}" ${v === d.memorized ? 'selected' : ''}>${t('mem.' + v)}</option>`).join('')}</select></div>
          <span class="label">${t('goal.label')}</span>
          <div class="choices" style="margin:8px 0 22px">${goals.map(v => `<button class="choice ${d.goal === v ? 'on' : ''}" data-goal="${v}"><span class="dot"></span><span><b>${t(`goal.${v}.t`)}</b><small>${t(`goal.${v}.s`)}</small></span></button>`).join('')}</div>
          ${sug ? `<div class="suggest"><div class="k">${ic('sparkle')} ${t('sug.k')}</div><h3>${TT(d.track, 'name')}</h3><p>${TT(d.track, 'plan')}</p>
            ${sug.note ? `<div class="note">${ic('info')}<span>${t('note.age1012')}</span></div>` : ''}</div>
            ${elig.length > 1 ? `<span class="label">${t('sug.other')}</span><div class="choices" style="margin-top:8px">${elig.filter(x => x !== d.track).map(id => `<button class="choice" data-track="${id}"><span class="dot"></span><span><b>${TT(id, 'name')}</b><small>${TT(id, 'plan')}</small></span></button>`).join('')}</div>` : ''}` : ''}`);
        $('#f-mem').onchange = e => d.memorized = e.target.value;
        $$('[data-goal]', F.body).forEach(b => b.onclick = () => { d.goal = b.dataset.goal; d.trackTouched = false; draw(); });
        $$('[data-track]', F.body).forEach(b => b.onclick = () => { d.track = +b.dataset.track; d.trackTouched = true; draw(); toast(t('sug.picked', { name: TT(d.track, 'name') })); });
        F.foot(`<button class="btn btn-lg btn-primary" id="next" ${d.goal ? '' : 'disabled'}>${t('btn.next')}</button>`);
        $('#next').onclick = () => go(3);
      };
      draw();
    }

    async function verify() {
      let r;
      try { r = await API.sendCode(d.email, 'register', LANG); }
      catch (e) { fail(e); if (e.status !== 429) return go(1); r = {}; }
      F.render(`<div style="text-align:center"><div class="done-ic" style="background:var(--accent-soft);color:var(--accent)">${ic('mail')}</div>
        <h2>${t('verify.h')}</h2><p class="muted">${t('verify.sent')}<br><b dir="ltr" style="color:var(--ink)">${esc(d.email)}</b><br><small>${t('verify.spam')}</small></p></div>
        ${OTP6()}
        ${r.demoCode ? `<p class="demo-code">${t('demo.code')} <b class="num" dir="ltr">${r.demoCode}</b></p>` : ''}
        <p style="text-align:center;margin-top:16px"><button class="btn btn-ghost btn-sm" id="resend">${t('verify.resend')}</button></p>
        <p class="muted" style="text-align:center;font-size:12.5px;margin-top:14px">${t('verify.consent')}</p>`);
      const box = otpBoxes(F.body, () => submit());
      $('#resend').onclick = () => busy($('#resend'), async () => { try { const x = await API.sendCode(d.email, 'register', LANG); toast(t('verify.resent'), 'mail'); if (x.demoCode) $('.demo-code b').textContent = x.demoCode; } catch (e) { fail(e); } });
      F.foot(`<button class="btn btn-lg btn-primary" id="next">${t('verify.confirm')}</button>`);
      $('#next').onclick = () => submit();
      function submit() {
        const code = box.code();
        if (code.length < 6) return toast(t('err.codeShort'), 'info');
        return busy($('#next'), async () => {
          try { const res = await API.register(d, code); finish(res.participant); }
          catch (e) { toast(tSrv(e.message), 'x'); box.clear(); }
        });
      }
    }

    function finish(p) {
      P.counts[p.track] = (P.counts[p.track] || 0) + 1; paintTracks();
      F.prog(100); F.onBack = () => F.close();
      F.render(`<div style="text-align:center"><div class="done-ic">${ic('check')}</div><h2>${t('done.h')}</h2><p class="muted" style="margin-bottom:22px">${t('done.p')}</p></div>
        ${passCard(p)}
        <div class="card"><div class="list-row"><div class="l"><b>${t('done.nextH')}</b><small>${t('done.nextP')}</small></div></div></div>`);
      F.foot(`<button class="btn btn-lg btn-primary" id="toMe">${t('btn.me')}</button><button class="btn btn-lg" id="again">${t('done.again')}</button>`);
      $('#toMe').onclick = () => { F.close(); openMe(d.email); };
      $('#again').onclick = () => { F.close(); openReg(); };
    }
  }

  function passCard(p) {
    const st = { pending: t('st.pending'), active: t('st.active'), withdrawn: t('st.withdrawn') }[p.status] || '';
    return `<div class="pass"><span class="pno num">#${p.no}</span><div class="pk">${t('pass.card')}</div><div class="pname">${esc(p.name)}</div>
      <div class="pgrid"><div><span class="pk">${t('pass.track')}</span><b>${TT(p.track, 'name')}</b></div><div><span class="pk">${t('pass.plan')}</span><b>${t('pass.hadiths', { n: N(TRACK(p.track).amount) })}</b></div>
      <div><span class="pk">${t('pass.group')}</span><b>${p.groupN ? t('pass.groupN', { n: N(p.groupN) }) : t('pass.soon')}</b></div><div><span class="pk">${t('pass.status')}</span><b>${st}</b></div></div></div>`;
  }

  /* ═════════ صفحة المشارك ═════════ */
  function openMe(prefill = '') {
    history.replaceState(null, '', location.pathname + location.search + '#me');
    const F = flow(t('me.title')); F.prog(100);
    let saved = null; try { saved = JSON.parse(SS.get('ms_me') || 'null'); } catch {}
    if (saved && saved.participants?.length) return show(saved);
    F.render(`<h2>${t('me.h')}</h2><p class="muted">${t('me.p')}</p>
      <div class="field"><label for="m-email">${t('f.email')}</label><input class="input" id="m-email" type="email" dir="ltr" style="${alignIn()}" placeholder="name@example.com" value="${esc(prefill)}"></div>
      ${CONFIG.demo ? `<p class="demo-code">${t('demo.try')} <b dir="ltr">${esc(API.demoEmail())}</b></p>` : ''}
      <div id="m-otp"></div>`);
    F.foot(`<button class="btn btn-lg btn-primary" id="send">${t('me.send')}</button>`);
    $('#send').onclick = () => busy($('#send'), async () => {
      const email = $('#m-email').value.trim().toLowerCase();
      if (!EMAIL_RX.test(email)) return toast(t('err.email'), 'info');
      let r; try { r = await API.sendCode(email, 'me', LANG); } catch (e) { fail(e); if (e.status !== 429) return; r = {}; }
      $('#m-otp').innerHTML = `<p class="muted" style="text-align:center">${t('me.ifReg')}</p>${OTP6()}
        ${r.demoCode ? `<p class="demo-code">${t('demo.code')} <b dir="ltr">${r.demoCode}</b></p>` : ''}`;
      const box = otpBoxes($('#m-otp'), () => enter());
      F.foot(`<button class="btn btn-lg btn-primary" id="enter">${t('me.enter')}</button>`);
      $('#enter').onclick = () => enter();
      function enter() {
        if (box.code().length < 6) return toast(t('err.codeShort'), 'info');
        return busy($('#enter'), async () => {
          try { const data = await API.me(email, box.code()); SS.set('ms_me', JSON.stringify(data)); show(data); }
          catch (e) { toast(tSrv(e.message), 'x'); box.clear(); }
        });
      }
    });

    function show(data) {
      const sc = {}, fin = {};
      (data.scores || []).forEach(r => (sc[r.exam_id] ||= {})[r.participant_id] = r.score);
      (data.finals || []).forEach(r => fin[r.participant_id] = r.total);
      const pass = data.passMark || 70, ph = Math.max(0, Math.min(3, data.phase ?? 1));
      F.render(data.participants.map(p => {
        const vals = DEFAULT_EXAMS.filter(e => e.kind === 'stage').map(e => sc[e.id]?.[p.id]).filter(v => v != null);
        const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
        const exams = DEFAULT_EXAMS.map(e => {
          const v = e.kind === 'final' ? fin[p.id] : sc[e.id]?.[p.id];
          return `<div class="list-row"><div class="l"><b>${t('exam.' + e.id)}</b><small>${t('exam.week', { n: N(e.week) })}</small></div><div class="v num" style="color:${v == null ? 'var(--muted)' : v >= pass ? 'var(--good)' : 'var(--warn)'}">${v == null ? '—' : N(v)}</div></div>`;
        }).join('');
        return `${passCard(p)}
          <div class="card card-pad" style="margin-bottom:14px"><span class="label">${t('me.where')}</span>
            <div class="tl">${CONFIG.phases.map((x, k) => `<span class="${k < ph ? 'on' : k === ph ? 'now' : ''}"></span>`).join('')}</div>
            <b>${t(`phase.${ph + 1}.name`)}</b> <span class="muted">— ${t(`phase.${ph + 1}.weeks`)}</span></div>
          <div class="card" style="margin-bottom:14px"><div class="card-head"><h3>${t('me.plan')}</h3><span class="badge accent">${t('pass.hadiths', { n: N(TRACK(p.track).amount) })}</span></div>
            <div class="card-pad" style="padding-top:12px"><p>${TT(p.track, 'plan')}</p><p class="muted" style="margin-top:6px;font-size:13px">${t('me.eval', { x: TT(p.track, 'exam') })}</p></div></div>
          <div class="card" style="margin-bottom:22px"><div class="card-head"><h3>${t('me.exams')}</h3>${avg != null ? `<span class="badge ${avg >= pass ? 'good' : 'warn'}">${t('me.avg', { n: N(avg) })}</span>` : ''}</div>${exams}</div>`;
      }).join('') + `<p style="text-align:center"><button class="btn btn-ghost" id="out">${ic('logout')} ${t('me.out')}</button></p>`);
      F.foot('');
      $('#out').onclick = () => { SS.del('ms_me'); F.close(); };
    }
  }
};
