// يبني مجموعة مشاهد المحرّك (OBS) من اختيارات المستخدم: جهة الكاميرا، شكل الإطار، الجودة، الأجهزة.
// الطبقات صفحات HTML يخدمها «منبر» محلّيّاً؛ الألوان والنصوص تتغيّر لحظيّاً بدون إعادة بناء.
// كل الإحداثيّات مكتوبة بمقاس 1080p، وتتضاعف ×K في 4K (الطبقات تُكبَّر بـ zoom فتبقى حادّة).
const crypto = require("crypto");
const path = require("path");

const BW = 1920, BH = 1080;
// الأبعاد الأساسيّة والمتحدّث على اليمين؛ «يسار» = انعكاس أفقيّ
const BASE = {
  card: { book: [64, 128, 1188, 784], cam: [1280, 128, 576, 784] },
  page: { page: [56, 40, 714, 1000] },                     // الصفحة يسار والمتحدّث يمين
  open: { book: [340, 100, 1240, 880], cam: [1636, 716, 228, 300] },
};
const mirror = ([x, y, w, h]) => [BW - x - w, y, w, h];
function layout(side) {
  const m = side === "left" ? mirror : r => r;
  return {
    card: { book: m(BASE.card.book), cam: m(BASE.card.cam) },
    // صفحة + المتحدّث: الكلام عربيّ يبدأ من اليمين، فالمتحدّث يمين والصفحة يسار (ينعكس لو اختار «المتحدّث يسار» في الكتاب+المتحدّث؟ لا — ثابت)
    // صفحة + المتحدّث: «المتحدّث يمين» = الصفحة يسار، و«يسار» = الصفحة يمين
    page: { page: side === "left" ? mirror(BASE.page.page) : BASE.page.page },
    open: { book: BASE.open.book, cam: m(BASE.open.cam) },
  };
}
// أين يقع وجه المتحدّث في المخرج (نسبةً للإطار)
const AT = { sheikh: [.5, .40], card: [.5, .42], open: [.5, .40], reader: [.5, .40] };
const atPage = side => [side === "left" ? .32 : .68, .40];

const SCENES = [
  { key: "intro", name: "قبل البث", icon: "clock" },
  { key: "sheikh", name: "المتحدّث", icon: "person" },
  { key: "card", name: "الكتاب + المتحدّث", icon: "bookperson" },
  { key: "page", name: "صفحة + المتحدّث", icon: "pageperson" },
  { key: "open", name: "الكتاب مفتوح", icon: "book" },
  { key: "reader", name: "القارئ", icon: "reader" },
  { key: "screen", name: "الشاشة", icon: "screen" },     // ٢٠٢٦-١١-٢٢: شاشة الجهاز أو نافذة (آيباد، سبّورة، عرض) + المتحدّث
  { key: "break", name: "استراحة", icon: "cup" },
  { key: "outro", name: "الختام", icon: "end" },
];
const TRANSITIONS = {
  soft: { name: "ناعم", id: "fade_transition", ms: 800, settings: () => ({}) },
  wipe: { name: "مسح", id: "wipe_transition", ms: 1100, settings: () => ({ luma_image: "linear-h.png", luma_invert: true, luma_softness: 0.7 }) },
  color: { name: "عبر لون الهويّة", id: "fade_to_color_transition", ms: 800, settings: t => ({ color: obsColor(t.deep), switch_point: 50 }) },
  cut: { name: "قطع مباشر", id: "cut_transition", ms: 0, settings: () => ({}) },
};
const obsColor = hex => parseInt(hex.slice(1).match(/../g).reverse().join(""), 16) + 0xFF000000;

const uid = () => crypto.randomUUID();
const qs = o => "?" + Object.entries(o).filter(([, v]) => v != null).map(([k, v]) => `${k}=${encodeURIComponent(Array.isArray(v) ? v.join(",") : v)}`).join("&");
function source(name, id, settings, extra = {}) {
  return Object.assign({ prev_ver: 553648129, name, uuid: uid(), id, versioned_id: id, settings, mixers: 0, sync: 0, flags: 0, volume: 1.0, balance: 0.5,
    enabled: true, muted: false, "push-to-mute": false, "push-to-mute-delay": 0, "push-to-talk": false, "push-to-talk-delay": 0, hotkeys: {},
    deinterlace_mode: 0, deinterlace_field_order: 0, monitoring_type: 0, private_settings: {}, filters: [] }, extra);
}
const filt = (name, id, settings) => { const f = source(name, id, settings); delete f.filters; return f; };

const isMac = process.platform === "darwin";
const CAM_ID = isMac ? "macos-avcapture" : "dshow_input";
const MIC_ID = isMac ? "coreaudio_input_capture" : "wasapi_input_capture";
const voiceChain = () => [
  filt("تنقية الضوضاء", "noise_suppress_filter_v2", { method: "rnnoise", suppress_level: -30 }),
  filt("تسوية الصوت", "compressor_filter", { ratio: 4.0, threshold: -20.0, attack_time: 6, release_time: 80, output_gain: 4.0, sidechain_source: "none" }),
  filt("محدّد", "limiter_filter", { threshold: -2.0, release_time: 60 }),
];

/** @param o.base رابط الخادم المحلّي  @param o.assets مجلّد assets  @param o.s الإعدادات */
function build({ base, assets, s }) {
  const K = s.quality === "4k" ? 2 : 1, W = BW * K, H = BH * K;
  const side = s.design.camSide || "left", shape = s.design.frame || "arch";
  const L = layout(side);
  const k = r => r.map(v => v * K);
  const camSettings = dev => isMac
    ? Object.assign({ use_preset: true, preset: K === 2 ? "AVCaptureSessionPreset3840x2160" : "AVCaptureSessionPreset1920x1080" }, dev ? { device: dev.id, device_name: dev.name } : {})
    : Object.assign({ res_type: 0, deactivate_when_not_showing: false }, dev ? { video_device_id: dev.id } : {});

  class Scene {
    constructor(name) { this.name = name; this.items = []; this.n = 0; this.src = source(name, "scene", { id_counter: 0, custom_size: false, items: [] }); }
    add(src, x = 0, y = 0, { scale = 1, visible = true, crop = [0, 0, 0, 0], locked = true, filter = "disable", bounds = null } = {}) {
      this.n++; x *= K; y *= K;
      const it = { name: src.name, source_uuid: src.uuid, visible, locked, rot: 0.0, scale_ref: { x: W, y: H }, align: 5,
        bounds_type: bounds ? 2 : 0, bounds_align: 0, bounds_crop: false, crop_left: crop[0], crop_top: crop[1], crop_right: crop[2], crop_bottom: crop[3],
        id: this.n, group_item_backup: false, pos: { x, y }, pos_rel: { x: (2 * x - W) / H, y: 2 * y / H - 1 },
        scale: { x: scale, y: scale }, scale_rel: { x: scale, y: scale }, bounds: bounds ? { x: bounds[0] * K, y: bounds[1] * K } : { x: 0, y: 0 }, bounds_rel: { x: 0, y: 0 },
        scale_filter: filter, blend_method: "default", blend_type: "normal", show_transition: { duration: 0 }, hide_transition: { duration: 0 }, private_settings: {} };
      this.items.push(it); this.src.settings.items = this.items; this.src.settings.id_counter = this.n;
      return it;
    }
  }
  const ov = (page, params) => `${base}/ov/${page}${qs(Object.assign(K > 1 ? { z: K } : {}, params))}`;
  const S = [], reg = x => (S.push(x), x);
  const browser = (name, page, w, h, params = {}, restart = false) => reg(source(name, "browser_source", {
    is_local_file: false, url: ov(page, params), width: w * K, height: h * K, css: "", fps_custom: true, fps: 30,
    reroute_audio: false, restart_when_active: false, shutdown: false }));

  const camS = reg(source("كاميرا المتحدّث", CAM_ID, camSettings(s.devices.camSheikh)));
  const camR = s.devices.camReader && s.devices.camReader.id && (!s.devices.camSheikh || s.devices.camReader.id !== s.devices.camSheikh.id)
    ? reg(source("كاميرا القارئ", CAM_ID, camSettings(s.devices.camReader))) : camS;
  const bg = browser("خلفية", "bg.html", BW, BH);
  const bk = {
    card: browser("الكتاب · بطاقة", "book.html", L.card.book[2], L.card.book[3], { mode: "card", w: L.card.book[2], h: L.card.book[3] }),
    page: browser("الكتاب · صفحة", "book.html", L.page.page[2], L.page.page[3], { mode: "page", w: L.page.page[2], h: L.page.page[3] }),
    open: browser("الكتاب · مفتوح", "book.html", L.open.book[2], L.open.book[3], { mode: "open", w: L.open.book[2], h: L.open.book[3] }),
  };
  const fr = {
    card: browser("إطار · الكتاب + المتحدّث", "frame.html", BW, BH, { l: "card", book: L.card.book, cam: L.card.cam, side }, true),
    page: browser("إطار · صفحة + المتحدّث", "frame.html", BW, BH, { l: "page", page: L.page.page, side }, true),
    open: browser("إطار · الكتاب مفتوح", "frame.html", BW, BH, { l: "open", cam: L.open.cam, side }, true),
    sheikh: browser("إطار · المتحدّث", "frame.html", BW, BH, { l: "sheikh", side }, true),
    reader: browser("إطار · القارئ", "frame.html", BW, BH, { l: "reader", side }, true),
    screenEmpty: browser("إطار · الشاشة", "frame.html", BW, BH, { l: "card", book: L.card.book, cam: L.card.cam, side, empty: 1 }, true),
  };
  const scr = {};
  for (const key of ["intro", "break", "outro"]) scr[key] = browser(`شاشة · ${SCENES.find(x => x.key === key).name}`, "screen.html", BW, BH, { kind: key }, true);

  // مواضع الكاميرا التي يقصّها البرنامج بعد التشغيل حسب مقاسها الحقيقيّ (box بمقاس المخرج الفعليّ)
  const camItems = [];
  const camAt = (scene, src, box, at, who) => { const kb = k(box); scene.add(src, box[0], box[1], { scale: kb[2] / 1920 }); camItems.push({ scene: scene.name, source: src.name, box: kb, at, who }); };

  const nested = [];
  const shaped = (name, box, at) => {
    const sc = new Scene(name); nested.push(sc);
    sc.add(bg); camAt(sc, camS, [0, 0, box[2], box[3]], at, "sheikh");
    sc.src.filters = [
      filt("قصّ", "crop_filter", { relative: false, left: 0, top: 0, cx: box[2] * K, cy: box[3] * K }),
      filt("شكل الإطار", "mask_filter_v2", { type: "mask_alpha_filter.effect", image_path: path.join(assets, "masks", `${shape}-${box[2]}x${box[3]}.png`), color: 16777215, opacity: 1.0, stretch: true }),
    ];
    return sc;
  };
  // التغبيش (OBS ما فيه فلتر تغبيش أصليّ): تصغير متدرّج بمتوسّط حقيقيّ (area) ثمّ تكبير متدرّج ناعم،
  // والنتيجة مقنّعة بتدرّج من الأسفل فتغبّش منطقة الاسم فقط
  const blurred = (key, src, at, who, mask = "blur-bottom.png") => {
    const st = [[BW / 8, BH / 8], [BW / 16, BH / 16]];             // 240×135 ← 120×67.5
    const a = new Scene(`◂ تغبيش ${key} ١`); nested.push(a);
    { const kb = [0, 0, st[0][0] * K, st[0][1] * K]; a.add(src, 0, 0, { scale: st[0][0] / 1920, filter: "area" }); camItems.push({ scene: a.name, source: src.name, box: kb, at, who }); }
    const crop = (w, h) => [0, 0, Math.round(W - w * K), Math.round(H - h * K)];
    const b = new Scene(`◂ تغبيش ${key} ٢`); nested.push(b);
    b.add(a.src, 0, 0, { scale: .5, crop: crop(...st[0]), filter: "area" });
    const c = new Scene(`◂ تغبيش ${key} ٣`); nested.push(c);
    c.add(b.src, 0, 0, { scale: 4, crop: crop(...st[1]), filter: "bilinear" });         // ← 480×270
    const soft = new Scene(`◂ تغبيش ${key}`); nested.push(soft);
    soft.add(c.src, 0, 0, { scale: 4, crop: crop(BW / 4, BH / 4), filter: "bicubic" });  // ← 1920×1080
    soft.src.filters = [filt("تدرّج التغبيش", "mask_filter_v2", { type: "mask_alpha_filter.effect", image_path: path.join(assets, "masks", mask), color: 16777215, opacity: 1.0, stretch: true })];
    return soft;
  };
  const camBig = shaped("◂ المتحدّث · إطار كبير", L.card.cam, AT.card);
  const camSm = shaped("◂ المتحدّث · إطار صغير", L.open.cam, AT.open);
  const blurS = blurred("المتحدّث", camS, AT.sheikh, "sheikh");
  const blurP = blurred("الصفحة", camS, atPage(side), "sheikh", side === "left" ? "blur-bottom-left.png" : "blur-bottom.png");
  const blurR = blurred("القارئ", camR, AT.reader, camR === camS ? "sheikh" : "reader");

  const scenes = {};
  for (const d of SCENES) scenes[d.key] = new Scene(d.name);
  // ما يُخفى لو ما فيه كاميرا (أو اختار «الكتاب فقط»)، وما يتحرّك للوسط
  const camToggles = [], moves = [];
  const tog = (scene, src, who) => camToggles.push({ scene: scene.name, source: src.name, who });
  scenes.intro.add(scr.intro);
  const rw = camR === camS ? "sheikh" : "reader";
  { const x = scenes.sheikh; x.add(bg); camAt(x, camS, [0, 0, BW, BH], AT.sheikh, "sheikh"); x.add(blurS.src); x.add(fr.sheikh); tog(x, camS, "sheikh"); tog(x, blurS.src, "sheikh"); }
  { const x = scenes.card; x.add(bg); x.add(bk.card, L.card.book[0], L.card.book[1]); x.add(camBig.src, L.card.cam[0], L.card.cam[1]); x.add(fr.card); tog(x, camBig.src, "sheikh");
    moves.push({ scene: x.name, source: bk.card.name, on: [L.card.book[0] * K, L.card.book[1] * K], off: [(BW - L.card.book[2]) / 2 * K, L.card.book[1] * K] }); }
  { const x = scenes.page; x.add(bg); camAt(x, camS, [0, 0, BW, BH], atPage(side), "sheikh"); x.add(blurP.src); x.add(bk.page, L.page.page[0], L.page.page[1]); x.add(fr.page); tog(x, camS, "sheikh"); tog(x, blurP.src, "sheikh");
    moves.push({ scene: x.name, source: bk.page.name, on: [L.page.page[0] * K, L.page.page[1] * K], off: [(BW - L.page.page[2]) / 2 * K, L.page.page[1] * K] }); }
  { const x = scenes.open; x.add(bg); x.add(bk.open, L.open.book[0], L.open.book[1]); x.add(camSm.src, L.open.cam[0], L.open.cam[1]); x.add(fr.open); tog(x, camSm.src, "sheikh"); }
  { const x = scenes.reader; x.add(bg); camAt(x, camR, [0, 0, BW, BH], AT.reader, rw); x.add(blurR.src); x.add(fr.reader); tog(x, camR, rw); tog(x, blurR.src, rw); }
  // الشاشة: تُضاف فقط لمّا يختارها المستخدم (مصدر التقاط الشاشة في ماك يطلب إذن «تسجيل الشاشة» — ما نزعج به من لا يستخدمه)
  { const x = scenes.screen, sc = s.devices.screen, box = L.card.book;
    x.add(bg);
    if (sc) {
      const scrSrc = reg(isMac
        ? source("التقاط الشاشة", "screen_capture", Object.assign({ type: sc.kind === 1 ? 1 : 0, show_cursor: true, hide_obs: true, show_empty_names: false, show_hidden_windows: false },
            sc.kind === 1 ? { window: Number(sc.id) || 0 } : sc.id ? { display_uuid: sc.id } : {}))
        : sc.kind === 1 ? source("التقاط الشاشة", "window_capture", { window: sc.id || "", method: 0, cursor: true, client_area: true, compatibility: false })
          : source("التقاط الشاشة", "monitor_capture", Object.assign({ capture_cursor: true, method: 0 }, sc.id ? { monitor_id: sc.id } : {})));
      x.add(scrSrc, box[0], box[1], { bounds: [box[2], box[3]], filter: "bicubic" });
      // ويندوز: الشاشة والنافذة نوعان مختلفان — الثاني مخفيّ فقط لنقرأ منه قائمة الاختيار
      if (!isMac) x.add(reg(sc.kind === 1 ? source("التقاط الشاشة · بديل", "monitor_capture", { capture_cursor: false, method: 0 }) : source("التقاط الشاشة · بديل", "window_capture", { window: "", method: 0 })), 0, 0, { visible: false });
      moves.push({ scene: x.name, source: scrSrc.name, on: [box[0] * K, box[1] * K], off: [(BW - box[2]) / 2 * K, box[1] * K] });
    }
    x.add(camBig.src, L.card.cam[0], L.card.cam[1]); tog(x, camBig.src, "sheikh");
    x.add(sc ? fr.card : fr.screenEmpty); }
  scenes.break.add(scr.break);
  scenes.outro.add(scr.outro);

  const mic1 = source("مايك المتحدّث", MIC_ID, { device_id: s.devices.micSheikh ? s.devices.micSheikh.id : "default" }, { filters: voiceChain(), mixers: 255 });
  const mic2 = s.devices.micReader && s.devices.micReader.id ? source("مايك القارئ", MIC_ID, { device_id: s.devices.micReader.id }, { filters: voiceChain(), mixers: 255 }) : null;
  const main = SCENES.map(d => scenes[d.key]), all = main.concat(nested);
  const t = require("../overlays/themes.js").theme(s.design.theme, s.design.custom);
  const tr = TRANSITIONS[s.design.transition] || TRANSITIONS.soft;
  const coll = {
    name: s._collName, AuxAudioDevice1: mic1, ...(mic2 ? { AuxAudioDevice2: mic2 } : {}),
    sources: S.concat(all.map(x => x.src)), groups: [],
    scene_order: all.map(x => ({ name: x.name })), current_scene: main[0].name, current_program_scene: main[0].name,
    current_transition: tr.name, transition_duration: tr.ms || 300,
    transitions: Object.values(TRANSITIONS).filter(x => x.id !== "cut_transition").map(x => ({ name: x.name, id: x.id, settings: x.settings(t) })),
    quick_transitions: [], saved_projectors: [], preview_locked: false, scaling_enabled: false, scaling_level: 0, scaling_off_x: 0, scaling_off_y: 0,
    canvases: [], modules: { "scripts-tool": [], "output-timer": {}, "auto-scene-switcher": { interval: 300, switches: [], active: false } },
    resolution: { x: W, y: H }, version: 2,
  };
  return { coll, camItems, camToggles, moves, K, W, H, scenes: SCENES.map(d => ({ key: d.key, name: d.name })) };
}

module.exports = { build, layout, SCENES, TRANSITIONS, obsColor, CAM_ID, MIC_ID };
