/* فحص الصفحات: node build/check.js <مسار axe.min.js> [مجلد لقطات]
   يحتاج Playwright. يفحص: أخطاء السكربت والملفات الناقصة، axe بقواعد WCAG 2.2 AA، التمرير الأفقي من 320 إلى 1920،
   (axe لا يرى صورة الخلفية، فعنوان الصفحة يُقاس من البكسلات) تباين عنوان الصفحة فوق كل خلفية من البكسلات، ثبات القائمة، والتفاعل. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), axe = process.argv[2] && fs.readFileSync(process.argv[2], 'utf8'), SH = process.argv[3];
const T = { html: 'text/html', css: 'text/css', js: 'text/javascript', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };
let ok = 0; const bad = []; const t = (c, m) => c ? ok++ : bad.push(m);
const lum = c => { const f = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const U = `http://127.0.0.1:${srv.address().port}/preview/`, b = await chromium.launch(), names = fs.readdirSync(ROOT + '/preview').filter(f => f.endsWith('.html')).map(f => f.slice(0, -5));
  const open = async (n, w, h, look) => { const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }); if (look) await c.addInitScript(l => localStorage.setItem('areeb-look', l), JSON.stringify(look)); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => bad.push(`${n}: ${e.message}`)); p.on('response', r => r.status() >= 400 && bad.push(`${n}: ${r.status()} ${r.url()}`)); await p.goto(U + n + '.html', { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); return p; };
  const shut = p => p.context().close();
  await Promise.all(names.map(async n => {
    const dash = !n.startsWith('site'), themes = dash ? ['light', 'dark'] : ['light'];
    for (const theme of themes) for (const [w, h] of [[1440, 900], [390, 844]]) {
      const p = await open(n, w, h, { theme, wall: 'areeb-bars' });
      if (axe) { await p.evaluate(axe); const v = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }).then(r => r.violations.map(x => ({ ...x, nodes: x.nodes.filter(y => !(x.id === 'color-contrast' && y.target[0] === 'h1' && document.querySelector('.ar-wall'))) })).filter(x => x.nodes.length).map(x => x.id + ' ' + x.nodes.slice(0, 3).map(y => y.target + ' ' + (y.any[0]?.message || '')).join(' ; ')))); t(!v.length, `${n} ${w} ${theme}: ${v.join(' | ')}`); }
      if (SH) { if (!dash) { await p.evaluate(() => document.querySelector('canvas')?.scrollIntoView()); await p.waitForTimeout(300); await p.evaluate(() => scrollTo(0, 0)); } await p.waitForTimeout(200); await p.screenshot({ path: `${SH}/${n}-${w}${dash ? '-' + theme : ''}.jpg`, type: 'jpeg', quality: 80, fullPage: !dash }); }
      await shut(p);
    }
    const p = await open(n, 1440, 900);
    for (const w of [320, 360, 390, 480, 641, 768, 901, 961, 1024, 1280, 1920]) { await p.setViewportSize({ width: w, height: 900 }); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); t(o <= 0, `${n}: تمرير أفقي ${o}px عند ${w}`); }
    if (dash) {
      await p.setViewportSize({ width: 1440, height: 500 }); const y = () => p.evaluate(() => document.querySelector('.ar-side').getBoundingClientRect().top), a = await y(); await p.mouse.move(400, 300); await p.evaluate(() => scrollTo(0, 400)); t(a === await y(), `${n}: القائمة تحركت`);
      await p.setViewportSize({ width: 1440, height: 900 }); await p.evaluate(() => scrollTo(0, 0));
      for (const theme of themes) for (const wall of await p.evaluate(() => AreebUI.walls.map(w => w.id))) for (const w of [1440, 390]) {
        await p.setViewportSize({ width: w, height: 900 }); await p.evaluate(([wall, theme]) => AreebUI.look({ wall, theme }), [wall, theme]); await p.waitForTimeout(120);
        const col = await p.$eval('.ar-head h1', e => { const c = getComputedStyle(e).color.match(/\d+/g).map(Number); e.style.color = 'transparent'; return c; }), img = (await p.locator('.ar-head h1').screenshot()).toString('base64');
        const px = await p.evaluate(async s => { const i = new Image; i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [...x.getImageData(0, 0, c.width, c.height).data]; }, img);
        let m = 99; const L = lum(col); for (let i = 0; i < px.length; i += 28) { const q = lum([px[i], px[i + 1], px[i + 2]]); m = Math.min(m, (Math.max(L, q) + .05) / (Math.min(L, q) + .05)); }
        t(m >= 4.5, `${n} ${wall} ${theme} ${w}: تباين العنوان ${m.toFixed(2)}`); await p.$eval('.ar-head h1', e => { e.style.color = ''; });
      }
    }
    await shut(p);
  }));
  let p = await open('site-home', 1440, 900, { theme: 'dark', wall: 'areeb-evening' });
  t(!await p.evaluate(() => document.documentElement.dataset.arTheme), 'الموقع تأثر باختيار اللوحة');
  await p.click('.ar-col.g>button'); t(await p.evaluate(() => document.querySelectorAll('.ar-col.on').length === 1 && document.querySelector('.ar-col.g').matches('.on') && document.querySelector('.ar-col.g button').ariaExpanded === 'true'), 'العمود لم ينفتح');
  await p.setViewportSize({ width: 390, height: 844 }); await p.click('.ar-burger'); t(await p.isVisible('.ar-nav'), 'قائمة الجوال'); await p.keyboard.press('Escape'); t(!await p.isVisible('.ar-nav'), 'Escape لقائمة الجوال'); await shut(p);
  p = await open('site-join', 1440, 900); await p.click('form .ar-btn'); t(await p.isVisible('#e-name') && await p.isVisible('#e-phone'), 'رسائل الخطأ'); await p.fill('[name=name]', 'مثال'); await p.fill('[name=phone]', '0500000000'); await p.click('form .ar-btn'); t((await p.textContent('.ar-msg')).length > 5, 'رسالة الإرسال'); await shut(p);
  p = await open('dash-letters', 1440, 900); await p.click('#kind [data-v=in]'); t(await p.locator('tbody tr:visible').count() === 1, 'تصفية الوارد'); await p.fill('#q', 'لا شيء'); t(await p.isVisible('#none'), 'الحالة الفارغة');
  await p.click('.ar-bar [data-ar-open=look]'); await p.click('[data-ar-wall=areeb-morning]'); await p.click('[data-ar-set=dark]'); await p.keyboard.press('Escape'); await p.reload(); t(await p.evaluate(() => document.documentElement.dataset.arTheme === 'dark' && document.documentElement.style.getPropertyValue('--wall').includes('morning')), 'حفظ المظهر');
  await p.setViewportSize({ width: 390, height: 844 }); await p.click('[data-ar-menu]'); await p.waitForTimeout(100); t(await p.isVisible('.ar-side'), 'درج الجوال'); await p.keyboard.press('Escape'); t(!await p.isVisible('.ar-side'), 'إغلاق الدرج'); await shut(p);
  p = await open('dash-tasks', 1440, 900); await p.click('[data-ar-open=new]'); await p.click('#new .ar-b'); t(await p.isVisible('#e-t'), 'خطأ المهمة'); await p.fill('#new .ar-in', 'تجربة <b>'); await p.click('#new .ar-b'); t(await p.locator('.ar-lane').first().locator('.ar-task').count() === 4, 'إضافة مهمة'); await shut(p);
  await b.close(); srv.close(); console.log(`نجح ${ok}، ملاحظات ${bad.length}`); bad.forEach(x => console.log('- ' + x)); process.exit(bad.length ? 1 : 0);
})();
