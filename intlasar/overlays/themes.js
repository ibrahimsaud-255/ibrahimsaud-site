// «منبر» — الألوان والنقوش الإسلاميّة. مشترك بين الواجهة (المعاينة) وطبقات البثّ.
(function (G) {
  // ---------- الألوان ----------
  // deep أغمق خلفيّة، bg الخلفيّة، plate لوح البطاقات، accent الذهبيّ/اللون البارز، fg النصّ فوق الألواح
  const BASE = {
    zumurrud: { name: "زمرّديّ", bg: "#0E2F27", accent: "#C9A15A" },
    layl:     { name: "ليليّ",   bg: "#0C1B36", accent: "#CDA65E" },
    unnab:    { name: "عنّابيّ", bg: "#3A0F18", accent: "#D4AF6A" },
    fayruz:   { name: "فيروزيّ", bg: "#0A3340", accent: "#6CC9BC" },
    ramli:    { name: "رمليّ",   bg: "#3B2E1F", accent: "#E3C58C" },
    faham:    { name: "فحميّ",   bg: "#151518", accent: "#C9A15A" },
    banafsaj: { name: "بنفسجيّ", bg: "#251634", accent: "#D9B46E" },
    aji:      { name: "عاجيّ",   bg: "#F3EBDA", accent: "#9C7A3C", light: true, ink: "#1E3A30" },
  };
  const hex = c => { c = c.replace("#", ""); if (c.length === 3) c = c.split("").map(x => x + x).join(""); return [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); };
  const toHex = a => "#" + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
  const rgba = (c, a) => `rgba(${hex(c).join(",")},${a})`;
  function theme(key, custom) {
    const b = key === "custom" && custom ? Object.assign({ name: "خاصّ" }, custom) : (BASE[key] || BASE.zumurrud);
    const L = !!b.light, fg = L ? (b.ink || "#1E2A25") : "#FFFFFF";
    return {
      key, name: b.name, light: L,
      deep: L ? mix(b.bg, "#000", .06) : mix(b.bg, "#000", .32),
      bg: b.bg,
      mid: L ? mix(b.bg, "#fff", .45) : mix(b.bg, "#fff", .07),
      hi: L ? mix(b.bg, "#fff", .7) : mix(b.bg, "#fff", .14),
      plate1: L ? rgba(mix(b.bg, "#fff", .75), .97) : rgba(mix(b.bg, "#fff", .06), .96),
      plate2: L ? rgba(mix(b.bg, "#fff", .55), .97) : rgba(mix(b.bg, "#000", .25), .97),
      accent: b.accent, accentHi: L ? mix(b.accent, "#000", .2) : mix(b.accent, "#fff", .38), accentLo: mix(b.accent, "#000", .25),
      line: rgba(b.accent, .55), fg, fg2: L ? rgba(fg, .72) : "rgba(255,255,255,.78)",
      paper: "#FBF6EA", ink: "#1E2A25",
    };
  }
  function themeVars(t) {
    return {
      "--deep": t.deep, "--bg": t.bg, "--mid": t.mid, "--hi": t.hi, "--plate1": t.plate1, "--plate2": t.plate2,
      "--accent": t.accent, "--accent-hi": t.accentHi, "--accent-lo": t.accentLo, "--line": t.line,
      "--fg": t.fg, "--fg2": t.fg2, "--paper": t.paper, "--ink": t.ink,
    };
  }

  // ---------- النقوش ----------
  // كل نقش يرجّع بلاطة SVG تتكرّر. اللون والشفافيّة من الهويّة.
  const P = (cx, cy, R, n, rot = 0) => [...Array(n)].map((_, i) => { const t = rot + i * 2 * Math.PI / n; return [cx + R * Math.cos(t), cy + R * Math.sin(t)]; });
  const poly = pts => `<polygon points="${pts.map(p => p.map(v => v.toFixed(2)).join(",")).join(" ")}"/>`;
  const star = (cx, cy, R, r, n, rot = -Math.PI / 2) => poly([...Array(n * 2)].map((_, i) => { const t = rot + i * Math.PI / n, q = i % 2 ? r : R; return [cx + q * Math.cos(t), cy + q * Math.sin(t)]; }));
  const PATTERNS = {
    khatam: { name: "خاتم سليمان", size: 120, tile(s) {   // نجمة ثمانيّة متشابكة (مربّعان متداخلان) + مثمّن
      const c = s / 2, r = s * .34, r2 = s * .2;
      const st = (x, y) => poly(P(x, y, r, 4, Math.PI / 4)) + poly(P(x, y, r, 4, 0)) + poly(P(x, y, r2, 8, Math.PI / 8));
      let g = st(c, c); for (const [x, y] of [[0, 0], [s, 0], [0, s], [s, s]]) g += st(x, y);
      return { w: s, h: s, g: g + `<path d="M${c},${c - r}V${-r}M${c},${c + r}V${s + r}M${c - r},${c}H${-r}M${c + r},${c}H${s + r}"/>` };
    } },
    zellige: { name: "زليج", size: 110, tile(s) {   // نجوم ثمانيّة وصلبان (زليج أندلسيّ)
      const R = s * Math.SQRT2 / 4, r = R * .62;
      let g = star(s / 2, s / 2, R, r, 8, Math.PI / 8) + star(s / 2, s / 2, R * .45, R * .3, 8, Math.PI / 8);
      for (const [x, y] of [[0, 0], [s, 0], [0, s], [s, s]]) g += star(x, y, R, r, 8, Math.PI / 8) + star(x, y, R * .45, R * .3, 8, Math.PI / 8);
      return { w: s, h: s, g };
    } },
    sudasi: { name: "مسدّس", size: 96, tile(s) {    // خلايا سداسيّة متداخلة (بلا مثلّثات متقاطعة)
      const h = s * Math.sqrt(3), R = s / Math.sqrt(3) * .98;
      let g = "";
      for (const [x, y] of [[0, 0], [s, 0], [0, h], [s, h], [s / 2, h / 2]]) g += poly(P(x, y, R, 6, 0)) + poly(P(x, y, R * .5, 6, Math.PI / 6)) + `<circle cx="${x}" cy="${y}" r="${(R * .14).toFixed(2)}"/>`;
      return { w: s, h, g };
    } },
    mihrab: { name: "أقواس", size: 90, tile(s) {     // صفّ أقواس محراب
      const w = s, h = s * 1.5, i = s * .14, a = (w - 2 * i) * .55;
      const arch = (x0, y0, ww, hh, ah) => `<path d="M${x0},${y0 + hh}V${y0 + ah}C${x0},${y0 + ah * .42} ${x0 + ww * .3},${y0 + ah * .12} ${x0 + ww / 2},${y0}C${x0 + ww * .7},${y0 + ah * .12} ${x0 + ww},${y0 + ah * .42} ${x0 + ww},${y0 + ah}V${y0 + hh}"/>`;
      return { w, h, g: arch(i, i, w - 2 * i, h - i, a) + arch(i * 2, i * 2.2, w - 4 * i, h - i * 2.2, a * .8) + `<path d="M0,${h}H${w}"/>` };
    } },
    muayyan: { name: "معيّنات", size: 64, tile(s) {  // شبكة معيّنات بنقاط (طابع نجديّ هادئ)
      const c = s / 2;
      return { w: s, h: s, g: `<path d="M0,${c}L${c},0L${s},${c}L${c},${s}Z"/><path d="M${c * .5},${c}L${c},${c * .5}L${c * 1.5},${c}L${c},${c * 1.5}Z"/><circle cx="0" cy="0" r="${s * .05}"/><circle cx="${s}" cy="0" r="${s * .05}"/><circle cx="0" cy="${s}" r="${s * .05}"/><circle cx="${s}" cy="${s}" r="${s * .05}"/>` };
    } },
    none: { name: "بلا نقش", size: 10, tile(s) { return { w: s, h: s, g: "" }; } },
  };
  function patternURI(key, color = "#C9A15A", alpha = .14, scale = 1, sw = 1.2) {
    const p = PATTERNS[key] || PATTERNS.khatam;
    const { w, h, g } = p.tile(p.size * scale);
    if (!g) return "none";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(1)}" height="${h.toFixed(1)}" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}"><g fill="none" stroke="${color}" stroke-opacity="${alpha}" stroke-width="${sw}">${g}</g></svg>`;
    return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  }
  const patternSize = (key, scale = 1) => { const p = PATTERNS[key] || PATTERNS.khatam; const t = p.tile(p.size * scale); return [t.w, t.h]; };

  G.MINBAR_THEMES = { BASE, theme, themeVars, PATTERNS, patternURI, patternSize, mix, rgba };
})(typeof window !== "undefined" ? window : globalThis);
if (typeof module !== "undefined") module.exports = globalThis.MINBAR_THEMES;
