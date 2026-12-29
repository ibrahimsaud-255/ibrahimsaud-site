/* وافي — سلوك الواجهة بلا اعتماديات. data-fixed للموقع العام: فاتح ثابت بلا خيارات */
(function(){
  const me=document.currentScript,R=document.documentElement,fixed='fixed' in me.dataset,base=me.dataset.assets||'',KEY='wf-look';
  const WALLS=[['athar','أثر',0],['zahra','زهرة',0],['bustan','بستان',0],['ghars','غرس',0],['layl','ليل',0],['nada','ندى',1],['naseem','نسيم',1],['rabee','ربيع',1]].map(([id,name,light])=>({id,name,light:!!light}));
  let look={theme:'light',wall:'athar'};try{Object.assign(look,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
  const mq=matchMedia('(prefers-color-scheme:dark)'),mob=matchMedia('(max-width:760px)');
  function apply(){
    if(fixed){R.dataset.theme='light';return}
    const dark=look.theme==='dark'||(look.theme==='auto'&&mq.matches),w=WALLS.find(x=>x.id===look.wall)||WALLS[0];
    R.dataset.theme=dark?'dark':'light';R.dataset.wall=!dark&&w.light?'light':'dark';R.toggleAttribute('data-light',w.light);
    R.style.setProperty('--wf-wall',`url("${new URL(`${base}wallpapers/wafi-${w.id}${mob.matches?'-mobile':''}.jpg`,location.href).href}")`);
    document.querySelectorAll('#look [data-w],#look [data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.w?b.dataset.w===w.id:b.dataset.t===look.theme));
  }
  function set(p){Object.assign(look,p);try{localStorage.setItem(KEY,JSON.stringify(look))}catch(e){}apply()}
  mq.addEventListener('change',apply);mob.addEventListener('change',apply);
  const $=(s,r=document)=>r.querySelector(s),I=n=>`<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`,esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
  let tt;function toast(t){$('.toast')?.remove();const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=t;($('dialog[open]')||document.body).append(d);clearTimeout(tt);tt=setTimeout(()=>d.remove(),2600)}
  function menu(o){const s=$('.side'),c=$('.scrim');if(!s||!c)return;s.classList.toggle('open',o);c.hidden=!o;$('[data-menu]')?.setAttribute('aria-expanded',o);if(o)$('.nav',s).focus()}
  document.addEventListener('click',e=>{const t=e.target;let b;
    if(b=t.closest('[data-open]')){menu(false);document.getElementById(b.dataset.open)?.showModal()}
    else if(b=t.closest('[data-close]'))b.closest('dialog').close();
    else if(t.closest('[data-menu]'))menu(true);else if(t.closest('.scrim'))menu(false);
    else if(b=t.closest('[data-w],[data-t]'))set(b.dataset.w?{wall:b.dataset.w}:{theme:b.dataset.t});
    else if(b=t.closest('[data-toast]'))toast(b.dataset.toast);
    else if(b=t.closest('.star')){const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);toast(on?'أُضيف إلى المفضلة':'أُزيل من المفضلة')}
    else if(b=t.closest('[data-decide]')){const r=b.closest('.row'),l=r.parentElement;r.remove();toast(b.dataset.decide==='ok'?'اعتُمد الطلب':'أُعيد الطلب بملاحظات');const n=l.querySelectorAll('.ask').length;document.querySelectorAll('[data-asks]').forEach(x=>{x.textContent=n;x.hidden=!n&&x.classList.contains('count')});const em=$('.empty',l);if(em)em.hidden=!!n}
    else if(t.matches('dialog')){const r=t.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)t.close()}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('.side.open')){menu(false);$('[data-menu]')?.focus()}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!fixed){e.preventDefault();const f=$('[data-find]');f?f.focus():location.href='apps.html#find'}});
  /* معين: ردود جاهزة للمعاينة، بلا اتصال */
  const SAY={'لخّص يومي':'عندك 3 موافقات تنتظر قرارك، و4 مهام مفتوحة، وموعدان: لقاء فريق البرامج 09:30 وزيارة شريك مجتمعي 11:00.','أنشئ مهمة':'جهّزت لك مسودة: «مراجعة تقرير منحة تمكين»، غداً 10:00 صباحاً، والمسؤول عبد العزيز. راجعها من مركز العمل اليومي.','رسالة شكر':'«شكر الله عطاءكم. وصل دعمكم إلى مشروع كفاية، وهو اليوم أقرب إلى هدفه.» راجعها قبل الإرسال.'};
  function ask(q){const t=$('#maeen .talk');if(!t||!q.trim())return;const add=(c,x)=>{const p=document.createElement('p');p.className='say'+c;p.textContent=x;t.append(p);t.scrollTop=1e6};add(' me',q);add('',SAY[q]||'هذه معاينة للتصميم، والردود فيها جاهزة مسبقاً. جرّب أحد الاقتراحات أعلى خانة الكتابة.')}
  document.addEventListener('click',e=>{const b=e.target.closest('[data-ask]');if(b){const d=$('#maeen');if(!d.open)d.showModal();ask(b.dataset.ask)}});
  document.addEventListener('submit',e=>{if(e.target.matches('#maeen form')){e.preventDefault();const i=e.target.q;ask(i.value);i.value=''}});
  window.WafiUI={WALLS,set,toast,esc,I,get look(){return{...look}}};apply();document.addEventListener('DOMContentLoaded',apply);
})();
