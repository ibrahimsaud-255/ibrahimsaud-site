// ╔══════════════════════════════════════════════════════════════════════╗
// ║  shop — Supabase Edge Function للمتجر الرقميّ (ibrahimsaud.com/shop/)  ║
// ║                                                                        ║
// ║  دالّة واحدة، الإجراء في `action` (بدن JSON) أو `?action=` في الرابط:   ║
// ║   checkout   {sku,name,email,phone?,country?} → طلب ورابط دفع تلر       ║
// ║   webhook    (تلر تناديه بعد الدفع)    → يتحقّق لدى تلر ويعلّم «مدفوع»  ║
// ║   order      {o,t,device}              → حالة الطلب وقائمة الملفّات      ║
// ║   otp-send   {o,t,device}              → رمز ٦ أرقام لبريد المشتري       ║
// ║   otp-verify {o,t,device,code}         → يوثّق جهازاً جديداً (٥ كحدّ)    ║
// ║   download   {o,t,device,fileId}       → رابط موقّع مدّته ٦٠ ثانية       ║
// ║   transfer   {sku,name,email,phone?}   → طلب «بالتحويل» بانتظار الاعتماد  ║
// ║   transfer-notify {id}                 → بعد اعتماده من اللوحة: الرابط   ║
// ║   invoice    {o,k}                     → بيانات الفاتورة (k مفتاح الفاتورة)║
// ║   invoice-billto {o,k,bill}            → تعديل «فاتورة إلى» (جهة)        ║
// ║   (checkout/transfer تقبل bill: {name,vat,cr,address} فاتورة باسم جهة)   ║
// ║   (checkout/transfer/price تقبل coupon: كود سعر خاصّ — shop_coupons.sql) ║
// ║                                                                        ║
// ║  تُنشر بلا تحقّق JWT (تلر وزوّار الصفحة ينادونها بلا جلسة):              ║
// ║     supabase functions deploy shop --no-verify-jwt                     ║
// ║  الأسرار: لا مفتاح تلر هنا (الدفع عبر خادم حروف) · RESEND_API_KEY ·    ║
// ║           RESEND_FROM (اختياريّ) · SHOP_SITE_URL · PAY_PROXY_URL         ║
// ║           SHOP_INVOICE_SECRET (اختياريّ؛ الافتراض مفتاح الخدمة)          ║
// ║                                                                        ║
// ║  الأمان: السعر من shop_products لا من المتصفّح؛ الدفع يُفحص لدى تلر     ║
// ║  نفسها (order_ref) ويُطابَق المبلغ؛ رابط صفحة الشكر يحمل رمزاً تُخزَّن   ║
// ║  بصمته فقط (sha256)؛ التنزيل لجهاز موثّق فقط (أوّل جهاز يفتح الطلب      ║
// ║  المدفوع، ثمّ برمز على البريد حتى ٥ أجهزة)، بعدد محدود لكلّ ملفّ،       ║
// ║  وبرابط موقّع يموت بعد ٦٠ ثانية — فنسخ الرابط ونشره لا يفتح شيئاً.     ║
// ╚══════════════════════════════════════════════════════════════════════╝

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const JSON_CORS = { ...CORS, "Content-Type": "application/json" };
const j = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: JSON_CORS });

// ── البيئة ────────────────────────────────────────────────────────────────
const SUPA_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
// تلر لا يقبل الطلبات إلا من IP مسجّل (خادم حروف 187.124.119.132)، ودوالّ Supabase
// بلا IP ثابت — فالإنشاء والفحص يمرّان عبر خادم حروف (routes/pay-proxy.ts هناك).
// مفتاح تلر لا يُحفظ هنا أصلاً.
const PAY_PROXY = (Deno.env.get("PAY_PROXY_URL") || "https://huroofduroos.com/api/pay/digital").replace(/\/$/, "");
const RESEND_KEY = Deno.env.get("RESEND_API_KEY") || "";
// onboarding@resend.dev لا يرسل إلا لإيميل صاحب الحساب — كل إيميلات العملاء كانت تُرفض (403). الدومين موثّق في Resend.
const FROM = Deno.env.get("RESEND_FROM") || "إبراهيم سعود <noreply@ibrahimsaud.com>";
const SITE = (Deno.env.get("SHOP_SITE_URL") || "https://ibrahimsaud.com").replace(/\/$/, "");
const SELF = `${SUPA_URL}/functions/v1/shop`;

const MAX_DEVICES = 5;
const OTP_TTL_MIN = 10;
const OTP_MAX_ATTEMPTS = 5;
const SIGNED_URL_SECONDS = 60;
const MAX_CHECKS = 60; // سقف فحوص تلر لكلّ طلب (polling صفحة الشكر)

// ── أدوات ─────────────────────────────────────────────────────────────────
const svcHeaders = { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" };

async function rest(method: string, path: string, body?: unknown, prefer?: string) {
  const r = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
    method,
    headers: prefer ? { ...svcHeaders, Prefer: prefer } : svcHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status}: ${txt.slice(0, 200)}`);
  return txt ? JSON.parse(txt) : null;
}

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

function randomToken(bytes = 24): string {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function otpCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, "0");
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

function maskEmail(e: string): string {
  const [u, d] = e.split("@");
  if (!d) return e;
  return `${u.slice(0, 2)}${"•".repeat(Math.max(1, Math.min(6, u.length - 2)))}@${d}`;
}

const isUuid = (s: unknown) => typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s);
const isDevice = (s: unknown) => typeof s === "string" && s.length >= 16 && s.length <= 128;

async function sendEmail(to: string, subject: string, html: string) {
  if (!RESEND_KEY) throw new Error("RESEND_API_KEY غير مضبوط");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + RESEND_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to, subject, html }),
  });
  if (!r.ok) throw new Error("resend " + r.status + ": " + (await r.text()).slice(0, 200));
}

// نسختا روسيا والإنجليزيّة (sku ينتهي بـ -ru / -en): الإيميلات وصفحة الطلب بلغتها.
type Lang = "ar" | "ru" | "en";
const langOf = (sku?: string | null): Lang => {
  const m = sku ? /-(ru|en)(@|$)/.exec(sku) : null;
  return m ? (m[1] as Lang) : "ar";
};
const MAIL_UI = {
  ru: { head: "Магазин", foot: "Эта ссылка личная — не делитесь ею. Скачивание работает только на ваших подтверждённых устройствах.<br>Вопросы: ответьте на это письмо или напишите мне через ibrahimsaud.com" },
  en: { head: "Store", foot: "This link is yours — don't share it. Downloads work only on your verified devices.<br>Questions: reply to this email or message me from ibrahimsaud.com" },
  ar: { head: "المتجر", foot: "هذا الرابط خاصّ بك — لا تشاركه. التنزيل يعمل على أجهزتك الموثّقة فقط.<br>أيّ استفسار: ردّ على هذا الإيميل أو راسلني من ibrahimsaud.com" },
};

// ── قالب الإيميل بهويّة إبراهيم سعود (ضوء الاستوديو) ─────────────────────────
// نسخة واحدة متطابقة في shop وshop-account وshop-remind (كلّ دالّة تُنشر وحدها).
// ضوء النافذة الأزرق مربّعات
// بدرجات أزرق مخفّفة جاهزة — عملاء البريد لا يدعمون blur ولا opacity ولا transform.
// الشعار «ملصق»: حروف بيضاء بحدّ أسود — يبين على الخلفيّة الفاتحة والداكنة (وضع الجوال الليليّ) بصورة وحدة،
// لأنّ Gmail وغيره يقلبون خلفيّة الإيميل للداكن ولا يدعمون تبديل الصور. تخدمه دالّة shop (?asset=logo)، ونسخته في public/v2/ibrahim-saud-logo-sticker.png
const BRAND_LOGO = "https://rrerwhhxrjyzmnnjsfev.supabase.co/functions/v1/shop?asset=logo";
const BRAND_FONT = "'Thmanyah Sans',-apple-system,BlinkMacSystemFont,'SF Arabic','Segoe UI',Tahoma,Arial,sans-serif";
function windowLight(rtl: boolean) {
  // ستّ مربّعات (٣×٢) بمنظور: الأكبر والأقوى في الزاوية الخارجيّة ثمّ تصغر وتخفت للداخل،
  // مثل ضوء النافذة على ستارة الاستوديو (WindowLight في الموقع).
  const cols = [{ w: 16, h: 19, c: ["#8FAEFF", "#B4C8FF"] }, { w: 13, h: 15, c: ["#B4C8FF", "#D3DFFF"] }, { w: 10, h: 11, c: ["#D3DFFF", "#E8EEFF"] }];
  const order = rtl ? cols : [...cols].reverse();
  const row = (i: number) => `<tr>${order.map((k) => `<td style="padding:0;vertical-align:${i ? "top" : "bottom"};font-size:0;line-height:0"><div style="width:${k.w}px;height:${k.h}px;background:${k.c[i]};border-radius:3px;font-size:0;line-height:0">&nbsp;</div></td>`).join("")}</tr>`;
  return `<table role="presentation" dir="ltr" cellpadding="0" cellspacing="3" border="0" style="border-collapse:separate;display:inline-table">${row(0)}${row(1)}</table>`;
}
function brandMail(o: { rtl: boolean; label: string; title: string; body: string; cta?: { href: string; label: string }; foot: string }) {
  const side = o.rtl ? "right" : "left", other = o.rtl ? "left" : "right";
  const btn = o.cta
    ? `<div style="margin:28px 0 8px"><a href="${esc(o.cta.href)}" style="background:#2F66FF;color:#fff;text-decoration:none;font-weight:bold;padding:13px 28px;border-radius:999px;display:inline-block">${esc(o.cta.label)}</a></div>`
    : "";
  return `<div dir="${o.rtl ? "rtl" : "ltr"}" style="font-family:${BRAND_FONT};background:#F5F5F7;padding:32px 16px">
  <div style="max-width:560px;margin:auto;background:#fff;border-radius:22px;padding:28px 28px 30px;color:#1D1D1F;text-align:${side}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 26px"><tr>
      <td align="${side}" style="text-align:${side};vertical-align:middle"><a href="https://ibrahimsaud.com" style="text-decoration:none;display:inline-block"><img src="${BRAND_LOGO}" width="84" height="55" alt="${o.rtl ? "إبراهيم سعود" : "Ibrahim Saud"}" style="display:block;border:0;outline:none;width:84px;height:55px;font-size:14px;font-weight:bold;color:#1D1D1F;color-scheme:light only"></a></td>
      <td align="${other}" style="text-align:${other};vertical-align:middle">${windowLight(o.rtl)}</td>
    </tr></table>
    <div style="font-size:13px;color:#2F66FF;font-weight:bold;margin:0 0 6px">${o.label}</div>
    <h1 style="font-size:24px;line-height:1.4;margin:0 0 14px;color:#1D1D1F">${esc(o.title)}</h1>
    <div style="font-size:16px;line-height:1.9;color:#3A3A3C">${o.body}</div>
    ${btn}
    <p style="font-size:12px;color:#86868B;line-height:1.8;margin:26px 0 0;border-top:1px solid #E5E5EA;padding-top:16px">${o.foot}</p>
  </div></div>`;
}
// ── /قالب الإيميل ─────────────────────────────────────────────────────────────
function mail(title: string, body: string, cta?: { href: string; label: string }, lang: Lang = "ar") {
  const ui = MAIL_UI[lang];
  return brandMail({ rtl: lang === "ar", label: ui.head, title, body, cta, foot: ui.foot });
}

// ── أنواع ─────────────────────────────────────────────────────────────────
// url: ملفّ مستضاف خارج Supabase (مثل سيرفر حروف) — للملفّات الكبيرة فوق حدّ الخطّة المجّانيّة (٥٠ ميغا).
// المسار فيه مجلّد عشوائيّ طويل لا يُخمَّن، ولا يُرسل إلا للمشتري بعد التحقّق، ويتغيّر مع كل إصدار.
type FileRow = { id: string; name: string; path?: string; url?: string; size_bytes?: number };
type Product = { sku: string; slug: string; title: string; price_sar: number; active: boolean; files: FileRow[]; max_downloads: number; regional?: Record<string, string> };
type Order = {
  id: string; sku: string; title: string; amount: number; buyer_name: string; buyer_email: string; buyer_phone: string | null;
  status: "pending" | "paid" | "failed" | "cancelled"; telr_cart: string; telr_order_ref: string | null; telr_tran_ref: string | null;
  access_token_hash: string; email_token_hash: string | null; trusted_devices: string[]; otp_hash: string | null; otp_expires: string | null; otp_attempts: number;
  otp_sent_at: string | null; email_sent_at: string | null; check_count: number; created_at: string; updated_at?: string; paid_at: string | null;
  buyer_country?: string | null; ip_country?: string | null; card_country?: string | null; hold?: string | null; pay_method?: "telr" | "transfer"; lang?: string | null; coupon?: string | null;
  paid_amount?: number | null; invoice_no?: number | null; invoice_at?: string | null; bill_to?: BillTo | null; bill_to_edits?: number;
};

async function getProduct(sku: string, activeOnly = true): Promise<Product | null> {
  const rows = await rest("GET", `shop_products?sku=eq.${encodeURIComponent(sku)}${activeOnly ? "&active=eq.true" : ""}&select=*`) as Product[];
  return rows?.[0] ?? null;
}

async function getOrder(id: string): Promise<Order | null> {
  const rows = await rest("GET", `shop_orders?id=eq.${id}&select=*`) as Order[];
  return rows?.[0] ?? null;
}

async function patchOrder(id: string, patch: Record<string, unknown>, extraFilter = "") {
  return await rest("PATCH", `shop_orders?id=eq.${id}${extraFilter}`, { ...patch, updated_at: new Date().toISOString() }, "return=representation") as Order[];
}

/** يتحقّق من رمز الرابط؛ يرجع الطلب أو null. */
async function authOrder(o: unknown, t: unknown): Promise<Order | null> {
  if (!isUuid(o) || typeof t !== "string" || t.length < 20 || t.length > 100) return null;
  const order = await getOrder(o as string);
  if (!order) return null;
  const h = await sha256(t);
  const ok = safeEqual(h, order.access_token_hash) || (!!order.email_token_hash && safeEqual(h, order.email_token_hash));
  return ok ? order : null;
}

// ── السعر حسب بلد الزائر (غير معلَن) ─────────────────────────────────────
// المنتج الأساسيّ يحمل regional: { "EG": "sku@t3", … } وكل فئة صفّ بسعرها. البلد من الاتّصال؛
// وبعد الدفع نطابق بلد البطاقة: سعر خاصّ ببطاقة من بلد بسعر كامل ← «مراجعة» (يوقف التنزيل).
const GEO = new Map<string, string>();
async function visitorCountry(req: Request): Promise<string> {
  const h = (req.headers.get("cf-ipcountry") || "").toUpperCase();
  if (/^[A-Z]{2}$/.test(h) && h !== "XX" && h !== "T1") return h;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  if (!ip) return "";
  if (GEO.has(ip)) return GEO.get(ip)!;
  try {
    const r = await fetch(`https://api.country.is/${encodeURIComponent(ip)}`, { signal: AbortSignal.timeout(2500) });
    const d = await r.json().catch(() => ({})) as { country?: string };
    const c = String(d?.country || "").toUpperCase();
    if (/^[A-Z]{2}$/.test(c)) { if (GEO.size > 5000) GEO.clear(); GEO.set(ip, c); return c; }
  } catch { /* بلا بلد = السعر الأساسيّ */ }
  return "";
}
const baseSku = (s: string) => s.split("@")[0];
// البلد بالترتيب: ما اختاره المشتري يدويّاً ← المنطقة الزمنيّة لجهازه ← بلد الاتّصال (IP).
// كثيرون يتصفّحون بـVPN (أفغانستان مثلاً تظهر قطر) — الـVPN يغيّر الـIP لا ساعة الجهاز.
// ولا شيء من هذا يفتح شيئاً وحده: بلد البطاقة بعد الدفع يُطابَق (سعره أعلى ← «مراجعة»)، والتحويل يُعتمد يدويّاً.
const claimedCountry = (v: unknown) => {
  const c = String(v ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : "";
};
const TZ: Record<string, string> = {
  "Asia/Riyadh": "SA", "Asia/Dubai": "AE", "Asia/Kuwait": "KW", "Asia/Qatar": "QA", "Asia/Bahrain": "BH", "Asia/Muscat": "OM",
  "Asia/Amman": "JO", "Asia/Baghdad": "IQ", "Asia/Gaza": "PS", "Asia/Hebron": "PS", "Asia/Beirut": "LB", "Asia/Damascus": "SY", "Asia/Aden": "YE",
  "Africa/Cairo": "EG", "Africa/Khartoum": "SD", "Africa/Tripoli": "LY", "Africa/Tunis": "TN", "Africa/Algiers": "DZ", "Africa/Casablanca": "MA",
  "Africa/El_Aaiun": "MA", "Africa/Nouakchott": "MR", "Africa/Mogadishu": "SO", "Africa/Djibouti": "DJ", "Indian/Comoro": "KM",
  "Africa/Ndjamena": "TD", "Africa/Juba": "SS", "Africa/Asmara": "ER", "Africa/Niamey": "NE", "Africa/Bamako": "ML", "Africa/Dakar": "SN",
  "Africa/Banjul": "GM", "Africa/Conakry": "GN", "Africa/Ouagadougou": "BF", "Africa/Addis_Ababa": "ET", "Africa/Nairobi": "KE",
  "Africa/Dar_es_Salaam": "TZ", "Africa/Lagos": "NG", "Asia/Kabul": "AF", "Asia/Karachi": "PK", "Asia/Dhaka": "BD", "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN", "Asia/Jakarta": "ID", "Asia/Makassar": "ID", "Asia/Jayapura": "ID", "Asia/Pontianak": "ID", "Asia/Kuala_Lumpur": "MY",
  "Asia/Kuching": "MY", "Indian/Maldives": "MV", "Europe/Istanbul": "TR", "Asia/Istanbul": "TR", "Asia/Almaty": "KZ", "Asia/Qostanay": "KZ",
  "Asia/Tashkent": "UZ", "Asia/Samarkand": "UZ", "Asia/Bishkek": "KG", "Asia/Dushanbe": "TJ", "Asia/Ashgabat": "TM", "Asia/Baku": "AZ",
  "Europe/Sarajevo": "BA", "Europe/Tirane": "AL", "Asia/Brunei": "BN", "Asia/Singapore": "SG",
  // الدول الغربيّة وروسيا (فئة ٣٩٩ بلا خصم) — ساعة الجهاز تكشفها حتى مع VPN
  "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US", "America/Phoenix": "US",
  "America/Anchorage": "US", "Pacific/Honolulu": "US", "America/Detroit": "US", "America/Indiana/Indianapolis": "US",
  "America/Toronto": "CA", "America/Vancouver": "CA", "America/Edmonton": "CA", "America/Winnipeg": "CA", "America/Halifax": "CA",
  "Europe/London": "GB", "Europe/Dublin": "IE", "Australia/Sydney": "AU", "Australia/Melbourne": "AU", "Australia/Brisbane": "AU",
  "Australia/Perth": "AU", "Australia/Adelaide": "AU", "Pacific/Auckland": "NZ", "Europe/Zurich": "CH", "Europe/Oslo": "NO",
  "Atlantic/Reykjavik": "IS", "Europe/Paris": "FR", "Europe/Berlin": "DE", "Europe/Madrid": "ES", "Europe/Rome": "IT",
  "Europe/Amsterdam": "NL", "Europe/Brussels": "BE", "Europe/Vienna": "AT", "Europe/Stockholm": "SE", "Europe/Copenhagen": "DK",
  "Europe/Helsinki": "FI", "Europe/Warsaw": "PL", "Europe/Lisbon": "PT", "Europe/Prague": "CZ", "Europe/Athens": "GR",
  "Europe/Budapest": "HU", "Europe/Bucharest": "RO", "Europe/Sofia": "BG", "Europe/Luxembourg": "LU", "Europe/Moscow": "RU",
};
const tzCountry = (v: unknown) => TZ[String(v ?? "").trim()] || "";
async function priceFor(req: Request, sku: string, claimed?: unknown, tz?: unknown): Promise<{ base: Product; p: Product; country: string; ip: string } | null> {
  const base = await getProduct(baseSku(sku));
  if (!base) return null;
  const ip = await visitorCountry(req);
  const country = claimedCountry(claimed) || tzCountry(tz) || ip;
  const tier = base.regional?.[country];
  const p = (tier && await getProduct(tier)) || base;
  return { base, p, country, ip };
}
// ── كود السعر الخاصّ (shop_coupons) ────────────────────────────────────
// الكود يحدّد صفّ السعر <المنتج>@x<هللات>؛ صالح إذا: مفعّل، لنفس المنتج، لم ينتهِ، لم يُستنفد،
// ولبريد العميل إن كان مربوطاً به (يُفحص عند الدفع). يُستهلك بعد الدفع فعلاً لا عند فتح الدفع.
type Coupon = { code: string; sku: string; price_sku: string; email: string | null; max_uses: number; used: number; expires_at: string | null; active: boolean };
const couponCode = (v: unknown) => {
  const c = String(v ?? "").trim().toUpperCase();
  return /^[A-Z0-9]{6,24}$/.test(c) ? c : "";
};
async function couponFor(v: unknown, base: Product): Promise<{ c: Coupon; p: Product } | { error: string } | null> {
  const code = couponCode(v);
  if (!code) return null;
  const rows = await rest("GET", `shop_coupons?code=eq.${code}&select=*`) as Coupon[];
  const c = rows?.[0];
  if (!c || !c.active || c.sku !== base.sku) return { error: "الكود غير صالح لهذا المنتج" };
  if (c.expires_at && Date.parse(c.expires_at) < Date.now()) return { error: "انتهت صلاحيّة هذا الكود — راسلنا ونرتّبها لك" };
  if (c.used >= c.max_uses) return { error: "هذا الكود استُخدم من قبل" };
  const p = await getProduct(c.price_sku);
  return p ? { c, p } : { error: "الكود غير صالح لهذا المنتج" };
}

/** سعر بلدٍ ما لهذا المنتج (الأساسيّ إن لم يكن له سعر خاصّ). */
async function countryPrice(base: Product, country: string): Promise<number> {
  const tier = base.regional?.[country];
  const p = tier ? await getProduct(tier, false) : null;
  return Number((p ?? base).price_sar);
}

// ── تلر (عبر خادم حروف) ─────────────────────────────────────────────────
async function proxy(path: string, body: unknown) {
  const r = await fetch(`${PAY_PROXY}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`proxy ${path} ${r.status}: ${JSON.stringify(d).slice(0, 200)}`);
  return d;
}

type Check = { status: "paid" | "pending" | "failed" | "cancelled"; amount: string | null; tranRef: string | null; cardCountry: string | null };

/** فحص الطلب لدى تلر بمرجعها (order_ref) — مرجع السلّة وحده لا تعرفه واجهة الفحص. */
async function telrCheck(order: Order): Promise<Check> {
  const d = await proxy("check", { cart: order.telr_cart, orderRef: order.telr_order_ref ?? undefined });
  const st = String(d?.status || "pending");
  const status: Check["status"] = st === "paid" || st === "failed" || st === "cancelled" ? st : "pending";
  return { status, amount: d?.amount ?? null, tranRef: d?.tranRef ?? null, cardCountry: d?.cardCountry ?? null };
}

// لغة صفحة الشراء (النسخة العالميّة تُباع بعدّة لغات بنفس الـsku) ← رابط صفحة الطلب يفتح بها.
const PAGE_LANGS = new Set(["ar", "en", "ru", "fr", "de", "tr", "id", "ur", "fa", "ps", "ckb"]);
function thanksUrl(order: { id: string; sku?: string; lang?: string | null }, token: string) {
  const l = order.lang && PAGE_LANGS.has(order.lang) ? order.lang : langOf(order.sku);
  return `${SITE}/shop/thanks/?o=${order.id}&t=${encodeURIComponent(token)}${l !== "ar" ? `&l=${l}` : ""}`;
}

/**
 * يفحص طلباً معلّقاً لدى تلر ويعلّمه مدفوعاً — idempotent: التحويل pending→paid
 * مشروط بالحالة في الاستعلام نفسه، فإيميل «طلبك جاهز» يُرسل مرّة واحدة مهما
 * تكرّر الـwebhook والـpolling.
 */
async function verifyAndMark(order: Order, force = false): Promise<Order> {
  // السقف يحمي من استطلاع صفحة الشكر بلا نهاية — لكنّ إشعار تلر يُفحص دائماً،
  // وإلا ضاع دفعٌ حقيقيّ وصل بعد أن استُنفد السقف.
  if (order.status === "paid" || (!force && order.check_count >= MAX_CHECKS)) return order;
  let c: Check;
  try {
    c = await telrCheck(order);
  } catch (e) {
    console.error("shop: telr check failed", order.id, String(e));
    return order;
  }
  await patchOrder(order.id, { check_count: order.check_count + 1 });

  if (c.status === "paid") {
    if (c.amount !== null && Number(c.amount) !== Number(order.amount)) {
      console.error("shop: amount mismatch — لا تفعيل", order.id, c.amount, order.amount);
      return order;
    }
    const now = new Date().toISOString();
    // دُفع ببطاقة من بلد سعره أعلى ممّا دُفع (فئة رخيصة، أو السعر الأساسيّ ببطاقة من بلد الـ٣٩٩) ← مراجعة قبل التنزيل
    // طلب بكود سعر خاصّ: السعر مقصود ومربوط بالعميل، فلا مطابقة لبلد البطاقة.
    let hold: string | null = null;
    if (c.cardCountry && !order.coupon) {
      const base = await getProduct(baseSku(order.sku), false);
      if (base && (await countryPrice(base, c.cardCountry.toUpperCase())) > Number(order.amount)) hold = "card_country";
    }
    const moved = await patchOrder(order.id, {
      status: "paid", paid_at: now, telr_tran_ref: c.tranRef, paid_amount: c.amount ?? order.amount,
      card_country: c.cardCountry, hold,
    }, "&status=neq.paid");
    if (moved?.length && order.coupon) {
      try { await rest("POST", "rpc/shop_coupon_use", { p_code: order.coupon }); }
      catch (e) { console.error("shop: coupon use failed", order.coupon, String(e)); }
    }
    if (moved?.length) await notifyPaid(moved[0]);
    return (await getOrder(order.id)) ?? order;
  }
  if ((c.status === "failed" || c.status === "cancelled") && order.status === "pending") {
    const rows = await patchOrder(order.id, { status: c.status }, "&status=eq.pending");
    return rows?.[0] ?? order;
  }
  return order;
}

/**
 * إيميل «طلبك جاهز» + الفاتورة. الرمز الخام لرابط صفحة الشكر لا نملكه (نخزّن بصمته فقط)،
 * فنُصدر للإيميل رمزاً ثانياً مستقلّاً ونخزّن بصمته في email_token_hash —
 * الرابطان صالحان معاً، ولا رمز خام في القاعدة.
 * الطلب المدفوع بمبلغ يأخذ رقم فاتورة تسلسليّاً (shop_invoice_assign) والإيميل يحمل الفاتورة كاملة
 * ورابط صفحتها (عرض/طباعة PDF). لو تعذّر الترقيم (الهجرة لم تُطبَّق) يُرسل الإيميل بلا فاتورة.
 */
async function notifyPaid(order: Order) {
  if (order.email_sent_at) return;
  try {
    const token = randomToken();
    await patchOrder(order.id, { email_token_hash: await sha256(token) });
    const link = thanksUrl(order, token);
    const lang = langOf(order.sku);
    const inv = await invoiceFor(order).catch((e) => { console.error("shop: invoice failed", order.id, String(e)); return null; });
    const L = lang === "ar" ? "ar" : "en";
    const invBlock = inv ? invoiceMailBlock(inv, L) + `<div style="margin:14px 0 0;font-size:15px"><a href="${esc(inv.url)}" style="color:#2F66FF;font-weight:bold">${INV_L[L].openPdf}</a></div>` : "";
    const subjInv = inv ? ` · ${INV_L[L].title} ${inv.noText}` : "";
    await sendEmail(
      order.buyer_email,
      (lang === "ru" ? `Ваш заказ готов — ${order.title}` : lang === "en" ? `Your order is ready — ${order.title}` : `طلبك جاهز — ${order.title}`) + subjInv,
      lang === "ru" ? mail(
        `Здравствуйте, ${order.buyer_name}! Ваш заказ готов`,
        `Оплата получена (${Number(order.amount)} SAR) — <b>${esc(order.title)}</b>.<br>
         Файлы ждут вас на странице заказа. Сохраните это письмо — это ваш ключ для скачивания в будущем.` +
         mailBtn(link, "Открыть файлы") + invBlock,
        undefined, "ru",
      ) : lang === "en" ? mail(
        `Hi ${order.buyer_name}, your order is ready`,
        `We received your payment (${Number(order.amount)} SAR) for <b>${esc(order.title)}</b>.<br>
         Your files are waiting on your order page. Keep this email — it's your key to download them later.` +
         mailBtn(link, "Open your files") + invBlock,
        undefined, "en",
      ) : mail(
        `أهلاً ${order.buyer_name}، شكراً لك — طلبك جاهز`,
        `وصلنا دفعك (${Number(order.amount).toLocaleString("ar-SA")} ريال) لـ<b>${esc(order.title)}</b>.<br>
         ملفّاتك تنتظرك في صفحة الطلب. احفظ هذا الإيميل — هو مفتاحك لتنزيلها لاحقاً.` +
         mailBtn(link, "افتح ملفّاتك") + invBlock,
      ),
    );
    await patchOrder(order.id, { email_sent_at: new Date().toISOString() });
  } catch (e) {
    console.error("shop: paid email failed", order.id, String(e));
  }
}
// زرّ بنفس أسلوب زرّ brandMail — داخل البدن حتى تأتي الفاتورة بعده.
const mailBtn = (href: string, label: string) =>
  `<div style="margin:24px 0 6px"><a href="${esc(href)}" style="background:#2F66FF;color:#fff;text-decoration:none;font-weight:bold;padding:13px 28px;border-radius:999px;display:inline-block">${esc(label)}</a></div>`;

// ── الفاتورة ────────────────────────────────────────────────────────────────
// لماذا صفحة HTML لا PDF من الدالّة: pdf-lib وأمثالها لا تشكّل الحروف العربيّة ولا تعرف
// الاتّجاه (bidi)، فتخرج الكلمات مقطّعة ومعكوسة. المتصفّح يشكّلها صحيحاً، فالفاتورة:
//   ١) كاملة داخل الإيميل نفسه (جداول بأنماط مضمّنة)، و
//   ٢) صفحة /shop/invoice/?o=&k= تقرأ بياناتها من الإجراء «invoice» وتُطبع/تُحفظ PDF (‎&print=1 يفتح الطباعة).
// k = HMAC(سرّ الخادم، معرّف الطلب): ثابت لا يُخزَّن، ويفتح الفاتورة فقط (لا الملفّات) —
// فإرسالها لمحاسب الجهة لا يعطيه التنزيل.
const INVOICE_SECRET = Deno.env.get("SHOP_INVOICE_SECRET") || SERVICE;
const MAX_BILL_EDITS = 5;
type BillTo = { name: string; vat?: string; cr?: string; address?: string };
type Seller = { name: string; cr: string; vat_number: string; city: string; country: string; phone: string; website: string; email?: string };
type Invoice = {
  no: number; noText: string; issuedAt: string; orderRef: string; lang: "ar" | "en"; url: string;
  seller: Seller; billTo: BillTo | null; buyer: { name: string; email: string; phone: string | null };
  items: { title: string; qty: number; unit: number; total: number }[];
  subtotal: number; vat: number; total: number; paid: number; method: "card" | "transfer"; methodRef: string; editsLeft: number;
};

async function invoiceKey(id: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(INVOICE_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("shop-invoice:" + id)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 32);
}
async function invoiceUrl(order: Order, print = false) {
  const l = langOf(order.sku) === "ar" ? "" : "&l=en";
  return `${SITE}/shop/invoice/?o=${order.id}&k=${await invoiceKey(order.id)}${l}${print ? "&print=1" : ""}`;
}

/** «فاتورة إلى» من المتصفّح: null = بلا جهة؛ أو {error}. */
function cleanBill(v: unknown): BillTo | { error: string } | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const t = (x: unknown, n: number) => String(x ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const name = t(o.name, 120);
  if (!name) return null;
  if (name.length < 2) return { error: "اكتب اسم الجهة كاملاً" };
  const vat = t(o.vat, 20).replace(/[^\d]/g, "");
  if (vat && !/^\d{10,15}$/.test(vat)) return { error: "الرقم الضريبيّ غير صحيح (١٥ رقماً)" };
  const cr = t(o.cr, 30);
  const address = t(o.address, 200);
  return { name, ...(vat ? { vat } : {}), ...(cr ? { cr } : {}), ...(address ? { address } : {}) };
}

// بيانات البائع: shop_settings.invoice_seller ← إعدادات النظام الداخليّ (app_state.settings) ← الثوابت.
const SELLER_DEFAULT: Seller = { name: "مؤسسة حروف ودروس", cr: "7054189027", vat_number: "", city: "الرياض", country: "المملكة العربية السعودية", phone: "966504895213", website: "ibrahimsaud.com" };
let sellerCache: { at: number; v: Seller } | null = null;
async function sellerInfo(): Promise<Seller> {
  if (sellerCache && Date.now() - sellerCache.at < 600_000) return sellerCache.v;
  const out: Seller = { ...SELLER_DEFAULT };
  const fill = (src: Partial<Record<keyof Seller, unknown>>) => {
    for (const k of Object.keys(out) as (keyof Seller)[]) {
      const v = String(src[k] ?? "").trim();
      if (v) out[k] = v;
    }
  };
  try {
    const rows = await rest("GET", "app_state?select=settings:data->settings&limit=1") as { settings?: Record<string, any> }[];
    const st = rows?.[0]?.settings;
    if (st) {
      const v = st.vat || {};
      fill({ name: st.brand, cr: v.cr, city: v.city, phone: st.phone, vat_number: v.enabled && v.number ? v.number : "" });
    }
  } catch (e) { console.error("shop: app_state settings", String(e)); }
  try {
    const rows = await rest("GET", "shop_settings?key=eq.invoice_seller&select=value") as { value?: Record<string, unknown> }[];
    if (rows?.[0]?.value) fill(rows[0].value as Record<string, unknown>);
  } catch (e) { console.error("shop: invoice_seller", String(e)); }
  sellerCache = { at: Date.now(), v: out };
  return out;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
/** فاتورة طلب مدفوع بمبلغ (تعطيه رقمه إن لم يكن له) — null للطلب غير المدفوع أو المجّانيّ. */
async function invoiceFor(order: Order): Promise<Invoice | null> {
  if (order.status !== "paid" || !(Number(order.amount) > 0)) return null;
  let no = order.invoice_no ?? null, at = order.invoice_at ?? null;
  if (!no) {
    no = Number(await rest("POST", "rpc/shop_invoice_assign", { p_order: order.id }));
    if (!no) return null;
    at = (await getOrder(order.id))?.invoice_at ?? order.paid_at;
  }
  const seller = await sellerInfo();
  const total = r2(Number(order.amount));
  const vat = seller.vat_number ? r2(total - total / 1.15) : 0;
  const transfer = order.pay_method === "transfer";
  return {
    no, noText: "INV-" + String(no).padStart(6, "0"), issuedAt: at || order.paid_at || order.created_at, orderRef: orderRef(order.id),
    lang: langOf(order.sku) === "ar" ? "ar" : "en", url: await invoiceUrl(order),
    seller, billTo: order.bill_to ?? null,
    buyer: { name: order.buyer_name, email: order.buyer_email, phone: order.buyer_phone },
    items: [{ title: order.title, qty: 1, unit: total, total }],
    subtotal: r2(total - vat), vat, total, paid: r2(Number(order.paid_amount ?? order.amount)),
    method: transfer ? "transfer" : "card",
    methodRef: transfer ? orderRef(order.id) : (order.telr_tran_ref || order.telr_order_ref || order.telr_cart),
    editsLeft: Math.max(0, MAX_BILL_EDITS - (order.bill_to_edits ?? 0)),
  };
}

const INV_L = {
  ar: {
    title: "فاتورة", taxTitle: "فاتورة ضريبيّة مبسّطة", no: "رقم الفاتورة", date: "تاريخ الإصدار", order: "رقم الطلب",
    seller: "البائع", billTo: "فاتورة إلى", contact: "جهة الاتّصال", cr: "السجلّ التجاريّ", vat: "الرقم الضريبيّ", crOrg: "السجلّ/الترخيص",
    item: "البيان", qty: "الكمّيّة", unit: "سعر الوحدة", total: "المبلغ", subtotal: "المجموع قبل الضريبة", vatLine: "ضريبة القيمة المضافة ١٥٪",
    grand: "الإجمالي", status: "الحالة", paid: "مدفوعة", paidAmt: "المبلغ المدفوع", method: "طريقة الدفع", ref: "مرجع العمليّة",
    card: "بطاقة (Telr)", transfer: "تحويل بنكيّ", cur: "ر.س", openPdf: "عرض الفاتورة / تنزيل PDF", country: "المملكة العربية السعودية",
  },
  en: {
    title: "Invoice", taxTitle: "Simplified Tax Invoice", no: "Invoice no.", date: "Issue date", order: "Order no.",
    seller: "Seller", billTo: "Bill to", contact: "Contact", cr: "Commercial Reg.", vat: "VAT no.", crOrg: "Reg./License",
    item: "Description", qty: "Qty", unit: "Unit price", total: "Amount", subtotal: "Subtotal (excl. VAT)", vatLine: "VAT 15%",
    grand: "Total", status: "Status", paid: "PAID", paidAmt: "Amount paid", method: "Payment method", ref: "Transaction ref.",
    card: "Card (Telr)", transfer: "Bank transfer", cur: "SAR", openPdf: "View invoice / Download PDF", country: "Saudi Arabia",
  },
};
const invDate = (iso: string) => {
  const d = new Date(Date.parse(iso) + 3 * 3600_000).toISOString(); // توقيت الرياض
  return `${d.slice(0, 10)} ${d.slice(11, 16)}`;
};
const invMoney = (n: number, L: "ar" | "en") => `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${INV_L[L].cur}`;

/** الفاتورة داخل الإيميل — جداول وأنماط مضمّنة فقط (عملاء البريد). */
function invoiceMailBlock(inv: Invoice, L: "ar" | "en") {
  const T = INV_L[L], rtl = L === "ar", side = rtl ? "right" : "left", other = rtl ? "left" : "right";
  const td = (x: string, st = "") => `<td style="padding:7px 0;font-size:14px;line-height:1.6;vertical-align:top;${st}">${x}</td>`;
  const kv = (k: string, v: string, ltr = false) => `<tr>${td(`<span style="color:#6E6E73">${esc(k)}</span>`, `text-align:${side};width:42%`)}${td(`<b${ltr ? ' dir="ltr"' : ""}>${esc(v)}</b>`, `text-align:${other}`)}</tr>`;
  const s = inv.seller, b = inv.billTo;
  const sellerLines = [s.name, `${T.cr}: ${s.cr}`, s.vat_number ? `${T.vat}: ${s.vat_number}` : "", [s.city, L === "ar" ? s.country : T.country].filter(Boolean).join(rtl ? "، " : ", "), s.phone.replace(/^\+/, "")].filter(Boolean);
  const toLines = b
    ? [b.name, b.vat ? `${T.vat}: ${b.vat}` : "", b.cr ? `${T.crOrg}: ${b.cr}` : "", b.address || "", `${T.contact}: ${inv.buyer.name} · ${inv.buyer.email}`].filter(Boolean)
    : [inv.buyer.name, inv.buyer.email, inv.buyer.phone || ""].filter(Boolean);
  const col = (h: string, lines: string[]) => `<td style="width:50%;vertical-align:top;padding:0 0 0 0;text-align:${side}"><div style="font-size:12px;color:#2F66FF;font-weight:bold;margin:0 0 4px">${esc(h)}</div>${lines.map((x, i) => `<div style="font-size:13.5px;line-height:1.6;${i ? "color:#3A3A3C" : "font-weight:bold;color:#1D1D1F"}">${esc(x)}</div>`).join("")}</td>`;
  const it = inv.items.map((x) => `<tr>${td(esc(x.title), `text-align:${side};border-bottom:1px solid #E5E5EA`)}${td(String(x.qty), "text-align:center;border-bottom:1px solid #E5E5EA")}${td(`<span dir="ltr">${invMoney(x.total, L)}</span>`, `text-align:${other};border-bottom:1px solid #E5E5EA;white-space:nowrap`)}</tr>`).join("");
  return `<div style="margin:30px 0 0;border:1px solid #E5E5EA;border-radius:16px;padding:20px 20px 16px;text-align:${side}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse"><tr>
      <td style="text-align:${side};vertical-align:top"><div style="font-size:20px;font-weight:bold;color:#1D1D1F">${esc(s.vat_number ? T.taxTitle : T.title)}</div><div dir="ltr" style="font-size:14px;color:#6E6E73;text-align:${side}">${esc(inv.noText)}</div></td>
      <td style="text-align:${other};vertical-align:top"><span style="display:inline-block;background:#E6F5EC;color:#146C3A;font-weight:bold;font-size:13px;border-radius:999px;padding:4px 12px">${esc(T.paid)}</span></td>
    </tr></table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:14px 0 4px">
      ${kv(T.no, inv.noText, true)}${kv(T.date, invDate(inv.issuedAt), true)}${kv(T.order, inv.orderRef, true)}
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:12px 0;border-top:1px solid #E5E5EA;padding-top:10px"><tr>
      ${col(T.seller, sellerLines)}${col(T.billTo, toLines)}
    </tr></table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:8px 0 0">
      <tr>${td(`<span style="color:#6E6E73;font-size:12px">${esc(T.item)}</span>`, `text-align:${side};border-bottom:1px solid #E5E5EA`)}${td(`<span style="color:#6E6E73;font-size:12px">${esc(T.qty)}</span>`, "text-align:center;border-bottom:1px solid #E5E5EA;width:56px")}${td(`<span style="color:#6E6E73;font-size:12px">${esc(T.total)}</span>`, `text-align:${other};border-bottom:1px solid #E5E5EA`)}</tr>
      ${it}
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:8px 0 0">
      ${inv.vat ? kv(T.subtotal, invMoney(inv.subtotal, L), true) + kv(T.vatLine, invMoney(inv.vat, L), true) : ""}
      ${kv(T.grand, invMoney(inv.total, L), true)}
      ${kv(T.status, `${T.paid} — ${T.paidAmt} ${invMoney(inv.paid, L)}`)}
      ${kv(T.method, inv.method === "card" ? T.card : T.transfer)}
      ${kv(T.ref, inv.methodRef, true)}
    </table>
  </div>`;
}

/** يتحقّق من مفتاح الفاتورة؛ يرجع الطلب المدفوع أو null. */
async function authInvoice(o: unknown, k: unknown): Promise<Order | null> {
  if (!isUuid(o) || typeof k !== "string" || k.length !== 32) return null;
  if (!safeEqual(await invoiceKey(o as string), k)) return null;
  const order = await getOrder(o as string);
  return order && order.status === "paid" && Number(order.amount) > 0 ? order : null;
}
async function invoiceAction(b: Record<string, unknown>) {
  const order = await authInvoice(b.o, b.k);
  if (!order) return j({ error: "رابط الفاتورة غير صالح" }, 404);
  const inv = await invoiceFor(order);
  if (!inv) return j({ error: "الفاتورة غير جاهزة — راسلني" }, 409);
  return j(inv);
}
async function invoiceBillTo(b: Record<string, unknown>) {
  const order = await authInvoice(b.o, b.k);
  if (!order) return j({ error: "رابط الفاتورة غير صالح" }, 404);
  if ((order.bill_to_edits ?? 0) >= MAX_BILL_EDITS) return j({ error: "وصلت لحدّ التعديلات — راسلني وأعدّلها لك" }, 429);
  const bill = cleanBill(b.bill);
  if (bill && "error" in bill) return j({ error: bill.error }, 400);
  await patchOrder(order.id, { bill_to: bill, bill_to_edits: (order.bill_to_edits ?? 0) + 1, bill_to_updated_at: new Date().toISOString() });
  const inv = await invoiceFor((await getOrder(order.id))!);
  return inv ? j(inv) : j({ error: "تعذّر التحديث" }, 500);
}

// ── الإجراءات ──────────────────────────────────────────────────────────────
async function checkout(req: Request, b: Record<string, unknown>) {
  const sku = String(b.sku ?? "").trim();
  const name = String(b.name ?? "").trim();
  const email = String(b.email ?? "").trim().toLowerCase();
  const phone = String(b.phone ?? "").trim().replace(/[^\d+]/g, "");
  if (!sku || name.length < 2 || name.length > 80) return j({ error: "اكتب اسمك" }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return j({ error: "البريد غير صحيح" }, 400);
  if (phone && (phone.length < 9 || phone.length > 16)) return j({ error: "رقم الجوال غير صحيح" }, 400);
  const bill = cleanBill(b.bill);
  if (bill && "error" in bill) return j({ error: bill.error }, 400);

  const pr = await priceFor(req, sku, b.country, b.tz);
  if (!pr) return j({ error: "المنتج غير متاح" }, 404);
  const cp = await couponFor(b.coupon, pr.base);
  if (cp && "error" in cp) return j({ error: cp.error }, 400);
  if (cp && cp.c.email && cp.c.email !== email)
    return j({ error: "هذا الرابط مخصّص لبريد آخر — اكتب البريد اللي وصلك عليه الرابط" }, 403);
  const p = cp ? cp.p : pr.p;

  const id = crypto.randomUUID();
  const token = randomToken();
  const cart = `is-${Date.now().toString(36)}-${randomToken(4).replace(/[-_]/g, "x")}`;
  const amount = Number(p.price_sar).toFixed(2);

  await rest("POST", "shop_orders", {
    id, sku: p.sku, title: pr.base.title, amount, buyer_name: name, buyer_email: email, buyer_phone: phone || null,
    telr_cart: cart, access_token_hash: await sha256(token), buyer_country: pr.country || null, ip_country: pr.ip || null,
    lang: PAGE_LANGS.has(String(b.lang)) ? String(b.lang) : null,
    ...(bill ? { bill_to: bill } : {}),
    // طلب الكود يتابعه نظام المبيعات بنفسه — لا تذكير آليّ بسعر عامّ
    ...(cp ? { coupon: cp.c.code, remind1_at: new Date().toISOString(), remind2_at: new Date().toISOString() } : {}),
  }, "return=minimal");

  let d: { url?: string; ref?: string | null; amount?: string };
  try {
    // الخادم يقرأ السعر من shop_products بنفسه ويفرض روابط العودة على صفحة الشكر.
    d = await proxy("create", { sku: p.sku, cart, orderId: id, token });
  } catch (e) {
    console.error("shop: telr create failed", String(e));
    await patchOrder(id, { status: "failed" });
    return j({ error: "تعذّر فتح صفحة الدفع، جرّب بعد قليل" }, 503);
  }
  if (!d?.url) {
    await patchOrder(id, { status: "failed" });
    return j({ error: "خطأ في بوابة الدفع، جرّب مرّة ثانية" }, 502);
  }
  if (d.amount && Number(d.amount) !== Number(amount)) {
    console.error("shop: price drift", amount, d.amount);
  }
  await patchOrder(id, { telr_order_ref: d.ref ?? null });
  return j({ url: d.url });
}

async function webhook(req: Request, b: Record<string, unknown>) {
  const cart = String(b.cart_id ?? b.ivp_cart ?? b.tran_cartid ?? "").trim();
  if (!cart) return j({ ok: false, reason: "missing cart" });
  const rows = await rest("GET", `shop_orders?telr_cart=eq.${encodeURIComponent(cart)}&select=*`) as Order[];
  const order = rows?.[0];
  if (!order) return j({ ok: false, reason: "unknown order" });
  console.log("shop: webhook", cart, req.headers.get("user-agent") ?? "");
  const after = await verifyAndMark(order, true);
  return j({ ok: true, status: after.status });
}

async function filesView(order: Order, p: Product | null) {
  const files = p?.files ?? [];
  const logs = await rest("GET", `shop_downloads?order_id=eq.${order.id}&select=file_id`) as { file_id: string }[];
  const used = (id: string) => logs.filter((l) => l.file_id === id).length;
  return files.map((f) => ({ id: f.id, name: f.name, size: f.size_bytes ?? 0, used: used(f.id), max: p?.max_downloads ?? 10 }));
}

async function orderAction(b: Record<string, unknown>) {
  let order = await authOrder(b.o, b.t);
  if (!order) return j({ error: "رابط الطلب غير صالح" }, 404);
  if (order.status === "pending" && order.pay_method !== "transfer") order = await verifyAndMark(order);

  const dev = isDevice(b.device) ? await sha256(String(b.device)) : null;
  let devices = Array.isArray(order.trusted_devices) ? order.trusted_devices : [];
  // أوّل جهاز يفتح الطلب المدفوع يصير موثّقاً تلقائيّاً (غالباً جهاز الدفع نفسه).
  if (order.status === "paid" && dev && devices.length === 0) {
    devices = [dev];
    await patchOrder(order.id, { trusted_devices: devices }, "&trusted_devices=eq.[]");
    devices = (await getOrder(order.id))?.trusted_devices ?? devices;
  }
  const trusted = !!dev && devices.includes(dev);
  const p = order.status === "paid" ? await getProduct(baseSku(order.sku), false) : null;
  const hold = order.status === "paid" && !!order.hold;

  return j({
    id: order.id,
    status: order.status,
    title: order.title,
    sku: baseSku(order.sku),
    amount: Number(order.amount),
    hold,
    name: order.buyer_name,
    email: maskEmail(order.buyer_email),
    createdAt: order.created_at,
    paidAt: order.paid_at,
    trusted,
    needsVerify: order.status === "paid" && !trusted,
    devicesLeft: Math.max(0, MAX_DEVICES - devices.length),
    files: order.status === "paid" && trusted && !hold ? await filesView(order, p) : [],
    // رابط الفاتورة (للطلب المدفوع بمبلغ) — يفتح الفاتورة فقط، لا الملفّات
    invoiceUrl: order.status === "paid" && Number(order.amount) > 0 ? await invoiceUrl(order) : null,
  });
}

async function otpSend(b: Record<string, unknown>) {
  const order = await authOrder(b.o, b.t);
  if (!order || order.status !== "paid") return j({ error: "الطلب غير متاح" }, 404);
  if (!isDevice(b.device)) return j({ error: "جهاز غير معروف" }, 400);
  const dev = await sha256(String(b.device));
  if (order.trusted_devices.includes(dev)) return j({ ok: true, already: true });
  if (order.trusted_devices.length >= MAX_DEVICES)
    return j({ error: "وصل الطلب لحدّ ٥ أجهزة. راسلني وأفتح لك جهازاً جديداً." }, 403);
  if (order.otp_sent_at && Date.now() - new Date(order.otp_sent_at).getTime() < 60_000)
    return j({ error: "أرسلنا رمزاً قبل قليل — انتظر دقيقة قبل طلب رمز جديد" }, 429);

  const code = otpCode();
  await patchOrder(order.id, {
    otp_hash: await sha256(order.id + ":" + code),
    otp_expires: new Date(Date.now() + OTP_TTL_MIN * 60_000).toISOString(),
    otp_attempts: 0,
    otp_sent_at: new Date().toISOString(),
  });
  try {
    const lang = langOf(order.sku);
    const codeBox = `<div style="font-size:34px;font-weight:bold;letter-spacing:8px;margin:18px 0;direction:ltr;text-align:center">${code}</div>`;
    if (lang === "ru") await sendEmail(order.buyer_email, `Код для доступа к файлам: ${code}`, mail(
      "Код подтверждения",
      `Используйте этот код, чтобы открыть файлы <b>${esc(order.title)}</b> на новом устройстве:<br>${codeBox}
       Код действует ${OTP_TTL_MIN} минут. Если вы его не запрашивали, просто проигнорируйте это письмо.`, undefined, "ru",
    ));
    else if (lang === "en") await sendEmail(order.buyer_email, `Your code to open your files: ${code}`, mail(
      "Verification code",
      `Use this code to open the files of <b>${esc(order.title)}</b> on a new device:<br>${codeBox}
       Valid for ${OTP_TTL_MIN} minutes. If you didn't request it, just ignore this email.`, undefined, "en",
    ));
    else await sendEmail(order.buyer_email, `رمز فتح ملفّاتك: ${code}`, mail(
      "رمز التحقّق",
      `استخدم هذا الرمز لفتح ملفّات <b>${esc(order.title)}</b> على جهاز جديد:<br>
       <div style="font-size:34px;font-weight:bold;letter-spacing:8px;margin:18px 0;direction:ltr;text-align:center">${code}</div>
       صالح ${OTP_TTL_MIN} دقائق. إذا ما طلبته أنت تجاهل الإيميل.`,
    ));
  } catch (e) {
    console.error("shop: otp email failed", String(e));
    return j({ error: "تعذّر إرسال الرمز، جرّب بعد قليل" }, 502);
  }
  return j({ ok: true, to: maskEmail(order.buyer_email) });
}

async function otpVerify(b: Record<string, unknown>) {
  const order = await authOrder(b.o, b.t);
  if (!order || order.status !== "paid") return j({ error: "الطلب غير متاح" }, 404);
  if (!isDevice(b.device)) return j({ error: "جهاز غير معروف" }, 400);
  const code = String(b.code ?? "").replace(/\D/g, "");
  if (!order.otp_hash || !order.otp_expires || new Date(order.otp_expires).getTime() < Date.now())
    return j({ error: "الرمز انتهى — اطلب رمزاً جديداً" }, 400);
  if (order.otp_attempts >= OTP_MAX_ATTEMPTS) return j({ error: "محاولات كثيرة — اطلب رمزاً جديداً" }, 429);
  if (!safeEqual(await sha256(order.id + ":" + code), order.otp_hash)) {
    await patchOrder(order.id, { otp_attempts: order.otp_attempts + 1 });
    return j({ error: "الرمز غير صحيح" }, 400);
  }
  const dev = await sha256(String(b.device));
  const devices = order.trusted_devices.includes(dev) ? order.trusted_devices : [...order.trusted_devices, dev];
  if (devices.length > MAX_DEVICES) return j({ error: "وصل الطلب لحدّ ٥ أجهزة. راسلني وأفتح لك جهازاً جديداً." }, 403);
  await patchOrder(order.id, { trusted_devices: devices, otp_hash: null, otp_expires: null, otp_attempts: 0 });
  return j({ ok: true });
}

async function download(req: Request, b: Record<string, unknown>) {
  const order = await authOrder(b.o, b.t);
  if (!order || order.status !== "paid") return j({ error: "الطلب غير متاح" }, 404);
  if (!isDevice(b.device) || !order.trusted_devices.includes(await sha256(String(b.device))))
    return j({ error: "وثّق هذا الجهاز أوّلاً", needsVerify: true }, 403);
  if (order.hold) return j({ error: "طلبك قيد المراجعة — راسلني ونرتّبه لك" }, 403);
  const p = await getProduct(baseSku(order.sku), false);
  const f = p?.files.find((x) => x.id === String(b.fileId ?? ""));
  if (!p || !f) return j({ error: "الملفّ غير موجود" }, 404);

  const logs = await rest("GET", `shop_downloads?order_id=eq.${order.id}&file_id=eq.${encodeURIComponent(f.id)}&select=id`) as unknown[];
  if (logs.length >= p.max_downloads)
    return j({ error: `استنفدت مرّات التنزيل (${p.max_downloads}) لهذا الملفّ — راسلني وأفتحها لك` }, 429);

  const log = () => rest("POST", "shop_downloads", {
    order_id: order.id, file_id: f.id,
    ip: (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null,
    ua: (req.headers.get("user-agent") || "").slice(0, 300) || null,
  }, "return=minimal");
  // ملفّ مستضاف خارجيّاً (سيرفر حروف)
  if (f.url) { await log(); return j({ url: f.url }); }
  if (!f.path) return j({ error: "الملفّ غير جاهز بعد — راسلني" }, 502);
  const sign = await fetch(`${SUPA_URL}/storage/v1/object/sign/shop-files/${f.path.split("/").map(encodeURIComponent).join("/")}`, {
    method: "POST", headers: svcHeaders, body: JSON.stringify({ expiresIn: SIGNED_URL_SECONDS }),
  });
  const s = await sign.json().catch(() => null) as { signedURL?: string } | null;
  if (!sign.ok || !s?.signedURL) {
    console.error("shop: sign failed", f.path, sign.status);
    return j({ error: "الملفّ غير جاهز بعد — راسلني" }, 502);
  }
  await log();
  const fname = f.path.split("/").pop() || "file";
  return j({ url: `${SUPA_URL}/storage/v1${s.signedURL}&download=${encodeURIComponent(fname)}`, expiresIn: SIGNED_URL_SECONDS });
}

/**
 * «استرجع طلبي»: يكتب المشتري إيميله فيصله رابط جديد لكل طلب مدفوع عليه.
 * الردّ واحد دائماً (ما نكشف هل الإيميل عندنا)، ومرّة كل دقيقتين لكل طلب.
 */
async function recover(b: Record<string, unknown>) {
  const email = String(b.email ?? "").trim().toLowerCase();
  const ok = j({ ok: true, message: "لو عندك طلب بهذا الإيميل، بيوصلك رابطه خلال دقيقة." });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return ok;
  // تطابق تامّ (eq) لا ilike — وإلا «%@gmail.com» يجيب طلبات غيره. الإيميل يُخزَّن بحروف صغيرة عند الشراء.
  const orders = await rest("GET", `shop_orders?buyer_email=eq.${encodeURIComponent(email)}&status=eq.paid&select=*&order=created_at.desc&limit=5`) as Order[];
  if (!orders.length) return ok;
  const fresh: { order: Order; link: string }[] = [];
  for (const o of orders) {
    if (o.updated_at && Date.now() - new Date(o.updated_at).getTime() < 120_000) continue;
    const token = randomToken();
    await patchOrder(o.id, { email_token_hash: await sha256(token) });
    fresh.push({ order: o, link: thanksUrl(o, token) });
  }
  if (!fresh.length) return ok;
  try {
    const lang = langOf(orders[0].sku);
    if (lang === "ru") await sendEmail(orders[0].buyer_email, "Ссылки на ваши заказы", mail(
      `Здравствуйте, ${orders[0].buyer_name}`,
      `Вот ссылки на ваши заказы — скачивайте файлы и обновления в любое время:<br><br>` +
      fresh.map(x => `• <a href="${x.link}">${esc(x.order.title)}</a>`).join("<br>"),
      { href: fresh[0].link, label: "Открыть заказ" }, "ru",
    ));
    else if (lang === "en") await sendEmail(orders[0].buyer_email, "Your order links", mail(
      `Hi ${orders[0].buyer_name}`,
      `Here are your order links — download your files and their updates any time:<br><br>` +
      fresh.map(x => `• <a href="${x.link}">${esc(x.order.title)}</a>`).join("<br>"),
      { href: fresh[0].link, label: "Open your order" }, "en",
    ));
    else await sendEmail(orders[0].buyer_email, "روابط طلباتك", mail(
      `أهلاً ${orders[0].buyer_name}`,
      `هذي روابط طلباتك — تقدر تنزّل منها ملفّاتك وتحديثاتها في أيّ وقت:<br><br>` +
      fresh.map(x => `• <a href="${x.link}">${esc(x.order.title)}</a>`).join("<br>"),
      { href: fresh[0].link, label: "افتح طلبك" },
    ));
  } catch (e) { console.error("shop: recover email failed", String(e)); }
  return ok;
}


// ── الدفع بالتحويل (لمن لا بطاقة عنده أو بلده محجوب في تلر كاليمن والسودان) ──
// الطلب يُسجَّل «بانتظار» بسعر بلد الزائر، والمشتري يراسل إبراهيم على واتساب برقم الطلب.
// الاعتماد من لوحة «المتجر الرقميّ» بجلسة المالك (RLS تحمي التحديث)، ثمّ «transfer-notify»
// يرسل رابط الطلب — ولا يفعل شيئاً إلا لطلب تحويل صار مدفوعاً ولم يُرسَل له بعد.
const orderRef = (id: string) => id.slice(0, 8).toUpperCase();

async function transfer(req: Request, b: Record<string, unknown>) {
  const sku = String(b.sku ?? "").trim();
  const name = String(b.name ?? "").trim();
  const email = String(b.email ?? "").trim().toLowerCase();
  const phone = String(b.phone ?? "").trim().replace(/[^\d+]/g, "");
  if (!sku || name.length < 2 || name.length > 80) return j({ error: "اكتب اسمك" }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return j({ error: "البريد غير صحيح" }, 400);
  if (phone && (phone.length < 9 || phone.length > 16)) return j({ error: "رقم الجوال غير صحيح" }, 400);
  const bill = cleanBill(b.bill);
  if (bill && "error" in bill) return j({ error: bill.error }, 400);
  const pr = await priceFor(req, sku, b.country, b.tz);
  if (!pr) return j({ error: "المنتج غير متاح" }, 404);
  const cp = await couponFor(b.coupon, pr.base);
  if (cp && "error" in cp) return j({ error: cp.error }, 400);
  if (cp && cp.c.email && cp.c.email !== email)
    return j({ error: "هذا الرابط مخصّص لبريد آخر — اكتب البريد اللي وصلك عليه الرابط" }, 403);
  if (cp) pr.p = cp.p;

  // نفس الإيميل خلال ساعة = نفس الطلب (لا نكرّر الطلبات لو ضغط مرّتين)
  const since = new Date(Date.now() - 3600_000).toISOString();
  const dup = await rest("GET", `shop_orders?buyer_email=eq.${encodeURIComponent(email)}&pay_method=eq.transfer&status=eq.pending&sku=eq.${encodeURIComponent(pr.p.sku)}&created_at=gte.${since}&select=id,amount&limit=1`) as Order[];
  if (dup?.length) return j({ ref: orderRef(dup[0].id), amount: Number(dup[0].amount), country: pr.country });

  // سقف عامّ ضدّ الإغراق: ٢٠ طلب تحويل كل ١٠ دقائق
  const recent = await rest("GET", `shop_orders?pay_method=eq.transfer&created_at=gte.${new Date(Date.now() - 600_000).toISOString()}&select=id&limit=21`) as Order[];
  if ((recent?.length ?? 0) > 20) return j({ error: "ضغط على الطلبات الحين، جرّب بعد دقائق أو راسلني على واتساب" }, 429);

  const id = crypto.randomUUID();
  const amount = Number(pr.p.price_sar).toFixed(2);
  await rest("POST", "shop_orders", {
    id, sku: pr.p.sku, title: pr.base.title, amount, buyer_name: name, buyer_email: email, buyer_phone: phone || null,
    telr_cart: `tr-${id}`, access_token_hash: await sha256(randomToken()), buyer_country: pr.country || null, ip_country: pr.ip || null, pay_method: "transfer",
    ...(bill ? { bill_to: bill } : {}),
    ...(cp ? { coupon: cp.c.code, remind1_at: new Date().toISOString(), remind2_at: new Date().toISOString() } : {}),
  }, "return=minimal");
  return j({ ref: orderRef(id), amount: Number(amount), country: pr.country });
}

/** بعد اعتماد المالك من اللوحة: يرسل «طلبك جاهز» مرّة واحدة. */
async function transferNotify(b: Record<string, unknown>) {
  if (!isUuid(b.id)) return j({ error: "طلب غير صالح" }, 400);
  const order = await getOrder(String(b.id));
  if (!order || order.pay_method !== "transfer" || order.status !== "paid") return j({ error: "الطلب غير معتمد" }, 404);
  if (order.email_sent_at) return j({ ok: true, already: true });
  if (order.coupon) {
    try { await rest("POST", "rpc/shop_coupon_use", { p_code: order.coupon }); }
    catch (e) { console.error("shop: coupon use failed", order.coupon, String(e)); }
  }
  await notifyPaid(order);
  const after = await getOrder(order.id);
  return after?.email_sent_at ? j({ ok: true }) : j({ error: "تعذّر إرسال الإيميل" }, 502);
}

// ── الموزّع ────────────────────────────────────────────────────────────────
async function readBody(req: Request): Promise<Record<string, unknown>> {
  const ct = req.headers.get("content-type") || "";
  try {
    if (ct.includes("application/json")) return (await req.json()) ?? {};
    const txt = await req.text();
    if (!txt) return {};
    if (txt.trim().startsWith("{")) return JSON.parse(txt);
    return Object.fromEntries(new URLSearchParams(txt));
  } catch {
    return {};
  }
}

const LOGO_PNG = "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";
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  // شعار الإيميلات (صورة عامّة صغيرة) — GET ?asset=logo
  if (req.method === "GET" && new URL(req.url).searchParams.get("asset") === "logo")
    return new Response(Uint8Array.from(atob(LOGO_PNG), (c) => c.charCodeAt(0)), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=604800", "Access-Control-Allow-Origin": "*" } });
  if (req.method !== "POST") return j({ error: "POST only" }, 405);
  const url = new URL(req.url);
  const b = await readBody(req);
  const action = String(url.searchParams.get("action") || b.action || "");
  try {
    switch (action) {
      case "checkout": return await checkout(req, b);
      case "transfer": return await transfer(req, b);
      case "transfer-notify": return await transferNotify(b);
      case "price": {
        const pr = await priceFor(req, String(b.sku ?? ""), b.country, b.tz);
        if (!pr) return j({ error: "المنتج غير متاح" }, 404);
        // بكود صالح: سعره الخاصّ (وبريده مقنّعاً ليعرف العميل أيّ بريد يكتب)؛ بكود غير صالح: السعر العاديّ + السبب.
        const cp = await couponFor(b.coupon, pr.base);
        if (cp && !("error" in cp))
          return j({ price: Number(cp.p.price_sar), country: pr.country, ip: pr.ip, coupon: { code: cp.c.code, was: Number(pr.p.price_sar), email: cp.c.email ? maskEmail(cp.c.email) : null, expires: cp.c.expires_at } });
        return j({ price: Number(pr.p.price_sar), country: pr.country, ip: pr.ip, ...(cp ? { couponError: cp.error } : {}) });
      }
      case "webhook": return await webhook(req, b);
      case "order": return await orderAction(b);
      case "otp-send": return await otpSend(b);
      case "otp-verify": return await otpVerify(b);
      case "download": return await download(req, b);
      case "recover": return await recover(b);
      case "invoice": return await invoiceAction(b);
      case "invoice-billto": return await invoiceBillTo(b);
      default: return j({ error: "unknown action" }, 400);
    }
  } catch (e) {
    console.error("shop:", action, String(e));
    // تلر تعيد المحاولة على غير ٢٠٠ — نردّ ٢٠٠ للـwebhook ونسجّل الخطأ.
    return action === "webhook" ? j({ ok: false }) : j({ error: "حدث خطأ، جرّب مرّة ثانية" }, 500);
  }
});
