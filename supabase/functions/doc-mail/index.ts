// ╔══════════════════════════════════════════════════════════════╗
// ║  doc-mail — إرسال فاتورة / عرض سعر بالبريد مع ملفّ PDF مرفق     ║
// ║  ينادى من النظام الداخليّ (public/app/js/30-docs.js) بجلسة       ║
// ║  المالك فقط: يتحقّق من JWT ثمّ يطابق البريد مع ADMIN_EMAIL.       ║
// ║  البدن: { to, subject, html, pdfBase64, filename, replyTo? }   ║
// ║  الإرسال عبر Resend (RESEND_API_KEY / RESEND_FROM مشتركة).        ║
// ╚══════════════════════════════════════════════════════════════╝

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const j = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const KEY = Deno.env.get("RESEND_API_KEY");
const FROM = Deno.env.get("RESEND_FROM") || "إبراهيم سعود <noreply@ibrahimsaud.com>";
const ADMIN = (Deno.env.get("ADMIN_EMAIL") || "ibrahimsaud25@gmail.com").toLowerCase();
const SUPA_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

const EMAIL_RE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return j({ error: "method" }, 405);
  if (!KEY) return j({ error: "RESEND_API_KEY غير مضبوط" }, 500);

  // المالك فقط
  const auth = req.headers.get("authorization") || "";
  const u = await fetch(`${SUPA_URL}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
  if (!u.ok) return j({ error: "unauthorized" }, 401);
  const user = await u.json();
  const email = String(user?.email || "").toLowerCase();
  if (!email || email !== ADMIN) return j({ error: "forbidden" }, 403);

  let b: Record<string, string>;
  try { b = await req.json(); } catch { return j({ error: "bad json" }, 400); }
  const to = String(b.to || "").trim();
  if (!EMAIL_RE.test(to)) return j({ error: "بريد المستلم غير صحيح" }, 400);
  const subject = String(b.subject || "").slice(0, 200);
  const html = String(b.html || "");
  const pdf = String(b.pdfBase64 || "");
  if (!subject || !html) return j({ error: "subject/html" }, 400);
  if (pdf.length > 14_000_000) return j({ error: "الملفّ كبير" }, 413);
  const filename = (String(b.filename || "document").replace(/[\\/:*?"<>|]/g, "").slice(0, 90) || "document") + ".pdf";

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      reply_to: b.replyTo && EMAIL_RE.test(b.replyTo) ? b.replyTo : ADMIN,
      subject,
      html,
      attachments: pdf ? [{ filename, content: pdf }] : undefined,
    }),
  });
  const txt = await r.text();
  if (!r.ok) return j({ error: "resend " + r.status + ": " + txt.slice(0, 200) }, 502);
  return j({ ok: true, id: (() => { try { return JSON.parse(txt).id; } catch { return null; } })() });
});
