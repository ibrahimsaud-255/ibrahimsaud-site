// إعدادات «منبر» — ملفّ JSON واحد في مجلّد بيانات البرنامج.
const fs = require("fs");
const path = require("path");

const DEFAULTS = {
  texts: {
    program: "الدورة العلميّة في شرح زاد المستقنع",
    book: "زاد المستقنع في اختصار المقنع",
    scope: "كتاب الطهارة",
    session: "المجلس الأوّل",
    "sheikh-title": "فضيلة الشيخ",
    sheikh: "اسم المتحدّث",
    reader: "",
    mosque: "",
    date: "",
    start: "20:00",
    "break-min": "10",
    next: "",
  },
  design: {
    theme: "zumurrud", custom: null,   // custom = { bg, accent }
    pattern: "khatam",
    camSide: "left",                    // الكاميرا يسار والكتاب يمين
    frame: "arch",                      // arch | round | oval | rect
    sponsors: true,
    grad: "black",                      // لون التدرّج تحت الاسم: black | theme
    transition: "soft",                 // soft | wipe | color | cut
    flip: "rtl",                        // اتجاه تقليب الكتاب
    motion: true,
    hideSpeaker: false,                 // «الكتاب فقط»: يخفي المتحدّث حتى لو الكاميرا شغّالة
  },
  devices: { camSheikh: null, camReader: null, micSheikh: null, micReader: null, screen: null },
  framing: { sheikh: { zoom: 1, fx: .5, fy: .42 }, reader: { zoom: 1, fx: .5, fy: .42 } },
  quality: "1080",     // 1080 | 4k
  // منصّات البثّ: تقدر تفعّل أكثر من منصّة وتبثّ لها كلها في نفس الوقت
  platforms: {
    youtube: { on: true, key: "" },
    facebook: { on: false, key: "" },
    telegram: { on: false, server: "", key: "" },
    custom: { on: false, server: "", key: "" },
  },
  stream: { key: "", server: "rtmps://a.rtmps.youtube.com:443/live2" },
  logos: [],          // [{ file, name, on }]
  qr: null,
  book: null,         // { id, v }
  bookState: { page: 1, focus: false, band: null, step: .042, zoom: 1 },
  library: [],        // [{ id, title, author, kind, pages, source, added }]
  lang: null,         // النسخة الروسيّة/الإنجليزيّة فقط: لغة النسخة | "ar" (اختيار المستخدم)
};

class Store {
  constructor(dir) {
    this.file = path.join(dir, "settings.json");
    let saved = {};
    this.fresh = !fs.existsSync(this.file);
    try { saved = JSON.parse(fs.readFileSync(this.file, "utf8")); } catch {}
    this.s = {};
    for (const k of Object.keys(DEFAULTS)) {
      const d = DEFAULTS[k], v = saved[k];
      this.s[k] = d && typeof d === "object" && !Array.isArray(d) && v && typeof v === "object" ? Object.assign({}, d, v) : (v !== undefined ? v : JSON.parse(JSON.stringify(d)));
    }
    this.t = null;
    // ترحيل: مفتاح يوتيوب القديم
    if (this.s.stream && this.s.stream.key && !this.s.platforms.youtube.key) this.s.platforms.youtube = { on: true, key: this.s.stream.key };
  }
  get() { return this.s; }
  patch(p) {
    for (const [k, v] of Object.entries(p)) {
      if (v && typeof v === "object" && !Array.isArray(v) && this.s[k] && typeof this.s[k] === "object" && !Array.isArray(this.s[k])) this.s[k] = Object.assign({}, this.s[k], v);
      else this.s[k] = v;
    }
    this.save();
    return this.s;
  }
  save() { clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 300); }
  flush() { clearTimeout(this.t); fs.writeFileSync(this.file, JSON.stringify(this.s, null, 1)); }
}
module.exports = { Store, DEFAULTS };
