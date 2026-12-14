// تحويل كتاب PDF (ملفّ أو عدّة مجلّدات) إلى صور صفحات JPG + فهرس من علامات الملفّ
// الهوامش البيضاء تُقصّ تلقائيّاً (كانت تصغّر النصّ في البثّ): نعاين عيّنة صفحات ونقصّ لمربّع يجمع حبرها،
// وأيّ صفحة يخرج حبرها عن المربّع تُصغَّر داخله بدل أن ينقصّ منها شيء — كل الصفحات بمقاس واحد.
import * as pdfjs from "/pdfjs/build/pdf.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/build/pdf.worker.mjs";

const TARGET_H = 1700;   // ارتفاع الصفحة بالبكسل (حادّة حتى في وضع التكبير)
const PROBE_H = 360;     // ارتفاع المعاينة لكشف الحبر
window.PDF_RENDER_V = 2; // نسخة التحويل: كتب PDF الأقدم (بلا قصّ) تُعاد معالجتها عند فتحها (app.js)

async function outlineToc(doc, offset) {
  const out = [], ol = await doc.getOutline().catch(() => null);
  if (!ol) return out;
  const walk = async (items, level) => {
    for (const it of items) {
      try {
        const dest = typeof it.dest === "string" ? await doc.getDestination(it.dest) : it.dest;
        if (dest && dest[0]) { const idx = await doc.getPageIndex(dest[0]); out.push({ title: it.title, level, page: offset + idx + 1 }); }
      } catch {}
      if (it.items && it.items.length && level < 4) await walk(it.items, level + 1);
    }
  };
  await walk(ol, 2);
  return out;
}

// مربّع الحبر في صورة الصفحة [x0,y0,x1,y1] نسبةً لأبعادها، أو null لو الصفحة شبه فارغة/غير مقروءة.
// لون الورق = وسيط الإضاءة (يصلح للمصوّر المصفرّ)، والصفوف/الأعمدة شبه السوداء كلّها (حواف المسح) تُتجاهل.
function inkBox(px, w, h) {
  const lum = new Uint8Array(w * h), hist = new Uint32Array(256);
  for (let i = 0, j = 0; i < lum.length; i++, j += 4) { const l = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8; lum[i] = l; hist[l]++; }
  let acc = 0, paper = 255; for (let l = 255; l >= 0; l--) { acc += hist[l]; if (acc >= lum.length * .5) { paper = l; break; } }
  if (paper < 120) return null;
  const th = paper - Math.max(45, paper * .25);
  const rows = new Uint32Array(h), cols = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lum[y * w + x] < th) { rows[y]++; cols[x]++; }
  const okR = c => c > Math.max(1, w * .004) && c < w * .72, okC = c => c > Math.max(1, h * .004) && c < h * .72;
  const first = (a, ok) => { for (let i = 0; i < a.length; i++) if (ok(a[i])) return i; return -1; };
  const last = (a, ok) => { for (let i = a.length - 1; i >= 0; i--) if (ok(a[i])) return i; return -1; };
  const y0 = first(rows, okR), y1 = last(rows, okR), x0 = first(cols, okC), x1 = last(cols, okC);
  if (y0 < 0 || x0 < 0 || y1 - y0 < h * .1 || x1 - x0 < w * .1) return null;
  return [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h];
}
const union = (a, b) => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
const pad = (b, p) => [Math.max(0, b[0] - p), Math.max(0, b[1] - p * .8), Math.min(1, b[2] + p), Math.min(1, b[3] + p * .8)];
const inside = (b, C) => !b || (b[0] >= C[0] - .004 && b[1] >= C[1] - .004 && b[2] <= C[2] + .004 && b[3] <= C[3] + .004);

const probe = document.createElement("canvas"), pctx = probe.getContext("2d", { alpha: false, willReadFrequently: true });
function boxOf(src) {   // src: canvas مرسومة
  probe.height = PROBE_H; probe.width = Math.max(8, Math.round(src.width * PROBE_H / src.height));
  pctx.drawImage(src, 0, 0, probe.width, probe.height);
  return inkBox(pctx.getImageData(0, 0, probe.width, probe.height).data, probe.width, probe.height);
}
async function draw(pg, canvas, ctx, h) {
  const v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: h / v1.height });
  canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await pg.render({ canvasContext: ctx, viewport: vp }).promise;
  return v1;
}

// مربّع القصّ لملفّ: اتّحاد حبر عيّنة من ١٤ صفحة (بلا الغلاف)، وإن كان الكسب ضئيلاً فلا قصّ
async function cropOf(doc, canvas, ctx) {
  const N = doc.numPages, pick = new Set();
  for (let k = 0; k < 14; k++) pick.add(Math.min(N, Math.max(1, Math.round(3 + (N - 5) * k / 13))));
  let C = null; const asp = [];
  for (const i of pick) {
    const pg = await doc.getPage(i), v1 = await draw(pg, canvas, ctx, PROBE_H);
    C = union(C, boxOf(canvas)); asp.push(v1.width / v1.height); pg.cleanup();
  }
  asp.sort((a, b) => a - b);
  const pageAsp = asp[asp.length >> 1] || .7;
  if (!C) return { C: [0, 0, 1, 1], pageAsp };
  C = pad(C, .025);
  if ((C[2] - C[0]) * (C[3] - C[1]) > .9) C = [0, 0, 1, 1];
  return { C, pageAsp };
}

window.renderPdfBook = async (meta, progress) => {
  const docs = [];
  for (const f of meta.files) {
    const doc = await pdfjs.getDocument({ url: `/books/${encodeURIComponent(meta.id)}/src/${encodeURIComponent(f.file)}`,
      cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/" }).promise;
    docs.push({ doc, label: f.label });
  }
  const total = docs.reduce((a, d) => a + d.doc.numPages, 0);
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { alpha: false });
  const out = document.createElement("canvas"), octx = out.getContext("2d", { alpha: false });
  progress(0, total, "");
  for (const d of docs) Object.assign(d, await cropOf(d.doc, canvas, ctx));
  // مقاس الصفحة الموحّد من المجلّد الأوّل (بعد القصّ)
  const d0 = docs[0], aspect = (d0.C[2] - d0.C[0]) / (d0.C[3] - d0.C[1]) * d0.pageAsp;
  out.height = TARGET_H; out.width = Math.round(TARGET_H * aspect);
  let n = 0; const toc = [];
  for (let k = 0; k < docs.length; k++) {
    const { doc, label, C } = docs[k];
    if (docs.length > 1) toc.push({ title: label || `المجلّد ${k + 1}`, level: 1, page: n + 1 });
    toc.push(...await outlineToc(doc, n));
    const cropped = C[0] > 0 || C[1] > 0 || C[2] < 1 || C[3] < 1;
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i);
      await draw(pg, canvas, ctx, Math.min(4000, TARGET_H / (C[3] - C[1])));
      // صفحة حبرها خارج المربّع (غلاف، جدول عريض…) تُصغَّر كاملةً داخله بدل أن ينقصّ منها شيء
      let R = C; const b = cropped ? boxOf(canvas) : null;
      if (!inside(b, C)) R = pad(union(C, b), .02);
      const sx = R[0] * canvas.width, sy = R[1] * canvas.height, sw = (R[2] - R[0]) * canvas.width, sh = (R[3] - R[1]) * canvas.height;
      const f = Math.min(out.width / sw, out.height / sh), dw = sw * f, dh = sh * f;
      octx.fillStyle = "#fff"; octx.fillRect(0, 0, out.width, out.height);
      octx.drawImage(canvas, sx, sy, sw, sh, (out.width - dw) / 2, (out.height - dh) / 2, dw, dh);
      n++;
      const blob = await new Promise(r => out.toBlob(r, "image/jpeg", .84));
      await window.minbar.call("lib:writePage", meta.id, n, await blob.arrayBuffer());
      pg.cleanup();
      progress(n, total, label);
    }
    await doc.destroy();
  }
  // شريط القراءة: خطوة السطر تكبر بقدر ما كبّر القصّ الصفحة
  const step = +Math.min(.08, Math.max(.03, .042 / (d0.C[3] - d0.C[1]))).toFixed(4);
  return { pages: n, aspect: +aspect.toFixed(4), toc, step, rv: window.PDF_RENDER_V };
};
