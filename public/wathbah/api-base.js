/* api-base.js — حين تكون الصفحات على استضافة والخادم على سوبا بيس: يوجّه نداءات /api و/files للخادم ومعها جلسة الدخول.
   بلا WT_API لا يفعل شيئاً، والنظام يعمل على خادمه نفسه. */
(() => {
  const B = window.WT_API; if (!B) return; const K = 'wt_session', F = window.fetch.bind(window), tok = () => { try { return localStorage.getItem(K) || ''; } catch { return ''; } }, set = v => { try { v ? localStorage.setItem(K, v) : localStorage.removeItem(K); } catch { /* تصفح خاص */ } };
  window.fetch = async (u, o = {}) => {
    if (typeof u !== 'string' || !/^\/(api|files)\//.test(u)) return F(u, o); const h = new Headers(o.headers || {}), pub = u.startsWith('/api/public'); if (tok() && !pub) h.set('authorization', 'Bearer ' + tok());
    const out = u === '/api/auth/logout', r = await F(B + u, { ...o, headers: h, credentials: 'omit' }); if (out) set(''); if (u === '/api/auth/login' && r.ok) { const j = await r.clone().json(); set(j.token); } return r;
  };
  if (!window.WT_SYSTEM) return;
  /* الملفات الخاصة: تُجلب بالجلسة ثم تُعرض من الذاكرة */
  const C = new Map(), RE = /^\/files\/[\w.-]+$/, blob = u => { if (!C.has(u)) C.set(u, window.fetch(u).then(async r => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'تعذّر فتح الملف'); const n = /filename\*=UTF-8''([^;]+)/.exec(r.headers.get('content-disposition') || ''); return { b: await r.blob(), n: n ? decodeURIComponent(n[1]) : '' }; }).catch(e => { C.delete(u); throw e; })); return C.get(u); };
  const show = async u => { const w = window.open('', '_blank'); try { const { b, n } = await blob(u), x = URL.createObjectURL(b); if (/pdf|image/.test(b.type)) { if (w) w.location = x; else location.href = x; } else { if (w) w.close(); const a = document.createElement('a'); a.href = x; a.download = n || 'ملف'; a.click(); } } catch (e) { if (w) w.close(); if (window.rToast) window.rToast(e.message, 1); } };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a && RE.test(a.getAttribute('href'))) { e.preventDefault(); show(a.getAttribute('href')); } }, true);
  const img = i => { const s = i.getAttribute('src'); if (RE.test(s || '')) { i.removeAttribute('src'); blob(s).then(({ b }) => { i.src = URL.createObjectURL(b); }).catch(() => {}); } };
  new MutationObserver(L => { for (const m of L) { if (m.type === 'attributes') img(m.target); else for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.tagName === 'IMG') img(n); n.querySelectorAll('img[src^="/files/"]').forEach(img); } } }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
  const data = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
  addEventListener('load', () => { const p = window.rPrintHTML; if (p) window.rPrintHTML = async (h, ...a) => { for (const u of new Set(String(h).match(/\/files\/[\w.-]+/g) || [])) try { h = h.replaceAll(u, await data((await blob(u)).b)); } catch { /* يُطبع بلا الصورة */ } return p(h, ...a); }; });
})();
