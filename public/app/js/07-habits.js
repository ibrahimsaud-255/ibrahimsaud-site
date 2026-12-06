/*
 * 07-habits.js — العادات
 * ─────────────────────────────────────────────────────────────────────────
 * جزء من لوحة ibrahimsaud.com/app بعد تفكيك الملفّ الواحد (index.html) إلى
 * سكربتات كلاسيكيّة تُحمَّل بالترتيب الرقميّ من index.html.
 * ⚠️ نطاقٌ عامّ واحد: الدوالّ هنا عامّة عمداً (مئات onclick="..." تناديها
 *    بالاسم) — لا تحوّلها إلى وحدات ES ولا تغلّفها بدالّة.
 * ⚠️ هذا الملفّ تعريفات فقط: أيّ جملة تنفّذ شيئاً عند التحميل مكانها
 *    99-boot.js (بترتيبها الأصليّ) — وإلا نادت دالّةً في ملفّ لم يُحمَّل بعد.
 */
/* ===== العادات (تتبّع + ستريك + تذكيرات) ===== */
const PRAYERS=[['Fajr','الفجر'],['Dhuhr','الظهر'],['Asr','العصر'],['Maghrib','المغرب'],['Isha','العشاء']];
const PLEVELS=[
  {k:'mosque',label:'في وقتها وفي المسجد',short:'مسجد',score:3,c:'#22c55e'},
  {k:'ontime',label:'في وقتها في البيت',short:'وقتها',score:2,c:'#eab308'},
  {k:'late',label:'متأخرة',short:'متأخرة',score:1,c:'#ef4444'}
];
const HABIT_ICONS=['pen-line','clapperboard','book-open','dumbbell','droplets','moon','sun-medium','heart-pulse','brain','languages','code','mic','camera','graduation-cap','wallet','footprints'];
const HABIT_COLORS=['#3b82f6','#8b5cf6','#22c55e','#f59e0b','#ec4899','#14b8a6','#ef4444','#0ea5e9'];
function dayKey(d){const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}
function hb(){if(!S.habits)S.habits={list:[],log:{},prayer:{},reminded:{}};const h=S.habits;if(!h.log)h.log={};if(!h.prayer)h.prayer={};if(!h.reminded)h.reminded={};if(!Array.isArray(h.list))h.list=[];return h}
function habitDone(id,day){day=day||localDay();const l=hb().log[day];return !!(l&&l[id])}
function toggleHabit(id){const d=localDay();const l=hb().log;if(!l[d])l[d]={};if(l[d][id])delete l[d][id];else l[d][id]=true;save();if(CUR==='habits')renderHabits();else if(CUR==='home')renderHome()}
// إنجاز تلقائي: تُستدعى من التطبيقات المرتبطة (مثل بنك الأفكار) لاحتساب العادة المرتبطة يوم اليوم
function autoHabitByApp(app){const H=hb();const d=localDay();if(!H.log[d])H.log[d]={};let ch=false,name='';H.list.forEach(h=>{if(h.linkedApp===app&&!H.log[d][h.id]){H.log[d][h.id]=true;ch=true;name=h.name}});if(ch){save();if(CUR==='habits')renderHabits();else if(CUR==='home')renderHome();try{notifyMe('عادة أُنجزت ✓',name+' — احتُسبت تلقائياً')}catch(e){}}return ch}
function habitStreak(id){const l=hb().log;const d=new Date();if(!habitDone(id,dayKey(d)))d.setDate(d.getDate()-1);let s=0;while(l[dayKey(d)]&&l[dayKey(d)][id]){s++;d.setDate(d.getDate()-1)}return s}
function prayerGet(p,day){day=day||localDay();const r=hb().prayer[day];return (r&&r[p])||''}
function setPrayer(p,lvl){const d=localDay();const pr=hb().prayer;if(!pr[d])pr[d]={};if(pr[d][p]===lvl)delete pr[d][p];else pr[d][p]=lvl;save();if(CUR==='habits')renderHabits();else if(CUR==='home')renderHome()}
function prayerDayScore(day){let sc=0;PRAYERS.forEach(pr=>{const lv=PLEVELS.find(x=>x.k===prayerGet(pr[0],day));if(lv)sc+=lv.score});return sc}
function prayerDayCount(day){let n=0;PRAYERS.forEach(pr=>{if(prayerGet(pr[0],day))n++});return n}
function prayerStreak(){const d=new Date();if(prayerDayCount(dayKey(d))<5)d.setDate(d.getDate()-1);let s=0;while(prayerDayCount(dayKey(d))>=5){s++;d.setDate(d.getDate()-1)}return s}

/* العادات (٦ ديسمبر ٢٠٢٦): الورد اليوميّ أوّلاً + عادات بسيطة — تتبّع الصلوات أُزيل من الواجهة
   (يُفضّل ورقيّاً)؛ دوالّ الصلاة وبياناتها باقية. */
function hbSeedWird(){const H=hb();if(H.seededWird)return;if(!H.list.some(h=>h.id==='h_wird'))H.list.unshift({id:'h_wird',name:'الورد اليوميّ',desc:'وردك من القرآن',icon:'book-open',color:'#30D158',reminder:'',builtin:true});H.seededWird=true;save()}
function renderHabits(){
  hbSeedWird();
  const H=hb();const list=H.list;
  const doneToday=list.filter(h=>habitDone(h.id)).length;
  const wird=list.find(h=>h.id==='h_wird');const rest=list.filter(h=>h!==wird);
  const week=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=dayKey(d);const done=list.filter(h=>habitDone(h.id,k)).length;week.push({k,lbl:d.toLocaleDateString('ar-EG-u-nu-latn',{weekday:'short'}),n:done,pct:list.length?Math.round(done/list.length*100):0})}
  const row=h=>{const done=habitDone(h.id);const st=habitStreak(h.id);return `
          <div class="hb-row${done?' on':''}" style="--hc:${h.color}">
            <button class="hb-chk" onclick="toggleHabit('${h.id}')" aria-label="${done?'إلغاء الإنجاز':'تمّ'} — ${esc(h.name)}">${done?'<i data-lucide="check"></i>':''}</button>
            <span class="hb-ic">${iconHTML(h.icon,'circle',19)}</span>
            <div class="hb-t" onclick="toggleHabit('${h.id}')"><b>${esc(h.name)}</b>${h.desc||h.reminder?`<small>${h.desc?esc(h.desc):''}${h.reminder?`${h.desc?' · ':''}${h.reminder}`:''}</small>`:''}</div>
            ${st>0?`<span class="hb-st" title="أيام متتالية"><i data-lucide="flame"></i>${st}</span>`:''}
            <button class="hb-more" onclick="habitModal('${h.id}')" aria-label="تعديل ${esc(h.name)}"><i data-lucide="ellipsis"></i></button>
          </div>`};
  const wDone=wird&&habitDone(wird.id),wSt=wird?habitStreak(wird.id):0,wMonth=wird?habitMonthCount(wird.id):0;
  document.getElementById('main').innerHTML=`
    <div class="page-head"><h1>العادات</h1>
      <button class="btn btn-gold" onclick="habitModal()"><i data-lucide="plus"></i> عادة</button></div>
    ${wird?`<button class="hb-wird${wDone?' on':''}" onclick="toggleHabit('h_wird')">
      <span class="hb-wird-ic"><i data-lucide="${wDone?'check':'book-open'}"></i></span>
      <span class="hb-wird-t"><b>${esc(wird.name)}</b><small>${wDone?'قرأت وردك اليوم — بارك الله فيك':'اضغط بعد ما تقرأ وردك'}</small></span>
      <span class="hb-wird-n"><b>${wSt}</b><small>يوم متتالٍ</small></span>
    </button>
    <div class="hb-heat" aria-label="الورد — آخر ٣٠ يوماً">${habitHeatRow(wird)}</div>
    <p class="hb-sub">${wMonth} من آخر ٣٠ يوماً · <button class="link-btn" onclick="habitModal('h_wird')">تعديل</button></p>`:''}
    <div class="card hb-card"><h3>عادات اليوم <span class="hb-count">${doneToday}/${list.length}</span></h3>
      ${rest.length?rest.map(row).join(''):'<p style="color:var(--muted)">أضف عادة بسيطة تريد تتأكّد منها يومياً.</p>'}
    </div>
    ${list.length>1?`<div class="card hb-card"><h3>آخر ٧ أيام</h3>
      <div class="hb-week">${week.map(m=>`<div><span>${m.n}</span><i style="height:${Math.max(3,Math.round(m.pct/100*90))}px"></i><small>${m.lbl}</small></div>`).join('')}</div></div>`:''}`;
  applyWallpaper();refreshIcons();
}
function habitMonthCount(id){let n=0;for(let i=0;i<30;i++){const d=new Date();d.setDate(d.getDate()-i);if(habitDone(id,dayKey(d)))n++}return n}
function habitHeatRow(h){let c='';for(let i=29;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const done=habitDone(h.id,dayKey(d));c+=`<span title="${dayKey(d)}" style="aspect-ratio:1;border-radius:3px;background:${done?h.color:'rgba(255,255,255,.06)'};border:1px solid rgba(255,255,255,.04)"></span>`}return c}
function prayerWeekGrid(){
  const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push(d)}
  const head=`<div></div>`+days.map(d=>`<div style="text-align:center;font-size:10px;color:var(--muted)">${d.getDate()}</div>`).join('');
  const rows=PRAYERS.map(pr=>{const cells=days.map(d=>{const lv=PLEVELS.find(x=>x.k===prayerGet(pr[0],dayKey(d)));const col=lv?lv.c:'rgba(255,255,255,.08)';return `<span title="${pr[1]} ${dayKey(d)}${lv?' — '+lv.label:''}" style="aspect-ratio:1;border-radius:4px;background:${col};border:1px solid rgba(255,255,255,.04)"></span>`}).join('');return `<div style="font-size:12px;font-weight:700;display:flex;align-items:center">${pr[1]}</div>${cells}`}).join('');
  return `<div style="display:grid;grid-template-columns:52px repeat(7,1fr);gap:4px;align-items:center">${head}${rows}</div>`;
}
function habitModal(id){
  const H=hb();let h=id?{...H.list.find(x=>x.id===id)}:{id:'',name:'',desc:'',icon:'circle-check-big',color:HABIT_COLORS[0],reminder:''};
  const icons=HABIT_ICONS.map(n=>`<button type="button" class="icon-pick${h.icon===n?' on':''}" data-n="${n}" onclick="pickHabitIcon('${n}')" style="width:40px;height:40px;border-radius:11px;border:1px solid var(--line);background:transparent;color:var(--ink);cursor:pointer;display:grid;place-items:center"><i data-lucide="${n}"></i></button>`).join('');
  const colors=HABIT_COLORS.map(c=>`<button type="button" data-c="${c}" onclick="pickHabitColor('${c}')" class="hcolor${h.color===c?' on':''}" style="width:30px;height:30px;border-radius:50%;border:2px solid ${h.color===c?'#fff':'transparent'};background:${c};cursor:pointer"></button>`).join('');
  openModal(id?'تعديل عادة':'عادة جديدة',`
    <div class="field"><label>اسم العادة</label><input id="h_name" value="${esc(h.name)}" placeholder="مثال: قراءة ٢٠ دقيقة"></div>
    <div class="field"><label>وصف مختصر (اختياري)</label><input id="h_desc" value="${esc(h.desc||'')}" placeholder="تفاصيل تذكّرك بالهدف"></div>
    <div class="field"><label>الأيقونة</label><div style="display:flex;gap:7px;flex-wrap:wrap">${icons}</div><input type="hidden" id="h_icon" value="${esc(h.icon)}"></div>
    <div class="field"><label>اللون</label><div style="display:flex;gap:9px;flex-wrap:wrap">${colors}</div><input type="hidden" id="h_color" value="${esc(h.color)}"></div>
    <div class="field"><label>تذكير يومي (اختياري)</label><input type="time" id="h_rem" value="${esc(h.reminder||'')}"><div class="badge-note" style="margin-top:8px"><i data-lucide="bell"></i> <div>سيصلك تنبيه في هذا الوقت إن لم تكن أنجزت العادة (يتطلب السماح بالإشعارات وأن يكون النظام مفتوحاً).</div></div></div>`,
  ()=>{const g=i=>document.getElementById(i).value;h.name=g('h_name').trim();h.desc=g('h_desc').trim();h.icon=g('h_icon');h.color=g('h_color');h.reminder=g('h_rem');if(!h.name){alert('أدخل اسم العادة');return}if(id){const i=H.list.findIndex(x=>x.id===id);H.list[i]={...H.list[i],...h}}else{h.id='h_'+uid();H.list.push(h)}save();closeModal();renderHabits()},
  id?()=>{if(!confirm('حذف هذه العادة؟ (سيبقى سجلّها محفوظاً)'))return;H.list=H.list.filter(x=>x.id!==id);save();closeModal();renderHabits()}:null);
  if(window.Notification&&Notification.permission==='default'){try{Notification.requestPermission()}catch(e){}}
}
function pickHabitIcon(n){const el=document.getElementById('h_icon');if(el)el.value=n;document.querySelectorAll('.icon-pick').forEach(b=>b.classList.toggle('on',b.dataset.n===n))}
function pickHabitColor(c){const el=document.getElementById('h_color');if(el)el.value=c;document.querySelectorAll('.hcolor').forEach(b=>{const on=b.dataset.c===c;b.style.borderColor=on?'#fff':'transparent';b.classList.toggle('on',on)})}
function checkHabitReminders(){
  const H=hb();const day=localDay();if(!H.reminded[day])H.reminded[day]={};
  const now=new Date();const hm=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  let changed=false;
  H.list.forEach(h=>{if(!h.reminder)return;if(H.reminded[day][h.id])return;if(hm>=h.reminder&&!habitDone(h.id,day)){H.reminded[day][h.id]=true;changed=true;beep(2);notifyMe('تذكير عادة: '+h.name,h.desc||'حان وقت إنجاز هذه العادة اليوم');}});
  if(changed)save();
}
