// «منبر» — برنامج بثّ وتصوير الدروس العلميّة.  العمليّة الرئيسيّة: النافذة + المحرّك + المكتبة + الخادم المحلّيّ.
const { app, BrowserWindow, ipcMain, dialog, shell, powerSaveBlocker } = require("electron");
const path = require("path");
const fs = require("fs");
const { Store, DEFAULTS } = require("./src/store");
const { Server } = require("./src/server");
const { Engine } = require("./src/engine");
const { Library } = require("./src/library");
const Scenes = require("./src/scenes");
const I18N = require("./ui/i18n.js"), t = I18N.t;
// النسخة: "ar" (البرنامج العربيّ كما هو — عربيّ دائماً بلا أيّ خيار لغة)، أو "intl" (النسخة العالميّة: كل اللغات،
// يختار المستخدم لغته أوّل تشغيل — لغة جهازه مختارة سلفاً — ويغيّرها متى شاء).
// تُحدَّد وقت البناء: npm run dist:intl:* يكتب "edition":"intl" في package.json داخل الحزمة. للتطوير: MINBAR_EDITION=intl
const EDITION = process.env.MINBAR_EDITION || (() => { try { return require("./package.json").edition; } catch { return null; } })() || "ar";

app.setName("Minbar");
// للاختبار فقط: مجلّد بيانات منفصل (لا يمسّ إعدادات المستخدم)
if (process.env.MINBAR_DATA) app.setPath("userData", process.env.MINBAR_DATA);
const DATA = app.getPath("userData");
const MEDIA = path.join(DATA, "media");
fs.mkdirSync(MEDIA, { recursive: true });
const REC_DIR = path.join(app.getPath("videos"), "بث الدروس العلمية");
const RES = app.isPackaged ? process.resourcesPath : path.join(__dirname, "resources");

const store = new Store(DATA);
const FRESH = store.fresh;   // أوّل تشغيل (لا إعدادات محفوظة)
const lib = new Library(DATA);
let win = null, engine = null, server = null, built = null, programScene = "", breakAt = 0;
let live = { stream: false, rec: false, t0: 0 }, chapters = [], lastChapter = "";
// إيقاف بطلب المستخدم؟ (وإلا نشرح له بأنفسنا ليش توقّف — رسائل المحرّك نفسه مخفيّة)
const userStop = { stream: false, rec: false }, began = { stream: false, rec: false };

const S = () => store.get();
const overlayState = () => {
  const s = S();
  return { texts: s.texts, design: s.design, logos: s.logos, book: s.book, bookState: s.bookState, breakAt, cam: camShow(), lang: I18N.lang };
};
const send = (ch, d) => { if (win && !win.isDestroyed()) win.webContents.send(ch, d); };

// ---------- المحرّك ----------
function buildCollection() {
  const s = S();
  // الأقنعة يقرأها OBS من القرص مباشرة، فلازم تكون خارج app.asar (asarUnpack)
  const assets = path.join(__dirname, "assets").replace(/app\.asar([\\/])/, "app.asar.unpacked$1");
  built = Scenes.build({ base: server.base, assets, s: Object.assign({ _collName: "منبر" }, s) });
  return built.coll;
}
async function startEngine() {
  engine = new Engine({ dataDir: DATA, resources: RES });
  engine.on("status", st => { console.log("[engine]", st.state, st.error || ""); send("engine", st); if (st.state === "ready") afterReady(); });
  engine.on("event", onObsEvent);
  try {
    const c = buildCollection();
    await engine.start({ collection: c, recDir: REC_DIR, encoder: process.platform === "darwin" ? "apple_h264" : "x264", res: [built.W, built.H], vbit: built.K > 1 ? 16000 : 6000 });
  } catch (e) {
    console.error("[engine] start failed", e);
    const why = (e.message === "ENGINE_EXITED" || e.message === "ENGINE_TIMEOUT") && engine.exitReason && engine.exitReason() || e.message;
    send("engine", { state: e.message === "OBS_MISSING" ? "missing" : "error", error: why });
  }
}
async function afterReady() {
  // websocket يفتح قبل ما تكمل واجهة OBS تحميل المشاهد — ننتظر حتى يجاوب
  for (let i = 0; i < 60; i++) { try { await engine.req("GetCurrentProgramScene"); break; } catch { await new Promise(r => setTimeout(r, 600)); } }
  try {
    const sc = await engine.req("GetCurrentProgramScene"); programScene = sc.currentProgramSceneName || sc.sceneName; send("scene", programScene);
    const [r, l] = await Promise.all([engine.req("GetRecordStatus"), engine.req("GetStreamStatus")]);
    live.rec = r.outputActive; live.stream = l.outputActive; send("outputs", live);
    applyFraming();
    applyTransition();
    previewLoop();
    camWatch();
  } catch (e) { console.error("afterReady", e); }
}
// ---------- الكاميرا: هل هي شغّالة فعلاً؟ ----------
let camLive = { sheikh: false, reader: false }, camApplied = "";
const camShow = () => { const hide = S().design.hideSpeaker; return { sheikh: camLive.sheikh && !hide, reader: camLive.reader && !hide }; };
let watchOn = false;
async function camWatch() {
  if (watchOn) return; watchOn = true;
  let side = null;
  while (engine && engine.ready) {
    try {
      if (!side || side.closed) side = await engine.sideClient();
      const check = async who => {
        const ci = built && built.camItems.find(c => c.who === who && !/◂/.test(c.scene));
        if (!ci) return false;
        const { sceneItemId } = await side.req("GetSceneItemId", { sceneName: ci.scene, sourceName: ci.source });
        const { sceneItemTransform: tr } = await side.req("GetSceneItemTransform", { sceneName: ci.scene, sceneItemId });
        return tr.sourceWidth > 0;
      };
      const sh = await check("sheikh"), rd = built.camItems.some(c => c.who === "reader") ? await check("reader") : sh;
      if (sh !== camLive.sheikh || rd !== camLive.reader) { camLive = { sheikh: sh, reader: rd }; if (sh) applyFraming(); }
      await applyCam();
    } catch { side = null; }
    await new Promise(r => setTimeout(r, 2000));
  }
  watchOn = false;
}
// يخفي الكاميرا والتغبيش ويوسّط الكتاب لو ما فيه متحدّث، ويرجعها لمّا تشتغل الكاميرا
async function applyCam(force) {
  const show = camShow(), key = JSON.stringify(show) + (built && built.coll.name) + (built && built.K);
  if (!force && key === camApplied) return;
  camApplied = key; server.push("state"); send("cams", Object.assign({ live: camLive }, show));
  for (const t of built.camToggles) {
    try { const { sceneItemId } = await engine.req("GetSceneItemId", { sceneName: t.scene, sourceName: t.source });
      await engine.req("SetSceneItemEnabled", { sceneName: t.scene, sceneItemId, sceneItemEnabled: !!show[t.who] }); } catch {}
  }
  for (const m of built.moves) {
    try { const { sceneItemId } = await engine.req("GetSceneItemId", { sceneName: m.scene, sourceName: m.source });
      const [x, y] = show.sheikh ? m.on : m.off;
      await engine.req("SetSceneItemTransform", { sceneName: m.scene, sceneItemId, sceneItemTransform: { positionX: x, positionY: y } }); } catch {}
  }
}

// ---------- منصّات البثّ (يوتيوب، فيسبوك، تيليجرام، أخرى) ----------
const PLATFORM_SERVERS = { youtube: "rtmps://a.rtmps.youtube.com:443/live2", facebook: "rtmps://live-api-s.facebook.com:443/rtmp/" };
const activePlatforms = () => Object.entries(S().platforms || {}).filter(([k, p]) => p.on && p.key && (PLATFORM_SERVERS[k] || p.server))
  .map(([k, p]) => ({ k, server: PLATFORM_SERVERS[k] || p.server.trim(), key: p.key.trim() }));
let relay = null;
function findFfmpeg() {
  const os = require("os");
  const c = [path.join(RES, "bin", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"), "/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", path.join(os.homedir(), "bin/ffmpeg")];
  return c.find(p => fs.existsSync(p)) || null;
}
// أكثر من منصّة: المحرّك يبثّ لمرحّل محلّيّ (ffmpeg) ينسخ البثّ لكل المنصّات بدون إعادة ترميز
// منفذ محلّيّ فاضي للمرحّل (منفذ ثابت قد يكون محجوزاً بمرحّل قديم بقي بعد قفل مفاجئ)
const freePort = () => new Promise((res, rej) => { const s = require("net").createServer(); s.once("error", rej); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
async function startRelay(list) {
  const ff = findFfmpeg(); if (!ff) throw new Error(t("البثّ لأكثر من منصّة يحتاج مكوّن ffmpeg — فعّل منصّة وحدة الآن"));
  stopRelay();
  const port = await freePort();
  const join = (u, k) => u.replace(/\/?$/, "/") + k;
  const tee = list.map(p => `[f=flv:onfail=ignore]${join(p.server, p.key)}`).join("|");
  const { spawn } = require("child_process");
  relay = spawn(ff, ["-hide_banner", "-loglevel", process.env.MINBAR_RELAY_LOG || "error", "-listen", "1", "-i", `rtmp://127.0.0.1:${port}/live/minbar`, "-c", "copy", "-map", "0", "-f", "tee", tee], { stdio: ["ignore", "ignore", "pipe"] });
  relay.stderr.on("data", d => console.error("[relay]", String(d).trim()));
  relay.on("exit", () => { relay = null; });
  await new Promise(r => setTimeout(r, 800));
  if (!relay) throw new Error(t("تعذّر تشغيل البثّ لأكثر من منصّة — جرّب مرّة ثانية"));
  return port;
}
function stopRelay() { if (relay) { try { relay.kill("SIGTERM"); } catch {} relay = null; } }
async function setStream(server, key) { await engine.req("SetStreamServiceSettings", { streamServiceType: "rtmp_custom", streamServiceSettings: { server, key, use_auth: false } }); }
// قصّ الكاميرا حسب مقاسها الحقيقيّ: الوجه في مكانه من الإطار + التكبير
async function applyFraming(tries = 0) {
  if (!engine || !engine.ready || !built) return;
  let pending = false;
  for (const ci of built.camItems) {
    try {
      const { sceneItemId } = await engine.req("GetSceneItemId", { sceneName: ci.scene, sourceName: ci.source });
      const { sceneItemTransform: tr } = await engine.req("GetSceneItemTransform", { sceneName: ci.scene, sceneItemId });
      const sw = tr.sourceWidth, sh = tr.sourceHeight;
      if (!sw || !sh) { pending = true; continue; }
      const f = S().framing[ci.who] || { zoom: 1, fx: .5, fy: .42 };
      const [, , w, h] = ci.box, sc = Math.max(w / sw, h / sh) * (f.zoom || 1), vw = w / sc, vh = h / sc;
      const cl = Math.round(Math.min(Math.max(f.fx * sw - ci.at[0] * vw, 0), sw - vw)), ct = Math.round(Math.min(Math.max(f.fy * sh - ci.at[1] * vh, 0), sh - vh));
      await engine.req("SetSceneItemTransform", { sceneName: ci.scene, sceneItemId, sceneItemTransform: {
        positionX: ci.box[0], positionY: ci.box[1], scaleX: sc, scaleY: sc, boundsType: "OBS_BOUNDS_NONE",
        cropLeft: cl, cropTop: ct, cropRight: Math.max(0, Math.round(sw - vw - cl)), cropBottom: Math.max(0, Math.round(sh - vh - ct)) } });
    } catch (e) { pending = true; }
  }
  if (pending && tries < 20) setTimeout(() => applyFraming(tries + 1), 1500);
}
let previewOn = false;
async function previewLoop() {
  if (previewOn) return; previewOn = true;
  let side = null;
  while (engine && engine.ready) {
    if (win && !win.isDestroyed() && win.isVisible() && !win.isMinimized() && programScene) {
      try {
        if (!side || side.closed) side = await engine.sideClient();
        const r = await side.req("GetSourceScreenshot", { sourceName: programScene, imageFormat: "jpg", imageWidth: 800, imageHeight: 450, imageCompressionQuality: 70 });
        send("preview", r.imageData);
      } catch { side = null; await new Promise(r => setTimeout(r, 500)); }
      await new Promise(r => setTimeout(r, 45));
    } else await new Promise(r => setTimeout(r, 400));
  }
  previewOn = false;
}
let meterT = 0;
function onObsEvent(type, d) {
  if (type === "CurrentProgramSceneChanged") {
    programScene = d.sceneName; send("scene", programScene);
    if (/استراحة/.test(programScene)) { breakAt = Date.now(); server.push("state"); chapter(t("استراحة")); }
  } else if (type === "StreamStateChanged" || type === "RecordStateChanged") {
    const was = live.stream || live.rec;
    if (type === "StreamStateChanged") { live.stream = d.outputActive; if (d.outputState === "OBS_WEBSOCKET_OUTPUT_STOPPED") stopRelay(); } else live.rec = d.outputActive;
    const k = type === "StreamStateChanged" ? "stream" : "rec";
    if (d.outputState === "OBS_WEBSOCKET_OUTPUT_STARTED") began[k] = true;
    if (k === "stream" && d.outputState === "OBS_WEBSOCKET_OUTPUT_RECONNECTING") send("toast", t("الإنترنت ضعيف — نعيد الاتّصال بالبثّ…"));
    if (k === "stream" && d.outputState === "OBS_WEBSOCKET_OUTPUT_RECONNECTED") send("toast", t("رجع البثّ ✓"));
    if (d.outputState === "OBS_WEBSOCKET_OUTPUT_STOPPED") {
      if (!userStop[k]) send("toast", k === "stream"
        ? (began.stream ? t("انقطع البثّ — تأكّد من الإنترنت ثمّ ابدأ من جديد") : t("تعذّر بدء البثّ — تأكّد من مفتاح البثّ والإنترنت"))
        : (began.rec ? t("توقّف التسجيل — تأكّد من المساحة على جهازك") : t("تعذّر بدء التسجيل — تأكّد من المساحة على جهازك")));
      userStop[k] = false; began[k] = false;
    }
    if (d.outputState === "OBS_WEBSOCKET_OUTPUT_STARTED") { if (type === "StreamStateChanged") live.streamT0 = Date.now(); else live.recT0 = Date.now(); }
    if (!was && (live.stream || live.rec)) { live.t0 = Date.now(); chapters = [{ t: 0, title: t("البداية") }]; lastChapter = ""; chapterFromBook(); }
    if (d.outputPath) live.lastFile = d.outputPath;
    send("outputs", live); send("chapters", chapters);
  } else if (type === "CurrentSceneCollectionChanged") { applyFraming(); camApplied = ""; applyCam(true); }
  else if (type === "InputVolumeMeters") {
    const now = Date.now(); if (now - meterT < 80) return; meterT = now;
    send("meters", (d.inputs || []).map(i => ({ name: i.inputName, level: i.inputLevelsMul && i.inputLevelsMul[0] ? Math.max(...i.inputLevelsMul.map(c => c[1] || 0)) : 0 })));
  } else if (type === "ExitStarted") { send("engine", { state: "stopped" }); }
}
// ---------- فصول يوتيوب التلقائيّة ----------
function chapter(title) {
  if (!(live.stream || live.rec) || !title || title === lastChapter) return;
  const t = Math.round((Date.now() - live.t0) / 1000);
  if (chapters.length && t - chapters[chapters.length - 1].t < 10) chapters[chapters.length - 1].title = title;   // يوتيوب: ١٠ ثوانٍ على الأقلّ
  else chapters.push({ t, title });
  lastChapter = title; send("chapters", chapters);
}
function chapterFromBook() {
  const b = S().book; if (!b) return;
  const m = lib.readMeta(b.id); if (!m || !m.toc || !m.toc.length) return;
  const p = S().bookState.page; let c = null;
  for (const t of m.toc) if (t.page <= p && t.level >= 1 && t.level <= 3) c = t;
  if (c) chapter(c.title);
}

// ---------- الانتقالات (بلا إعادة بناء) ----------
async function applyTransition() {
  const d = S().design, tr = Scenes.TRANSITIONS[d.transition] || Scenes.TRANSITIONS.soft;
  try {
    if (tr.id === "cut_transition") { await engine.req("SetCurrentSceneTransition", { transitionName: "ناعم" }); await engine.req("SetCurrentSceneTransitionDuration", { transitionDuration: 50 }); return; }
    await engine.req("SetCurrentSceneTransition", { transitionName: tr.name });
    await engine.req("SetCurrentSceneTransitionDuration", { transitionDuration: tr.ms });
    if (tr.id === "fade_to_color_transition") { const t = require("./overlays/themes.js").theme(d.theme, d.custom); await engine.req("SetCurrentSceneTransitionSettings", { transitionSettings: { color: Scenes.obsColor(t.deep) }, overlay: true }); }
  } catch (e) { console.error("transition", e.message); }
}

// ---------- إعادة البناء عند تغيير التصميم أو الأجهزة ----------
let rebuildT = null;
function scheduleRebuild() {
  clearTimeout(rebuildT);
  rebuildT = setTimeout(async () => {
    if (!engine || !engine.ready) return;
    if (live.stream || live.rec) { send("toast", t("التغيير يُطبَّق بعد إيقاف البثّ والتسجيل")); return; }
    send("busy", t("جارٍ تطبيق التصميم…"));
    try {
      const prev = programScene;
      const c = buildCollection();
      const vs = await engine.req("GetVideoSettings").catch(() => null);
      if (vs && vs.baseWidth !== built.W) {
        await engine.req("SetVideoSettings", { baseWidth: built.W, baseHeight: built.H, outputWidth: built.W, outputHeight: built.H });
        await engine.req("SetProfileParameter", { parameterCategory: "SimpleOutput", parameterName: "VBitrate", parameterValue: String(built.K > 1 ? 16000 : 6000) }).catch(() => {});
      }
      await engine.applyCollection(c);
      if (prev) await engine.req("SetCurrentProgramScene", { sceneName: prev }).catch(() => {});
      setTimeout(() => applyFraming(), 1500);
    } catch (e) { send("toast", t("تعذّر تطبيق التصميم: {0}", e.message)); }
    send("busy", null);
  }, 600);
}
const REBUILD_KEYS = { design: ["camSide", "frame"], devices: null };

// ---------- النافذة ----------
function createWindow() {
  win = new BrowserWindow({
    width: 1480, height: 920, minWidth: 1180, minHeight: 760, title: t("بث الدروس العلمية"), icon: path.join(__dirname, "build/icon.png"), backgroundColor: "#0B1512",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.loadURL(uiURL(I18N.lang));
  // للاختبار فقط: MINBAR_SHOTS='[{"js":"…","file":"a.png"}]' يلتقط الواجهة ثمّ يخرج
  if (process.env.MINBAR_SHOTS) win.webContents.once("did-finish-load", () => setTimeout(async () => {
    for (const x of JSON.parse(process.env.MINBAR_SHOTS)) {
      if (x.js) await win.webContents.executeJavaScript(x.js).catch(e => console.error("[shot]", e.message));
      await new Promise(r => setTimeout(r, x.wait || 700));
      fs.writeFileSync(x.file, (await win.webContents.capturePage()).toPNG());
    }
    if (!process.env.MINBAR_STAY) app.quit();
  }, 2500));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
}

// ---------- IPC ----------
const h = (ch, fn) => ipcMain.handle(ch, async (_e, ...a) => { try { return await fn(...a); } catch (e) { return { __error: e.message }; } });
h("state:get", () => ({ lang: I18N.lang, edition: EDITION, langChosen: !MULTI || !!S().lang, langs: MULTI ? I18N.LANGS : undefined, settings: S(), scenes: Scenes.SCENES, transitions: Object.entries(Scenes.TRANSITIONS).map(([k, v]) => ({ key: k, name: v.name })), base: server.base, library: lib.list(), engine: engine ? (engine.ready ? "ready" : "starting") : "none",
  program: programScene, outputs: live, chapters, cams: Object.assign({ live: camLive }, camShow()), recDir: REC_DIR, platform: process.platform, arch: process.arch }));
h("settings:patch", p => {
  const before = JSON.stringify({ d: S().design, v: S().devices, q: S().quality });
  store.patch(p);
  server.push("state");
  const after = S();
  if (p.design && "hideSpeaker" in p.design && engine && engine.ready) applyCam();
  if (p.framing) applyFraming();
  // لون الانتقال يتبع الهويّة بدون إعادة بناء
  if (p.design && (p.design.theme || p.design.custom) && engine && engine.ready) {
    const t = require("./overlays/themes.js").theme(after.design.theme, after.design.custom);
    if ((after.design.transition || "soft") === "color") engine.req("SetCurrentSceneTransitionSettings", { transitionSettings: { color: Scenes.obsColor(t.deep) }, overlay: true }).catch(() => {});
  }
  if (p.design && p.design.transition && engine && engine.ready) applyTransition();
  const needs = (p.design && Object.keys(p.design).some(k => REBUILD_KEYS.design.includes(k))) || p.devices || p.quality;
  if (needs && before !== JSON.stringify({ d: after.design, v: after.devices, q: after.quality })) scheduleRebuild();
  return after;
});
h("scene:set", name => engine.req("SetCurrentProgramScene", { sceneName: name }));
h("book:state", st => {
  store.patch({ bookState: Object.assign({}, S().bookState, st) });
  server.push("book", S().bookState);
  chapterFromBook();
  return S().bookState;
});
h("book:select", id => {
  const m = lib.readMeta(id); if (!m) throw new Error(t("الكتاب غير موجود"));
  const first = m.toc && m.toc.find(t => t.level >= 2) || null;
  store.patch({ book: { id, v: Date.now() }, bookState: { page: 1, focus: false, band: null, step: m.step || .042, zoom: 1 } });
  if (m.title) store.patch({ texts: Object.assign({}, S().texts, { book: m.short || m.title }) });
  server.push("state");
  return { meta: m, first };
});
h("book:meta", id => lib.readMeta(id));
h("output:stream", async () => {
  if (live.stream) { userStop.stream = true; await engine.req("StopStream"); setTimeout(stopRelay, 3000); return; }
  userStop.stream = false;
  const P = activePlatforms();
  if (!P.length) throw new Error(t("فعّل منصّة وضع مفتاحها من تبويب «البثّ» أوّلاً"));
  if (P.length === 1) await setStream(P[0].server, P[0].key);
  else { const port = await startRelay(P); await setStream(`rtmp://127.0.0.1:${port}/live`, "minbar"); }
  await engine.req("StartStream");
  return P.map(p => p.k);
});
h("output:record", () => { userStop.rec = live.rec; return engine.req("ToggleRecord"); });
h("output:openFolder", () => shell.openPath(REC_DIR));
h("devices:list", async () => {
  if (!engine || !engine.ready) throw new Error(t("المحرّك غير جاهز"));
  const mac = process.platform === "darwin";
  const cams = await engine.req("GetInputPropertiesListPropertyItems", { inputName: "كاميرا المتحدّث", propertyName: mac ? "device" : "video_device_id" }).catch(() => ({ propertyItems: [] }));
  const mics = await engine.req("GetInputPropertiesListPropertyItems", { inputName: "مايك المتحدّث", propertyName: "device_id" }).catch(() => ({ propertyItems: [] }));
  const it = r => (r.propertyItems || []).filter(x => x.itemValue && x.itemEnabled !== false).map(x => ({ id: x.itemValue, name: x.itemName }));
  return { cams: it(cams), mics: it(mics) };
});
// مشهد «الشاشة»: الشاشات والنوافذ المتاحة (من مصدر الشاشة نفسه — لازم يكون مفعّلاً)
h("screen:list", async () => {
  if (!engine || !engine.ready) throw new Error(t("المحرّك غير جاهز"));
  const mac = process.platform === "darwin", sc = S().devices.screen;
  if (!sc) return { on: false, displays: [], windows: [] };
  const it = r => (r.propertyItems || []).filter(x => x.itemValue !== "" && x.itemValue != null && x.itemEnabled !== false).map(x => ({ id: String(x.itemValue), name: x.itemName }));
  const q = (n, p) => engine.req("GetInputPropertiesListPropertyItems", { inputName: n, propertyName: p }).then(it).catch(() => []);
  // ويندوز: الشاشة والنافذة مصدران مختلفان (الثاني مخفيّ «الشاشة · بديل» للقائمة فقط)
  const k1 = (sc.kind || 0) === 1;
  const displays = await q(mac || !k1 ? "التقاط الشاشة" : "التقاط الشاشة · بديل", mac ? "display_uuid" : "monitor_id");
  const windows = await q(mac || k1 ? "التقاط الشاشة" : "التقاط الشاشة · بديل", "window");
  return { on: true, kind: sc.kind || 0, id: sc.id || "", displays, windows };
});
h("engine:restart", async () => { if (engine) engine.stop(); await new Promise(r => setTimeout(r, 2500)); return startEngine(); });
// المكتبة
const prog = id => p => send("lib:progress", Object.assign({ id }, p));
h("lib:list", () => lib.list());
h("lib:catalog", () => lib.shamelaCatalog());
h("lib:shamelaInfo", id => lib.shamelaInfo(id));
h("lib:shamelaText", id => lib.shamelaText(id, prog("sh-" + id)));
h("lib:shamelaPdf", id => lib.shamelaPdf(id, prog("shp-" + id)));
h("lib:archiveSearch", q => lib.archiveSearch(q));
h("lib:archiveFiles", id => lib.archiveFiles(id));
h("lib:archivePdf", (id, files, title, author) => lib.archivePdf(id, files, title, author, prog("ia-" + id)));
h("lib:importPdf", async () => {
  const r = await dialog.showOpenDialog(win, { title: t("اختر ملفّ الكتاب"), filters: [{ name: "PDF", extensions: ["pdf"] }], properties: ["openFile"] });
  if (r.canceled || !r.filePaths[0]) return null;
  return lib.importPdf(r.filePaths[0]);
});
h("lib:writePage", (id, n, buf) => lib.writePage(id, n, buf));
h("lib:finishPdf", (id, info) => { const m = lib.finishPdf(id, info); if (S().book && S().book.id === id) { store.patch({ book: { id, v: Date.now() }, bookState: Object.assign({}, S().bookState, { step: m.step }) }); server.push("state"); } return m; });
h("lib:remove", id => { lib.remove(id); if (S().book && S().book.id === id) { store.patch({ book: null }); server.push("state"); } return lib.list(); });
// الشعارات والباركود
h("media:addLogos", async () => {
  const r = await dialog.showOpenDialog(win, { title: t("اختر الشعارات"), filters: [{ name: t("صور"), extensions: ["png", "jpg", "jpeg", "webp", "svg"] }], properties: ["openFile", "multiSelections"] });
  if (r.canceled) return S().logos;
  const logos = S().logos.slice();
  for (const f of r.filePaths) {
    const name = Date.now().toString(36) + "-" + path.basename(f).replace(/[^\w.؀-ۿ-]/g, "_");
    fs.copyFileSync(f, path.join(MEDIA, name)); logos.push({ file: name, name: path.basename(f).replace(/\.\w+$/, ""), on: true });
  }
  store.patch({ logos }); server.push("state"); return logos;
});
h("media:setQr", async clear => {
  if (clear) { store.patch({ qr: null }); server.push("state"); return null; }
  const r = await dialog.showOpenDialog(win, { title: "صورة الباركود (QR)", filters: [{ name: "صور", extensions: ["png", "jpg", "jpeg"] }], properties: ["openFile"] });
  if (r.canceled) return S().qr;
  const name = "qr-" + Date.now().toString(36) + path.extname(r.filePaths[0]);
  fs.copyFileSync(r.filePaths[0], path.join(MEDIA, name)); store.patch({ qr: name }); server.push("state"); return name;
});
h("open:external", url => shell.openExternal(url));

// ---------- التشغيل ----------
// اللغة: النسخة العربيّة عربيّة دائماً. العالميّة: اختيار المستخدم المحفوظ، وإلا لغة الجهاز (ثمّ تظهر شاشة اختيار اللغة).
// (--lang= / MINBAR_LANG للاختبار أثناء التطوير فقط)
const MULTI = EDITION !== "ar";
function systemLang() { try { return I18N.match(app.getPreferredSystemLanguages()) || I18N.match(app.getLocale()) || "en"; } catch { return "en"; } }
function resolveLang() {
  const arg = (process.argv.find(a => a.startsWith("--lang=")) || "").slice(7) || process.env.MINBAR_LANG;
  if (!app.isPackaged && I18N.META[arg]) return arg;
  if (!MULTI) return "ar";
  return I18N.META[S().lang] ? S().lang : systemLang();
}
// نصوص الدرس الافتراضيّة بلغة ما (للعربيّ: الأصل). تُستبدل عند تغيير اللغة فقط لو المستخدم ما عدّلها.
const TEXT_KEYS = Object.keys(I18N.TEXTS.en || {});
const defaultTexts = l => l === "ar" ? DEFAULTS.texts : I18N.TEXTS[l];
function untouchedTexts() {
  const cur = S().texts || {};
  return I18N.LANGS.some(({ code }) => { const d = defaultTexts(code); return d && TEXT_KEYS.every(k => (cur[k] || "") === (d[k] || "")); });
}
function applyDefaultTexts(l) {
  const d = defaultTexts(l); if (!d) return;
  store.patch({ texts: Object.assign({}, S().texts, Object.fromEntries(TEXT_KEYS.map(k => [k, d[k]]))) });
}
const uiURL = l => server.base + "/ui/index.html" + (l !== "ar" ? "?lang=" + l : "");
// النسخة العالميّة فقط: اختيار اللغة (أوّل تشغيل أو من زرّ اللغة) — يعيد فتح الواجهة باللغة الجديدة
h("lang:set", l => {
  if (!MULTI || !I18N.META[l]) return I18N.lang;
  if (untouchedTexts()) applyDefaultTexts(l);
  store.patch({ lang: l }); I18N.set(l); server.push("state");
  if (win && !win.isDestroyed()) { win.setTitle(I18N.APPNAME[l] || t("بث الدروس العلمية")); win.loadURL(uiURL(l)); }
  return l;
});
app.whenReady().then(async () => {
  I18N.set(resolveLang());
  // أوّل تشغيل للنسخة العالميّة: نصوص الدرس الافتراضيّة بلغة الجهاز (العربيّ لا يتغيّر)
  if (FRESH && MULTI) applyDefaultTexts(I18N.lang);
  server = new Server({ roots: { ov: path.join(__dirname, "overlays"), assets: path.join(__dirname, "assets"), books: lib.dir, media: MEDIA,
    pdfjs: path.join(__dirname, "node_modules/pdfjs-dist"), ui: path.join(__dirname, "ui") }, getState: overlayState });
  await server.start(47800);
  // أيّ تعديل في ملفّات الطبقات يعيد تحميلها في المحرّك فوراً (للتحديثات والتطوير)
  let rl = null; try { fs.watch(path.join(__dirname, "overlays"), () => { clearTimeout(rl); rl = setTimeout(() => server.push("reload"), 400); }); } catch {}
  createWindow();
  powerSaveBlocker.start("prevent-app-suspension");
  if (process.platform === "darwin" && app.dock) app.dock.setIcon(path.join(__dirname, "build/icon.png"));
  if (!process.argv.includes("--no-engine")) startEngine();
});
app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => { store.flush(); stopRelay(); if (engine) engine.stop(); });
