// ترجمة الواجهة — العربيّة هي الأصل (المفتاح = النصّ العربيّ نفسه، أو مفتاح باسم لنصوص HTML الطويلة).
// تُستعمل في «النسخة العالميّة» فقط (كل اللغات + اختيار اللغة أوّل تشغيل)؛ النسخة العربيّة تبقى عربيّة دائماً بلا أيّ تغيير.
// القواميس في i18n/<لغة>.json (المصدر) ← npm run i18n يولّد ui/i18n-langs.js (لا تعدّله يدويّاً).
// يعمل في الواجهة (window.I18N) وفي العمليّة الرئيسيّة (require) وفي طبقات البثّ.
(function (root) {
  const isNode = typeof module !== "undefined" && module.exports;
  const DATA = (isNode ? (() => { try { return require("./i18n-langs.js"); } catch { return {}; } })() : root.MINBAR_LANGS) || {};
  // اللغات بترتيب العرض. dir: اتّجاه الواجهة. font: ar = ثمانية (كما هي)، latin = خطّ النظام، sys = خطّ النظام (حروف لا يغطّيها ثمانية)،
  // naskh = IBM Plex Sans Arabic + أميري (حروف الفارسيّة والأورديّة والكرديّة). loc: لتاريخ اليوم الهجريّ.
  const LANGS = [
    { code: "ar", native: "العربية", dir: "rtl", font: "ar", loc: "ar-SA" },
    { code: "en", native: "English", dir: "ltr", font: "latin", loc: "en-US" },
    { code: "fr", native: "Français", dir: "ltr", font: "latin", loc: "fr-FR" },
    { code: "de", native: "Deutsch", dir: "ltr", font: "latin", loc: "de-DE" },
    { code: "tr", native: "Türkçe", dir: "ltr", font: "sys", loc: "tr-TR" },
    { code: "id", native: "Bahasa Indonesia", dir: "ltr", font: "latin", loc: "id-ID" },
    { code: "ru", native: "Русский", dir: "ltr", font: "sys", loc: "ru-RU" },
    { code: "ur", native: "اردو", dir: "rtl", font: "naskh", loc: "ur-PK" },
    { code: "fa", native: "دری", dir: "rtl", font: "naskh", loc: "fa-AF" },
    { code: "ps", native: "پښتو", dir: "rtl", font: "naskh", loc: "ps-AF" },
    { code: "ckb", native: "کوردی", dir: "rtl", font: "naskh", loc: "ckb-IQ" },
  ].filter(l => l.code === "ar" || DATA[l.code]);
  const META = Object.fromEntries(LANGS.map(l => [l.code, l]));
  const DICT = Object.fromEntries(Object.entries(DATA).map(([k, v]) => [k, v.d || {}]));
  const TEXTS = Object.fromEntries(Object.entries(DATA).map(([k, v]) => [k, v.texts || {}]));
  const NATIVE = Object.fromEntries(LANGS.map(l => [l.code, l.native]));
  const APPNAME = Object.fromEntries(Object.entries(DATA).map(([k, v]) => [k, v.app_name]));

  // لغة الجهاز ← أقرب لغة مدعومة (fa-IR/fa-AF ← دری، ku/ckb ← کوردی، in ← الإندونيسيّة)
  function match(tags) {
    for (const raw of [].concat(tags || [])) {
      const t = String(raw || "").toLowerCase().replace("_", "-"), base = t.split("-")[0];
      const c = base === "in" ? "id" : (base === "ku" || base === "ckb") ? "ckb" : (base === "prs") ? "fa" : base;
      if (META[c]) return c;
    }
    return null;
  }

  let lang = "ar";
  const fill = (s, a) => a.length ? String(s).replace(/\{(\d)\}/g, (m, i) => a[i] != null ? a[i] : m) : String(s);
  // t("نصّ عربيّ {0}", x): العربيّ يرجع كما هو حرفيّاً
  function t(s, ...a) { const d = DICT[lang]; return fill(d && d[s] || s, a); }
  // tx("مفتاح", "النصّ العربيّ"): لنصوص HTML الطويلة
  function tx(key, ar, ...a) { const d = DICT[lang]; return fill(d && d[key] || ar, a); }
  // الأرقام: عربيّة-هنديّة في العربيّ، لاتينيّة في غيره
  const num = s => lang !== "ar" ? String(s ?? "") : String(s ?? "").replace(/[0-9]/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
  // يترجم نصوص صفحة HTML ثابتة (لغير العربيّ فقط)
  function translateDOM(rootEl) {
    const D = DICT[lang];
    if (!D || !rootEl) return;
    const w = rootEl.ownerDocument.createTreeWalker(rootEl, 4);
    for (let n; (n = w.nextNode());) {
      const s = n.nodeValue, k = s.trim();
      if (k && D[k]) n.nodeValue = s.replace(k, D[k]);
    }
    rootEl.querySelectorAll("[placeholder],[title],[alt]").forEach(e => {
      for (const a of ["placeholder", "title", "alt"]) { const v = e.getAttribute(a); if (v && D[v.trim()]) e.setAttribute(a, D[v.trim()]); }
    });
  }
  const api = { LANGS, META, DICT, TEXTS, NATIVE, APPNAME, match, t, tx, num, translateDOM,
    get lang() { return lang; }, get meta() { return META[lang] || META.ar; },
    set(l) { lang = META[l] ? l : "ar"; return lang; } };
  if (isNode) module.exports = api;
  else root.I18N = api;
})(typeof window !== "undefined" ? window : globalThis);
