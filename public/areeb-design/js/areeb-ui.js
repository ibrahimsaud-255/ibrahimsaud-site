/* سلوك تصميم أريب. حمّله في <head> بلا defer حتى يطبَّق الوضع الداكن قبل ظهور الصفحة.
   data-assets: مسار مجلد الحزمة (تُقرأ منه الخلفيات). لا يغيّر شيئاً في صفحة ليس فيها .ar-site أو .ar-dash */
(() => {
  const root = document.documentElement, me = document.currentScript;
  const base = new URL(me.dataset.assets || '../', location.href).href;
  const KEY = 'areeb-look';
  /* لإضافة خلفية: ضع الملف في wallpapers ومصغّرته في thumbs، ثم سطراً هنا. tone: هل أعلى الصورة فاتح أم داكن */
  const WALLS = [
    { id: 'areeb-bars', name: 'أعمدة أريب', tone: 'dark' },
    { id: 'areeb-students', name: 'خط لكل طالب', tone: 'dark' },
    { id: 'areeb-morning', name: 'صباح حائل', tone: 'light' },
    { id: 'areeb-evening', name: 'مساء حائل', tone: 'dark' }
  ];
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ── الخلفية والوضع: للوحة العمل فقط (data-dash في وسم السكربت) ── */
  const dash = me.hasAttribute('data-dash');
  let look = { wall: 'areeb-bars', theme: 'light' };
  try { look = { ...look, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
  function paint() {
    if (!dash) return;
    const w = WALLS.find(x => x.id === look.wall) || WALLS[0];
    root.dataset.arTheme = look.theme === 'dark' ? 'dark' : 'light';
    root.dataset.arTone = w.tone;
    root.style.setProperty('--wall', `url("${base}wallpapers/${w.id}.jpg")`);
    $$('[data-ar-wall]').forEach(b => b.setAttribute('aria-pressed', b.dataset.arWall === w.id));
    $$('[data-ar-set]').forEach(b => b.setAttribute('aria-pressed', b.dataset.arSet === root.dataset.arTheme));
  }
  const save = x => { look = { ...look, ...x }; try { localStorage.setItem(KEY, JSON.stringify(look)); } catch {} paint(); };
  paint();

  /* ── خط لكل طالب: <canvas data-ar-lines="2406" role="img" aria-label="…"> ── */
  function lines(cv, now) {
    const N = +cv.dataset.arLines, W = cv.clientWidth; if (!W || !N) return;
    const sm = W < 600, sx = sm ? 7 : 11.8, sy = sm ? 13 : 21, w = sm ? 3.4 : 5.4, h = sm ? 9 : 15;
    const n = Math.floor(W / sx), k = devicePixelRatio || 1, H = Math.ceil(N / n) * sy;
    cv.style.height = H + 'px'; cv.width = W * k; cv.height = H * k;
    const x = cv.getContext('2d'); x.scale(k, k);
    const col = ['#7ACB60', '#E88027', '#7FAECB', '#F3F7F5'], run = cv._run = {};
    const quick = now || matchMedia('(prefers-reduced-motion:reduce)').matches; let at = 0;
    (function step() {
      if (cv._run !== run) return;
      const to = quick ? N : Math.min(N, at + 90);
      for (; at < to; at++) {
        const c = at % n, r = at / n | 0;
        x.fillStyle = col[(c * 7 + r * 3 + (c * r) % 5) % 11 > 3 ? 0 : (c + r) % 4];
        x.beginPath(); x.roundRect(W - (c + 1) * sx + (sx - w) / 2, r * sy, w, h, [w, 0, w, 0]); x.fill();
      }
      if (at < N) requestAnimationFrame(step);
    })();
  }

  function toast(t) {
    let e = $('.ar-toast'); if (!e) { e = document.createElement('div'); e.className = 'ar-toast'; e.setAttribute('role', 'status'); $('.ar-dash,.ar-site').append(e); }
    e.textContent = ''; clearTimeout(e._t); requestAnimationFrame(() => { e.textContent = t; }); e._t = setTimeout(() => { e.textContent = ''; }, 3500);
  }

  function drawer(open) {
    const s = $('.ar-side'), b = $('[data-ar-menu]'); if (!s || !b) return;
    s.classList.toggle('on', open); b.setAttribute('aria-expanded', open); $('.ar-shade')?.remove();
    if (open) { const d = document.createElement('div'); d.className = 'ar-shade'; d.onclick = () => drawer(false); s.before(d); $('a', s)?.focus(); }
    else if (s.contains(document.activeElement)) b.focus();
  }
  function nav(open) { const n = $('.ar-nav'), b = $('.ar-burger'); if (n && b) { n.classList.toggle('on', open); b.setAttribute('aria-expanded', open); } }

  document.addEventListener('click', e => {
    const t = s => e.target.closest(s); let b;
    if (b = t('.ar-col>button')) { const box = b.closest('.ar-cols'); $$('.ar-col', box).forEach(c => { const on = c.contains(b); c.classList.toggle('on', on); $('button', c).setAttribute('aria-expanded', on); }); }
    if (t('.ar-burger')) nav(!$('.ar-nav').classList.contains('on'));
    if (t('[data-ar-menu]')) drawer(!$('.ar-side').classList.contains('on'));
    if (b = t('[data-ar-open]')) { document.getElementById(b.dataset.arOpen)?.showModal(); paint(); }
    if (t('[data-ar-close]') || (e.target.localName === 'dialog' && e.target.open)) e.target.closest('dialog')?.close();
    if (b = t('[data-ar-wall]')) save({ wall: b.dataset.arWall });
    if (b = t('[data-ar-set]')) save({ theme: b.dataset.arSet });
    if (b = t('[data-ar-toast]')) { e.preventDefault(); toast(b.dataset.arToast); }
    if (b = t('.ar-seg button:not([data-ar-set])')) { $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', x === b)); b.parentNode.dispatchEvent(new CustomEvent('ar:pick', { bubbles: true, detail: b.dataset.v ?? b.textContent })); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { drawer(false); if ($('.ar-nav.on')) { nav(false); $('.ar-burger').focus(); } } });

  document.addEventListener('DOMContentLoaded', () => {
    $$('[data-ar-walls]').forEach(box => { box.innerHTML = WALLS.map(w => `<button type="button" data-ar-wall="${w.id}"><img src="${base}wallpapers/thumbs/${w.id}.webp" alt="" loading="lazy">${w.name}</button>`).join(''); });
    paint();
    const cs = $$('canvas[data-ar-lines]'); if (!cs.length) return;
    const io = new IntersectionObserver(L => L.forEach(x => { if (x.isIntersecting) { io.unobserve(x.target); lines(x.target); } }));
    cs.forEach(c => { const sm = c.clientWidth < 600; c.style.height = Math.ceil(c.dataset.arLines / Math.floor(c.clientWidth / (sm ? 7 : 11.8))) * (sm ? 13 : 21) + 'px'; io.observe(c); });
    let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; cs.forEach(c => lines(c, true)); } });
  });

  window.AreebUI = { toast, look: save, lines, walls: WALLS };
})();
