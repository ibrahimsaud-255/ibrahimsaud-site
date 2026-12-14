// ╔══════════════════════════════════════════════════════════════════════╗
// ║  api — دالّة «نظام الجمعيات» على Neon Functions (Node 24)               ║
// ║                                                                        ║
// ║   GET  /                     → فحص الحياة                               ║
// ║   POST /upload?bucket&path    → رفع صورة/ملفّ إلى حاوية media             ║
// ║   GET  /site?s=<slug>|host=<نطاق> → بيانات موقع الجمعيّة (عامّ، يُخزَّن ٦٠ث)  ║
// ║   POST /site/submit {s|host,…}  → نموذج من الموقع ← «الوارد» (عامّ)         ║
// ║   POST /season/me {code,pin}  → «جوّالي»: بيانات المشارك في الموسم (عامّ،   ║
// ║                                  ٢٠ محاولة/١٠ دقائق لكلّ IP)              ║
// ║   POST /season/staff {code,pin} → «جوّال المشرف» · /season/staff/act       ║
// ║                                  {code,pin,act} → منح/بيع/نقاط (يتحقّق الخادم) ║
// ║   POST /season/feed|react|post|upload → «الأخبار» في جوّالي                ║
// ║   POST /season/city {act:here|patt} · /season/city/now → المدينة: حضور الفترة  ║
// ║   GET /reg?t= · POST /reg/upload?t= · /reg/submit → التسجيل العامّ بالرسوم   ║
// ║   GET /guide?t= → دليل وليّ الأمر (المواعيد، الضوابط، الأخبار)              ║
// ║   POST /season/committee {act:expense|task|excuse} → لجنة المشرف           ║
// ║   POST /season/eval {eval:{kind:event|note,…}} → تقييم فعاليّة / ملاحظة اليوم ║
// ║   POST /season/league[/act] · /season/cert · GET /cert?id= → الدوري والشهادات ║
// ║   POST /season/order {code,pin,item} → طلب مسبق من المتجر (يُسلَّم بالكاونتر) ║
// ║   POST /season/push/sub · /season/push/apns[/off] → إشعارات الويب والآيفون  ║
// ║   POST /site-domain {action}  → connect|status|remove: ربط نطاق الجمعيّة   ║
// ║                                  (Cloudflare for SaaS — للمدير فقط)        ║
// ║   POST /charity-pay {action}  → start: رابط دفع تلر (للمدير) ·            ║
// ║                                  check {ref}: يفحص لدى تلر ويمدّد سنة      ║
// ║                                                                        ║
// ║  الهويّة: JWT من Neon Auth يُتحقَّق منه بـJWKS (EdDSA، ١٥ دقيقة).           ║
// ║  القاعدة: DATABASE_URL المحقون (دور المالك، يتجاوز RLS) — لذا كلّ استعلام  ║
// ║  هنا مقيَّد يدويّاً بجمعيّة المستخدم (members.org_id).                     ║
// ║  الدفع: وسيط تلر في خادم حروف (تلر لا يقبل إلا IP مسجّلاً)، والسعر يقرؤه   ║
// ║  الوسيط من shop_products (صنف charity-year) في مشروع الموقع — لا من هنا.  ║
// ╚══════════════════════════════════════════════════════════════════════╝
import { createRemoteJWKSet, jwtVerify, SignJWT, importPKCS8 } from "jose";
import http2 from "node:http2";
import pg from "pg";
import { attachDatabasePool } from "@neon/functions";
import { parseTriggerDelivery } from "@neon/functions/triggers";
import webpush from "web-push";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const ORIGINS = new Set(
  (process.env.CORS_ORIGINS || "https://ibrahimsaud.com,https://www.ibrahimsaud.com,http://localhost:8765,http://127.0.0.1:8765")
    .split(",").map((s) => s.trim()).filter(Boolean),
);
const PAY_PROXY = (process.env.PAY_PROXY_URL || "https://huroofduroos.com/api/pay/digital").replace(/\/$/, "");
const SKU = process.env.CHARITY_SKU || "charity-year";
// الباقات بعدد المشاركين (db/pricing.sql) — السعر نفسه في shop_products لا هنا؛ هنا الحدّ والصنف فقط.
const PLANS: Record<string, { cap: number; sku: string; fsku: string }> = {
  "150": { cap: 150, sku: SKU, fsku: `${SKU}@f150` },
  "400": { cap: 400, sku: `${SKU}@400`, fsku: `${SKU}@f400` },
  max: { cap: Infinity, sku: `${SKU}@max`, fsku: `${SKU}@fmax` },
};
const BUCKET = "media";
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = /^(image\/(webp|png|jpe?g|gif)|application\/pdf)$/;

const jwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL!));
const issuer = new URL(process.env.NEON_AUTH_BASE_URL!).origin;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);
const s3 = new S3Client({ forcePathStyle: true });

type Member = { id: string; org_id: string; role: string; user_id: string; active_org: boolean };

function cors(req: Request): Record<string, string> {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.has(o) ? o : "https://ibrahimsaud.com",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    Vary: "Origin",
  };
}

/** الداخل وعضويّته — من JWT موثَّق، ثمّ صفّه في members. */
async function caller(req: Request): Promise<Member | null> {
  const h = req.headers.get("authorization") || "";
  if (!h.toLowerCase().startsWith("bearer ")) return null;
  let sub: string;
  try {
    const { payload } = await jwtVerify(h.slice(7), jwks, { issuer });
    sub = String(payload.sub || "");
  } catch { return null; }
  if (!/^[0-9a-f-]{36}$/i.test(sub)) return null;
  const { rows } = await pool.query(
    `select m.id, m.org_id, m.role, m.user_id,
            greatest(coalesce(o.paid_until, 'epoch'), o.trial_ends) > now() as active_org
       from members m join orgs o on o.id = m.org_id
      where m.user_id = $1 and m.active limit 1`, [sub]);
  return rows[0] ?? null;
}

async function upload(req: Request, m: Member, J: (b: unknown, s?: number) => Response) {
  if (!m.active_org) return J({ error: "انتهى الاشتراك — جدّد للرفع" }, 402);
  const u = new URL(req.url);
  const bucket = u.searchParams.get("bucket") || "";
  const path = u.searchParams.get("path") || "";
  if (!/^[a-z][a-z0-9-]{2,29}$/.test(bucket)) return J({ error: "حاوية غير صالحة" }, 400);
  const parts = path.split("/");
  if (path.length > 300 || parts.some((p) => !p || p === "." || p === ".." || !/^[\w.\-]+$/.test(p)))
    return J({ error: "مسار غير صالح" }, 400);
  // الكتابة تحت مجلّد جمعيّتك أو مجلّدك الشخصيّ فقط
  if (parts[0] !== m.org_id && parts[0] !== m.user_id) return J({ error: "المسار خارج جمعيّتك" }, 403);
  const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!TYPES.test(type)) return J({ error: "نوع الملفّ غير مسموح (صور أو PDF)" }, 415);
  const body = new Uint8Array(await req.arrayBuffer());
  if (!body.byteLength || body.byteLength > MAX_BYTES) return J({ error: "حجم الملفّ أكبر من ٨ ميجا" }, 413);
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET, Key: `${bucket}/${path}`, Body: body, ContentType: type,
    CacheControl: "public, max-age=31536000, immutable", IfNoneMatch: "*",
  }));
  return J({ path });
}

function randomToken(bytes = 24): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("base64url");
}
async function proxy(path: string, body: unknown) {
  const r = await fetch(`${PAY_PROXY}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`proxy ${path} ${r.status}: ${JSON.stringify(d).slice(0, 200)}`);
  return d as Record<string, string | null | undefined>;
}

async function payQuote(m: Member) {
  const { rows } = await pool.query(
    `select o.plan, o.founder, org_participants(o.id) as participants, founder_seats_left() as seats from orgs o where o.id = $1`, [m.org_id]);
  const r = rows[0] || {};
  return { plan: r.plan || "150", founder: !!r.founder, participants: Number(r.participants) || 0, seats: Number(r.seats) || 0 };
}

async function payStart(m: Member, plan: string, J: (b: unknown, s?: number) => Response) {
  if (m.role !== "admin") return J({ error: "الاشتراك يدفعه المدير التنفيذي" }, 403);
  const P = PLANS[plan] ? plan : "150", q = await payQuote(m);
  if (q.participants > PLANS[P].cap) return J({ error: `عندكم ${q.participants} مشاركاً — اختاروا باقة تتّسع لهم` }, 400);
  const founder = q.founder || q.seats > 0, sku = founder ? PLANS[P].fsku : PLANS[P].sku;
  const id = crypto.randomUUID();
  const cart = `is-ch-${Date.now().toString(36)}-${randomToken(4).replace(/[-_]/g, "x")}`;
  const token = "charity-" + randomToken(18);
  let d;
  try { d = await proxy("create", { sku, cart, orderId: id, token }); }
  catch (e) { console.error("pay create failed", String(e)); return J({ error: "تعذّر فتح صفحة الدفع، جرّب بعد قليل" }, 503); }
  if (!d?.url || !d.amount) return J({ error: "خطأ في بوابة الدفع، جرّب مرّة ثانية" }, 502);
  await pool.query(
    `insert into org_payments (id, org_id, ref, telr_ref, amount, created_by, sku, plan, founder) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, m.org_id, cart, d.ref ?? null, Number(d.amount).toFixed(2), m.user_id, sku, P, founder]);
  return J({ url: d.url });
}

async function payCheck(m: Member, ref: string, J: (b: unknown, s?: number) => Response) {
  if (!/^[0-9a-f-]{36}$/i.test(ref)) return J({ ok: false, message: "مرجع غير صالح" }, 400);
  const { rows } = await pool.query(`select * from org_payments where id = $1 and org_id = $2`, [ref, m.org_id]);
  const p = rows[0];
  if (!p) return J({ ok: false, message: "طلب الدفع غير موجود" }, 404);
  if (p.status === "paid") return J({ ok: true });
  let c;
  try { c = await proxy("check", { cart: p.ref, orderRef: p.telr_ref ?? undefined }); }
  catch (e) { console.error("pay check failed", p.id, String(e)); return J({ ok: false, message: "تعذّر التحقّق الآن — أعد المحاولة بعد دقيقة" }); }
  if (c.status === "paid") {
    if (c.amount != null && Number(c.amount) !== Number(p.amount)) {
      console.error("amount mismatch", p.id, c.amount, p.amount);
      return J({ ok: false, message: "المبلغ لا يطابق — تواصل معنا" });
    }
    await pool.query(`select extend_org_subscription($1)`, [p.ref]);
    return J({ ok: true });
  }
  if (c.status === "failed" || c.status === "cancelled") {
    await pool.query(`update org_payments set status = 'failed' where id = $1 and status = 'pending'`, [p.id]);
    return J({ ok: false, message: c.status === "cancelled" ? "أُلغي الدفع" : "لم يكتمل الدفع" });
  }
  return J({ ok: false, message: "الدفع قيد التأكيد — أعد فتح الصفحة بعد قليل" });
}

/* ═════════ موقع الجمعيّة العامّ — بلا دخول؛ يُفتح من أيّ نطاق (نطاقات الجمعيّات الخاصّة) ═════════ */
const PUB_H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, HOST = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
const hits = new Map<string, number[]>();
function limited(key: string, max: number, ms: number) {
  const now = Date.now(), a = (hits.get(key) || []).filter((t) => now - t < ms);
  a.push(now); hits.set(key, a);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < ms)) hits.delete(k);
  return a.length > max;
}
function siteKey(o: Record<string, unknown>) {
  const s = String(o.s ?? "").toLowerCase().trim(), h = String(o.host ?? "").toLowerCase().trim().replace(/^www\./, "");
  return { s: SLUG.test(s) ? s : "", h: HOST.test(h) ? h : "" };
}
async function sitePublic(req: Request) {
  const u = new URL(req.url), { s, h } = siteKey(Object.fromEntries(u.searchParams));
  const P = (b: unknown, st = 200, cache = "public, max-age=30, s-maxage=60") => Response.json(b, { status: st, headers: { ...PUB_H, "Cache-Control": cache } });
  if (!s && !h) return P({ error: "رابط غير صالح" }, 400, "no-store");
  const { rows } = await pool.query(`select site_public($1, $2) as d`, [s || null, h || null]);
  const d = rows[0]?.d;
  if (!d) return P({ error: "لا يوجد موقع بهذا الرابط" }, 404, "public, max-age=30");
  return P(d);
}
async function siteSubmit(req: Request) {
  const P = (b: unknown, st = 200) => Response.json(b, { status: st, headers: { ...PUB_H, "Cache-Control": "no-store" } });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (limited("sub:" + ip, 6, 10 * 60_000)) return P({ error: "أرسلت طلبات كثيرة — حاول بعد دقائق" }, 429);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (String(b.website ?? "")) return P({ ok: true });                 // فخّ الروبوتات (حقل مخفيّ)
  const { s, h } = siteKey(b);
  const name = String(b.name ?? "").trim(), phone = String(b.phone ?? "").trim(), email = String(b.email ?? "").trim();
  if (!s && !h) return P({ error: "رابط غير صالح" }, 400);
  if (name.length < 2 || name.length > 200) return P({ error: "اكتب الاسم" }, 400);
  if (!phone && !email) return P({ error: "اكتب الجوّال أو البريد للتواصل" }, 400);
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return P({ error: "البريد غير صحيح" }, 400);
  if (phone && !/^[+\d][\d\s-]{6,19}$/.test(phone)) return P({ error: "الجوّال غير صحيح" }, 400);
  try {
    await pool.query(`select site_submit($1, $2, $3::jsonb)`, [s || null, h || null, JSON.stringify({
      kind: b.kind, name, phone, email, message: String(b.message ?? "").slice(0, 4000), ref_title: b.ref_title, program_id: b.program_id,
      payload: b.payload && typeof b.payload === "object" ? b.payload : {} })]);
  } catch (e) {
    const m = String((e as Error).message || "");
    return P({ error: /غير متاح|غير معروف/.test(m) ? m : "تعذّر الإرسال — جرّب مرّة أخرى" }, 400);
  }
  return P({ ok: true });
}

/* ═════════ ربط النطاق الخاصّ (Cloudflare for SaaS) ═════════
 * الجمعيّة تضيف CNAME لـ www.<نطاقها> ← CF_SAAS_TARGET، ونحن نسجّله «اسم مضيف مخصّص» في منطقتنا على كلاودفلير
 * فتصدر شهادته تلقائياً، وعامل sites-worker يقدّم الموقع (site.js يتعرّف على الجمعيّة من اسم المضيف).
 * بلا CF_API_TOKEN/CF_ZONE_ID ← { configured:false } ولا شيء ينكسر. */
const CF = { token: process.env.CF_API_TOKEN || "", zone: process.env.CF_ZONE_ID || "", target: process.env.CF_SAAS_TARGET || "" };
async function cfApi(path: string, init: RequestInit = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/zones/${CF.zone}${path}`, { ...init, headers: { Authorization: `Bearer ${CF.token}`, "Content-Type": "application/json" } });
  const d = (await r.json().catch(() => ({}))) as { success?: boolean; result?: any; errors?: { message: string }[] };
  if (!d.success) throw new Error((d.errors || []).map((e) => e.message).join("، ") || "Cloudflare " + r.status);
  return d.result;
}
function cfState(h: any) {
  if (!h) return { stage: "none" };
  const ssl = h.ssl?.status || "", st = h.status || "";
  const live = st === "active" && ssl === "active";
  return { stage: live ? "live" : st === "active" ? "ssl" : "dns", status: st, ssl, errors: [...(h.verification_errors || []), ...(h.ssl?.validation_errors || []).map((e: any) => e.message)].filter(Boolean).slice(0, 3) };
}
async function siteDomain(req: Request, m: Member, J: (b: unknown, s?: number) => Response) {
  if (m.role !== "admin") return J({ error: "ربط النطاق للمدير التنفيذي" }, 403);
  if (!CF.token || !CF.zone || !CF.target) return J({ configured: false });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const { rows } = await pool.query(`select domain from orgs where id = $1`, [m.org_id]);
  const dom = String(rows[0]?.domain || "");
  if (!dom) return J({ error: "احفظ النطاق أولاً" }, 400);
  const host = "www." + dom;
  const find = async () => ((await cfApi(`/custom_hostnames?hostname=${encodeURIComponent(host)}`)) || [])[0];
  let h = await find();
  if (b.action === "connect" && !h) {
    h = await cfApi(`/custom_hostnames`, { method: "POST", body: JSON.stringify({ hostname: host, ssl: { method: "http", type: "dv", settings: { min_tls_version: "1.2" } } }) });
  } else if (b.action === "remove") {
    if (h) await cfApi(`/custom_hostnames/${h.id}`, { method: "DELETE" });
    return J({ configured: true, host, target: CF.target, stage: "none" });
  }
  return J({ configured: true, host, target: CF.target, ...cfState(h) });
}

/* «جوّالي»: المشارك يدخل برمز الموسم ورمزه السرّيّ — حدّ للمحاولات حتى لا تُخمَّن الرموز */
async function seasonMe(req: Request) {
  const P = (b: unknown, st = 200) => Response.json(b, { status: st, headers: { ...PUB_H, "Cache-Control": "no-store" } });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (limited("sm:" + ip, 20, 10 * 60_000)) return P({ error: "محاولات كثيرة — انتظر قليلاً ثمّ أعد المحاولة" }, 429);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(b.code ?? "").trim().toUpperCase(), pin = String(b.pin ?? "").trim();
  if (!/^[A-Z0-9]{6}$/.test(code) || !/^\d{6}$/.test(pin)) return P({ error: "تأكّد من رمز الموسم (٦ أحرف) ورمزك (٦ أرقام)" }, 400);
  const { rows } = await pool.query(`select season_portal($1, $2) as d`, [code, pin]);
  const d = rows[0]?.d;
  if (!d) return P({ error: "لا يوجد موسم بهذا الرمز" }, 404);
  if (d.error === "pin") return P({ error: "الرمز السرّيّ غير صحيح" }, 403);
  const st = await pool.query(`select season_portal_settings($1) as s`, [code]);
  d.season.settings = st.rows[0]?.s || {};
  return P(d);
}
/* «جوّال المشرف»: الدخول برمز الموسم + رمز المشرف، والإجراءات يتحقّق منها الخادم (الحدود والمرحلة والصلاحيّة) */
async function seasonStaff(req: Request, act: boolean) {
  const P = (b: unknown, st = 200) => Response.json(b, { status: st, headers: { ...PUB_H, "Cache-Control": "no-store" } });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (act ? limited("sa:" + ip, 150, 60_000) : limited("ss:" + ip, 20, 10 * 60_000)) return P({ error: "محاولات كثيرة — انتظر قليلاً" }, 429);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(b.code ?? "").trim().toUpperCase(), pin = String(b.pin ?? "").trim();
  if (!/^[A-Z0-9]{6}$/.test(code) || !/^\d{6}$/.test(pin)) return P({ error: "تأكّد من رمز الموسم ورمزك" }, 400);
  if (!act) {
    const { rows } = await pool.query(`select season_staff_portal($1, $2) as d`, [code, pin]);
    const d = rows[0]?.d;
    if (!d) return P({ error: "لا يوجد موسم بهذا الرمز" }, 404);
    if (d.error === "pin") { limited("ss:" + ip, 20, 10 * 60_000); return P({ error: "رمز المشرف غير صحيح" }, 403); }
    return P(d);
  }
  const a = b.act && typeof b.act === "object" ? b.act : {};
  try {
    const { rows } = await pool.query(`select season_staff_act($1, $2, $3::jsonb) as r`, [code, pin, JSON.stringify(a)]);
    return P(rows[0]?.r || { ok: true });
  } catch (e) {
    const m = String((e as Error).message || "");
    return P({ error: /[\u0600-\u06FF]/.test(m) ? m.replace(/^.*?ERROR:\s*/, "") : "تعذّر الإجراء" }, 400);
  }
}

/* «الأخبار»: القراءة والتفاعل للطالب والمشرف، والنشر ورفع الصور للمشرف */
async function seasonFeed(req: Request, route: string) {
  const P = (b: unknown, st = 200) => Response.json(b, { status: st, headers: { ...PUB_H, "Cache-Control": "no-store" } });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (limited("sf:" + ip, 240, 60_000)) return P({ error: "محاولات كثيرة — انتظر قليلاً" }, 429);
  const u = new URL(req.url);
  if (route === "/season/upload") {
    const code = String(u.searchParams.get("code") || "").toUpperCase(), pin = String(u.searchParams.get("pin") || "");
    if (!/^[A-Z0-9]{6}$/.test(code) || !/^\d{6}$/.test(pin)) return P({ error: "الدخول غير صالح" }, 400);
    if (limited("su:" + ip, 30, 10 * 60_000)) return P({ error: "صور كثيرة — انتظر قليلاً" }, 429);
    const { rows } = await pool.query(`select season_staff_org($1, $2) as o`, [code, pin]);
    const org = rows[0]?.o; if (!org) return P({ error: "الدخول غير صالح" }, 403);
    const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!/^image\/(webp|jpeg|png)$/.test(type)) return P({ error: "صورة فقط" }, 415);
    const body = new Uint8Array(await req.arrayBuffer());
    if (!body.byteLength || body.byteLength > 3 * 1024 * 1024) return P({ error: "الصورة أكبر من ٣ ميجا" }, 413);
    const key = `site-media/${org}/season/${Date.now().toString(36)}-${randomToken(6)}.${type.split("/")[1].replace("jpeg", "jpg")}`;
    await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: type, CacheControl: "public, max-age=31536000, immutable", IfNoneMatch: "*" }));
    return P({ path: key });
  }
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(b.code ?? "").trim().toUpperCase(), pin = String(b.pin ?? "").trim(), as = b.as === "staff" ? "staff" : "me";
  if (!/^[A-Z0-9]{6}$/.test(code) || !/^\d{6}$/.test(pin)) return P({ error: "الدخول غير صالح" }, 400);
  try {
    if (route === "/season/feed") { const { rows } = await pool.query(`select season_feed($1, $2, $3) as d`, [code, pin, as]); const d = rows[0]?.d; return d ? P(d) : P({ error: "الدخول غير صالح" }, 403); }
    if (route === "/season/react") { const { rows } = await pool.query(`select season_react($1, $2, $3, $4::uuid) as d`, [code, pin, as, String(b.post ?? "")]); return P(rows[0]?.d); }
    if (route === "/season/post") { const { rows } = await pool.query(`select season_staff_post($1, $2, $3::jsonb) as d`, [code, pin, JSON.stringify(b.post || {})]); return P(rows[0]?.d); }
    if (route === "/season/transfer") { const { rows } = await pool.query(`select season_transfer($1, $2, $3::int, $4::int, $5, $6::boolean) as d`, [code, pin, Number(b.to) || 0, Number(b.amount) || 0, String(b.note ?? "").slice(0, 60), b.dry === true]); return P(rows[0]?.d); }
    if (route === "/season/item") { const { rows } = await pool.query(`select season_staff_item($1, $2, $3::jsonb) as d`, [code, pin, JSON.stringify(b.item && typeof b.item === "object" ? b.item : {})]); return P(rows[0]?.d); }
    if (route === "/season/league") { const { rows } = await pool.query(`select season_league_me($1, $2, $3) as d`, [code, pin, as]); return P(rows[0]?.d); }
    if (route === "/season/league/act") { const { rows } = await pool.query(`select season_league_act($1, $2, $3::jsonb) as d`, [code, pin, JSON.stringify(b.act && typeof b.act === "object" ? b.act : {})]); return P(rows[0]?.d); }
    if (route === "/season/cert") { const { rows } = await pool.query(`select season_cert_issue($1, $2, $3::jsonb) as d`, [code, pin, JSON.stringify(b.cert && typeof b.cert === "object" ? b.cert : {})]); return P(rows[0]?.d); }
    if (route === "/season/eval") { const { rows } = await pool.query(`select season_eval_add($1, $2, $3::jsonb) as d`, [code, pin, JSON.stringify(b.eval && typeof b.eval === "object" ? b.eval : {})]); return P(rows[0]?.d); }
    if (route === "/season/committee") { const { rows } = await pool.query(`select season_committee_act($1, $2, $3::jsonb) as d`, [code, pin, JSON.stringify(b.act && typeof b.act === "object" ? b.act : {})]); return P(rows[0]?.d); }
    if (route === "/season/city") { const { rows } = await pool.query(`select season_city_act($1, $2, $3::jsonb) as d`, [code, pin, JSON.stringify(b.act && typeof b.act === "object" ? b.act : {})]); return P(rows[0]?.d); }
    if (route === "/season/city/now") { const { rows } = await pool.query(`select season_city_now($1, $2) as d`, [code, pin]); return P(rows[0]?.d); }
    if (route === "/season/order") { const { rows } = await pool.query(`select season_order($1, $2, $3::uuid) as d`, [code, pin, String(b.item ?? "")]); return P(rows[0]?.d); }
    if (route === "/season/checkin") { const { rows } = await pool.query(`select season_checkin($1, $2, $3::int) as d`, [code, pin, Number(b.no) || 0]); return P(rows[0]?.d); }
    if (route === "/season/avatar") { const { rows } = await pool.query(`select season_set_avatar($1, $2, $3, $4::jsonb) as d`, [code, pin, as, JSON.stringify(b.avatar && typeof b.avatar === "object" ? b.avatar : {})]); return P(rows[0]?.d); }
    if (route === "/season/member") { const { rows } = await pool.query(`select season_staff_member($1, $2, $3::int) as d`, [code, pin, Number(b.no) || 0]); return P(rows[0]?.d); }
    if (route === "/season/surveys") { const { rows } = await pool.query(`select season_surveys_for($1, $2, $3) as d`, [code, pin, as]); const d = rows[0]?.d; return d ? P(d) : P({ error: "الدخول غير صالح" }, 403); }
    if (route === "/season/survey") { const { rows } = await pool.query(`select season_survey_answer($1, $2, $3, $4::uuid, $5::jsonb) as d`, [code, pin, as, String(b.survey ?? ""), JSON.stringify(b.answers || {})]); return P(rows[0]?.d); }
  } catch (e) {
    const m = String((e as Error).message || "");
    return P({ error: /[\u0600-\u06FF]/.test(m) ? m : "تعذّر الإجراء" }, 400);
  }
  return P({ error: "غير موجود" }, 404);
}

/* استبيان أولياء الأمور برابط عامّ (بلا دخول): GET /survey?t=  و POST /survey/submit {t, answers} */
async function publicSurvey(req: Request, route: string) {
  const P = (b: unknown, st = 200) => Response.json(b, { status: st, headers: { ...PUB_H, "Cache-Control": "no-store" } });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (limited("pv:" + ip, 60, 60_000)) return P({ error: "طلبات كثيرة — انتظر قليلاً" }, 429);
  if (route === "/survey") {
    const t = new URL(req.url).searchParams.get("t") || "";
    if (!/^[a-f0-9]{16}$/.test(t)) return P({ error: "الرابط غير صالح" }, 400);
    const { rows } = await pool.query(`select survey_public($1) as d`, [t]);
    return rows[0]?.d ? P(rows[0].d) : P({ error: "الاستبيان غير موجود" }, 404);
  }
  if (req.method !== "POST") return P({ error: "POST فقط" }, 405);
  if (limited("ps:" + ip, 5, 10 * 60_000)) return P({ error: "أُرسلت إجابات كثيرة من هذا الجهاز — شكراً لك" }, 429);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const t = String(b.t ?? "");
  if (!/^[a-f0-9]{16}$/.test(t)) return P({ error: "الرابط غير صالح" }, 400);
  try { const { rows } = await pool.query(`select survey_public_submit($1, $2::jsonb) as d`, [t, JSON.stringify(b.answers || {})]); return P(rows[0]?.d); }
  catch (e) { const m = String((e as Error).message || ""); return P({ error: /[\u0600-\u06FF]/.test(m) ? m : "تعذّر الإرسال" }, 400); }
}

/* التسجيل العامّ في الموسم (وليّ الأمر برابط فيه رمز سرّيّ):
 *   GET /reg?t= ← بيانات الموسم والرسوم والحساب البنكيّ · POST /reg/upload?t= ← صورة إيصال التحويل · POST /reg/submit {t, …} */
async function publicReg(req: Request, route: string) {
  const P = (b: unknown, st = 200) => Response.json(b, { status: st, headers: { ...PUB_H, "Cache-Control": "no-store" } });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (limited("rg:" + ip, 60, 60_000)) return P({ error: "طلبات كثيرة — انتظر قليلاً" }, 429);
  const u = new URL(req.url), tq = String(u.searchParams.get("t") || "");
  if (route === "/guide") {
    if (!/^[A-Za-z0-9]{16,40}$/.test(tq)) return P({ error: "الرابط غير صالح" }, 400);
    const { rows } = await pool.query(`select season_guide($1) as d`, [tq]);
    return rows[0]?.d ? P(rows[0].d) : P({ error: "الرابط غير صالح" }, 404);
  }
  if (route === "/reg") {
    if (!/^[A-Za-z0-9]{16,40}$/.test(tq)) return P({ error: "الرابط غير صالح" }, 400);
    const { rows } = await pool.query(`select season_reg_info($1) as d`, [tq]);
    return rows[0]?.d ? P(rows[0].d) : P({ error: "الرابط غير صالح" }, 404);
  }
  if (req.method !== "POST") return P({ error: "POST فقط" }, 405);
  if (route === "/reg/upload") {
    if (!/^[A-Za-z0-9]{16,40}$/.test(tq)) return P({ error: "الرابط غير صالح" }, 400);
    if (limited("ru:" + ip, 12, 10 * 60_000)) return P({ error: "ملفّات كثيرة — انتظر قليلاً" }, 429);
    const { rows } = await pool.query(`select season_reg_org($1) as o`, [tq]);
    const org = rows[0]?.o; if (!org) return P({ error: "التسجيل مغلق" }, 403);
    const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!/^(image\/(webp|jpeg|png)|application\/pdf)$/.test(type)) return P({ error: "صورة أو PDF فقط" }, 415);
    const body = new Uint8Array(await req.arrayBuffer());
    if (!body.byteLength || body.byteLength > 4 * 1024 * 1024) return P({ error: "الملفّ أكبر من ٤ ميجا" }, 413);
    const ext = type === "application/pdf" ? "pdf" : type.split("/")[1].replace("jpeg", "jpg");
    const key = `site-media/${org}/reg/${Date.now().toString(36)}-${randomToken(10)}.${ext}`;
    await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: type, CacheControl: "private, max-age=0", IfNoneMatch: "*" }));
    return P({ path: key });
  }
  if (limited("rs:" + ip, 8, 10 * 60_000)) return P({ error: "أُرسلت طلبات كثيرة من هذا الجهاز" }, 429);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const t = String(b.t ?? "");
  if (!/^[A-Za-z0-9]{16,40}$/.test(t)) return P({ error: "الرابط غير صالح" }, 400);
  try { const { rows } = await pool.query(`select season_reg_submit($1, $2::jsonb) as d`, [t, JSON.stringify(b)]); return P(rows[0]?.d); }
  catch (e) { const m = String((e as Error).message || ""); return P({ error: /[\u0600-\u06FF]/.test(m) ? m : "تعذّر الإرسال" }, 400); }
}

/* أسئلة ألعاب القاعات (خلية الحروف، من سيربح المليون) — للمشرف برمزه فقط، دفعةً صغيرة لكلّ جولة */
const normA = (x: string) => String(x || "").trim().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
async function seasonQuestions(req: Request) {
  const P = (b: unknown, st = 200) => Response.json(b, { status: st, headers: { ...PUB_H, "Cache-Control": "no-store" } });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (limited("sq:" + ip, 60, 60_000)) return P({ error: "طلبات كثيرة — انتظر قليلاً" }, 429);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(b.code ?? "").trim().toUpperCase(), pin = String(b.pin ?? "").trim();
  if (!/^[A-Z0-9]{6}$/.test(code) || !/^\d{6}$/.test(pin)) return P({ error: "الدخول غير صالح" }, 400);
  const ok = await pool.query(`select season_staff_org($1, $2) as o`, [code, pin]);
  if (!ok.rows[0]?.o) return P({ error: "رمز المشرف غير صحيح" }, 403);
  const mode = String(b.mode || ""), grade = Number(b.grade) || 0, subject = String(b.subject || "").replace(/[^a-z-]/g, ""), topic = String(b.topic || "").replace(/[^a-z_]/g, "");
  const src = b.src === "curriculum" ? "curriculum" : "cultural";
  if (mode === "catalog") {
    const cur = await pool.query(`select grade, subject, max(subj_ar) ar, count(*)::int n from game_questions where src='curriculum' group by 1, 2 order by 1, 4 desc`);
    const cul = await pool.query(`select topic, count(*)::int n from game_questions where src='cultural' group by 1 order by 2 desc`);
    return P({ curriculum: cur.rows, cultural: cul.rows });
  }
  const where: string[] = ["src = $1"], args: unknown[] = [src];
  if (src === "curriculum") {
    if (grade) { args.push(grade); where.push(`grade = $${args.length}`); }
    if (subject) { args.push(subject); where.push(`subject = $${args.length}`); }
  } else if (topic) { args.push(topic); where.push(`topic = $${args.length}`); }
  const W = where.join(" and ");
  if (mode === "letters") {
    const r = await pool.query(`select id, q, ans, letter, opts, ci from game_questions where ${W} order by random() limit 160`, args);
    return P({ q: r.rows });
  }
  if (mode === "mcq") {
    const out: unknown[] = [];
    for (const d of ["easy", "medium", "hard"]) {
      const r = await pool.query(`select id, q, ans, letter, topic, opts, ci from game_questions where ${W} and diff = $${args.length + 1} order by random() limit 8`, [...args, d]);
      let rows = r.rows;
      if (rows.length < 5) { const more = await pool.query(`select id, q, ans, letter, topic, opts, ci from game_questions where ${W} order by random() limit 8`, args); rows = rows.concat(more.rows); }
      let got = 0;
      for (const q of rows) {
        if (got >= 5) break;
        if (q.opts && Array.isArray(q.opts) && q.opts.length === 4) { out.push({ q: q.q, o: q.opts, c: q.ci, d }); got++; continue; }
        const dist = await pool.query(`select ans from game_questions where src='cultural' and id <> $1 and (letter = $2 or topic = $3) order by (letter = $2 and topic = $3) desc, (letter = $2) desc, random() limit 12`, [q.id, q.letter, q.topic]);
        const used = new Set([normA(q.ans)]), opts: string[] = [];
        for (const x of dist.rows) { const k = normA(x.ans); if (!used.has(k) && opts.length < 3) { used.add(k); opts.push(String(x.ans).trim()); } }
        if (opts.length < 3) continue;
        const ci = Math.floor(Math.random() * 4); opts.splice(ci, 0, String(q.ans).trim());
        out.push({ q: q.q, o: opts, c: ci, d }); got++;
      }
    }
    return P({ q: out });
  }
  return P({ error: "نمط غير معروف" }, 400);
}

/* ═════════ «جوّالي»: الإشعارات الحقيقيّة (Web Push) — تصل والجوال مقفل بعد إضافة «جوّالي» للشاشة الرئيسيّة ═════════
 * POST /season/push/sub {code,pin,as,sub}  ·  POST /season/push/unsub {endpoint}  ·  GET /season/push/key
 * POST /cron ← مهمّة Neon كلّ دقيقة (neon.ts: triggers.push-tick): الأذان بتوقيت مدينة الموسم، النشاط قبل ١٠ دقائق، الأخبار، العملات.
 * كلّ إشعار يُسجَّل في season_push_log بمفتاح فريد فلا يتكرّر حتى لو تأخّرت المهمّة أو تكرّرت. */
const VAPID_PUBLIC = process.env.VAPID_PUBLIC || "", VAPID_PRIVATE = process.env.VAPID_PRIVATE || "";
if (VAPID_PUBLIC && VAPID_PRIVATE) webpush.setVapidDetails("mailto:noreply@ibrahimsaud.com", VAPID_PUBLIC, VAPID_PRIVATE);
const PCITY: Record<string, [number, number]> = { "الرياض": [24.7136, 46.6753], "جدة": [21.4858, 39.1925], "مكة المكرمة": [21.3891, 39.8579], "المدينة المنورة": [24.5247, 39.5692], "الدمام": [26.4207, 50.0888], "الخبر": [26.2794, 50.2083],
  "الأحساء": [25.3833, 49.5867], "القطيف": [26.5196, 50.0115], "الجبيل": [27.0046, 49.646], "الطائف": [21.2703, 40.4158], "أبها": [18.2164, 42.5053], "خميس مشيط": [18.3, 42.7333], "تبوك": [28.3838, 36.555],
  "حائل": [27.5114, 41.69], "بريدة": [26.326, 43.975], "عنيزة": [26.0844, 43.9935], "جازان": [16.8892, 42.5511], "نجران": [17.5656, 44.2289], "الباحة": [20.0129, 41.4677], "سكاكا": [29.9697, 40.2064], "عرعر": [30.9753, 41.0381], "ينبع": [24.0895, 38.0618] };
/* مواقيت أمّ القرى — نفس معادلة «جوّالي» (jawwali.js) بتوقيت الرياض +٣؛ يُرجع أوقات UTC */
function prayerTimes(ymd: string, lat: number, lng: number): [string, Date][] {
  const rad = (d: number) => d * Math.PI / 180, deg = (r: number) => r * 180 / Math.PI;
  const [y, m, dd] = ymd.split("-").map(Number), A = Math.floor((14 - m) / 12), yy = y + 4800 - A, mm = m + 12 * A - 3;
  const jd = dd + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  const d = jd - 2451545, g = rad((357.529 + .98560028 * d) % 360), q = ((280.459 + .98564736 * d) % 360 + 360) % 360;
  const L = rad(q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)), e = rad(23.439 - .00000036 * d);
  const RA = ((deg(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))) / 15) % 24 + 24) % 24, dec = Math.asin(Math.sin(e) * Math.sin(L));
  let eqt = q / 15 - RA; if (eqt > 12) eqt -= 24; if (eqt < -12) eqt += 24;
  const noon = 12 + 3 - lng / 15 - eqt, la = rad(lat);
  const T = (a: number) => deg(Math.acos((-Math.sin(rad(a)) - Math.sin(dec) * Math.sin(la)) / (Math.cos(dec) * Math.cos(la)))) / 15;
  const asrA = -deg(Math.atan(1 / (1 + Math.tan(Math.abs(la - dec)))));
  let ramadan = false; try { ramadan = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", timeZone: "Asia/Riyadh" }).format(new Date(Date.UTC(y, m - 1, dd, 9))) === "9"; } catch { /* */ }
  const base = Date.UTC(y, m - 1, dd) - 3 * 3600e3, H = (h: number) => new Date(base + Math.round(h * 60) * 60000), mag = noon + T(.833);
  return [["الفجر", H(noon - T(18.5))], ["الظهر", H(noon + 2 / 60)], ["العصر", H(noon + T(asrA))], ["المغرب", H(mag)], ["العشاء", H(mag + (ramadan ? 2 : 1.5))]];
}
const riyadhDay = (t: number) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
async function pushOnce(key: string): Promise<boolean> {
  const r = await pool.query(`insert into season_push_log(key) values ($1) on conflict do nothing returning key`, [key]);
  return r.rowCount === 1;
}
/* ── APNs (تطبيق «جوّالي» للآيفون): HTTP/2 + JWT (ES256) من مفتاح ‎.p8 — المتغيّرات: APNS_KEY_ID, APNS_TEAM_ID, APNS_KEY_B64 (الملفّ base64), APNS_TOPIC
 * الأذان بصوت adhan.caf (٢٧٫٥ ثانية، داخل حزمة التطبيق) ومستوى «حسّاس للوقت» فيصل والجوال مقفل حتى مع التركيز. */
const APNS_KEY_ID = process.env.APNS_KEY_ID || "", APNS_TEAM_ID = process.env.APNS_TEAM_ID || "", APNS_TOPIC = process.env.APNS_TOPIC || "com.ibrahimsaud.jawwali";
const APNS_KEY = process.env.APNS_KEY_B64 ? Buffer.from(process.env.APNS_KEY_B64, "base64").toString("utf8") : "";
const APNS_READY = !!(APNS_KEY_ID && APNS_TEAM_ID && APNS_KEY);
let apnsJwt = { t: "", at: 0 };
async function apnsToken() {
  if (apnsJwt.t && Date.now() - apnsJwt.at < 40 * 60e3) return apnsJwt.t;   // آبل: يُجدَّد بين ٢٠ و٦٠ دقيقة
  const key = await importPKCS8(APNS_KEY, "ES256");
  apnsJwt = { t: await new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: APNS_KEY_ID }).setIssuer(APNS_TEAM_ID).setIssuedAt().sign(key), at: Date.now() };
  return apnsJwt.t;
}
const apnsConns: Record<string, http2.ClientHttp2Session> = {};
function apnsConn(env: string) {
  const host = env === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  let c = apnsConns[env];
  if (!c || c.closed || c.destroyed) { c = http2.connect(host); c.on("error", () => { delete apnsConns[env]; }); c.on("goaway", () => { delete apnsConns[env]; }); c.unref(); apnsConns[env] = c; }
  return c;
}
function apnsSend(token: string, env: string, body: string, collapse: string, jwt: string): Promise<{ status: number; reason?: string }> {
  return new Promise(res => {
    let st = 0, data = "";
    const h: Record<string, string | number> = { ":method": "POST", ":path": "/3/device/" + token, authorization: "bearer " + jwt, "apns-topic": APNS_TOPIC,
      "apns-push-type": "alert", "apns-priority": 10, "apns-expiration": Math.floor(Date.now() / 1000) + 3600 };
    if (collapse) h["apns-collapse-id"] = collapse.slice(0, 64);
    let r: http2.ClientHttp2Stream;
    try { r = apnsConn(env).request(h); } catch (e) { res({ status: 0, reason: String(e).slice(0, 80) }); return; }
    r.setTimeout(10000, () => { r.close(); res({ status: 0, reason: "timeout" }); });
    r.on("response", x => { st = Number(x[":status"]); });
    r.on("data", d => { data += d; });
    r.on("end", () => { let reason; try { reason = JSON.parse(data).reason; } catch { /* */ } res({ status: st, reason }); });
    r.on("error", e => res({ status: 0, reason: String(e).slice(0, 80) }));
    r.end(body);
  });
}
type Sub = { endpoint?: string; p256dh?: string; auth?: string; token?: string; env?: string; member_id?: string; staff_id?: string; stage?: string };
async function pushTo(subs: Sub[], msg: Record<string, unknown>) {
  let ok = 0;
  const ios = subs.filter(s => s.token), web = subs.filter(s => s.endpoint);
  if (ios.length && APNS_READY) {
    const jwt = await apnsToken(), adhan = !!msg.adhan;
    const body = JSON.stringify({ aps: { alert: { title: msg.title, body: msg.body }, sound: adhan ? "adhan.caf" : "default", "thread-id": String(msg.tag || "jawwali").replace(/-.*/, ""),
      "interruption-level": adhan ? "time-sensitive" : "active", "relevance-score": adhan ? 1 : 0.5 }, url: msg.url || "./" });
    await Promise.all(ios.map(async s => {
      const r = await apnsSend(String(s.token), String(s.env), body, String(msg.tag || ""), jwt);
      if (r.status === 200) ok++;
      else if (r.status === 410 || (r.status === 400 && /BadDeviceToken|DeviceTokenNotForTopic/.test(r.reason || ""))) await pool.query(`delete from season_push_apns where token = $1`, [s.token]);
      else console.error("apns:", r.status, r.reason);
    }));
  }
  if (!VAPID_PRIVATE) return ok;
  await Promise.all((web as { endpoint: string; p256dh: string; auth: string }[]).map(async s => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 3600, urgency: "high" }); ok++; }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await pool.query(`delete from season_push_subs where endpoint = $1`, [s.endpoint]); else console.error("push:", code, String(e).slice(0, 160)); }
  }));
  return ok;
}
async function pushTick(now = Date.now()) {
  if (!VAPID_PRIVATE && !APNS_READY) return { skipped: "no-keys" };
  const out = { adhan: 0, soon: 0, posts: 0, coins: 0 };
  const seasons = (await pool.query(`select s.id, s.name, coalesce(s.settings->>'city', 'الرياض') city from seasons s where (exists (select 1 from season_push_subs p where p.season_id = s.id) or exists (select 1 from season_push_apns a where a.season_id = s.id)) and s.phase <> 'done'`)).rows;
  const today = riyadhDay(now);
  for (const s of seasons) {
    const subs: Sub[] = [...(await pool.query(`select endpoint, p256dh, auth, member_id, staff_id, stage from season_push_subs where season_id = $1`, [s.id])).rows,
      ...(await pool.query(`select token, env, member_id, staff_id, stage from season_push_apns where season_id = $1`, [s.id])).rows];
    // الأذان: عند دخول الوقت (حتى ٣ دقائق تأخير للمهمّة)
    const [la, ln] = PCITY[s.city] || PCITY["الرياض"];
    for (const [name, t] of prayerTimes(today, la, ln)) {
      const diff = now - t.getTime();
      if (diff >= 0 && diff < 180000 && await pushOnce(`adhan:${s.id}:${today}:${name}`))
        out.adhan += await pushTo(subs, { title: `حان الآن وقت صلاة ${name}`, body: `حيّ على الصلاة — ${s.city}`, tag: "adhan", url: "./?open=pray", adhan: true });
    }
    // النشاط القادم خلال ١٠ دقائق (حسب المرحلة)
    const dowR = new Date(now + 3 * 3600e3).getUTCDay();   // الأنشطة المؤرّخة اليوم + المتكرّرة أسبوعياً في هذا اليوم
    const soon = (await pool.query(`select id, title, place, stage, starts, kind from season_schedule where season_id = $1 and starts is not null and (day = $2::date or (repeat_dow = $3 and day <= $2::date))`, [s.id, today, dowR])).rows;
    for (const a of soon) {
      const [hh, mi] = String(a.starts).split(":").map(Number), at = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10), hh - 3, mi);
      if (at - now > 0 && at - now <= 600000 && await pushOnce(`soon:${a.id}:${today}`)) {
        const who = subs.filter(x => !a.stage || x.staff_id || x.stage === a.stage);
        out.soon += await pushTo(who, { title: `${a.kind === "trip" ? "🚌 " : ""}بعد ${Math.max(1, Math.round((at - now) / 60000))} دقائق: ${a.title}`, body: a.place ? `📍 ${a.place}` : s.name, tag: "soon-" + a.id, url: "./?open=cal" });
      }
    }
    // الأخبار المنشورة في آخر ١٠ دقائق
    const posts = (await pool.query(`select id, kind, title from season_posts where season_id = $1 and publish_at <= now() and publish_at > now() - interval '10 minutes'`, [s.id])).rows;
    for (const p of posts) if (await pushOnce(`post:${p.id}`))
      out.posts += await pushTo(subs, { title: p.kind === "honor" ? "🏅 تكريم جديد" : p.kind === "teaser" ? "👀 قريباً…" : "📰 خبر جديد", body: p.title, tag: "post-" + p.id, url: "./?open=news" });
    // العملات: لصاحبها فقط
    const coins = (await pool.query(`select c.id, c.member_id, c.amount, c.reason from season_coins c where c.season_id = $1 and c.amount > 0 and c.created_at > now() - interval '10 minutes'`, [s.id])).rows;
    for (const c of coins) {
      const mine = subs.filter(x => x.member_id === c.member_id); if (!mine.length) continue;
      if (await pushOnce(`coin:${c.id}`)) out.coins += await pushTo(mine, { title: `+${c.amount} عملة 🎉`, body: c.reason || "أُضيفت إلى رصيدك", tag: "coin", url: "./?open=bank" });
    }
  }
  await pool.query(`delete from season_push_log where at < now() - interval '3 days'`);
  return out;
}
/* الرواتب: الإدارة تحدّد المبلغ والأيّام والوقت (settings.salary) — تُدفع مرّة في اليوم المحدّد خلال ١٥ دقيقة من الوقت، لكلّ المشاركين أو مرحلة.
   تُسجَّل عملات بسبب «راتب» فيصل إشعار العملات لصاحبها تلقائياً في الدورة التالية. */
async function payrollTick(now = Date.now()) {
  const rs = (await pool.query(`select id, org_id, settings->'salary' sal from seasons where phase = 'run' and coalesce((settings->'salary'->>'on')::boolean, false)`)).rows;
  let paid = 0;
  const r = new Date(now + 3 * 3600e3), today = r.toISOString().slice(0, 10), dow = r.getUTCDay(), mins = r.getUTCHours() * 60 + r.getUTCMinutes();
  for (const s of rs) {
    const sal = s.sal || {}, amt = Math.max(1, Math.min(1000, Number(sal.amount) || 0)), days: number[] = Array.isArray(sal.days) ? sal.days.map(Number) : [];
    const [hh, mi] = String(sal.time || "17:00").split(":").map(Number), at = (hh || 0) * 60 + (mi || 0);
    if (!Number(sal.amount) || !days.includes(dow) || mins < at || mins > at + 15) continue;
    if (!(await pushOnce(`salary:${s.id}:${today}`))) continue;
    const label = String(sal.label || "راتب").slice(0, 40), stage = String(sal.stage || "");
    const ins = await pool.query(`insert into season_coins(org_id, season_id, member_id, amount, reason) select org_id, season_id, id, $2, $3 from season_members where season_id = $1 and ($4 = '' or stage = $4)`, [s.id, amt, label, stage]);
    paid += ins.rowCount || 0;
  }
  return paid;
}
async function seasonPush(req: Request, route: string) {
  const P = (b: unknown, st = 200) => Response.json(b, { status: st, headers: { ...PUB_H, "Cache-Control": "no-store" } });
  if (route === "/season/push/key") return P({ key: VAPID_PUBLIC });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";
  if (limited("sp:" + ip, 30, 60_000)) return P({ error: "طلبات كثيرة" }, 429);
  const b = (await req.json().catch(() => ({}))) as Record<string, any>;
  if (route === "/season/push/apns/off") { await pool.query(`delete from season_push_apns where token = $1`, [String(b.token || "").toLowerCase()]); return P({ ok: true }); }
  if (route === "/season/push/apns") {
    const code = String(b.code ?? "").trim().toUpperCase(), pin = String(b.pin ?? "").trim(), as = b.as === "staff" ? "staff" : "me", token = String(b.token || "").toLowerCase();
    if (!/^[A-Z0-9]{6}$/.test(code) || !/^\d{6}$/.test(pin)) return P({ error: "الدخول غير صالح" }, 400);
    if (!/^[0-9a-f]{64,200}$/.test(token)) return P({ error: "رمز جهاز غير صالح" }, 400);
    try { const { rows } = await pool.query(`select season_apns_subscribe($1, $2, $3, $4, $5) as d`, [code, pin, as, token, b.env === "sandbox" ? "sandbox" : "production"]); return P(rows[0]?.d); }
    catch (e) { const m = String((e as Error).message || ""); return P({ error: /[؀-ۿ]/.test(m) ? m : "تعذّر الاشتراك" }, 400); }
  }
  if (route === "/season/push/unsub") { await pool.query(`delete from season_push_subs where endpoint = $1`, [String(b.endpoint || "")]); return P({ ok: true }); }
  const code = String(b.code ?? "").trim().toUpperCase(), pin = String(b.pin ?? "").trim(), as = b.as === "staff" ? "staff" : "me", s = b.sub || {};
  if (!/^[A-Z0-9]{6}$/.test(code) || !/^\d{6}$/.test(pin)) return P({ error: "الدخول غير صالح" }, 400);
  if (!/^https:\/\//.test(String(s.endpoint || "")) || !s.keys?.p256dh || !s.keys?.auth) return P({ error: "اشتراك غير صالح" }, 400);
  try { const { rows } = await pool.query(`select season_push_subscribe($1, $2, $3, $4, $5, $6) as d`, [code, pin, as, String(s.endpoint), String(s.keys.p256dh), String(s.keys.auth)]); return P(rows[0]?.d); }
  catch (e) { const m = String((e as Error).message || ""); return P({ error: /[؀-ۿ]/.test(m) ? m : "تعذّر الاشتراك" }, 400); }
}

export default {
  async fetch(req: Request): Promise<Response> {
    const H = cors(req);
    const J = (b: unknown, s = 200) => Response.json(b, { status: s, headers: H });
    const route = new URL(req.url).pathname.replace(/\/+$/, "") || "/";
    if (route === "/cron") {   // مهمّة Neon كلّ دقيقة — لا تقبل إلا تسليم المؤقّت نفسه
      const parsed = await parseTriggerDelivery(req);
      if (!parsed.ok) return new Response(parsed.error, { status: parsed.error === "invalid_body" ? 400 : 401 });
      try { await pool.query(`select season_expire_guests()`); const salaries = await payrollTick(); return Response.json(Object.assign({ salaries }, await pushTick())); } catch (e) { console.error("cron:", String(e)); return Response.json({ error: "cron" }, { status: 500 }); }
    }
    if (route === "/season/push/sub" || route === "/season/push/unsub" || route === "/season/push/key" || route === "/season/push/apns" || route === "/season/push/apns/off") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...PUB_H, "Access-Control-Allow-Headers": "content-type" } });
      try { return await seasonPush(req, route); } catch (e) { console.error("push:", String(e)); return Response.json({ error: "خطأ مؤقّت" }, { status: 500, headers: PUB_H }); }
    }
    if (route === "/season/questions") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: PUB_H });
      try { return await seasonQuestions(req); } catch (e) { console.error("questions:", String(e)); return Response.json({ error: "خطأ مؤقّت" }, { status: 500, headers: PUB_H }); }
    }
    if (route === "/cert") {   // التحقّق العامّ من شهادة برقمها
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: PUB_H });
      const id = new URL(req.url).searchParams.get("id") || "";
      if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "رقم الشهادة غير صالح" }, { status: 400, headers: PUB_H });
      try { const { rows } = await pool.query(`select season_cert_verify($1) as d`, [id]); return rows[0]?.d ? Response.json(rows[0].d, { headers: { ...PUB_H, "Cache-Control": "public, max-age=300" } }) : Response.json({ error: "لا توجد شهادة بهذا الرقم" }, { status: 404, headers: PUB_H }); }
      catch (e) { console.error("cert:", String(e)); return Response.json({ error: "خطأ مؤقّت" }, { status: 500, headers: PUB_H }); }
    }
    if (route === "/reg" || route === "/reg/upload" || route === "/reg/submit" || route === "/guide") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...PUB_H, "Access-Control-Allow-Headers": "content-type" } });
      try { return await publicReg(req, route); } catch (e) { console.error("reg:", String(e)); return Response.json({ error: "خطأ مؤقّت" }, { status: 500, headers: PUB_H }); }
    }
    if (route === "/survey" || route === "/survey/submit") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...PUB_H, "Access-Control-Allow-Headers": "content-type" } });
      try { return await publicSurvey(req, route); } catch (e) { console.error("survey:", String(e)); return Response.json({ error: "خطأ مؤقّت" }, { status: 500, headers: PUB_H }); }
    }
    if (["/season/feed", "/season/react", "/season/post", "/season/upload", "/season/surveys", "/season/survey", "/season/transfer", "/season/member", "/season/checkin", "/season/avatar", "/season/item", "/season/order", "/season/city", "/season/city/now", "/season/committee", "/season/eval", "/season/league", "/season/league/act", "/season/cert"].includes(route)) {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...PUB_H, "Access-Control-Allow-Headers": "content-type" } });
      if (req.method !== "POST") return Response.json({ error: "POST فقط" }, { status: 405, headers: PUB_H });
      try { return await seasonFeed(req, route); } catch (e) { console.error("feed:", String(e)); return Response.json({ error: "خطأ مؤقّت" }, { status: 500, headers: PUB_H }); }
    }
    if (route === "/season/staff" || route === "/season/staff/act") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: PUB_H });
      if (req.method !== "POST") return Response.json({ error: "POST فقط" }, { status: 405, headers: PUB_H });
      try { return await seasonStaff(req, route === "/season/staff/act"); } catch (e) { console.error("staff:", String(e)); return Response.json({ error: "خطأ مؤقّت" }, { status: 500, headers: PUB_H }); }
    }
    if (route === "/season/me") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: PUB_H });
      if (req.method !== "POST") return Response.json({ error: "POST فقط" }, { status: 405, headers: PUB_H });
      try { return await seasonMe(req); } catch (e) { console.error("season:", String(e)); return Response.json({ error: "خطأ مؤقّت" }, { status: 500, headers: PUB_H }); }
    }
    if (route === "/site" || route === "/site/submit") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: PUB_H });
      try {
        if (route === "/site" && req.method === "GET") return await sitePublic(req);
        if (route === "/site/submit" && req.method === "POST") return await siteSubmit(req);
        return Response.json({ error: "غير مسموح" }, { status: 405, headers: PUB_H });
      } catch (e) { console.error("site:", String(e)); return Response.json({ error: "خطأ مؤقّت" }, { status: 500, headers: PUB_H }); }
    }
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
    if (route === "/" && req.method === "GET") return J({ ok: true, service: "charity-api" });
    if (req.method !== "POST") return J({ error: "POST فقط" }, 405);
    try {
      const m = await caller(req);
      if (!m) return J({ error: "سجّل الدخول أولاً" }, 401);
      if (route === "/upload") return await upload(req, m, J);
      if (route === "/site-domain") return await siteDomain(req, m, J);
      if (route === "/charity-pay") {
        const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
        if (b.action === "quote") return J(await payQuote(m));
        if (b.action === "start") return await payStart(m, String(b.plan ?? "150"), J);
        if (b.action === "check") return await payCheck(m, String(b.ref ?? ""), J);
        return J({ error: "إجراء غير معروف" }, 400);
      }
      return J({ error: "غير موجود" }, 404);
    } catch (e) {
      console.error("api:", String(e));
      return J({ error: "خطأ غير متوقّع" }, 500);
    }
  },
};
