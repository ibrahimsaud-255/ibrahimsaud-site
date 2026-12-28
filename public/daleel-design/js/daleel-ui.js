/* ثالث — سلوك الواجهة بلا اعتماديات: المظهر، الخلفية، القائمة، النوافذ، الإشعار.
   data-assets: مسار مجلد التصميم   data-lock-theme: light أو dark لتثبيت المظهر   data-mount: يركّب الخلفية وزرها والشعار على الموقع الحالي */
(function(){
  const me=document.currentScript, root=document.documentElement, KEY='dl-look';
  // light: هل الخلفية فاتحة؟ يحدّد لون العنوان المكتوب عليها
  const WALLS=[['shuaa','شعاع',0],['muayyan','معيّن',0],['naseej','نسيج',0],['amaq','أعماق',0],['layl','ليل',0],['fajr','فجر',1],['ufuq','أفق',1],['rabee','ربيع',1]].map(([id,name,light])=>({id,name,light:!!light}));
  const base=(me.dataset.assets||'../').replace(/\/?$/,'/'), lock=me.dataset.lockTheme;
  let look={theme:'auto',wall:'shuaa'};
  try{Object.assign(look,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
  const mq=matchMedia('(prefers-color-scheme:dark)'), mob=matchMedia('(max-width:860px)');
  function apply(){
    const th=lock||look.theme, dark=th==='dark'||(th==='auto'&&mq.matches);
    root.dataset.theme=dark?'dark':'light';
    const w=WALLS.find(x=>x.id===look.wall)||WALLS[0];
    root.dataset.wall=(dark||!w.light)?'dark':'light';
    root.toggleAttribute('data-wall-light',w.light);
    root.style.setProperty('--dl-wall',`url("${new URL(`${base}wallpapers/daleel-${w.id}${mob.matches?'-mobile':''}.jpg`,location.href).href}")`);
    dispatchEvent(new CustomEvent('dl:look',{detail:{...look}}));
  }
  function set(p){Object.assign(look,p);try{localStorage.setItem(KEY,JSON.stringify(look))}catch(e){}apply()}
  mq.addEventListener('change',apply);mob.addEventListener('change',apply);
  function menu(open){const s=document.querySelector('.dl-side'),c=document.querySelector('.dl-scrim');s&&s.classList.toggle('open',open);if(c)c.hidden=!open}
  function toast(t){document.querySelector('.dl-toast')?.remove();const d=document.createElement('div');d.className='dl-toast';d.setAttribute('role','status');d.textContent=t;(document.querySelector('dialog[open]')||document.body).append(d);setTimeout(()=>d.remove(),2600)}
  document.addEventListener('click',e=>{
    const t=e.target.closest('[data-dl-open],[data-dl-close],[data-dl-menu],.dl-scrim');
    if(t){ if(t.dataset.dlOpen){menu(false);document.getElementById(t.dataset.dlOpen)?.showModal()} else if('dlClose' in t.dataset)t.closest('dialog')?.close(); else menu('dlMenu' in t.dataset); return }
    if(e.target.matches('dialog.dl-sheet')){const r=e.target.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)e.target.close()}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});

  /* نافذة المظهر والخلفية: تُبنى مرة واحدة بمعرّف dl-look */
  const X='<svg class="dl-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  function picker(){
    if(document.getElementById('dl-look'))return;
    const d=document.createElement('dialog');d.className='dl-sheet dl';d.id='dl-look';d.setAttribute('aria-labelledby','dl-look-t');
    d.innerHTML=`<header><button class="dl-ib on" data-dl-close aria-label="إغلاق">${X}</button><h2 id="dl-look-t">المظهر والخلفية</h2></header><div class="body">${lock?'':'<div class="dl-seg" role="group" aria-label="المظهر"><button data-t="auto">تلقائي</button><button data-t="light">فاتح</button><button data-t="dark">داكن</button></div>'}<div class="dl-walls" role="group" aria-label="الخلفية">${WALLS.map(w=>`<button data-w="${w.id}"><img src="${base}wallpapers/thumbs/daleel-${w.id}.webp" alt="" loading="lazy">${w.name}</button>`).join('')}</div></div>`;
    document.body.append(d);
    const sync=()=>d.querySelectorAll('[data-w],[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.w?b.dataset.w===look.wall:b.dataset.t===look.theme));
    d.addEventListener('click',e=>{const b=e.target.closest('[data-w],[data-t]');if(b)set(b.dataset.w?{wall:b.dataset.w}:{theme:b.dataset.t})});
    addEventListener('dl:look',sync);sync();
  }

  /* التركيب على الموقع الحالي: لا يلمس ملفاتكم، ويعتمد على .header-actions وa.brand فقط */
  function mount(){
    root.dataset.dlLook='';
    const wall=document.createElement('div');wall.className='dl-wall';wall.setAttribute('aria-hidden','true');document.body.prepend(wall);
    const I=d=>`<svg class="dl-i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const IMG='<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>';
    const b=document.createElement('button');b.type='button';b.className='dl-ib dl-wall-btn';b.dataset.dlOpen='dl-look';b.setAttribute('aria-label','تغيير الخلفية');b.title='تغيير الخلفية';b.innerHTML=I(IMG);document.querySelector('.header-actions')?.prepend(b);
    // الشعار الجديد في رأس الموقع وتذييله
    const LOGO=`<svg viewBox="0 0 301 150" style="aspect-ratio:301/150" aria-hidden="true"><path d="M 219.6 48.34 L 213.48 149.16 L 186.92 149.16 C 186.68 149.16 186.45 149.16 186.21 149.15 C 175.77 148.85 166.1 141.87 157.21 128.19 L 150.75 149.16 L 19.38 149.16 C 13.25 137.88 7.13 126.6 1 115.32 C 2.38 112.98 2.76 112.36 4.15 110.02 L 153.2 110.02 C 155.68 101.16 158.16 92.31 160.64 83.45 L 164.03 83.45 L 164.03 85.9 C 164.15 93.59 166.12 99.47 169.96 103.55 C 173.82 107.86 179.47 110.02 186.92 110.02 L 202.12 110.02 L 203.85 33.39 L 206.04 33.39 Z M 299.99 104.78 L 299.99 116.48 L 290.02 149.16 L 234.61 149.16 L 228.5 48.34 L 242.05 33.39 L 244.23 33.39 L 245.98 110.02 L 291.43 110.02 L 276.05 82.75 L 289.19 69.78 L 291.18 69.78 C 293.63 73.62 295.75 79.17 297.54 86.43 C 299.18 93.42 299.99 99.53 299.99 104.78 M 256.97 51.73 L 268.25 40.45 L 279.54 51.73 L 268.25 63.02 Z M 266.13 34.32 L 277.42 23.03 L 288.71 34.32 L 277.42 45.61 Z M 275.28 51.61 L 286.57 40.32 L 297.86 51.61 L 286.57 62.9 Z M 62.52 71.61 L 73.8 60.32 L 85.09 71.61 L 73.8 82.89 Z M 71.68 54.19 L 82.97 42.9 L 94.25 54.19 L 82.97 65.48 Z M 80.83 71.48 L 92.12 60.19 L 103.41 71.48 L 92.12 82.77 Z" fill="currentColor"/><path d="M 15.46 46.14 C 13.95 47.65 12.08 48.41 9.84 48.41 C 7.49 48.41 5.58 47.65 4.11 46.14 C 2.63 44.63 1.89 42.7 1.89 40.35 C 1.89 37.96 2.63 36.01 4.11 34.5 C 5.58 32.99 7.49 32.23 9.84 32.23 C 12.08 32.23 13.95 33 15.46 34.53 C 16.98 36.06 17.73 38 17.73 40.35 C 17.73 42.7 16.98 44.63 15.46 46.14 M 17.48 35.76 C 16.71 34.42 15.67 33.38 14.35 32.62 C 13.02 31.88 11.52 31.51 9.84 31.51 C 8.2 31.51 6.71 31.88 5.36 32.62 C 4.02 33.38 2.96 34.42 2.18 35.76 C 1.39 37.1 1 38.63 1 40.35 C 1 42.07 1.39 43.59 2.18 44.91 C 2.96 46.23 4.02 47.27 5.36 48.02 C 6.71 48.76 8.2 49.14 9.84 49.14 C 11.48 49.14 12.98 48.76 14.32 48.02 C 15.66 47.27 16.71 46.23 17.48 44.91 C 18.25 43.59 18.63 42.07 18.63 40.35 C 18.63 38.63 18.25 37.1 17.48 35.76 M 7.94 40.18 L 7.94 35.98 L 9.73 35.98 C 10.55 35.98 11.16 36.15 11.55 36.49 C 11.94 36.82 12.14 37.35 12.14 38.05 C 12.14 38.77 11.9 39.3 11.44 39.65 C 10.97 40 10.29 40.18 9.39 40.18 Z M 10.99 40.57 C 11.64 40.45 12.19 40.26 12.61 39.96 C 13.3 39.47 13.65 38.8 13.65 37.94 C 13.65 37.16 13.33 36.55 12.7 36.12 C 12.06 35.7 11.15 35.48 9.95 35.48 L 5.31 35.48 L 5.31 35.98 L 6.6 35.98 L 6.6 44.38 L 5.31 44.38 L 5.31 44.88 L 9.34 44.88 L 9.34 44.38 L 7.94 44.38 L 7.94 40.68 L 9.61 40.68 L 12.19 44.88 L 14.77 44.88 L 14.77 44.38 L 13.54 44.38 Z M 293.67 1 L 292.41 5.8 C 280.62 8.1 268.84 10.41 257.05 12.71 C 257 11.62 256.94 10.52 256.89 9.43 Z" fill="#00C87E"/></svg>`,logo=()=>document.querySelectorAll('a.brand:not([data-dl])').forEach(a=>{a.dataset.dl='';a.setAttribute('aria-label','ثالث، الرئيسية');a.innerHTML=LOGO});
    addEventListener('hashchange',()=>setTimeout(logo));logo();setTimeout(logo,600);
  }
  const ready=()=>{if('mount' in me.dataset)mount();picker()};
  window.DaleelUI={WALLS,base,get look(){return{...look}},set,toast,menu};
  apply();document.readyState==='loading'?addEventListener('DOMContentLoaded',ready):ready();
})();
