// client/entry.js — عميل «نظام الجمعيات» على Neon بواجهة supabase-js نفسها.
// يُبنى إلى public/charity/vendor/neon-client.js (npm run build:client) ويحلّ محلّ سكربت supabase-js،
// فيبقى كود النظام كما هو: sb.auth.* (Neon Auth) و sb.from()/sb.rpc() (Data API + RLS)،
// ويُضاف هنا ما لا يوفّره Neon بهذا الشكل:
//   sb.storage.from(b).upload(path, file)  → الدالّة api ‏/upload (تتحقّق من الجلسة وتكتب تحت مجلّد جمعيّتك)
//   sb.storage.from(b).getPublicUrl(path)   → رابط القراءة العامّ لحاوية media
//   sb.functions.invoke(name, { body })      → الدالّة api ‏/<name> بترويسة الجلسة
// العناوين من CONFIG.neon في config.js (عناوين عامّة؛ لا أسرار في المتصفّح).
import { createClient as neonCreateClient } from "@neon/neon-js/supabase";

function createClient() {
  // CONFIG تعريف const عامّ في config.js (ليس خاصّيّة على window)
  const C = typeof CONFIG !== "undefined" ? CONFIG : window.CONFIG;
  const cfg = (C && C.neon) || {};
  if (!cfg.authUrl || !cfg.dataApiUrl) throw new Error("CONFIG.neon ناقص (authUrl / dataApiUrl)");
  const client = neonCreateClient({
    auth: { url: cfg.authUrl, allowAnonymous: true },
    dataApi: { url: cfg.dataApiUrl },
  });
  const api = String(cfg.apiUrl || "").replace(/\/$/, "");
  const media = String(cfg.mediaUrl || "").replace(/\/$/, "");

  async function token() {
    const { data } = await client.auth.getSession();
    return (data && data.session && data.session.access_token) || "";
  }
  async function call(path, init) {
    const t = await token();
    if (!t) return { data: null, error: { message: "سجّل الدخول أولاً" } };
    const r = await fetch(api + path, { ...init, headers: { ...(init.headers || {}), Authorization: "Bearer " + t } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { data: null, error: { message: d.error || d.message || "خطأ " + r.status, status: r.status } };
    return { data: d, error: null };
  }

  client.storage = {
    from(bucket) {
      return {
        async upload(path, body, opts) {
          const type = (opts && opts.contentType) || (body && body.type) || "application/octet-stream";
          const q = "?bucket=" + encodeURIComponent(bucket) + "&path=" + encodeURIComponent(path);
          const res = await call("/upload" + q, { method: "POST", headers: { "Content-Type": type }, body });
          return res.error ? { data: null, error: res.error } : { data: { path: res.data.path }, error: null };
        },
        getPublicUrl(path) {
          return { data: { publicUrl: media + "/" + encodeURIComponent(bucket) + "/" + String(path).split("/").map(encodeURIComponent).join("/") } };
        },
      };
    },
  };
  client.functions = {
    async invoke(name, opts) {
      return call("/" + encodeURIComponent(name), {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify((opts && opts.body) || {}),
      });
    },
  };
  // إرسال رمز تأكيد البريد (لربط الموظّف بجمعيّته) — Better Auth emailOTP
  client.auth.sendEmailCode = async (email) => {
    const r = await client.auth.getBetterAuthInstance().emailOtp.sendVerificationOtp({ email, type: "email-verification" });
    return { error: r && r.error ? { message: r.error.message || "تعذّر الإرسال" } : null };
  };
  // إعادة تعيين كلمة المرور من رابط البريد (?token=)
  client.auth.resetPasswordWithToken = async (token, newPassword) => {
    const r = await client.auth.getBetterAuthInstance().resetPassword({ token, newPassword });
    return { error: r && r.error ? { message: r.error.message || "تعذّر التغيير" } : null };
  };
  return client;
}

window.supabase = { createClient };
