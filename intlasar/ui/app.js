// «بث الدروس العلمية» — واجهة غرفة التحكّم (مصمّمة لغير التقنيّين: أزرار كبيرة وأيقونات واضحة)
const $ = id => document.getElementById(id);
const api = window.minbar;
// اللغة: من العمليّة الرئيسيّة عبر ?lang= — العربيّ بلا أيّ تغيير
const LANG = I18N.set(new URLSearchParams(location.search).get("lang"));
const t = I18N.t, tx = I18N.tx;
const AR = I18N.num;
if (LANG !== "ar") { document.documentElement.lang = LANG; document.documentElement.dir = I18N.meta.dir; document.documentElement.dataset.font = I18N.meta.font; document.title = t(document.title); I18N.translateDOM(document.body); }
const TH = window.MINBAR_THEMES;
let ST = null, META = null, CATALOG = null, LIB = [];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function toast(t, ms = 2600) { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove("on"), ms); }
const patch = async p => { ST.settings = await api.call("settings:patch", p); return ST.settings; };
const S = () => ST.settings;
const icons = (root = document) => root.querySelectorAll("[data-i]").forEach(e => { if (!e.firstChild) e.innerHTML = (ICON(e.dataset.i).match(/<svg[\s\S]*<\/svg>/) || [""])[0]; });
if (navigator.platform.startsWith("Mac")) document.body.classList.add("mac");
icons();

// ---------- البداية ----------
async function init() {
  ST = await api.call("state:get");
  if (ST.langs) langSwitch();
  $("bookOnly").checked = !!S().design.hideSpeaker;
  renderScenes(); renderTabs(); renderTexts(); renderDesign(); renderLogos(); renderLive(); renderFraming();
  await refreshLib(); await loadMeta();
  engineState(ST.engine === "ready" ? { state: "ready" } : { state: "starting" });
  setScene(ST.program); outputs(ST.outputs); chaptersOut(ST.chapters); if (ST.cams) camUI(ST.cams);
}
// ---------- النسخة العالميّة فقط: زرّ اللغة + شاشة اختيار اللغة (أوّل تشغيل) ----------
function langSwitch() {
  const b = document.createElement("button"); b.className = "langsw"; b.title = "Language · اللغة";
  b.innerHTML = `<span data-i="globe"></span><span>${esc(I18N.NATIVE[LANG])}</span>`;
  b.onclick = () => (OUT.stream || OUT.rec) ? toast(t("التغيير يُطبَّق بعد إيقاف البثّ والتسجيل")) : langPicker(false);
  $("qBadge").before(b); icons(b);
  if (!ST.langChosen) langPicker(true);
}
function langPicker(first) {
  if ($("langPick")) return;
  const w = document.createElement("div"); w.id = "langPick"; w.className = "langpick" + (first ? " first" : "");
  const list = ST.langs.map(l => `<button data-l="${l.code}" dir="${l.dir}" class="${l.code === LANG ? "on" : ""}">${esc(l.native)}</button>`).join("");
  w.innerHTML = `<div class="lp-card" dir="ltr"><div class="lp-h"><span data-i="globe"></span><b>Choose your language</b><b dir="rtl">اختر لغتك</b></div>
    <div class="lp-list">${list}</div>${first ? "" : `<button class="lp-x" data-i="close" aria-label="Close"></button>`}</div>`;
  w.querySelectorAll(".lp-list button").forEach(b => b.onclick = () => {
    if (first || b.dataset.l !== LANG) api.call("lang:set", b.dataset.l); else w.remove();
  });
  const x = w.querySelector(".lp-x"); if (x) x.onclick = () => w.remove();
  if (!first) w.onclick = e => { if (e.target === w) w.remove(); };
  document.body.appendChild(w); icons(w);
}
// ---------- المحرّك والمعاينة ----------
function engineState(st) {
  const e = $("eng"), m = $("previewMsg");
  const map = { ready: [t("جاهز"), "ok"], starting: [t("يشتغل…"), ""], disconnected: [t("يعيد الاتّصال…"), "bad"], stopped: [t("متوقّف"), "bad"], missing: [t("يحتاج تثبيت"), "bad"], error: [t("خطأ"), "bad"] };
  const [lbl, c] = map[st.state] || [st.state, ""];
  e.textContent = "● " + lbl; e.className = "pill " + c;
  if (st.state === "ready") { m.textContent = ""; loadDevices(); }
  // ويندوز: المحرّك مدمج — غيابه يعني ملفّات ناقصة (برنامج حماية أو تثبيت لم يكتمل)، بلا ذكر لأيّ برنامج آخر
  else if (st.state === "missing" && !/Mac/.test(navigator.platform)) m.innerHTML = tx("ENGINE_FILES", `ملفّات محرّك البثّ ناقصة على هذا الجهاز — غالباً برنامج الحماية حجبها.<br>
      أضف البرنامج لاستثناءات برنامج الحماية، ثمّ أعد تثبيته. وإذا استمرّت راسلنا.`);
  else if (st.state === "missing") {
    // ماك: نزّل نسخة OBS المناسبة لمعالج الجهاز مباشرة (آبل أو إنتل)
    const url = ST && ST.platform === "darwin"
      ? `https://github.com/obsproject/obs-studio/releases/download/33.0.1/OBS-Studio-33.0.1-macOS-${ST.arch === "arm64" ? "Apple" : "Intel"}.dmg`
      : "https://obsproject.com/download";
    m.innerHTML = tx("OBS_MISSING", `خطوة وحدة قبل أوّل استخدام: تثبيت محرّك البثّ المجّانيّ <b>OBS Studio</b>.<br>
      ١) اضغط الزرّ ← ٢) افتح الملفّ واسحب OBS إلى «التطبيقات» ← ٣) أغلق البرنامج وافتحه من جديد.<br>
      <small>ما تحتاج تفتح OBS أبداً — البرنامج يشغّله بنفسه بالخلفيّة.</small>`) + `<br><br>
      <button class="pri" onclick="api.call('open:external','${url}')">${t("تحميل المحرّك")}</button>`;
  }
  // ويندوز: لا x264 ولا مرمّز كرت شاشة (غالباً برنامج حماية حجب ملفّات المحرّك)
  else if (st.state === "error" && st.error === "NO_ENCODER") m.innerHTML = tx("NO_ENCODER", `محرّك البثّ ما لقى مرمّز فيديو على هذا الجهاز — غالباً برنامج الحماية حجب أحد ملفّاته.<br>
      أضف البرنامج لاستثناءات برنامج الحماية، ثمّ أعد تثبيته وافتحه من جديد. وإذا استمرّت راسلنا.`) + `<br><br>
      <button class="pri" onclick="api.call('engine:restart')">${t("أعد تشغيله")}</button>`;
  // ويندوز: مكتبة «Visual C++» من مايكروسوفت ناقصة — رابطها الرسميّ، ثمّ إعادة التشغيل
  else if (st.state === "error" && st.error === "VCRT_MISSING") m.innerHTML = tx("VCRT_MISSING", `خطوة وحدة قبل أوّل استخدام: محرّك البثّ يحتاج ملفّاً مجّانيّاً من مايكروسوفت (Visual C++).<br>
      ١) اضغط الزرّ ونزّل الملفّ ← ٢) افتحه واضغط «تثبيت» ← ٣) ارجع هنا واضغط «أعد تشغيله».`) + `<br><br>
      <button class="pri" onclick="api.call('open:external','https://aka.ms/vs/17/release/vc_redist.x64.exe')">${t("تحميل الملفّ")}</button>
      <button onclick="api.call('engine:restart')">${t("أعد تشغيله")}</button>`;
  else if (st.state === "error" && st.error === "NO_GPU") m.innerHTML = tx("NO_GPU", `محرّك البثّ ما قدر يشغّل كرت الشاشة في هذا الجهاز.<br>
      حدّث تعريف كرت الشاشة من «Windows Update» (التحديثات الاختياريّة) أو من موقع الشركة، ثمّ أعد تشغيل الجهاز. وإذا استمرّت راسلنا.`) + `<br><br>
      <button class="pri" onclick="api.call('engine:restart')">${t("أعد تشغيله")}</button>`;
  else if (st.state === "error") m.innerHTML = tx("ENGINE_ERR", `محرّك البثّ ما اشتغل على هذا الجهاز.<br>
      جرّب «أعد تشغيله». وإذا تكرّرت: أضف البرنامج لاستثناءات برنامج الحماية وأعد تثبيته، أو أعد تشغيل الجهاز. وإذا استمرّت راسلنا بصورة من هذه الشاشة.`) + `<br><br>
      <button class="pri" onclick="api.call('engine:restart')">${t("أعد تشغيله")}</button><br><small dir="ltr" style="opacity:.5">${String(st.error || "").replace(/[<>&]/g, "")}</small>`;
  else if (st.state === "stopped") m.innerHTML = `${t("توقّف المحرّك.")}<br><br><button class="pri" onclick="api.call('engine:restart')">${t("أعد تشغيله")}</button>`;
  else if (!$("preview").src) m.textContent = t("جارٍ التشغيل…");
}
api.on("engine", engineState);
api.on("preview", d => { $("preview").src = d; });
api.on("busy", x => { $("busy").hidden = !x; $("busy").textContent = x || ""; });
api.on("toast", m => toast(m, String(m).length > 30 ? 6500 : 2600));

// ---------- المشاهد ----------
function renderScenes() {
  const g = $("scenes"); g.innerHTML = "";
  ST.scenes.forEach((s, i) => {
    const b = document.createElement("button"); b.dataset.name = s.name;
    b.innerHTML = `${ICON("sc_" + (s.icon || "person"))}<span>${t(s.name)}</span><kbd>${AR(i + 1)}</kbd>`;
    b.onclick = () => { setScene(s.name); api.call("scene:set", s.name).catch(e => toast(e.message)); };
    g.appendChild(b);
  });
}
function setScene(n) { ST.program = n; document.querySelectorAll("#scenes button").forEach(b => b.classList.toggle("on", b.dataset.name === n)); }
api.on("scene", setScene);

// ---------- الكاميرا ----------
api.on("cams", c => camUI(c));
function camUI(c) {
  const live = c.live || {}, el = $("camState");
  el.classList.toggle("on", !!live.sheikh);
  el.querySelector(".tx").textContent = live.sheikh ? (S().design.hideSpeaker ? t("الكاميرا شغّالة — والمتحدّث مخفي") : t("الكاميرا شغّالة")) : t("ما فيه كاميرا — المشاهد مرتّبة بدونها");
}
$("bookOnly").onchange = e => patch({ design: { hideSpeaker: e.target.checked } }).then(() => toast(e.target.checked ? t("الكتاب فقط — المتحدّث مخفي") : t("المتحدّث ظاهر")));

// ---------- البثّ والتسجيل ----------
let OUT = {};
function outputs(o) {
  OUT = o || {};
  $("btnLive").classList.toggle("on", !!OUT.stream); $("btnRec").classList.toggle("on", !!OUT.rec);
  $("onair").hidden = !OUT.stream;
  $("btnRec").querySelector("[data-i]").innerHTML = ""; $("btnRec").querySelector("[data-i]").dataset.i = OUT.rec ? "stop" : "rec"; icons($("btnRec"));
}
api.on("outputs", outputs);
const clock = t0 => { const s = Math.max(0, Math.floor((Date.now() - t0) / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
setInterval(() => {
  $("btnLive").querySelector(".lb").textContent = OUT.stream ? t("مباشر {0}", AR(clock(OUT.streamT0 || OUT.t0))) : t("بثّ مباشر");
  $("btnRec").querySelector(".lb").textContent = OUT.rec ? t("إيقاف {0}", AR(clock(OUT.recT0 || OUT.t0))) : t("تسجيل");
}, 500);
$("btnLive").onclick = () => {
  if (OUT.stream && !confirm(t("إيقاف البثّ المباشر؟"))) return;
  api.call("output:stream").then(r => { if (Array.isArray(r)) toast(t("بدأ البثّ على: {0}", r.map(k => t(PLAT[k].n)).join(" + ")), 3500); }).catch(e => toast(e.message, 4500));
};
$("btnRec").onclick = () => api.call("output:record").then(() => toast(OUT.rec ? t("أُوقف التسجيل وحُفظ") : t("بدأ التسجيل"))).catch(e => toast(e.message));

// ---------- الكتاب ----------
const BS = () => S().bookState;
async function loadMeta() {
  META = S().book ? await api.call("book:meta", S().book.id) : null;
  $("bkName").textContent = META ? META.title : t("لا يوجد كتاب — اختر من «الكتب»");
  $("toc").innerHTML = `<option value="">${t("انتقل إلى باب…")}</option>` + (META && META.toc || []).filter(t => t.level <= 4).map(t => `<option value="${t.page}">${"  ".repeat(Math.max(0, t.level - 1))}${esc(t.title)}</option>`).join("");
  bookUI(); renderCurBook();
}
function chapterOf(p) { let c = null; for (const t of (META && META.toc) || []) if (t.page <= p && t.level <= 3) c = t; return c; }
function bookUI() {
  const b = BS();
  $("pNum").textContent = META ? AR(`${b.page} / ${META.pages}`) : "—";
  const c = chapterOf(b.page); $("bkChap").textContent = c ? c.title : "";
  $("bFocus").classList.toggle("on", !!b.focus); $("bBand").classList.toggle("on", b.band != null);
  $("zLvl").textContent = "×" + AR(String(b.zoom || 1)); $("zLvl").classList.toggle("on", !!b.focus);
}
async function book(n) {
  const b = Object.assign({}, BS(), n);
  if (META) b.page = Math.max(1, Math.min(META.pages || 1, b.page));
  S().bookState = b; bookUI();
  await api.call("book:state", b);
}
const twoPages = () => /مفتوح|الكتاب \+/.test(ST.program || "") && !BS().focus && !(META && META.aspect > 1.02);
function page(d) { const b = BS(); book({ page: b.page + d * (twoPages() ? 2 : 1), band: b.band != null ? .08 : null }); }
function line(d) {
  const b = Object.assign({}, BS()); if (b.band == null) b.band = .08;
  b.band = +(b.band + d * b.step).toFixed(4);
  if (b.band > .93) { b.page += 1; b.band = .08; } else if (b.band < .03) { if (b.page > 1) { b.page -= 1; b.band = .86; } else b.band = .03; }
  book(b);
}
$("pPrev").onclick = () => page(-1); $("pNext").onclick = () => page(1);
$("bUp").onclick = () => line(-1); $("bDown").onclick = () => line(1);
$("bBand").onclick = () => book({ band: BS().band == null ? .1 : null });
$("bFocus").onclick = () => book({ focus: !BS().focus, band: BS().band == null ? .1 : BS().band });
// مستويات التكبير: «+» يفتح التكبير ثمّ يزيده، «−» ينقصه ثمّ يغلقه
const ZOOMS = [1, 1.25, 1.5, 1.8, 2.2];
function zoomStep(d) {
  const b = BS(), i = Math.max(0, ZOOMS.indexOf(b.zoom || 1));
  if (d > 0) { if (!b.focus) return book({ focus: true, zoom: b.zoom || 1, band: b.band == null ? .1 : b.band }); return book({ zoom: ZOOMS[Math.min(ZOOMS.length - 1, i + 1)] }); }
  if (b.focus && i > 0) return book({ zoom: ZOOMS[i - 1] });
  if (b.focus) return book({ focus: false });
}
$("bZin").onclick = () => zoomStep(1); $("bZout").onclick = () => zoomStep(-1);
$("toc").onchange = e => { if (e.target.value) { book({ page: +e.target.value }); e.target.value = ""; } };
addEventListener("keydown", e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (!$("libView").hidden) { if (e.key === "Escape") closeLib(); return; }
  const k = e.key;
  if (k === "ArrowLeft") page(1); else if (k === "ArrowRight") page(-1);
  else if (k === "ArrowDown") line(1); else if (k === "ArrowUp") line(-1);
  else if (k === "f" || k === "F") $("bFocus").click(); else if (k === "b" || k === "B") $("bBand").click();
  else if (k === "+" || k === "=") zoomStep(1); else if (k === "-" || k === "_") zoomStep(-1);
  else if (/^[1-9]$/.test(k)) { const s = ST.scenes[+k - 1]; if (s) api.call("scene:set", s.name); }
  else return;
  e.preventDefault();
});

// ---------- التبويبات ----------
function renderTabs() {
  document.querySelectorAll("#tabs button").forEach(b => b.onclick = () => {
    document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("on", x === b));
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t.id === "t-" + b.dataset.t));
    if (b.dataset.t === "dev") loadDevices();
  });
}

// ---------- أغلفة الكتب (تُرسم بالـCSS بنقش وألوان) ----------
const COVERS = ["#123A30", "#14284A", "#4A1622", "#0E3B46", "#4A3720", "#2B2240", "#1F2A2E", "#3A2A12"];
const ACC = ["#D1AA62", "#D9B46E", "#E2C07A", "#7FD1C4", "#EDD3A0", "#D9B46E", "#C9A15A", "#E8C989"];
function cover(b, { badge } = {}) {
  const n = Math.abs(String(b.id).split("").reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)), i = n % COVERS.length;
  const pat = ["khatam", "zellige", "sudasi", "muayyan"][n % 4];
  const [pw, ph] = TH.patternSize(pat, .45);
  const title = String(b.title || "").split(" - ")[0];
  return `<div class="cover" style='color:${ACC[i]};background:${TH.patternURI(pat, ACC[i], .28, .45)} 0 0/${pw}px ${ph}px, radial-gradient(120% 90% at 50% 30%, ${TH.mix(COVERS[i], "#fff", .12)}, ${COVERS[i]} 70%)'>
    ${badge ? `<span class="bdg">${badge}</span>` : ""}<div class="ct">${esc(title)}</div><div class="orn"></div><div class="ca">${esc(b.author || "")}</div></div>`;
}

// ---------- الكتب (التبويب) ----------
async function refreshLib() { LIB = await api.call("lib:list"); renderShelf(); }
function renderCurBook() {
  const box = $("curBook");
  if (!META) { box.innerHTML = `<div class="cur"><div class="tx"><span class="lbl">${t("الكتاب المعروض")}</span><b>${t("لم تختر كتاباً بعد")}</b><small>${t("تصفّح المكتبة واختر كتاب الدرس")}</small></div></div>`; return; }
  box.innerHTML = `<div class="cur"><div style="width:70px;flex:none;font-size:9px">${cover(META)}</div><div class="tx"><span class="lbl">${t("الكتاب المعروض الآن")}</span><b>${esc(META.title)}</b><small>${esc(t(META.source || ""))} · ${t("{0} صفحة", AR(META.pages))}</small></div></div>`;
}
function renderShelf() {
  const box = $("myBooks"), cur = S().book && S().book.id;
  box.innerHTML = LIB.length ? "" : `<p class="hint" style="grid-column:1/-1">${t("ما فيه كتب بعد. اضغط «تصفّح المكتبة الشاملة».")}</p>`;
  LIB.forEach(b => {
    const d = document.createElement("div"); d.className = "bk"; d.title = b.title;
    d.innerHTML = `<div style="font-size:11px">${cover(b, { badge: b.id === cur ? t("معروض") : (!b.ready ? t("غير مكتمل") : "") })}</div><div class="cap">${esc(b.title.split(" - ")[0])}</div>`;
    const del = document.createElement("button"); del.className = "del"; del.innerHTML = ICON("trash"); del.title = t("حذف");
    del.onclick = async ev => { ev.stopPropagation(); if (!confirm(t("حذف الكتاب من جهازك؟"))) return; await api.call("lib:remove", b.id); ST = await api.call("state:get"); await refreshLib(); await loadMeta(); };
    d.appendChild(del);
    d.onclick = () => useBook(b.id);
    box.appendChild(d);
  });
}
async function useBook(id) {
  const b = LIB.find(x => x.id === id);
  // كتاب PDF غير مكتمل، أو حُوّل بنسخة أقدم (بلا قصّ الهوامش — الصفحات صغيرة): يُجهَّز الآن
  if (b && (!b.ready || (b.kind === "pdf" && (b.rv || 1) < (window.PDF_RENDER_V || 1) && !(OUT.stream || OUT.rec)))) { const m = await api.call("book:meta", id); return convertPdf(m); }
  await api.call("book:select", id); ST = await api.call("state:get"); await loadMeta(); renderShelf(); renderTexts();
  toast(t("الكتاب الآن في البثّ ✓")); closeLib();
}
$("pdfPick").onclick = async () => { const m = await api.call("lib:importPdf"); if (m) { await refreshLib(); convertPdf(m); } };
$("openLib").onclick = () => openLib("shamela");
$("openArchive").onclick = () => openLib("archive");

// مهامّ التحميل (شريط في التبويب وفي بطاقة الكتاب)
let JOB = null;
function jobUI(t, frac) {
  for (const id of ["job", "shJob"]) { const e = $(id); e.hidden = !t; if (t) { e.querySelector(".jt").textContent = t; e.querySelector(".bar i").style.width = Math.round((frac || 0) * 100) + "%"; } }
}
async function job(title, fn) {
  if (JOB) { toast(t("انتظر حتى يكتمل التحميل الحاليّ")); return null; }
  JOB = { title }; jobUI(t("{0}: يبدأ…", title), 0);
  try { return await fn(); } catch (e) { toast(e.message, 4500); return null; }
  finally { JOB = null; jobUI(null); refreshLib(); }
}
api.on("lib:progress", p => { if (JOB) jobUI(`${p.phase}${p.total ? "  " + AR(Math.round(p.got / 1048576)) + " / " + AR(Math.round(p.total / 1048576)) + " " + t("م.ب") : ""}`, p.total ? p.got / p.total : .3); });
async function convertPdf(meta) {
  if (!window.renderPdfBook) { toast(t("لحظة… المحوّل يجهز")); return; }
  const ok = await job(meta.title, async () => {
    const info = await window.renderPdfBook(meta, (n, total, label) => jobUI(t("تجهيز الصفحات {0} من {1}", AR(n), AR(total)) + (label ? " · " + label : ""), n / total));
    await api.call("lib:finishPdf", meta.id, info); return true;
  });
  if (ok) { await refreshLib(); await useBook(meta.id); }
}

// ---------- المكتبة: تصفّح مثل نتفليكس ----------
const norm = s => String(s || "").replace(/[ً-ْـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").toLowerCase();
const MUTUN = ["زاد المستقنع", "عمدة الفقه", "دليل الطالب", "منهج السالكين", "الأصول الثلاثة", "كتاب التوحيد", "كشف الشبهات", "القواعد الأربع", "العقيدة الواسطية", "العقيدة الطحاوية",
  "الأربعين النووية", "عمدة الأحكام", "بلوغ المرام", "رياض الصالحين", "نخبة الفكر", "البيقونية", "الورقات", "الآجرومية", "ألفية ابن مالك", "قطر الندى", "تحفة الأطفال", "المقدمة الجزرية", "الرحبية", "آداب المشي إلى الصلاة"];
let LV = { src: "shamela" };
async function catalog() {
  if (CATALOG) return CATALOG;
  CATALOG = await api.call("lib:catalog");
  CATALOG.idx = CATALOG.books.map(b => norm(b[1] + " " + b[2]));
  CATALOG.byId = new Map(CATALOG.books.map(b => [b[0], b]));
  return CATALOG;
}
const asBook = b => ({ id: "c" + b[0], sid: b[0], title: b[1], author: b[2], cat: b[3], pdf: !!b[4], pages: b[5] });
function card(b, onClick) {
  const d = document.createElement("div"); d.className = "bk";
  d.innerHTML = `${cover(b, { badge: b.pdf ? t("مصوّر") : "" })}<div class="cap">${esc(b.title.split(" - ")[0])}</div>`;
  d.onclick = () => onClick(b);
  return d;
}
function row(title, sub, books, onClick) {
  const r = document.createElement("div"); r.className = "row";
  r.innerHTML = `<h4>${esc(title)} <small>${sub || ""}</small></h4>`;
  const st = document.createElement("div"); st.className = "strip"; r.appendChild(st);
  books.forEach(b => st.appendChild(card(b, onClick)));
  return r;
}
async function openLib(src = "shamela") {
  $("libView").hidden = false; $("sheet").hidden = true; LV.src = src;
  document.querySelectorAll("#lvSrc button").forEach(b => b.classList.toggle("on", b.dataset.s === src));
  $("lvQ").value = ""; $("lvQ").placeholder = src === "shamela" ? t("ابحث في ٨٥٠٠ كتاب بالاسم أو المؤلّف…") : t("ابحث في أرشيف الإنترنت ثمّ اضغط Enter…");
  setTimeout(() => $("lvQ").focus(), 50);
  if (src === "shamela") browseHome(); else $("lvBody").innerHTML = `<div class="lv-empty">${t("اكتب اسم الكتاب واضغط Enter — النتائج كتب مصوّرة (PDF) من أرشيف الإنترنت.")}</div>`;
}
function closeLib() { $("libView").hidden = true; }
$("lvClose").onclick = closeLib;
document.querySelectorAll("#lvSrc button").forEach(b => b.onclick = () => openLib(b.dataset.s));
async function browseHome() {
  const body = $("lvBody"); body.innerHTML = `<div class="lv-empty">${t("جارٍ فتح المكتبة الشاملة…")}</div>`;
  try { await catalog(); } catch (e) { body.innerHTML = `<div class="lv-empty">${t("تعذّر الوصول للمكتبة — تأكّد من الإنترنت.")}<br><small>${esc(e.message)}</small></div>`; return; }
  body.innerHTML = "";
  if (LIB.length) body.appendChild(row(t("كتبي"), t("على جهازك"), LIB.map(b => Object.assign({}, b, { mine: true })), b => useBook(b.id)));
  // متون طالب العلم: أقرب كتاب لكل اسم
  const mutun = [];
  for (const m of MUTUN) {
    // نفضّل المتن نفسه (يبدأ باسمه) على شروحه وحواشيه، ثمّ الأقصر
    const q = norm(m); let best = null, bs = 1e9;
    CATALOG.books.forEach((b, i) => {
      const n = norm(b[1]); if (!n.includes(q)) return;
      const sc = (n.startsWith(q) ? 0 : 1000) + (/^(شرح|حاشيه|تعليق|التعليق|الشرح)/.test(n) ? 500 : 0) + b[1].length;
      if (sc < bs) { bs = sc; best = b; }
    });
    if (best && !mutun.includes(best)) mutun.push(best);
  }
  body.appendChild(row(t("متون طالب العلم"), t("الأكثر طلباً للدروس"), mutun.map(asBook), openSheet));
  body.appendChild(row(t("كتب مصوّرة"), t("بصفحات الطبعة الحقيقيّة"), CATALOG.books.filter(b => b[4]).slice(0, 40).map(asBook), openSheet));
  // صفّ لكل قسم، يُرسم عند الوصول إليه
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting || e.target.dataset.done) return; e.target.dataset.done = 1; io.unobserve(e.target);
    const c = +e.target.dataset.cat, list = CATALOG.books.filter(b => b[3] === c).sort((a, b) => b[4] - a[4]).slice(0, 30).map(asBook);
    e.target.replaceWith(row(e.target.dataset.name, t("{0} كتاباً", AR(CATALOG.books.filter(b => b[3] === c).length)), list, openSheet));
  }), { root: body, rootMargin: "400px" });
  CATALOG.cats.forEach(c => { const ph = document.createElement("div"); ph.className = "row"; ph.style.height = "300px"; ph.dataset.cat = c.id; ph.dataset.name = c.name; body.appendChild(ph); io.observe(ph); });
}
let qT = null;
$("lvQ").oninput = () => { if (LV.src !== "shamela") return; clearTimeout(qT); qT = setTimeout(searchShamela, 220); };
$("lvQ").onkeydown = e => { if (e.key === "Enter" && LV.src === "archive") searchArchive(); if (e.key === "Escape") closeLib(); };
async function searchShamela() {
  const q = norm($("lvQ").value.trim()); if (!q) return browseHome();
  await catalog();
  const words = q.split(/\s+/), res = [];
  for (let i = 0; i < CATALOG.books.length && res.length < 150; i++) if (words.every(w => CATALOG.idx[i].includes(w))) res.push(CATALOG.books[i]);
  res.sort((a, b) => a[1].length - b[1].length);
  const body = $("lvBody"); body.innerHTML = res.length ? `<div class="row"><h4>${t("نتائج البحث")} <small>${AR(res.length)}${res.length >= 150 ? "+" : ""}</small></h4></div>` : `<div class="lv-empty">${t("ما لقيت كتاباً بهذا الاسم.")}</div>`;
  const g = document.createElement("div"); g.className = "grid"; res.forEach(b => g.appendChild(card(asBook(b), openSheet))); body.appendChild(g);
}
async function searchArchive() {
  const q = $("lvQ").value.trim(); if (!q) return;
  const body = $("lvBody"); body.innerHTML = `<div class="lv-empty">${t("جارٍ البحث في أرشيف الإنترنت…")}</div>`;
  try {
    const r = await api.call("lib:archiveSearch", q);
    body.innerHTML = r.length ? "" : `<div class="lv-empty">${t("ما لقيت نتائج.")}</div>`;
    const g = document.createElement("div"); g.className = "grid";
    r.forEach(x => g.appendChild(card({ id: "ia" + x.id, ia: x.id, title: x.title, author: x.creator, pdf: true }, openSheet)));
    body.appendChild(g);
  } catch (e) { body.innerHTML = `<div class="lv-empty">${t("تعذّر البحث: {0}", esc(e.message))}</div>`; }
}
// بطاقة الكتاب
async function openSheet(b) {
  $("sheet").hidden = false;
  $("sheet").querySelector(".sh-cover").innerHTML = cover(b, { badge: b.pdf ? t("مصوّر") : "" });
  $("shTitle").textContent = b.title; $("shAuthor").textContent = b.author || "";
  $("shMeta").textContent = b.pages ? t("{0} صفحة", AR(b.pages)) : ""; $("shDesc").textContent = "";
  const btns = $("shBtns"); btns.innerHTML = "";
  const btn = (html, cls, fn) => { const x = document.createElement("button"); x.innerHTML = html; if (cls) x.className = cls; x.onclick = fn; btns.appendChild(x); return x; };
  if (b.ia) {
    btn(t("تحميل الكتاب وعرضه في البثّ"), "pri", () => archiveGet(b));
    return;
  }
  const have = id => LIB.find(x => x.id === id && x.ready);
  if (have("shp-" + b.sid)) btn(tx("SH_SHOW_PDF", `اعرضه الآن <small>(الصفحات المصوّرة)</small>`), "pri", () => useBook("shp-" + b.sid));
  if (have("sh-" + b.sid)) btn(tx("SH_SHOW_TEXT", `اعرضه الآن <small>(النصّ المرتّب)</small>`), have("shp-" + b.sid) ? "" : "pri", () => useBook("sh-" + b.sid));
  if (b.pdf && !have("shp-" + b.sid)) btn(tx("SH_GET_PDF", `اعرض صفحات الطبعة المصوّرة <small>— شكل الكتاب الحقيقيّ</small>`), "pri", async () => {
    const m = await job(b.title, () => api.call("lib:shamelaPdf", b.sid)); if (m) convertPdf(m);
  });
  if (!have("sh-" + b.sid)) btn(tx("SH_GET_TEXT", `اعرضه كنصّ مرتّب <small>— صفحات واضحة بترقيم المطبوع</small>`), b.pdf ? "" : "pri", async () => {
    const m = await job(b.title, () => api.call("lib:shamelaText", b.sid)); if (m) { await refreshLib(); useBook(m.id); }
  });
  try { const info = await api.call("lib:shamelaInfo", b.sid); $("shDesc").textContent = String(info.info || "").split("\n").filter(l => !/^\[|ترقيم/.test(l)).slice(0, 8).join("\n"); } catch {}
}
async function archiveGet(b) {
  const f = await api.call("lib:archiveFiles", b.ia).catch(e => { toast(e.message); return null; });
  if (!f || !f.files.length) { toast(t("ما فيه ملفّ PDF في هذا العنصر")); return; }
  let files = f.files.filter(z => !/_text\.pdf$|_bw\.pdf$/i.test(z.name)); if (!files.length) files = f.files;
  const mb = Math.round(files.reduce((a, z) => a + z.size, 0) / 1048576);
  if (!confirm(t("تحميل {0} ملفّ ({1} ميغا)؟", AR(files.length), AR(mb)))) return;
  const m = await job(b.title, () => api.call("lib:archivePdf", b.ia, files.map(z => z.name), f.title || b.title, f.creator || b.author));
  if (m) convertPdf(m);
}
$("shClose").onclick = () => { $("sheet").hidden = true; };
$("sheet").onclick = e => { if (e.target.id === "sheet") $("sheet").hidden = true; };
window.toast = toast;

// ---------- بيانات الدرس: أقسام تنطوي، الأساسيّ مفتوح ----------
const SECTIONS = [
  { t: "المتحدّث", open: true, f: [["sheikh-title", "اللقب", "فضيلة الشيخ / الأستاذ"], ["sheikh", "الاسم", "اسم المتحدّث"]] },
  { t: "الدورة والكتاب", open: true, f: [["program", "اسم الدورة", "مثال: الدورة العلميّة…", 1], ["book", "اسم الكتاب", "", 1]] },
  { t: "المجلس", f: [["scope", "الباب", "كتاب الطهارة"], ["session", "رقم المجلس", "المجلس الأوّل"]] },
  { t: "القارئ والمكان", f: [["reader", "اسم القارئ", "اتركه فاضي لو ما فيه"], ["mosque", "المسجد", "اسم المسجد"]] },
  { t: "الوقت والختام", f: [["start", "وقت البداية", ""], ["break-min", "الاستراحة (دقائق)", "١٠"], ["next", "جملة الختام", "موعدنا القادم بإذن الله", 1]] },
];
function renderTexts() {
  const f = $("textForm"); f.innerHTML = "";
  SECTIONS.forEach(sec => {
    const d = document.createElement("details"); d.className = "acc"; if (sec.open) d.open = true;
    const sum = () => sec.f.map(([k]) => S().texts[k]).filter(Boolean).join(" · ");
    d.innerHTML = `<summary><span>${t(sec.t)}</span><span class="sum"></span></summary><div class="in"></div>`;
    const sm = d.querySelector(".sum"); sm.textContent = sec.open ? "" : sum();
    d.ontoggle = () => { sm.textContent = d.open ? "" : sum(); };
    sec.f.forEach(([k, label, ph, full]) => {
      const l = document.createElement("label"); if (full) l.className = "full"; l.textContent = t(label);
      const inp = document.createElement("input"); inp.value = S().texts[k] || ""; inp.placeholder = ph ? t(ph) : "";
      if (k === "start") inp.type = "time"; if (k === "break-min") inp.inputMode = "numeric";
      let tm; inp.oninput = () => { clearTimeout(tm); tm = setTimeout(() => patch({ texts: { [k]: inp.value } }), 250); };
      l.appendChild(inp); d.querySelector(".in").appendChild(l);
    });
    f.appendChild(d);
  });
}

// ---------- الشكل ----------
function cards(id, key, opts, cur, onPick) {
  const box = $(id); box.innerHTML = "";
  opts.forEach(o => {
    const b = document.createElement("button"); b.className = "opt" + (cur === o.v ? " on" : "");
    b.innerHTML = `${o.art || ""}<span>${t(o.t)}</span>${o.s ? `<small>${t(o.s)}</small>` : ""}`;
    b.onclick = () => (onPick ? onPick(o.v) : patch({ design: { [key]: o.v } })).then(renderDesign);
    box.appendChild(b);
  });
}
const mini = (bg, inner) => `<div class="mini" style="background:${bg}">${inner}</div>`;
const shapeSVG = p => `<svg class="shape" viewBox="0 0 34 42"><path d="${p}" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="2"/></svg>`;
function renderDesign() {
  const d = S().design, t = TH.theme(d.theme, d.custom), sw = $("themes"); sw.innerHTML = "";
  [...Object.keys(TH.BASE), "custom"].forEach(k => {
    const x = TH.theme(k, d.custom || { bg: "#20303A", accent: "#D8B36A" });
    const e = document.createElement("div"); e.className = "sw" + (d.theme === k ? " on" : "");
    const [pw, ph] = TH.patternSize(d.pattern || "khatam", .5);
    e.style.background = `${TH.patternURI(d.pattern || "khatam", x.accent, .3, .5)} 0 0/${pw}px ${ph}px, linear-gradient(160deg, ${x.hi}, ${x.deep})`;
    e.style.color = x.light ? x.fg : x.accentHi; e.textContent = k === "custom" ? I18N.t("ألوان جهتك") : I18N.t(x.name);
    e.onclick = () => patch({ design: { theme: k, custom: k === "custom" ? (d.custom || { bg: "#20303A", accent: "#D8B36A" }) : d.custom } }).then(renderDesign);
    sw.appendChild(e);
  });
  $("customColors").hidden = d.theme !== "custom";
  if (d.custom) { $("cBg").value = d.custom.bg; $("cAc").value = d.custom.accent; }
  const tl = $("patterns"); tl.innerHTML = "";
  Object.entries(TH.PATTERNS).forEach(([k, p]) => {
    const e = document.createElement("div"); e.className = "tile" + ((d.pattern || "khatam") === k ? " on" : "");
    const [pw, ph] = TH.patternSize(k, .55);
    e.style.background = `${TH.patternURI(k, t.accent, .55, .55)} 0 0/${pw}px ${ph}px, ${t.bg}`;
    e.style.color = t.light ? t.fg : "#fff"; e.textContent = I18N.t(p.name);
    e.onclick = () => patch({ design: { pattern: k } }).then(renderDesign);
    tl.appendChild(e);
  });
  const g = c => mini("#3B4A44", `<div style="position:absolute;inset:0;background:linear-gradient(0deg,${c} 0%,${c}00 75%)"></div><div style="position:absolute;right:6px;bottom:6px;width:30px;height:4px;background:#fff;border-radius:2px"></div><div style="position:absolute;right:6px;bottom:13px;width:18px;height:3px;background:${t.accent};border-radius:2px"></div>`);
  cards("gradSeg", "grad", [{ v: "black", t: "تدرّج أسود", art: g("#000") }, { v: "theme", t: "تدرّج بلون الهويّة", art: g(t.deep) }], d.grad || "black");
  cards("transSeg", "transition", [
    { v: "soft", t: "ناعم", s: "تلاشٍ هادئ" }, { v: "wipe", t: "مسح", s: "من اليمين لليسار" },
    { v: "color", t: "عبر لون الهويّة", s: "رسميّ" }, { v: "cut", t: "مباشر", s: "بدون انتقال" }], d.transition || "soft");
  const lay = camLeft => mini(t.bg, `<div style="position:absolute;top:6px;bottom:6px;${camLeft ? "left" : "right"}:6px;width:16px;border:1.5px solid ${t.accent};border-radius:3px"></div><div style="position:absolute;top:6px;bottom:6px;${camLeft ? "right" : "left"}:6px;width:30px;background:#F3EAD3;border-radius:2px"></div>`);
  cards("sideSeg", "camSide", [{ v: "right", t: "المتحدّث يمين", art: lay(false) }, { v: "left", t: "المتحدّث يسار", art: lay(true) }], d.camSide);
  cards("frameSeg", "frame", [
    { v: "arch", t: "محراب", art: shapeSVG("M2,41V17C2,10 8,4 17,1C26,4 32,10 32,17V41Z") },
    { v: "round", t: "ناعم", art: shapeSVG("M8,1H26A6,6 0 0 1 32,7V35A6,6 0 0 1 26,41H8A6,6 0 0 1 2,35V7A6,6 0 0 1 8,1Z") },
    { v: "oval", t: "بيضاويّ", art: shapeSVG("M17,1A15,20 0 1 1 16.9,1Z") },
    { v: "rect", t: "حادّ", art: shapeSVG("M2,1H32V41H2Z") }], d.frame);
  cards("flipSeg", "flip", [{ v: "rtl", t: "عربيّ", s: "من اليسار لليمين" }, { v: "ltr", t: "معكوس", s: "من اليمين لليسار" }], d.flip || "rtl");
}
let cT; const cc = () => { clearTimeout(cT); cT = setTimeout(() => patch({ design: { custom: { bg: $("cBg").value, accent: $("cAc").value } } }).then(renderDesign), 300); };
$("cBg").oninput = cc; $("cAc").oninput = cc;

// ---------- الشعارات: خانات ----------
const SLOTS = 6;
function renderLogos() {
  $("sponsorsOn").checked = S().design.sponsors !== false;
  $("sponsorsOn").onchange = e => patch({ design: { sponsors: e.target.checked } });
  const box = $("logoSlots"); box.innerHTML = "";
  const L = S().logos;
  for (let i = 0; i < SLOTS; i++) {
    const l = L[i], d = document.createElement("div");
    d.innerHTML = `<span class="num">${AR(i + 1)}</span>`;
    if (!l) {
      d.className = "slot"; d.innerHTML += `${ICON("plus")}<span>${t("أضف شعاراً")}</span>`;
      d.onclick = async () => { ST.settings.logos = await api.call("media:addLogos"); renderLogos(); };
    } else {
      d.className = "slot full" + (l.on === false ? " off" : "");
      d.innerHTML += `<img src="/media/${encodeURIComponent(l.file)}" style="${l.mono ? "filter:brightness(0) invert(1)" : ""}">`;
      const acts = document.createElement("div"); acts.className = "acts";
      const upd = ch => { const X = S().logos.slice(); ch(X); patch({ logos: X }).then(renderLogos); };
      const mk = (txt, on, fn, title) => { const b = document.createElement("button"); b.textContent = t(txt); b.title = title ? t(title) : ""; if (on) b.className = "on"; b.onclick = fn; acts.appendChild(b); };
      mk(l.on === false ? "مخفي" : "ظاهر", l.on !== false, () => upd(X => X[i] = Object.assign({}, l, { on: l.on === false })), "إظهار أو إخفاء هذا الشعار في البثّ");
      mk(l.mono ? "أبيض" : "ألوانه", false, () => upd(X => X[i] = Object.assign({}, l, { mono: !l.mono })), "يبقى الشعار بألوانه الأصليّة، أو يتحوّل للون الأبيض");
      mk("حذف", false, () => upd(X => X.splice(i, 1)));
      d.appendChild(acts);
    }
    box.appendChild(d);
  }
}

// ---------- الأجهزة ----------
let DEV = null;
async function loadDevices() {
  try { DEV = await api.call("devices:list"); } catch { return; }
  const d = S().devices;
  const fill = (id, list, cur, none) => {
    const s = $(id);
    s.innerHTML = (none ? `<option value="">${t(none)}</option>` : "") + list.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("");
    s.value = cur && cur.id ? cur.id : (none ? "" : (list[0] && list[0].id) || "");
    s.onchange = () => { const x = list.find(z => z.id === s.value); patch({ devices: { [id]: x ? { id: x.id, name: x.name } : null } }); toast(t("يُطبَّق الجهاز…")); };
  };
  fill("camSheikh", DEV.cams, d.camSheikh, null);
  fill("camReader", DEV.cams, d.camReader, "نفس كاميرا المتحدّث");
  fill("micSheikh", DEV.mics, d.micSheikh, null);
  fill("micReader", DEV.mics.filter(m => m.id !== "default"), d.micReader, "بدون — مايك واحد يكفي");
  loadScreen();
}
$("devRefresh").onclick = loadDevices;
// مشهد «الشاشة»: تفعيله يضيف مصدر الشاشة (ماك يطلب إذن تسجيل الشاشة أوّل مرّة)، ثمّ اختيار شاشة كاملة أو نافذة
async function loadScreen() {
  const on = !!S().devices.screen; $("screenOn").checked = on; $("screenPickF").hidden = !on;
  if (!on) return;
  let L; try { L = await api.call("screen:list"); } catch { return; }
  const sel = $("screenPick"), cur = (L.kind || 0) + "|" + (L.id || "");
  const opt = (v, n) => `<option value="${esc(v)}">${esc(n)}</option>`;
  sel.innerHTML = `<optgroup label="${esc(t("الشاشة كاملة"))}">` + (L.displays.length ? L.displays.map(d => opt("0|" + d.id, d.name)).join("") : opt("0|", t("الشاشة الرئيسيّة"))) + `</optgroup>`
    + (L.windows.length ? `<optgroup label="${esc(t("نافذة برنامج"))}">` + L.windows.map(w => opt("1|" + w.id, w.name)).join("") + `</optgroup>` : "");
  sel.value = [...sel.options].some(o => o.value === cur) ? cur : sel.options[0] && sel.options[0].value;
  sel.onchange = () => { const [k, ...r] = sel.value.split("|"), id = r.join("|"), o = sel.selectedOptions[0];
    patch({ devices: { screen: { kind: +k, id, name: o ? o.textContent : "" } } }).then(() => setTimeout(loadScreen, 4000)); toast(t("يُطبَّق الجهاز…")); };
}
$("screenOn").onchange = e => { patch({ devices: { screen: e.target.checked ? { kind: 0, id: "" } : null } }).then(() => setTimeout(loadScreen, 4000)); toast(t("يُطبَّق الجهاز…")); $("screenPickF").hidden = !e.target.checked; };
api.on("meters", list => {
  const lv = n => { const x = list.find(i => i.name === n); return x ? Math.min(1, Math.sqrt(x.level) * 1.1) : 0; };
  $("mtSheikh").style.width = lv("مايك المتحدّث") * 100 + "%"; $("mtReader").style.width = lv("مايك القارئ") * 100 + "%";
});
function renderFraming() {
  document.querySelectorAll(".sliders").forEach(box => {
    const who = box.dataset.who;
    box.querySelectorAll("input").forEach(inp => {
      inp.value = S().framing[who][inp.dataset.k];
      let t; inp.oninput = () => { clearTimeout(t); t = setTimeout(() => patch({ framing: Object.assign({}, S().framing, { [who]: Object.assign({}, S().framing[who], { [inp.dataset.k]: +inp.value }) }) }), 120); };
    });
  });
}

// ---------- البثّ ----------
function renderLive() {
  const q = S().quality || "1080";
  $("qBadge").textContent = q === "4k" ? "4K" : "Full HD";
  const qb = $("qualSeg"); qb.innerHTML = "";
  [{ v: "1080", i: "FHD", t: "عالية", s: "الأنسب للبثّ وأغلب الأجهزة" }, { v: "4k", i: "4K", t: "فائقة", s: "تحتاج كاميرا 4K وجهازاً قويّاً" }].forEach(o => {
    const b = document.createElement("button"); b.className = "opt qcard" + (q === o.v ? " on" : "");
    b.innerHTML = `<span class="qi">${o.i}</span><span>${t(o.t)}</span><small>${t(o.s)}</small>`;
    b.onclick = () => { if (q === o.v) return; patch({ quality: o.v }).then(() => { renderLive(); toast(o.v === "4k" ? t("يُطبَّق 4K…") : t("يُطبَّق Full HD…")); }); };
    qb.appendChild(b);
  });
  renderPlatforms();
  $("recFolder").onclick = () => api.call("output:openFolder");
  $("chCopy").onclick = () => { navigator.clipboard.writeText($("chapters").value); toast(t("نُسخت الفصول ✓")); };
}
// ---------- فيديوهات «من وين أجيب المفتاح؟» ----------
// الصق هنا روابط فيديوهات إبراهيم (دقيقة لكل منصّة). لو فاضي يفتح صفحة المساعدة الرسميّة للمنصّة.
const HELP_VIDEOS = {
  youtube: "",
  facebook: "",
  telegram: "",
};
const HELP_FALLBACK = {
  youtube: "https://support.google.com/youtube/answer/2907883?hl=ar",
  facebook: "https://www.facebook.com/live/producer",
  telegram: "https://telegram.org/blog/live-streams-forwarding-next-channel",
};

// ---------- منصّات البثّ: بطاقة لكل منصّة بشعارها وخطوات واضحة ----------
const PLAT = {
  youtube: { n: "يوتيوب", d: "الأشهر لحفظ الدروس ومشاهدتها لاحقاً",
    logo: '<svg viewBox="0 0 48 48"><rect x="2" y="9" width="44" height="30" rx="9" fill="#FF0033"/><path d="M20 17l12 7-12 7z" fill="#fff"/></svg>',
    steps: ["افتح يوتيوب ستوديو واضغط «بثّ مباشر» (أيقونة الكاميرا)", "انسخ «مفتاح البثّ» (Stream key)", "الصقه في الخانة هنا — مرّة وحدة يكفي"], url: "https://studio.youtube.com/channel/UC/livestreaming" },
  facebook: { n: "فيسبوك", d: "صفحة الجهة أو المسجد",
    logo: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#1877F2"/><path d="M26.6 40V27.4h4.2l.7-5h-4.9v-3.1c0-1.4.4-2.4 2.5-2.4h2.6v-4.4a36 36 0 0 0-3.8-.2c-3.7 0-6.3 2.3-6.3 6.5v3.6h-4.2v5h4.2V40z" fill="#fff"/></svg>',
    steps: ["افتح «استوديو البثّ المباشر» في فيسبوك", "اختر «استخدام مفتاح البثّ» (Streaming software)", "انسخ «مفتاح البثّ» والصقه هنا"], url: "https://www.facebook.com/live/producer" },
  telegram: { n: "تيليجرام", d: "قناة أو مجموعة الدروس", server: true,
    logo: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#29A9EB"/><path d="M11 23.4l23.5-9c1-.4 1.9.2 1.6 1.8l-4 18.8c-.3 1.3-1.1 1.6-2.2 1l-6-4.4-2.9 2.8c-.3.3-.6.6-1.2.6l.4-6.2 11.3-10.2c.5-.4-.1-.7-.8-.3l-14 8.8-6-1.9c-1.3-.4-1.3-1.3.3-1.8z" fill="#fff"/></svg>',
    steps: ["افتح القناة أو المجموعة ← اضغط على اسمها", "اختر «بثّ مباشر» ثمّ «البثّ باستخدام…» (Stream with…)", "انسخ «رابط الخادم» و«مفتاح البثّ» والصقهما هنا"] },
  custom: { n: "منصّة أخرى", d: "أي منصّة تعطيك رابط خادم ومفتاح", server: true,
    logo: '<svg viewBox="0 0 48 48" fill="none" stroke="#D1AA62" stroke-width="2.6"><circle cx="24" cy="24" r="19"/><path d="M5 24h38M24 5a29 29 0 0 1 0 38M24 5a29 29 0 0 0 0 38"/></svg>',
    steps: ["من إعدادات البثّ في المنصّة انسخ «رابط الخادم» (RTMP) و«المفتاح»", "الصقهما هنا"] },
};
function renderPlatforms() {
  const box = $("platforms"); box.innerHTML = "";
  Object.entries(PLAT).forEach(([k, pl]) => {
    const cur = Object.assign({ on: false, key: "", server: "" }, (S().platforms || {})[k]);
    const d = document.createElement("div"); d.className = "plat" + (cur.on ? " on" : "");
    d.innerHTML = `<div class="hd"><span class="logo">${pl.logo}</span><span class="nm"><b>${t(pl.n)}</b><small>${t(pl.d)}</small></span>
      <label class="switch"><input type="checkbox" ${cur.on ? "checked" : ""}><i></i></label></div>
      <div class="body">${pl.server ? `<input class="srv" dir="ltr" placeholder="${t("رابط الخادم  rtmps://…")}" value="${esc(cur.server)}">` : ""}
      <input class="key" type="password" dir="ltr" placeholder="${t("مفتاح البثّ")}" value="${esc(cur.key)}">
      ${cur.key ? `<div class="ok">${t("✓ المفتاح محفوظ")}</div>` : ""}
      <details><summary>${t("من وين أجيب المفتاح؟")}</summary><ol>${pl.steps.map(x => `<li>${t(x)}</li>`).join("")}</ol>
        ${HELP_VIDEOS[k] || HELP_FALLBACK[k] ? `<button class="mid watch" style="margin-top:8px">${ICON("live")}${HELP_VIDEOS[k] ? t("شاهد الشرح (دقيقة)") : t("صفحة المساعدة الرسميّة")}</button>` : ""}
        ${pl.url ? `<button class="mid open" style="margin-top:8px">${t("افتح {0}", t(pl.n))}</button>` : ""}</details></div>`;
    const save = ch => patch({ platforms: { [k]: Object.assign({}, cur, ch) } }).then(renderPlatforms);
    d.querySelector(".switch input").onchange = e => save({ on: e.target.checked });
    d.querySelector(".key").onchange = e => save({ key: e.target.value.trim() }).then(() => toast(t("حُفظ مفتاح {0} ✓", t(pl.n))));
    const srv = d.querySelector(".srv"); if (srv) srv.onchange = e => save({ server: e.target.value.trim() });
    const ob = d.querySelector("details button.open"); if (ob) ob.onclick = () => api.call("open:external", pl.url);
    const wb = d.querySelector("details button.watch"); if (wb) wb.onclick = () => api.call("open:external", HELP_VIDEOS[k] || HELP_FALLBACK[k]);
    box.appendChild(d);
  });
}
function chaptersOut(ch) {
  const ts = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  $("chapters").value = (ch || []).map(c => `${ts(c.t)} ${c.title}`).join("\n");
}
api.on("chapters", chaptersOut);

init().catch(e => { $("previewMsg").textContent = t("خطأ: {0}", e.message); console.error(e); });
