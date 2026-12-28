/* الدليل الثالث — سلوك الواجهة بلا اعتماديات: المظهر، الخلفية، القائمة، النوافذ، الإشعار.
   data-assets: مسار مجلد التصميم   data-lock-theme: light أو dark لتثبيت المظهر   data-mount: يركّب الخلفية والـDock على الموقع الحالي */
(function(){
  const me=document.currentScript, root=document.documentElement, KEY='dl-look';
  // light: هل الخلفية فاتحة؟ يحدّد لون العنوان المكتوب عليها
  const WALLS=[['masar','مسار',0],['dal','دال',0],['naseej','نسيج',0],['tadarees','تضاريس',0],['layl','ليل',0],['fajr','فجر',1],['ufuq','أفق',1],['rabee','ربيع',1]].map(([id,name,light])=>({id,name,light:!!light}));
  const base=(me.dataset.assets||'../').replace(/\/?$/,'/'), lock=me.dataset.lockTheme;
  let look={theme:'auto',wall:'masar'};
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

  /* التركيب على الموقع الحالي: لا يلمس ملفاتكم، ويعتمد على #nav و.header-actions فقط */
  function mount(){
    root.dataset.dlLook='';
    const wall=document.createElement('div');wall.className='dl-wall';wall.setAttribute('aria-hidden','true');document.body.prepend(wall);
    const I=d=>`<svg class="dl-i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const IMG='<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>';
    const APPS=[['home','الرئيسية','a-white','<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'],['organizations','دليل الجهات','','<path d="M4 21V5l8-3 8 3v16M2 21h20M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4"/>'],['grants','المنح','a-gold','<path d="M4 12v9h16v-9M2 7h20v5H2zM12 7v14M12 7S9 2 6.5 3.5 9 7 12 7s8-2 5.5-3.5S12 7 12 7"/>'],['media','الميديا','a-clay','<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4"/>'],['events','الفعاليات','a-blue','<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'],['careers','التوظيف','a-violet','<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 13h20"/>']];
    const n=document.createElement('nav');n.className='dl-dock';n.setAttribute('aria-label','وصول سريع');
    n.innerHTML=APPS.map(([r,l,c,p])=>`<a class="dl-app ${c}" href="#${r}" aria-label="${l}" title="${l}">${I(p)}</a>`).join('')+`<button type="button" class="dl-app dl-app-wall" data-dl-open="dl-look" aria-label="تغيير الخلفية" title="تغيير الخلفية">${I(IMG)}</button>`;
    document.body.append(n);
    const b=document.createElement('button');b.type='button';b.className='dl-ib dl-wall-btn';b.dataset.dlOpen='dl-look';b.setAttribute('aria-label','تغيير الخلفية');b.title='تغيير الخلفية';b.innerHTML=I(IMG);document.querySelector('.header-actions')?.prepend(b);
    const cur=()=>{const r=location.hash.slice(1).split('/')[0]||'home';n.querySelectorAll('a').forEach(a=>a.hash==='#'+r?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))};
    addEventListener('hashchange',cur);cur();
  }
  const ready=()=>{if('mount' in me.dataset)mount();picker()};
  window.DaleelUI={WALLS,base,get look(){return{...look}},set,toast,menu};
  apply();document.readyState==='loading'?addEventListener('DOMContentLoaded',ready):ready();
})();
