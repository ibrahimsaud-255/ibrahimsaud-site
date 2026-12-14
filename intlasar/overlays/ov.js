// «منبر» — مكتبة طبقات البثّ. كل طبقة تقرأ الحالة من البرنامج (/state) وتتحدّث لحظيّاً (/events).
// أخطاء الطبقات تُرسل للبرنامج (داخل OBS ما فيه أدوات مطوّر)
const __log = m => { try { fetch("/log?m=" + encodeURIComponent(location.pathname + location.search + " | " + m)); } catch {} };
addEventListener("error", e => __log((e.message || e.type) + " @" + (e.lineno || "") + ":" + (e.colno || "")), true);
addEventListener("unhandledrejection", e => __log("rejection: " + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
(() => {
  const q = new URLSearchParams(location.search);
  const P = k => q.get(k);
  const W = 1920, H = 1080;
  // 4K: الطبقة تُرسم بنفس إحداثيّات 1080p وتُكبَّر ×٢ فتبقى حادّة
  if (q.get("z")) document.documentElement.style.zoom = q.get("z");
  // اللغة من الحالة (S.lang): غير العربيّ بأرقام لاتينيّة ونصوص مترجمة، والعربيّ كما هو
  const RUL = () => !!(S && S.lang && S.lang !== "ar");
  // نصّ لاتينيّ داخل العربيّ (مثل «Séance 1»): أرقامه تبقى لاتينيّة ويُعزَل اتّجاهه (LRI…PDI) حتى ما يقفز الرقم لطرف السطر
  const LAT = /[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F0-9 .,:;'’()\-]*[A-Za-z\u00C0-\u024F0-9)]|[A-Za-z\u00C0-\u024F]/g;
  const AR = s => { s = String(s ?? ""); if (RUL()) return s; if (/[A-Za-z\u00C0-\u024F]/.test(s)) return s.replace(LAT, m => "\u2066" + m + "\u2069").replace(/[0-9]+(?![^\u2066]*\u2069)/g, n => n.replace(/[0-9]/g, d => "٠١٢٣٤٥٦٧٨٩"[d])); return s.replace(/[0-9]/g, d => "٠١٢٣٤٥٦٧٨٩"[d]); };
  const tr = s => RUL() && window.I18N ? (I18N.set(S.lang), I18N.t(s)) : s;
  const T_ = window.MINBAR_THEMES;
  function el(tag, css = {}, parent = document.body, cls = "") {
    const e = document.createElement(tag); if (cls) e.className = cls; Object.assign(e.style, css); parent.appendChild(e); return e;
  }
  // ---------- الحالة ----------
  let S = null; const subs = [];
  async function load() { S = await (await fetch("/state", { cache: "no-store" })).json(); applyTheme(); return S; }
  function applyTheme() {
    const t = T_.theme(S.design.theme, S.design.custom);
    S._t = t;
    const r = document.documentElement.style;
    for (const [k, v] of Object.entries(T_.themeVars(t))) r.setProperty(k, v);
    document.documentElement.classList.toggle("light", t.light);
    document.documentElement.classList.toggle("ru", RUL());   // "ru" = لغة غير عربيّة (النسخة العالميّة)
    if (RUL() && window.I18N && I18N.META[S.lang]) document.documentElement.dataset.font = I18N.META[S.lang].font; else delete document.documentElement.dataset.font;
  }
  function listen(fn) { subs.push(fn); }
  function connect() {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    ws.onmessage = async e => {
      const { event, data } = JSON.parse(e.data);
      if (event === "state") { await load(); subs.forEach(f => f("state", S)); }
      else if (event === "book") { if (S) S.bookState = data; subs.forEach(f => f("book", data)); }
      else if (event === "reload") location.reload();
    };
    ws.onclose = () => setTimeout(connect, 1500);
  }
  // يرسم الطبقة كاملة، ويعيد رسمها كل ما تغيّرت البيانات أو التصميم
  async function boot(draw, { onBook } = {}) {
    await load();
    const run = () => { [...document.body.children].forEach(c => { if (c.tagName !== "SCRIPT" && !c.dataset.keep) c.remove(); }); draw(S); };
    await document.fonts.ready.catch(() => {});
    run();
    listen((kind, d) => { if (kind === "state") run(); else if (kind === "book" && onBook) onBook(d); });
    // OBS يخبر الطبقة لمّا يصير مشهدها على الهواء: نعيد الرسم (تعود الحركة) بدل إعادة تحميل الصفحة
    if (!onBook) addEventListener("obsSourceActiveChanged", e => { if (e.detail && e.detail.active) run(); });
    connect();
  }
  const texts = () => {
    const t = Object.assign({}, S.texts);
    if (!t.date) t.date = hijri();
    return t;
  };
  function hijri(d = new Date()) {
    try {
      const loc = RUL() && window.I18N && I18N.META[S.lang] ? I18N.META[S.lang].loc : "ar-SA";   // التاريخ الهجريّ نفسه بلغة الواجهة
      const day = new Intl.DateTimeFormat(loc, { weekday: "long" }).format(d);
      const h = new Intl.DateTimeFormat(loc + "-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(d);
      return `${day} ${h}`;
    } catch { return ""; }
  }
  // ---------- الأشكال ----------
  function archPath(w, h, ah = w * .42, inset = 0) {
    const x0 = inset, x1 = w - inset, y0 = inset, yb = h - inset, ww = x1 - x0, a = ah;
    return `M${x0},${yb} V${y0 + a} C${x0},${y0 + a * .42} ${x0 + ww * .30},${y0 + a * .12} ${x0 + ww / 2},${y0} C${x0 + ww * .70},${y0 + a * .12} ${x1},${y0 + a * .42} ${x1},${y0 + a} V${yb} Z`;
  }
  function roundPath(w, h, r, i = 0) {
    const x0 = i, y0 = i, x1 = w - i, y1 = h - i; r = Math.max(0, r - i);
    return `M${x0 + r},${y0}H${x1 - r}A${r},${r} 0 0 1 ${x1},${y0 + r}V${y1 - r}A${r},${r} 0 0 1 ${x1 - r},${y1}H${x0 + r}A${r},${r} 0 0 1 ${x0},${y1 - r}V${y0 + r}A${r},${r} 0 0 1 ${x0 + r},${y0}Z`;
  }
  // إطار الكاميرا حسب الشكل المختار: arch محراب | round مستطيل ناعم | oval بيضاويّ | rect حادّ
  function shapePath(shape, w, h, inset = 0) {
    if (shape === "arch") return archPath(w, h, w * .42 - inset * .4, inset);
    if (shape === "oval") return `M${w / 2},${inset}A${w / 2 - inset},${h / 2 - inset} 0 1 1 ${w / 2 - .01},${inset}Z`;
    return roundPath(w, h, shape === "rect" ? 6 : Math.min(w, h) * .07, inset);
  }
  function frameSVG(shape, [x, y, w, h], { sw = 2.5, inner = 12, fill = "none", parent = document.body } = {}) {
    const s = el("div", { left: x + "px", top: y + "px", width: w + "px", height: h + "px" }, parent, "abs");
    s.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="overflow:visible">
      <path d="${shapePath(shape, w, h, 0)}" fill="${fill}" stroke="var(--accent)" stroke-width="${sw}"/>
      ${inner ? `<path d="${shapePath(shape, w + inner * 2, h + inner * 2, 0)}" transform="translate(${-inner},${-inner})" fill="none" stroke="var(--accent)" stroke-opacity=".42" stroke-width="1"/>` : ""}
    </svg>`;
    return s;
  }
  // ---------- النقش ----------
  function pattern(parent, { alpha = .13, scale = 1, move = true, color } = {}) {
    const key = S.design.pattern || "khatam";
    const [pw, ph] = T_.patternSize(key, scale);
    const d = el("div", { position: "absolute", inset: `-${Math.ceil(ph)}px -${Math.ceil(pw)}px`, backgroundImage: T_.patternURI(key, color || S._t.accent, S._t.light ? alpha * .75 : alpha, scale), backgroundSize: `${pw}px ${ph}px` }, parent);
    if (move && S.design.motion !== false) d.animate([{ transform: "translate(0,0)" }, { transform: `translate(${pw}px,${ph}px)` }], { duration: 90000, iterations: Infinity, easing: "linear" });
    return d;
  }
  // ---------- الشعارات والرعاة ----------
  // كل الشعارات الظاهرة (حتى ٦) بألوانها الأصليّة؛ «أبيض» فقط لو اختاره المستخدم لذلك الشعار.
  // المقاس يصغر تلقائيّاً كل ما زاد العدد حتى يدخل الصفّ في مكانه.
  function logos(parent, { h = 64, gap = 28, maxW = 0 } = {}) {
    const list = (S.logos || []).filter(l => l && l.on !== false).slice(0, 6);
    if (!list.length) return null;
    const k = list.length <= 3 ? 1 : list.length === 4 ? .9 : .78;
    const hh = Math.round(h * k), gg = Math.round(gap * k);
    const row = el("div", { display: "flex", alignItems: "center", gap: gg + "px", height: hh + "px", flexWrap: "nowrap" }, parent);
    if (maxW) row.style.maxWidth = maxW + "px";
    list.forEach(l => {
      const slot = el("div", { height: hh + "px", maxWidth: hh * 2.4 + "px", flex: "none" }, row, "logo-slot");
      const img = el("img", { height: hh + "px", maxWidth: hh * 2.4 + "px", objectFit: "contain" }, slot); img.src = "/media/" + encodeURIComponent(l.file);
      if (l.mono) img.style.filter = S._t.light ? "brightness(0)" : "brightness(0) invert(1)";
      img.onerror = () => slot.remove();
    });
    return row;
  }
  function qr(parent, size = 120) {
    if (!S.qr) return null;
    const img = el("img", { width: size + "px", height: size + "px", borderRadius: "12px", background: "#fff", padding: "8px", boxSizing: "border-box" }, parent);
    img.src = "/media/" + encodeURIComponent(S.qr); img.onerror = () => img.remove();
    return img;
  }
  // ---------- الوقت ----------
  function countdownTo(hhmm) {
    const [h, m] = String(hhmm || "").split(":").map(Number);
    if (isNaN(h)) return null;
    const now = new Date(), t = new Date(now); t.setHours(h, m || 0, 0, 0);
    return Math.round((t - now) / 1000);
  }
  const mmss = s => {
    if (s == null) return ""; s = Math.max(0, s);
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0");
    return AR(h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`);
  };
  Object.assign(window, { P, W, H, AR, tr, el, boot, texts, hijri, archPath, shapePath, frameSVG, pattern, logos, qr, countdownTo, mmss, MB: { get S() { return S; } } });
})();
