// ╔══════════════════════════════════════════════════════════════════════╗
// ║  course — منصّة الدورة (ibrahimsaud.com/course/learn/)                 ║
// ║                                                                        ║
// ║   login-send   {email}               → رمز ٦ أرقام لمن له وصول للدورة   ║
// ║   login-verify {email,code}          → جلسة (نفس جلسة «حسابي» تماماً)   ║
// ║   course       {session}             → الوحدات والدروس + تقدّمه          ║
// ║   lesson       {session,id}          → المهمّة والبرومت والأسئلة والملفّات ║
// ║                                         + رابط تضمين Bunny موقّع ينتهي    ║
// ║   file         {session,id,fileId}   → رابط موقّع ٦٠ث من course-files   ║
// ║   progress     {session,id,pos?,done?,answers?}                          ║
// ║                                                                        ║
// ║  الوصول = طلب مدفوع لصنف ai-idea-to-launch[@…] أو صفّ في course_access.   ║
// ║  الجداول في supabase/course.sql (RLS مالكٍ فقط؛ الدالّة بمفتاح الخدمة).    ║
// ║  الأسرار في course_config (k,v): bunny_library_id، bunny_token_key،       ║
// ║  admin_token (لـpush.mjs: admin-upload ملفّ، admin-lessons القائمة،      ║
// ║  admin-config أسرار Bunny من .secrets.json).                            ║
// ║     supabase functions deploy course --no-verify-jwt                    ║
// ║  الجزء العلويّ (المساعدات، الجلسة، قالب الإيميل) منسوخ حرفيّاً من        ║
// ║  shop-account — الجلسة لازم تبقى متطابقة عشان دخول واحد يكفي الاثنين.   ║
// ╚══════════════════════════════════════════════════════════════════════╝

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const j = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const SUPA_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_KEY = Deno.env.get("RESEND_API_KEY") || "";
const FROM = Deno.env.get("RESEND_FROM") || "إبراهيم سعود <noreply@ibrahimsaud.com>";
const SITE = (Deno.env.get("SHOP_SITE_URL") || "https://ibrahimsaud.com").replace(/\/$/, "");

const OTP_TTL_MIN = 10;
const OTP_MAX_ATTEMPTS = 5;
const SESSION_DAYS = 90;
const SIGNED_URL_SECONDS = 60;

const svc = { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" };
async function rest(method: string, path: string, body?: unknown, prefer?: string) {
  const r = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
    method, headers: prefer ? { ...svc, Prefer: prefer } : svc,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status}: ${txt.slice(0, 200)}`);
  return txt ? JSON.parse(txt) : null;
}

const enc = new TextEncoder();
async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
const otpCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
const isUuid = (s: unknown) => typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s);
const baseSku = (s: string) => s.split("@")[0];
function maskEmail(e: string) {
  const [u, d] = e.split("@");
  return d ? `${u.slice(0, 2)}${"•".repeat(Math.max(1, Math.min(6, u.length - 2)))}@${d}` : e;
}

async function sendEmail(to: string, subject: string, html: string) {
  if (!RESEND_KEY) throw new Error("RESEND_API_KEY غير مضبوط");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + RESEND_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to, subject, html }),
  });
  if (!r.ok) throw new Error("resend " + r.status + ": " + (await r.text()).slice(0, 200));
}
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
const mail = (title: string, body: string) => brandMail({
  rtl: true, label: "حسابي", title, body,
  foot: `حسابك: <a href="${SITE}/account/" style="color:#2F66FF">${SITE.replace(/^https?:\/\//, "")}/account</a> — أيّ استفسار ردّ على هذا الإيميل.`,
});

// ── الجلسة: base64url(email|انتهاء).توقيع ─────────────────────────────────
const b64u = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let HKEY: CryptoKey | null = null;
async function hmac(s: string) {
  HKEY ??= await crypto.subtle.importKey("raw", enc.encode("shop-session:" + SERVICE), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(new Uint8Array(await crypto.subtle.sign("HMAC", HKEY, enc.encode(s))));
}
async function makeSession(email: string) {
  const payload = b64u(enc.encode(`${email}|${Date.now() + SESSION_DAYS * 86400_000}`));
  return `${payload}.${await hmac(payload)}`;
}
async function readSession(tok: unknown): Promise<string | null> {
  if (typeof tok !== "string" || tok.length > 400) return null;
  const [payload, sig] = tok.split(".");
  if (!payload || !sig || !safeEqual(sig, await hmac(payload))) return null;
  try {
    const [email, exp] = atob(payload.replace(/-/g, "+").replace(/_/g, "/")).split("|");
    return Number(exp) > Date.now() && emailOk(email) ? email : null;
  } catch { return null; }
}
// ── الدورة ────────────────────────────────────────────────────────────────
const COURSE_SKU = "ai-idea-to-launch";
const EMBED_HOURS = 6;
// الإعدادات السرّيّة: متغيّرات الدالّة أوّلاً، وإلّا جدول course_config (RLS بلا سياسات = مفتاح الخدمة وحده).
let CFG: Record<string, string> | null = null;
async function cfg(k: string) {
  const env = Deno.env.get(k.toUpperCase());
  if (env) return env;
  CFG ??= Object.fromEntries(((await rest("GET", "course_config?select=k,v")) as { k: string; v: string }[]).map((r) => [r.k, r.v]));
  return CFG[k] || "";
}

type Access = { ok: boolean; preview: boolean; name: string };
type Lesson = { id: string; ord: number; unit: string; title: string; kind: string; video: string | null; dur: number | null; body: Body; published: boolean };
type Body = {
  task?: { t: string; out?: string; steps?: string[]; prompt?: string };
  files?: { id: string; name: string; d?: string; path?: string }[];
  links?: { t: string; u: string; d?: string }[];
  quiz?: { t: number; q: string; o: string[]; a: number; why?: string }[];
  say?: string;
};
type Login = { email: string; otp_hash: string | null; otp_expires: string | null; otp_attempts: number; otp_sent_at: string | null };

async function accessOf(email: string): Promise<Access> {
  const grant = ((await rest("GET", `course_access?email=eq.${encodeURIComponent(email)}&select=role`)) as { role: string }[])?.[0];
  const orders = (await rest("GET", `shop_orders?buyer_email=eq.${encodeURIComponent(email)}&status=eq.paid&hold=is.null&select=sku,buyer_name&order=paid_at.desc&limit=50`)) as { sku: string; buyer_name: string }[];
  const bought = orders.find((o) => baseSku(o.sku) === COURSE_SKU);
  return { ok: !!grant || !!bought, preview: grant?.role === "owner" || grant?.role === "tester", name: bought?.buyer_name || orders[0]?.buyer_name || "" };
}
const loginRow = async (email: string) =>
  ((await rest("GET", `shop_logins?email=eq.${encodeURIComponent(email)}&select=*`)) as Login[])?.[0];
const patchLogin = (email: string, patch: Record<string, unknown>) =>
  rest("PATCH", `shop_logins?email=eq.${encodeURIComponent(email)}`, patch, "return=minimal");
const courseMail = (title: string, body: string) => brandMail({
  rtl: true, label: "الدورة", title, body,
  foot: `دروسك: <a href="${SITE}/course/learn/" style="color:#2F66FF">${SITE.replace(/^https?:\/\//, "")}/course/learn</a> — أيّ استفسار ردّ على هذا الإيميل.`,
});

async function loginSend(b: Record<string, unknown>) {
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!emailOk(email)) return j({ error: "البريد غير صحيح" }, 400);
  const ok = j({ ok: true, to: maskEmail(email) }); // نفس الردّ لكلّ بريد — لا نكشف مين مشترك
  const row = await loginRow(email);
  if (row?.otp_sent_at && Date.now() - new Date(row.otp_sent_at).getTime() < 60_000)
    return j({ error: "أرسلنا رمزاً قبل قليل — انتظر دقيقة قبل طلب رمز جديد" }, 429);
  if (!(await accessOf(email)).ok) return ok;
  const code = otpCode();
  await rest("POST", "shop_logins?on_conflict=email", {
    email, otp_hash: await sha256(email + ":" + code), otp_attempts: 0,
    otp_expires: new Date(Date.now() + OTP_TTL_MIN * 60_000).toISOString(), otp_sent_at: new Date().toISOString(),
  }, "resolution=merge-duplicates,return=minimal");
  try {
    await sendEmail(email, `رمز الدخول للدورة: ${code}`, courseMail(
      "رمز الدخول",
      `استخدم هذا الرمز للدخول إلى دروسك:<br>
       <div style="font-size:34px;font-weight:bold;letter-spacing:8px;margin:18px 0;direction:ltr;text-align:center">${code}</div>
       صالح ${OTP_TTL_MIN} دقائق. إذا ما طلبته أنت تجاهل الإيميل.`,
    ));
  } catch (e) {
    console.error("course: email failed", String(e));
    return j({ error: "تعذّر إرسال الرمز، جرّب بعد قليل" }, 502);
  }
  return ok;
}

async function loginVerify(b: Record<string, unknown>) {
  const email = String(b.email ?? "").trim().toLowerCase();
  const code = String(b.code ?? "").replace(/\D/g, "");
  if (!emailOk(email) || code.length !== 6) return j({ error: "الرمز غير صحيح" }, 400);
  const row = await loginRow(email);
  if (!row?.otp_hash || !row.otp_expires || new Date(row.otp_expires).getTime() < Date.now())
    return j({ error: "الرمز انتهى — اطلب رمزاً جديداً" }, 400);
  if (row.otp_attempts >= OTP_MAX_ATTEMPTS) return j({ error: "محاولات كثيرة — اطلب رمزاً جديداً" }, 429);
  if (!safeEqual(await sha256(email + ":" + code), row.otp_hash)) {
    await patchLogin(email, { otp_attempts: row.otp_attempts + 1 });
    return j({ error: "الرمز غير صحيح" }, 400);
  }
  await patchLogin(email, { otp_hash: null, otp_expires: null, otp_attempts: 0, last_login_at: new Date().toISOString() });
  return j({ ok: true, session: await makeSession(email), email: maskEmail(email) });
}

// الجلسة + الوصول معاً؛ يرجع ردّ خطأ جاهز أو {email, acc}
async function gate(b: Record<string, unknown>): Promise<Response | { email: string; acc: Access }> {
  const email = await readSession(b.session);
  if (!email) return j({ error: "انتهت الجلسة — ادخل من جديد", relogin: true }, 401);
  const acc = await accessOf(email);
  if (!acc.ok) return j({ error: "هذا البريد ما عليه اشتراك في الدورة", noAccess: true }, 403);
  return { email, acc };
}
const visible = (acc: Access) => acc.preview ? "" : "&published=is.true";

async function course(b: Record<string, unknown>) {
  const g = await gate(b); if (g instanceof Response) return g;
  const rows = (await rest("GET", `course_lessons?select=id,ord,unit,title,kind,video,dur,published${visible(g.acc)}&order=ord.asc`)) as Lesson[];
  const prog = (await rest("GET", `course_progress?email=eq.${encodeURIComponent(g.email)}&select=lesson,done,pos`)) as { lesson: string; done: boolean; pos: number }[];
  const units: { title: string; lessons: unknown[] }[] = [];
  for (const l of rows) {
    if (units.at(-1)?.title !== l.unit) units.push({ title: l.unit, lessons: [] });
    const p = prog.find((x) => x.lesson === l.id);
    units.at(-1)!.lessons.push({ id: l.id, title: l.title, kind: l.kind, dur: l.dur, ready: !!l.video, draft: !l.published, done: !!p?.done, pos: p?.pos ?? 0 });
  }
  return j({ email: maskEmail(g.email), name: g.acc.name, preview: g.acc.preview, units });
}

async function embedUrl(video: string) {
  if (/^https?:\/\//.test(video)) return { kind: "mp4", src: video };          // للتجربة فقط
  const lib = await cfg("bunny_library_id"), key = await cfg("bunny_token_key");
  if (!lib) throw new Error("bunny_library_id غير مضبوط");
  // بلا مفتاح التوقيع: رابط بلا توقيع (يشتغل فقط وحماية Bunny بالتوقيع مطفأة). أوّل ما يوصل المفتاح يرجع التوقيع تلقائيّاً.
  if (!key) return { kind: "bunny", src: `https://iframe.mediadelivery.net/embed/${lib}/${video}?autoplay=false&preload=true&responsive=true` };
  const exp = Math.floor(Date.now() / 1000) + EMBED_HOURS * 3600;
  const token = await sha256(key + video + exp);
  return { kind: "bunny", src: `https://iframe.mediadelivery.net/embed/${lib}/${video}?token=${token}&expires=${exp}&autoplay=false&preload=true&responsive=true` };
}

async function lesson(b: Record<string, unknown>) {
  const g = await gate(b); if (g instanceof Response) return g;
  const id = String(b.id ?? "").slice(0, 20);
  const l = ((await rest("GET", `course_lessons?id=eq.${encodeURIComponent(id)}&select=*${visible(g.acc)}`)) as Lesson[])?.[0];
  if (!l) return j({ error: "الدرس غير موجود" }, 404);
  const p = ((await rest("GET", `course_progress?email=eq.${encodeURIComponent(g.email)}&lesson=eq.${encodeURIComponent(id)}&select=done,pos,answers`)) as { done: boolean; pos: number; answers: Record<string, number> }[])?.[0];
  const body = { ...l.body, files: (l.body.files ?? []).map(({ id, name, d, path }) => ({ id, name, d, ready: !!path })) };
  return j({
    id: l.id, title: l.title, unit: l.unit, kind: l.kind, dur: l.dur, body,
    player: l.video ? await embedUrl(l.video) : null,
    progress: { done: !!p?.done, pos: p?.pos ?? 0, answers: p?.answers ?? {} },
  });
}

async function file(b: Record<string, unknown>) {
  const g = await gate(b); if (g instanceof Response) return g;
  const id = String(b.id ?? "").slice(0, 20);
  const l = ((await rest("GET", `course_lessons?id=eq.${encodeURIComponent(id)}&select=body${visible(g.acc)}`)) as Lesson[])?.[0];
  const f = l?.body.files?.find((x) => x.id === String(b.fileId ?? ""));
  if (!f?.path) return j({ error: "الملفّ غير جاهز بعد" }, 404);
  const sign = await fetch(`${SUPA_URL}/storage/v1/object/sign/course-files/${f.path.split("/").map(encodeURIComponent).join("/")}`, {
    method: "POST", headers: svc, body: JSON.stringify({ expiresIn: SIGNED_URL_SECONDS }),
  });
  const s = await sign.json().catch(() => null) as { signedURL?: string } | null;
  if (!sign.ok || !s?.signedURL) return j({ error: "الملفّ غير جاهز بعد" }, 502);
  const fname = `${f.name}.${f.path.split(".").pop() || "pdf"}`;
  return j({ url: `${SUPA_URL}/storage/v1${s.signedURL}&download=${encodeURIComponent(fname)}` });
}

// رفع ملفّ تحت الفيديو إلى course-files — للمالك من سكربت 05_المنصّة/push.mjs برمز admin_token.
async function adminUpload(b: Record<string, unknown>) {
  const tok = await cfg("admin_token");
  if (!tok || typeof b.token !== "string" || !safeEqual(b.token, tok)) return j({ error: "forbidden" }, 403);
  const p = String(b.path ?? "");
  if (!/^[\w.\-\u0600-\u06FF]+\/f\d+\.pdf$/.test(p) || typeof b.b64 !== "string") return j({ error: "bad path" }, 400);
  const bytes = Uint8Array.from(atob(b.b64), (c) => c.charCodeAt(0));
  const r = await fetch(`${SUPA_URL}/storage/v1/object/course-files/${p.split("/").map(encodeURIComponent).join("/")}`, {
    method: "POST", headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/pdf", "x-upsert": "true" }, body: bytes,
  });
  return r.ok ? j({ ok: true, size: bytes.length }) : j({ error: (await r.text()).slice(0, 200) }, 502);
}

// قائمة الدروس من push.mjs (بدل لصق lessons.sql): upsert للكلّ، وحذف اللي مو في القائمة.
async function adminLessons(b: Record<string, unknown>) {
  const tok = await cfg("admin_token");
  if (!tok || typeof b.token !== "string" || !safeEqual(b.token, tok)) return j({ error: "forbidden" }, 403);
  const rows = Array.isArray(b.rows) ? b.rows as Record<string, unknown>[] : [];
  if (!rows.length || rows.some((r) => typeof r.id !== "string" || typeof r.title !== "string")) return j({ error: "bad rows" }, 400);
  const now = new Date().toISOString();
  await rest("POST", "course_lessons?on_conflict=id", rows.map((r) => ({
    id: r.id, ord: r.ord, unit: r.unit, title: r.title, kind: r.kind, video: isUuid(r.video) ? r.video : null,
    dur: typeof r.dur === "number" ? r.dur : null, body: r.body, published: r.published !== false, updated_at: now,
  })), "resolution=merge-duplicates,return=minimal");
  const ids = rows.map((r) => `"${String(r.id).replace(/"/g, "")}"`).join(",");
  await rest("DELETE", `course_lessons?id=not.in.(${encodeURIComponent(ids)})`, undefined, "return=minimal");
  return j({ ok: true, n: rows.length });
}

// أسرار Bunny من .secrets.json على الهارد (ما تمرّ على أحد): bunny_library_id وbunny_token_key فقط.
async function adminConfig(b: Record<string, unknown>) {
  const tok = await cfg("admin_token");
  if (!tok || typeof b.token !== "string" || !safeEqual(b.token, tok)) return j({ error: "forbidden" }, 403);
  const k = String(b.k ?? ""), v = String(b.v ?? "");
  if (!["bunny_library_id", "bunny_token_key"].includes(k) || !v || v.length > 200) return j({ error: "bad key" }, 400);
  await rest("POST", "course_config?on_conflict=k", { k, v }, "resolution=merge-duplicates,return=minimal");
  CFG = null;
  return j({ ok: true });
}

async function progress(b: Record<string, unknown>) {
  const g = await gate(b); if (g instanceof Response) return g;
  const id = String(b.id ?? "").slice(0, 20);
  const row: Record<string, unknown> = { email: g.email, lesson: id, updated_at: new Date().toISOString() };
  if (typeof b.pos === "number" && b.pos >= 0 && b.pos < 36000) row.pos = Math.round(b.pos);
  if (typeof b.done === "boolean") row.done = b.done;
  if (b.answers && typeof b.answers === "object" && JSON.stringify(b.answers).length < 2000) row.answers = b.answers;
  try {
    await rest("POST", "course_progress?on_conflict=email,lesson", row, "resolution=merge-duplicates,return=minimal");
  } catch { return j({ error: "الدرس غير موجود" }, 404); }
  return j({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return j({ error: "POST only" }, 405);
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  const action = String(b.action || "");
  try {
    switch (action) {
      case "login-send": return await loginSend(b);
      case "login-verify": return await loginVerify(b);
      case "course": return await course(b);
      case "lesson": return await lesson(b);
      case "file": return await file(b);
      case "progress": return await progress(b);
      case "admin-upload": return await adminUpload(b);
      case "admin-lessons": return await adminLessons(b);
      case "admin-config": return await adminConfig(b);
      default: return j({ error: "unknown action" }, 400);
    }
  } catch (e) {
    console.error("course:", action, String(e));
    return j({ error: "حدث خطأ، جرّب مرّة ثانية" }, 500);
  }
});
