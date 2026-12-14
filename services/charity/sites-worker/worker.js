/*
 * sites-worker — يقدّم موقع كلّ جمعيّة على نطاقها الخاصّ (Cloudflare for SaaS).
 * ─────────────────────────────────────────────────────────────────────────
 * الزائر يفتح www.<نطاق-الجمعيّة> ← CNAME إلى مضيفنا ← هذا العامل يجلب ملفّات site/ من ibrahimsaud.com
 * كما هي، والمتصفّح يبقى على نطاق الجمعيّة؛ site.js يعرف الجمعيّة من اسم المضيف (GET /site?host=…).
 * لا أسرار هنا ولا قاعدة بيانات — مجرّد مرآة للملفّات الثابتة مع تخزين قصير.
 */
const ORIGIN = 'https://ibrahimsaud.com';
const MAP = [
  [/^\/(site\.(css|js)|t\/.+)$/, p => '/charity/site' + p],   // ملفّات الموقع والقوالب
  [/^\/assets\/.+$/, p => '/charity' + p],                       // الأيقونة (../assets/favicon.png)
  [/^\/fonts\/.+$/, p => p],                                     // خطّ ثمانية
];

export default {
  async fetch(req) {
    const url = new URL(req.url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
    if (url.pathname === '/robots.txt') return new Response(`User-agent: *\nAllow: /\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    let path = '/charity/site/';                                  // كلّ ما عدا الملفّات = الصفحة (التنقّل بالـ#)
    for (const [re, to] of MAP) if (re.test(url.pathname)) { path = to(url.pathname); break; }
    const r = await fetch(ORIGIN + path + url.search, { cf: { cacheTtl: 300, cacheEverything: true } });
    const h = new Headers(r.headers);
    h.set('x-served-for', url.hostname);
    h.delete('set-cookie');
    return new Response(r.body, { status: r.status, headers: h });
  },
};
