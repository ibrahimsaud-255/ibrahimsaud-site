// ╔══════════════════════════════════════════════════════════════════════╗
// ║  charity-pay — اشتراك «النظام للجمعيات» السنويّ (مشروع الاشتراكات)      ║
// ║                                                                        ║
// ║   start {return_url?}  → طلب دفع في org_payments ورابط تلر (للمدير فقط) ║
// ║   check {ref}          → يفحص لدى تلر؛ إن دُفع يمدّد الاشتراك سنة       ║
// ║                                                                        ║
// ║  تُنشر بتحقّق JWT (الداخل عضو جمعيّة مسجّل):                              ║
// ║     supabase functions deploy charity-pay --project-ref <مشروع الاشتراكات> ║
// ║  الأسرار: PAY_PROXY_URL (اختياريّ) · CHARITY_SKU (افتراضاً charity-year)  ║
// ║                                                                        ║
// ║  الدفع يمرّ بوسيط خادم حروف كالمتجر الرقميّ (تلر لا يقبل إلا IP مسجّلاً)، ║
// ║  والسعر يقرؤه الوسيط من shop_products في مشروع الموقع (الصنف أعلاه) —  ║
// ║  لا من المتصفّح. تلر يعيد المشتري لـ /shop/thanks/ ورمزه يبدأ بـ charity- ║
// ║  فتحوّله الصفحة إلى /charity/?paid=<id> ← action=check هنا.            ║
// ║  الأمان: الفحص لدى تلر نفسها بمرجع الطلب، ومطابقة المبلغ، والتمديد عبر  ║
// ║  extend_org_subscription (idempotent، لمفتاح الخدمة وحده).            ║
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
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const PAY_PROXY = (Deno.env.get("PAY_PROXY_URL") || "https://huroofduroos.com/api/pay/digital").replace(/\/$/, "");
const SKU = Deno.env.get("CHARITY_SKU") || "charity-year";

const svc = { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" };

async function rest(method: string, path: string, body?: unknown, prefer?: string) {
  const r = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
    method, headers: prefer ? { ...svc, Prefer: prefer } : svc, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`rest ${method} ${path.split("?")[0]} ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

/** عضو الجمعيّة الداخل — من جلسته هو (RLS يعيد صفّه فقط). */
async function caller(req: Request): Promise<{ org_id: string; role: string; user_id: string } | null> {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const u = await fetch(`${SUPA_URL}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
  if (!u.ok) return null;
  const user = await u.json();
  const rows = await rest("GET", `members?user_id=eq.${user.id}&active=eq.true&select=org_id,role,user_id&limit=1`);
  return rows?.[0] ?? null;
}

function randomToken(bytes = 24): string {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function proxy(path: string, body: unknown) {
  const r = await fetch(`${PAY_PROXY}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`proxy ${path} ${r.status}: ${JSON.stringify(d).slice(0, 200)}`);
  return d;
}

type Payment = { id: string; org_id: string; ref: string; telr_ref: string | null; amount: string; status: string };

async function start(m: { org_id: string; role: string; user_id: string }) {
  if (m.role !== "admin") return j({ error: "الاشتراك يدفعه المدير التنفيذي" }, 403);
  const id = crypto.randomUUID();
  const cart = `is-ch-${Date.now().toString(36)}-${randomToken(4).replace(/[-_]/g, "x")}`;
  const token = "charity-" + randomToken(18);
  let d: { url?: string; ref?: string | null; amount?: string };
  try {
    d = await proxy("create", { sku: SKU, cart, orderId: id, token });
  } catch (e) {
    console.error("charity-pay: create failed", String(e));
    return j({ error: "تعذّر فتح صفحة الدفع، جرّب بعد قليل" }, 503);
  }
  if (!d?.url || !d.amount) return j({ error: "خطأ في بوابة الدفع، جرّب مرّة ثانية" }, 502);
  await rest("POST", "org_payments", {
    id, org_id: m.org_id, ref: cart, telr_ref: d.ref ?? null, amount: Number(d.amount).toFixed(2), created_by: m.user_id,
  }, "return=minimal");
  return j({ url: d.url });
}

async function check(m: { org_id: string }, ref: string) {
  if (!/^[0-9a-f-]{36}$/i.test(ref)) return j({ ok: false, message: "مرجع غير صالح" }, 400);
  const rows = await rest("GET", `org_payments?id=eq.${ref}&org_id=eq.${m.org_id}&select=*`) as Payment[];
  const p = rows?.[0];
  if (!p) return j({ ok: false, message: "طلب الدفع غير موجود" }, 404);
  if (p.status === "paid") return j({ ok: true });
  let c: { status?: string; amount?: string | null };
  try {
    c = await proxy("check", { cart: p.ref, orderRef: p.telr_ref ?? undefined });
  } catch (e) {
    console.error("charity-pay: check failed", p.id, String(e));
    return j({ ok: false, message: "تعذّر التحقّق الآن — أعد المحاولة بعد دقيقة" });
  }
  if (c.status === "paid") {
    if (c.amount != null && Number(c.amount) !== Number(p.amount)) {
      console.error("charity-pay: amount mismatch", p.id, c.amount, p.amount);
      return j({ ok: false, message: "المبلغ لا يطابق — تواصل معنا" });
    }
    await rest("POST", "rpc/extend_org_subscription", { p_ref: p.ref });
    return j({ ok: true });
  }
  if (c.status === "failed" || c.status === "cancelled") {
    await rest("PATCH", `org_payments?id=eq.${p.id}&status=eq.pending`, { status: "failed" }, "return=minimal");
    return j({ ok: false, message: c.status === "cancelled" ? "أُلغي الدفع" : "لم يكتمل الدفع" });
  }
  return j({ ok: false, message: "الدفع قيد التأكيد — أعد فتح الصفحة بعد قليل" });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return j({ error: "POST فقط" }, 405);
  try {
    const b = await req.json().catch(() => ({})) as Record<string, unknown>;
    const m = await caller(req);
    if (!m) return j({ error: "سجّل الدخول أولاً" }, 401);
    if (b.action === "start") return await start(m);
    if (b.action === "check") return await check(m, String(b.ref ?? ""));
    return j({ error: "إجراء غير معروف" }, 400);
  } catch (e) {
    console.error("charity-pay:", String(e));
    return j({ error: "خطأ غير متوقّع" }, 500);
  }
});
