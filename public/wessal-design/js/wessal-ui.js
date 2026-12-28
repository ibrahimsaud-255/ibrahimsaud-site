/* وصال — سلوك الواجهة بلا اعتماديات: المظهر، الخلفية، القائمة، النوافذ، الإشعار. */
(function(){
  const root=document.documentElement, KEY='ws-look';
  // light: هل الخلفية فاتحة؟ يحدّد لون العنوان المكتوب عليها
  const WALLS=[['silk','حرير','Silk',0],['dawn','فجر','Dawn',1],['night','ليل','Night',0],['bands','أثر','Impact',1],['chats','محادثات','Chats',0],['link','وصل','Link',1],['loop','عقدة','Loop',0],['good','خير','Good',1]].map(([id,name,en,light])=>({id,name,en,light:!!light}));
  const base=(document.currentScript.dataset.assets||'../').replace(/\/?$/,'/');
  const lock=document.currentScript.dataset.lockTheme; // light أو dark: يثبّت المظهر ويتجاهل اختيار الجهاز
  let look={theme:'auto',wall:'silk'};
  try{Object.assign(look,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
  const mq=matchMedia('(prefers-color-scheme:dark)'), mob=matchMedia('(max-width:860px)');
  function apply(){
    const th=lock||look.theme, dark=th==='dark'||(th==='auto'&&mq.matches);
    root.dataset.theme=dark?'dark':'light'; root.classList.toggle('dark',dark); // .dark لأصناف Tailwind وshadcn
    const w=WALLS.find(x=>x.id===look.wall)||WALLS[0];
    root.dataset.wall=(dark||!w.light)?'dark':'light';
    root.style.setProperty('--ws-wall',`url("${new URL(`${base}wallpapers/wessal-${w.id}${mob.matches?'-mobile':''}.jpg`,location.href).href}")`);
    dispatchEvent(new CustomEvent('ws:look',{detail:{...look}}));
  }
  function set(p){Object.assign(look,p);try{localStorage.setItem(KEY,JSON.stringify(look))}catch(e){}apply()}
  mq.addEventListener('change',apply);mob.addEventListener('change',apply);
  function menu(open){const s=document.querySelector('.ws-side'),c=document.querySelector('.ws-scrim');s&&s.classList.toggle('open',open);if(c)c.hidden=!open}
  function toast(t){document.querySelector('.ws-toast')?.remove();const d=document.createElement('div');d.className='ws-toast';d.setAttribute('role','status');d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),2600)}
  document.addEventListener('click',e=>{
    const t=e.target.closest('[data-ws-open],[data-ws-close],[data-ws-menu],.ws-scrim');
    if(t){ if(t.dataset.wsOpen)document.getElementById(t.dataset.wsOpen)?.showModal(); else if('wsClose' in t.dataset)t.closest('dialog')?.close(); else menu('wsMenu' in t.dataset); return }
    if(e.target.matches('dialog.ws-sheet')){const r=e.target.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)e.target.close()}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
  window.WessalUI={WALLS,base,get look(){return{...look}},set,toast,menu};
  apply();
})();
