/* نظام إدارة الملتقى — معاينة. كل البيانات وهمية وتُحفظ في متصفح الزائر فقط. */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),fmt=n=>Number(n).toLocaleString('en-US');
const P={home:'M4 11l8-7 8 7v9h-5v-6H9v6H4z',people:'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 000-6M22 20c0-3-1.500-5-4-5.500',scan:'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16',cal:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',booth:'M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6',msg:'M4 5h16v11H9l-5 4z',task:'M4 6l2 2 3-3M4 13l2 2 3-3M12 7h8M12 14h8M12 20h8',rep:'M4 20V4M4 20h16M8 16v-5M13 16V7M18 16v-8',link:'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1',x:'M6 6l12 12M18 6L6 18',plus:'M12 5v14M5 12h14',down:'M12 4v11M7 11l5 5 5-5M4 20h16',cam:'M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z',mail:'M3 6h18v12H3zM3 7l9 7 9-7',wa:'M4 20l1.300-4A8 8 0 1112 20a8 8 0 01-3.800-1zM9 9c0 3 3 6 6 6',grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',more:'M5 12h.01M12 12h.01M19 12h.01',qr:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v2M14 20h2M20 18v2h-1'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const NAV=[['home','الرئيسية','home'],['people','المسجّلون','people'],['gate','الحضور','scan'],['program','البرنامج والحجوزات','cal'],['booths','المعرض','booth'],['msgs','الرسائل','msg'],['tasks','المهام','task'],['reports','التقارير','rep'],['links','الارتباطات','link'],['desk','المكتب','grid']];
const ART={desk:'desktop',home:'home',people:'hr',gate:'comply',program:'calendar',booths:'procurement',msgs:'mail',tasks:'tasks',reports:'ledger',links:'boards'};
const GR=[['',['home','desk']],['الزوّار',['people','gate','msgs']],['الملتقى',['program','booths','tasks']],['الإدارة',['reports','links']]];
const nv=k=>NAV.find(n=>n[0]===k),art=k=>`<img src="img/apps/${ART[k]||k}.webp" alt="" width="216" height="216">`;
const TYPES=['زائر','متحدث','ضيف','عارض','إعلامي','منظّم'],CAP=800,GATES=['البوابة الرئيسية','بوابة الضيوف','بوابة المعرض'];
const ST={new:['مسجّل','w'],ok:['أكّد الحضور','ok'],in:['داخل الملتقى','ok'],out:['خرج','' ],no:['ملغى','x']};

/* ---------- البيانات ---------- */
function seed(){
  let r=20270130;const R=n=>(r=(r*1103515245+12345)%2147483648)/2147483648*n|0;
  const F=['محمد','عبدالرحمن','سارة','نورة','خالد','فهد','ريم','هند','تركي','ماجد','لمى','أمل','يوسف','بدر','منيرة','عمر','جواهر','سلمان','العنود','إبراهيم'],M=['أحمد','علي','صالح','ناصر','سعد','حمد','عبدالله','راشد'],L=['الواحة','السهلي','المرزوق','الريان','النجدي','الوادي','السالمي','البستان','الهضبة','المنارة','الساحل','الربيع'];
  const O=['جمعية أفق التنموية','جمعية نماء الحي','مؤسسة سند الأهلية','جمعية بذور','أوقاف الغراس','جمعية رفد الأسرة','شركة مدى الاستشارية','جمعية ضياء التعليم','مؤسسة عون المجتمع','مستقل'];
  const people=[];for(let i=0;i<642;i++){const k=R(100);people.push({id:1001+i,n:F[R(20)]+' '+M[R(8)]+' '+L[R(12)],o:O[R(10)],t:TYPES[k<82?0:k<84?1:k<90?2:k<95?3:k<98?4:5],tel:'0500000'+String(100+i),mail:'guest'+(1001+i)+'@example.com',s:R(100)<4?'no':R(100)<61?'ok':'new',wa:R(100)<72,up:R(100)<64,d:R(14)})}
  const bk={};for(let w=0;w<3;w++)bk['w'+w]=[31,40,22][w];
  const slots=[];for(let e=0;e<4;e++)for(let h=0;h<4;h++)slots.push({e,h,by:R(10)<5?people[R(600)].id:0});
  const BO=['شريك تقني','منصة تبرعات','شركة استشارات','جمعية أسر منتجة','بنك','جهة إعلامية','مزوّد أنظمة'];
  const booths=Array.from({length:18},(_,i)=>{const s=i%7<3?'p':i%5===1?'r':'';return{id:i+1,s,by:s?BO[i%7]:''}});
  const tasks=[['اعتماد أسماء الجلسات والأوقات','البرنامج','2026-12-20',1],['فتح التسجيل في موقع الملتقى','التواصل','2026-12-24',1],['إرسال طلب تأكيد الحضور','التواصل','2027-01-16',0],['تجربة المسح عند البوابات','الاستقبال','2027-01-23',0],['طباعة بطاقات المتحدثين والضيوف','الاستقبال','2027-01-25',0],['اعتماد مخطط المعرض من الجامعة','المعرض','2027-01-20',0],['تجهيز شاشات القاعة والصوت','القاعة','2027-01-29',0],['إرسال التذكير وموقع المواقف','التواصل','2027-01-29',0],['استقبال المتحدثين قبل الجلسة بنصف ساعة','الضيوف','2027-01-30',0]].map((t,i)=>({id:i,t:t[0],g:t[1],d:t[2],k:t[3]}));
  return{mode:'pre',people,bk,slots,booths,tasks,log:[],sent:[{c:'wa',t:'تأكيد التسجيل',n:438,d:431,r:392,w:'تلقائي عند التسجيل'},{c:'em',t:'بطاقة الدخول',n:616,d:611,r:447,w:'تلقائي عند التسجيل'}],hall:{}};
}
const KEY='kedan-preview-1';let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch{}if(!S?.people)S=seed();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const by=id=>S.people.find(p=>p.id===id),cnt=f=>S.people.filter(f).length,came=p=>p.s==='in'||p.s==='out',pct=(a,b)=>b?Math.round(a/b*100):0;
const code=p=>'MQ-'+p.id;
const SES=[['3:30 م','الاستدامة المالية وتعظيم مصادر الدخل',.62],['4:40 م','القدرات المؤسسية لتنمية الموارد المالية',.71],['6:00 م','التسويق والشراكات في الموارد المالية',.8],['7:10 م','رؤى وآفاق لتنمية الموارد المالية',.54]];
const WS=[['نموذج الاستدامة المالية',40],['مبادرة الاستدامة التشاركية',40],['شراكة موارد وحملة تسويق',30]],HR=['1:00','1:30','2:00','2:30'];
/* الانتقال ليوم الملتقى يملأ حضوراً توضيحياً، والرجوع يمسحه */
function setMode(m){if(m===S.mode)return;S.mode=m;S.log=[];
  S.people.forEach((p,i)=>{if(m==='day'&&p.s!=='no'){const go=p.s==='ok'?i%10<7:i%10<3;p.w=p.s;if(go){p.s=i%9===0?'out':'in';p.at=750+(i*37%240);p.g=p.t==='ضيف'||p.t==='متحدث'?1:p.t==='عارض'?2:0}}else if(m==='pre'&&(came(p)||p.w)){p.s=p.w||'ok';delete p.at;delete p.w}});save();draw()}
const tm=m=>{const h=m/60|0;return(h>12?h-12:h)+':'+String(m%60).padStart(2,'0')+(h>=12?' م':' ص')};
const now=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};

/* ---------- أدوات ---------- */
let tt;const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2600)};
const D=$('#dlg');function modal(title,html){D.innerHTML=`<div class="dl"><div class="row" style="flex-wrap:nowrap"><h2 id="dt">${esc(title)}</h2><button class="x" type="button" data-a="close" aria-label="إغلاق">${ic('x')}</button></div>${html}</div>`;D.setAttribute('aria-labelledby','dt');if(!D.open)D.showModal()}
D.addEventListener('click',e=>{if(e.target===D)D.close()});
const tag=p=>`<span class="tag ${ST[p.s][1]}">${ST[p.s][0]}</span>`,hd=(t,s,b='')=>`<div class="hd"><div><h1>${t}</h1><p>${s}</p></div><div class="row">${b}</div></div>`;
const qr=t=>{const q=qrcode(0,'M');q.addData(t);q.make();return q.createSvgTag({cellSize:4,margin:2,scalable:true})};
const bars=(a,l)=>{const m=Math.max(1,...a);return`<div class="bars" role="img" aria-label="${a.map((v,i)=>l[i]+': '+v).join('، ')}">${a.map(v=>`<i style="height:${v/m*84}%"><em>${v}</em></i>`).join('')}</div><div class="bx" aria-hidden="true">${l.map(x=>`<span>${x}</span>`).join('')}</div>`};
const seg=()=>`<div class="seg" role="group" aria-label="وقت العرض"><button data-a="mode" data-v="pre" aria-pressed="${S.mode==='pre'}">قبل الملتقى</button><button data-a="mode" data-v="day" aria-pressed="${S.mode==='day'}">يوم الملتقى</button></div>`;
const kp=a=>`<div class="kp">${a.map(x=>`<div><b class="num">${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>`;

/* ---------- الشاشات ---------- */
const F={q:'',t:'',s:'',n:25};let CH='wa',TP=0,GT=0,cam=null;
const V={
desk(){return hd('المكتب','كل أقسام النظام في مكان واحد')+`<div class="desk">${NAV.filter(n=>n[0]!=='desk').map(n=>`<button data-go="${n[0]}">${art(n[0])}${n[1]}</button>`).join('')}<a href="design/">${art('library')}ملفات التصميم</a></div>`},
home(){
  const act=cnt(p=>p.s!=='no'),ok=cnt(p=>p.s==='ok'),ins=cnt(p=>p.s==='in'),all=cnt(came),day=S.mode==='day',left=Math.max(0,Math.ceil((new Date('2027-01-30T00:00:00+03:00')-Date.now())/864e5));
  const a=day?Array.from({length:8},(_,i)=>cnt(p=>came(p)&&p.at>=750+i*30&&p.at<780+i*30)):Array.from({length:14},(_,i)=>cnt(p=>p.d===i)),l=day?a.map((_,i)=>tm(750+i*30).slice(0,-2)):a.map((_,i)=>i%2?'':'يوم '+(i+1));
  return hd(day?'الملتقى الآن':'الرئيسية',day?'الحضور يتحدّث مع كل مسح عند البوابات':`باقي ${left} يوماً على الملتقى`,seg())
  +kp(day?[[fmt(ins),'داخل الملتقى الآن'],[fmt(all),'إجمالي من حضر'],[pct(all,act)+'%','نسبة الحضور من المسجّلين'],[fmt(CAP-ins),'مقاعد متاحة']]:[[fmt(act),'مسجّل'],[fmt(ok),'أكّدوا الحضور'],[fmt(act-ok),'لم يؤكّدوا بعد'],[fmt(CAP-act),'مقاعد متبقية من '+CAP]])
  +`<div class="g2"><section class="card"><h2>${day?'الدخول كل نصف ساعة':'التسجيل اليومي خلال آخر 14 يوماً'}</h2>${bars(a,l)}</section>
  <section class="card"><h2>${day?'البوابات':'يحتاج متابعة'}</h2><ul class="li">${day?GATES.map((g,i)=>`<li><div class="m"><b>${g}</b><div class="pr"><i style="width:${pct(cnt(p=>came(p)&&p.g===i),all)}%"></i></div></div><b class="num">${fmt(cnt(p=>came(p)&&p.g===i))}</b></li>`).join(''):
  `<li><div class="m"><b>${act-ok} لم يؤكّدوا</b><small>أرسل لهم طلب تأكيد الحضور</small></div><button class="btn o" data-go="msgs">إرسال</button></li><li><div class="m"><b>${S.booths.filter(b=>!b.s).length} أجنحة متاحة</b><small>في المعرض المصاحب</small></div><button class="btn o" data-go="booths">المعرض</button></li><li><div class="m"><b>${S.tasks.filter(t=>!t.k).length} مهام مفتوحة</b><small>أقربها ${S.tasks.filter(t=>!t.k).map(t=>t.d).sort()[0]||'لا يوجد'}</small></div><button class="btn o" data-go="tasks">المهام</button></li>`}</ul></section></div>
  <section class="card"><h2>جلسات الملتقى</h2><ul class="li">${SES.map(s=>`<li><b class="num" style="min-width:66px">${s[0]}</b><div class="m">${s[1]}</div></li>`).join('')}</ul></section>`},
people(){return hd('المسجّلون','كل من سجّل من موقع الملتقى أو أُضيف يدوياً',`<button class="btn o" data-a="csv">${ic('down')}تنزيل Excel</button><button class="btn" data-a="add">${ic('plus')}إضافة</button>`)
  +`<section class="card"><div class="tools"><input id="q" type="search" aria-label="بحث" placeholder="ابحث بالاسم أو الجهة أو الجوال أو الرمز" value="${esc(F.q)}"><select id="ft" aria-label="الفئة"><option value="">كل الفئات</option>${TYPES.map(t=>`<option${F.t===t?' selected':''}>${t}</option>`).join('')}</select><select id="fs" aria-label="الحالة"><option value="">كل الحالات</option>${Object.keys(ST).map(s=>`<option value="${s}"${F.s===s?' selected':''}>${ST[s][0]}</option>`).join('')}</select></div><div id="pl">${plist()}</div></section>`},
gate(){const day=S.mode==='day',all=cnt(came);
  return hd('الحضور','امسح بطاقة الزائر، ويظهر اسمه وحالته فوراً',seg())
  +(day?`<div class="g2 g11"><section class="scan"><div class="row sp"><h2>نقطة المسح</h2><select id="gt" aria-label="البوابة" style="width:auto">${GATES.map((g,i)=>`<option value="${i}"${i===GT?' selected':''}>${g}</option>`).join('')}</select></div>
  <div class="vf" id="vf"><video id="vid" playsinline muted hidden></video><div class="fr">وجّه الكاميرا إلى رمز البطاقة</div></div>
  <div class="row"><button class="btn" data-a="sim">${ic('scan')}جرّب مسح بطاقة</button><button class="btn o" data-a="cam">${ic('cam')}<span>${cam?'إيقاف الكاميرا':'افتح الكاميرا'}</span></button></div>
  <form id="mf" class="row" style="margin-top:16px;align-items:flex-end;flex-wrap:nowrap"><label class="fl" style="flex:1">أو اكتب رمز البطاقة<input id="mc" dir="ltr" placeholder="MQ-1001" autocomplete="off"></label><button class="btn o" style="min-height:46px">تحقّق</button></form></section>
  <section class="card"><div class="row sp" style="margin-bottom:12px"><h2>آخر العمليات</h2><span class="tag ok">داخل الآن ${fmt(cnt(p=>p.s==='in'))}</span></div><ul class="li" id="lg">${glog()}</ul></section></div>`
  :`<section class="card emp"><h2>المسح يبدأ يوم الملتقى</h2><p style="margin:6px 0 18px">انتقل إلى يوم الملتقى لتجربة البوابات والمسح والحضور المباشر.</p><button class="btn" data-a="mode" data-v="day">اعرض يوم الملتقى</button></section>`)},
program(){const all=cnt(came),day=S.mode==='day';return hd('البرنامج والحجوزات','الجلسات مفتوحة للجميع، والورش والاستشارات بحجز مقعد')
  +`<section class="card" style="margin-bottom:18px"><h2>الجلسات الحوارية</h2>${SES.map(s=>{const n=Math.round(all*s[2]);return`<div class="ses"><time>${s[0]}</time><b>${s[1]}</b><div>${day?`<span class="num">${fmt(n)} حضروا</span><div class="pr"><i style="width:${pct(n,CAP)}%"></i></div>`:`<span>السعة ${CAP} مقعد</span>`}</div></div>`}).join('')}</section>
  <div class="g2 g11"><section class="card"><h2>ورش العمل، من 1:00 إلى 3:00 م</h2><ul class="li">${WS.map((w,i)=>{const n=S.bk['w'+i],f=n>=w[1];return`<li><div class="m"><b>${w[0]}</b><small class="num">${n} من ${w[1]} مقعداً</small><div class="pr"><i style="width:${pct(n,w[1])}%"></i></div></div><button class="btn o" data-a="ws" data-v="${i}"${f?' disabled':''}>${f?'اكتملت':'احجز مقعداً'}</button></li>`}).join('')}</ul></section>
  <section class="card"><h2>الجلسات الاستشارية</h2>${[0,1,2,3].map(e=>`<h3 style="margin:${e?18:0}px 0 8px">المستشار ${['الأول','الثاني','الثالث','الرابع'][e]}</h3><div class="sl">${S.slots.map((s,i)=>s.e!==e?'':`<button data-a="slot" data-v="${i}" class="${s.by?'on':''}"><b class="num">${HR[s.h]} م</b><small>${s.by?esc(by(s.by)?.n):'متاح للحجز'}</small></button>`).join('')}</div>`).join('')}</section></div>`},
booths(){const c=s=>S.booths.filter(b=>b.s===s).length;return hd('المعرض المصاحب','اضغط على الجناح لحجزه أو تعديل حالته')+kp([[18,'جناحاً'],[c('p'),'مؤكّد'],[c('r'),'محجوز مبدئياً'],[c(''),'متاح']])
  +`<section class="card"><div class="hall"><div class="stg">مدخل قاعة المعرض</div>${S.booths.map(b=>`<button data-a="booth" data-v="${b.id}" class="${b.s}"><b class="num">${b.id}</b>${b.s?esc(b.by):'متاح'}</button>`).join('')}</div></section>`},
msgs(){const t=TPL[TP],n=aud(t).length;return hd('الرسائل','واتساب والبريد من مكان واحد، لمن وافق على الاستلام فقط')
  +`<div class="g2 g11"><section class="card"><div class="seg" role="group" aria-label="القناة" style="margin-bottom:14px"><button data-a="ch" data-v="wa" aria-pressed="${CH==='wa'}">واتساب</button><button data-a="ch" data-v="em" aria-pressed="${CH==='em'}">البريد الإلكتروني</button></div>
  <div class="tpl">${TPL.map((x,i)=>`<button data-a="tp" data-v="${i}" aria-pressed="${i===TP}"><b>${x.t}</b><small>${x.w}</small></button>`).join('')}</div></section>
  <section class="card"><label class="fl" style="margin-bottom:16px">نص الرسالة<textarea id="tx" rows="5">${esc(t.x)}</textarea></label><div id="pv">${prev()}</div>
  <div class="row sp" style="margin-top:16px"><span>تصل إلى <b class="num">${fmt(n)}</b> ${t.a}</span><button class="btn" data-a="send"${n?'':' disabled'}>${ic(CH==='wa'?'wa':'mail')}إرسال تجريبي</button></div></section></div>
  <section class="card"><h2>سجل الإرسال</h2><div class="tw"><table><thead><tr><th>الرسالة</th><th>القناة</th><th>أُرسلت</th><th>وصلت</th><th>قُرئت</th><th>الوقت</th></tr></thead><tbody>${S.sent.map(s=>`<tr><td><b>${esc(s.t)}</b></td><td>${s.c==='wa'?'واتساب':'البريد'}</td><td class="num">${fmt(s.n)}</td><td class="num">${fmt(s.d)}</td><td class="num">${fmt(s.r)}</td><td>${esc(s.w)}</td></tr>`).join('')}</tbody></table></div></section>`},
tasks(){const d=S.tasks.filter(t=>t.k).length;return hd('المهام',`أُنجز ${d} من ${S.tasks.length}`)
  +`<section class="card"><form id="tf" class="row" style="margin-bottom:18px;flex-wrap:nowrap"><input id="tn" aria-label="مهمة جديدة" placeholder="اكتب مهمة جديدة"><button class="btn">${ic('plus')}أضف</button></form><ul class="li">${[...S.tasks].sort((a,b)=>a.k-b.k||a.d.localeCompare(b.d)).map(t=>`<li class="${t.k?'done':''}"><label class="ck"><input type="checkbox" data-t="${t.id}"${t.k?' checked':''}><span class="m"><b>${esc(t.t)}</b><small>${esc(t.g)}، <bdi class="num">${t.d}</bdi></small></span></label></li>`).join('')}</ul></section>`},
reports(){const act=cnt(p=>p.s!=='no'),all=cnt(came),day=S.mode==='day';const og={};S.people.forEach(p=>{if(p.s!=='no')og[p.o]=(og[p.o]||0)+1});
  return hd('التقارير',day?'تقرير الملتقى كما هو الآن':'تكتمل أرقام الحضور يوم الملتقى',seg()+`<button class="btn o" data-a="print">${ic('down')}طباعة أو PDF</button>`)
  +kp([[fmt(act),'مسجّل'],[day?fmt(all):'لم يبدأ','حضروا'],[day?pct(all,act)+'%':'لم يبدأ','نسبة الحضور'],[S.booths.filter(b=>b.s).length,'جناحاً محجوزاً']])
  +`<div class="g2 g11"><section class="card"><h2>${day?'الحضور حسب الفئة':'التسجيل حسب الفئة'}</h2><ul class="li">${TYPES.map(t=>{const a=cnt(p=>p.t===t&&p.s!=='no'),b=cnt(p=>p.t===t&&came(p));return`<li><div class="m"><div class="row sp"><b>${t}</b><span class="num">${day?b+' من '+a:a}</span></div><div class="pr"><i style="width:${day?pct(b,a):pct(a,act)}%"></i></div></div></li>`}).join('')}</ul></section>
  <section class="card"><h2>أكثر الجهات تسجيلاً</h2><ul class="li">${Object.entries(og).sort((a,b)=>b[1]-a[1]).slice(0,7).map(o=>`<li><div class="m">${esc(o[0])}</div><b class="num">${o[1]}</b></li>`).join('')}</ul></section></div>`},
links(){const L=[['موقع الملتقى والتسجيل','globe','كل تسجيل جديد في موقعكم يظهر في «المسجّلون» مباشرة، وننقل المسجّلين الحاليين.','وصول إلى قاعدة التسجيل الحالية من مبرمج الموقع'],['واتساب الرسمي','wa','تأكيد التسجيل وبطاقة الدخول والتذكير والشكر، من رقم الملتقى، مع حالة وصول كل رسالة.','رقم مخصّص وحساب أعمال موثّق لدى Meta'],['البريد الإلكتروني','mail','إرسال البطاقة والتحديثات من بريد الملتقى، مع رابط إيقاف الرسائل.','صلاحية ضبط سجلات الدومين (DNS)'],['بوابات الحضور','scan','المسح من متصفح الجوال دون أجهزة خاصة، ودخول وخروج لكل بوابة، ومنع تكرار البطاقة.','جوال لكل بوابة واتصال بالإنترنت']];
  return hd('الارتباطات','ما نربطه بالنظام، وما نحتاجه منكم لكل ربط')+`<section class="card" style="margin-bottom:18px"><ul class="li">${L.map(l=>`<li style="align-items:flex-start;padding:18px 0"><span style="color:var(--teal);padding-top:3px">${ic(l[1]==='globe'?'link':l[1])}</span><div class="m"><b>${l[0]}</b><p>${l[2]}</p><small>نحتاج منكم: ${l[3]}</small></div></li>`).join('')}</ul></section>
  <section class="card"><h2>مسار الزائر</h2><ul class="li">${['يسجّل من موقع الملتقى','تصله بطاقته برمز الدخول على البريد وواتساب','يؤكّد حضوره بضغطة من الرسالة','يُمسح رمزه عند البوابة ويظهر في الحضور','تصله رسالة شكر واستبيان بعد الملتقى'].map((x,i)=>`<li><b class="num" style="min-width:22px">${i+1}</b><div class="m">${x}</div></li>`).join('')}</ul><a class="btn o" style="margin-top:14px;text-decoration:none" href="design/">ملفات التصميم للتنزيل</a></section>`}
};
function filt(){const q=F.q.trim();return S.people.filter(p=>(!F.t||p.t===F.t)&&(!F.s||p.s===F.s)&&(!q||(p.n+' '+p.o+' '+p.tel+' '+code(p)).toLowerCase().includes(q.toLowerCase())))}
function plist(){const a=filt();return a.length?`<p style="margin-bottom:6px">${fmt(a.length)} نتيجة</p><div class="tw"><table><thead><tr><th>الاسم</th><th class="hc">الجهة</th><th class="hc">الفئة</th><th>الحالة</th><th class="hc">الجوال</th></tr></thead><tbody>${a.slice(0,F.n).map(p=>`<tr data-p="${p.id}"><td><button class="nm">${esc(p.n)}</button></td><td class="hc">${esc(p.o)}</td><td class="hc">${p.t}</td><td>${tag(p)}</td><td class="hc"><bdi dir="ltr" class="num">${esc(p.tel)}</bdi></td></tr>`).join('')}</tbody></table></div>${a.length>F.n?'<div style="text-align:center;margin-top:16px"><button class="btn o" data-a="mr">اعرض المزيد</button></div>':''}`:'<div class="emp">لا توجد نتائج. غيّر البحث أو الفئة.</div>'}
function glog(){const a=S.log.length?S.log:S.people.filter(came).sort((x,y)=>y.at-x.at).slice(0,7).map(p=>({id:p.id,k:p.s,at:p.at,g:p.g}));return a.slice(0,7).map(l=>{const p=by(l.id);return p?`<li><div class="m"><b>${esc(p.n)}</b><small>${p.t}، ${GATES[l.g]}، ${tm(l.at)}</small></div><span class="tag ${l.k==='in'?'ok':l.k==='out'?'':'w'}">${l.k==='in'?'دخول':l.k==='out'?'خروج':'مكرّر'}</span></li>`:''}).join('')}
function person(id){const p=by(id);if(!p)return;modal(p.n,`<div class="bdg"><div class="q">${qr(code(p))}</div><div><b>${esc(p.n)}</b>${esc(p.o)}<br>${p.t}<br><bdi dir="ltr">${code(p)}</bdi></div></div><ul class="li"><li><div class="m">الحالة</div>${tag(p)}</li><li><div class="m">الجوال</div><bdi dir="ltr" class="num">${esc(p.tel)}</bdi></li><li><div class="m">البريد</div><bdi dir="ltr" style="overflow-wrap:anywhere">${esc(p.mail)}</bdi></li><li><div class="m">واتساب</div>${p.wa?'وافق على الاستلام':'لم يوافق'}</li></ul><div class="row" style="margin-top:18px">${p.s==='new'?`<button class="btn" data-a="ok" data-v="${id}">تأكيد الحضور</button>`:''}${S.mode==='day'&&p.s!=='no'?`<button class="btn" data-a="chk" data-v="${id}">${p.s==='in'?'تسجيل خروج':'تسجيل دخول'}</button>`:''}${p.s!=='no'?`<button class="btn o" data-a="card" data-v="${id}">إرسال البطاقة</button>`:''}${p.s==='new'||p.s==='ok'?`<button class="btn d" data-a="no" data-v="${id}">إلغاء التسجيل</button>`:p.s==='no'?`<button class="btn o" data-a="ok" data-v="${id}">إعادة التسجيل</button>`:''}</div>`)}

/* ---------- الرسائل ---------- */
const TPL=[{t:'تأكيد التسجيل وبطاقة الدخول',w:'تلقائي عند التسجيل',a:'مسجّلاً',f:p=>p.s!=='no',x:'حياك الله {الاسم}\nتم تسجيلك في ملتقى تنمية الموارد المالية.\nالسبت 30 يناير 2027، جامعة الأميرة نورة بالرياض.\nأبرز بطاقتك عند البوابة.',b:'بطاقة الدخول'},
{t:'طلب تأكيد الحضور',w:'قبل الملتقى بأسبوعين',a:'لم يؤكّدوا حضورهم',f:p=>p.s==='new',x:'{الاسم}، نلقاك في الملتقى يوم السبت 30 يناير؟\nأكّد حضورك لنحجز مقعدك.',b:'أؤكد حضوري'},
{t:'تذكير وموقع البوابة',w:'قبل الملتقى بيوم',a:'مسجّلاً',f:p=>p.s!=='no',x:'{الاسم}، موعدنا غداً.\nتبدأ الورش 1:00 ظهراً، والجلسة الأولى 3:30 عصراً.\nجهّز بطاقتك قبل الوصول.',b:'موقع الملتقى'},
{t:'شكر واستبيان',w:'بعد الملتقى',a:'حضروا',f:came,x:'شكراً لحضورك {الاسم}.\nرأيك يهمّنا، والاستبيان يأخذ دقيقة واحدة.',b:'شارك رأيك'}];
const aud=t=>S.people.filter(p=>t.f(p)&&(CH==='wa'?p.wa:TP===0||p.up));
function prev(){const t=TPL[TP],p=aud(t)[0]||S.people[0],x=esc(t.x).replaceAll('{الاسم}',esc(p.n.split(' ')[0]));return CH==='wa'?`<div class="wa"><div class="b">${x}<span>${t.b}</span></div></div>`:`<div class="em"><header>ملتقى تنمية الموارد المالية</header><div class="sb">${t.t}</div><div>${x}<br><span class="cta">${t.b}</span></div></div>`}

/* ---------- المسح ---------- */
let last='',lt=0;
function check(raw){const c=String(raw).trim().toUpperCase().replace(/^MQ-?/,''),p=/^\d+$/.test(c)?by(+c):null;let k,h;
  if(!p){k='x';h='<b>البطاقة غير معروفة</b>تأكّد من الرمز أو ابحث بالاسم'}
  else if(p.s==='no'){k='x';h=`<b>${esc(p.n)}</b>التسجيل ملغى`}
  else if(p.s==='in'){k='w';h=`<b>${esc(p.n)}</b>دخل من قبل، الساعة ${tm(p.at)}`;S.log.unshift({id:p.id,k:'dup',at:now(),g:GT})}
  else{enter(p);k='';h=`<b>${esc(p.n)}</b>${esc(p.o)}<br>${p.t}، تم تسجيل الدخول`}
  S.log.length=Math.min(S.log.length,40);save();const v=$('#vf');if(!v)return;$('.res',v)?.remove();v.insertAdjacentHTML('beforeend',`<div class="res ${k}" role="alert">${h}</div>`);const r=$('.res',v);setTimeout(()=>r.remove(),2800);$('#lg').innerHTML=glog();const g=$('.g2 .tag.ok');if(g)g.textContent='داخل الآن '+fmt(cnt(p=>p.s==='in'))}
function enter(p){const g=GT;if(!S.log.length)S.log=S.people.filter(came).sort((x,y)=>y.at-x.at).slice(0,6).map(p=>({id:p.id,k:p.s,at:p.at,g:p.g}));if(!p.w)p.w=p.s;p.s='in';p.at=now();p.g=g;S.log.unshift({id:p.id,k:'in',at:p.at,g})}
function stopCam(){if(cam){cam.getTracks().forEach(t=>t.stop());cam=null}}
async function camera(){if(cam){stopCam();draw();return}
  try{if(!window.jsQR)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/jsqr.js';s.onload=ok;s.onerror=no;document.head.append(s)});
    cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch{toast('لم تُفتح الكاميرا. اسمح بها من المتصفح أو اكتب الرمز.');return}
  const v=$('#vid');if(!v){stopCam();return}v.srcObject=cam;v.hidden=false;await v.play();$('[data-a=cam] span').textContent='إيقاف الكاميرا';
  const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});(function f(){if(!cam||!v.isConnected)return;if(v.videoWidth){const k=Math.min(1,640/v.videoWidth);c.width=v.videoWidth*k;c.height=v.videoHeight*k;x.drawImage(v,0,0,c.width,c.height);const r=jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height);if(r?.data&&(r.data!==last||Date.now()-lt>4000)){last=r.data;lt=Date.now();check(r.data)}}setTimeout(f,160)})()}

/* ---------- الأفعال ---------- */
const again=(id,m)=>{save();draw();person(id);toast(m)};
const A={close:()=>D.close(),mode:setMode,mr(){F.n+=25;$('#pl').innerHTML=plist()},
add(){modal('إضافة مسجّل',`<form class="frm" id="af"><label class="fl">الاسم الكامل<input name="n" required minlength="3" autocomplete="off"></label><label class="fl">الجهة<input name="o" required autocomplete="off"></label><label class="fl">الجوال<input name="tel" dir="ltr" inputmode="tel" required pattern="05[0-9]{8}" title="رقم يبدأ بـ05 من 10 أرقام" placeholder="05"></label><label class="fl">الفئة<select name="t">${TYPES.map(t=>`<option>${t}</option>`).join('')}</select></label><label class="ck"><input type="checkbox" name="wa" checked><span>وافق على استلام رسائل واتساب</span></label><button class="btn">إضافة وإصدار البطاقة</button></form>`)},
ok(v){const p=by(+v);p.s='ok';again(+v,'تم تأكيد الحضور')},no(v){const p=by(+v);p.s='no';again(+v,'أُلغي التسجيل')},
chk(v){const p=by(+v);if(p.s==='in'){p.s='out';S.log.unshift({id:p.id,k:'out',at:now(),g:p.g||0})}else enter(p);again(+v,p.s==='in'?'تم تسجيل الدخول':'تم تسجيل الخروج')},
card(v){const p=by(+v);toast(p.wa?'في النظام الفعلي تصله البطاقة على واتساب والبريد':'في النظام الفعلي تصله البطاقة على البريد')},
csv(){const q=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"',t='\ufeff'+[['الرمز','الاسم','الجهة','الفئة','الحالة','الجوال','البريد'],...filt().map(p=>[code(p),p.n,p.o,p.t,ST[p.s][0],p.tel,p.mail])].map(r=>r.map(q).join(',')).join('\r\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/csv'}));a.download='المسجلون.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('نُزّل الملف')},
sim(){const p=S.people.find(p=>p.s==='ok'||p.s==='new');if(p)check(code(p))},cam:camera,
ws(v){S.bk['w'+v]++;save();draw();toast('حُجز المقعد')},
slot(v){const s=S.slots[v];if(s.by){modal('موعد محجوز',`<p style="margin:12px 0 18px"><b>${esc(by(s.by)?.n)}</b>، الساعة ${HR[s.h]} م</p><button class="btn d" data-a="free" data-v="${v}">إلغاء الحجز</button>`)}else modal('حجز استشارة',`<form class="frm" id="sf" data-v="${v}"><p>الساعة ${HR[s.h]} م، لمدة نصف ساعة</p><label class="fl">المستفيد<select name="p">${S.people.filter(p=>p.s!=='no').slice(0,40).map(p=>`<option value="${p.id}">${esc(p.n)}</option>`).join('')}</select></label><button class="btn">تأكيد الحجز</button></form>`)},
free(v){S.slots[v].by=0;save();D.close();draw();toast('أُلغي الحجز')},
booth(v){const b=S.booths[v-1];modal('الجناح '+b.id,`<form class="frm" id="bf" data-v="${v}"><label class="fl">الجهة العارضة<input name="by" value="${esc(b.by)}" autocomplete="off"></label><label class="fl">الحالة<select name="s"><option value="">متاح</option><option value="r"${b.s==='r'?' selected':''}>محجوز مبدئياً</option><option value="p"${b.s!=='r'?' selected':''}>مؤكّد</option></select></label><button class="btn">حفظ</button></form>`)},
ch(v){CH=v;draw()},tp(v){TP=+v;draw()},
send(){const t=TPL[TP],n=aud(t).length;S.sent.unshift({c:CH,t:t.t,n,d:Math.round(n*.985),r:Math.round(n*(CH==='wa'?.88:.61)),w:'الآن (تجريبي)'});save();draw();toast(`إرسال تجريبي إلى ${fmt(n)}، ولم تُرسل رسالة فعلية`)},
print:()=>print(),more(){modal('الأقسام',`<div class="more" style="margin-top:12px">${['desk','program','booths','tasks','reports','links'].map(nv).map(n=>`<button data-go="${n[0]}">${ic(n[2])}${n[1]}</button>`).join('')}</div>`)}};
document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g){D.open&&D.close();location.hash=g.dataset.go;return}const a=e.target.closest('[data-a]');if(a){A[a.dataset.a](a.dataset.v);return}const p=e.target.closest('[data-p]');if(p)person(+p.dataset.p)});
document.addEventListener('input',e=>{const i=e.target.id;if(i==='q'){F.q=e.target.value;F.n=25;$('#pl').innerHTML=plist()}if(i==='tx'){TPL[TP].x=e.target.value;$('#pv').innerHTML=prev()}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='ft'||t.id==='fs'){F[t.id[1]]=t.value;F.n=25;$('#pl').innerHTML=plist()}if(t.id==='gt')GT=+t.value;if(t.dataset.t){S.tasks.find(x=>x.id==t.dataset.t).k=+t.checked;save();draw()}});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f));
  if(f.id==='mf'){const v=$('#mc').value;if(v.trim())check(v);$('#mc').value=''}
  if(f.id==='tf'){const v=$('#tn').value.trim();if(!v)return;S.tasks.push({id:Date.now(),t:v,g:'عام',d:'2027-01-28',k:0});save();draw();toast('أُضيفت المهمة')}
  if(f.id==='af'){const p={id:Math.max(...S.people.map(p=>p.id))+1,n:d.n.trim(),o:d.o.trim(),t:d.t,tel:d.tel,mail:'لم يُدخل',s:'new',wa:!!d.wa,up:false,d:13};S.people.unshift(p);again(p.id,'أُضيف وصدرت بطاقته')}
  if(f.id==='sf'){S.slots[f.dataset.v].by=+d.p;save();D.close();draw();toast('حُجز الموعد')}
  if(f.id==='bf'){const b=S.booths[f.dataset.v-1],n=d.by.trim();if(d.s&&!n){f.by.focus();toast('اكتب اسم الجهة العارضة');return}b.s=d.s;b.by=d.s?n:'';save();D.close();draw();toast('حُفظ الجناح')}});
$('#rst').onclick=()=>{S=seed();save();draw();toast('عادت البيانات كما كانت')};
let cur='';function draw(){const k=V[location.hash.slice(1)]?location.hash.slice(1):'home';stopCam();
  $('#nav').innerHTML=GR.map(g=>(g[0]?`<div class="gl">${g[0]}</div>`:'')+g[1].map(nv).map(n=>`<button data-go="${n[0]}"${n[0]===k?' aria-current="page"':''}>${ic(n[2])}${n[1]}</button>`).join('')).join('');
  $('#dock').innerHTML=['desk','people','gate','msgs','tasks'].map((d,i)=>`<button data-go="${d}" title="${nv(d)[1]}" aria-label="${nv(d)[1]}"${d===k?' aria-current="page"':''}>${art(d)}</button>${i?'':'<hr>'}`).join('');
  $('#tb').innerHTML=[NAV[0],NAV[1],NAV[2],NAV[5]].map(n=>`<button data-go="${n[0]}"${n[0]===k?' aria-current="page"':''}>${ic(n[2])}${n[1]}</button>`).join('')+`<button data-a="more"${['program','booths','tasks','reports','links','desk'].includes(k)?' aria-current="page"':''}>${ic('more')}المزيد</button>`;
  $('#v').innerHTML=V[k]();if(k!==cur){if(cur){scrollTo(0,0);$('#v').focus({preventScroll:true})}cur=k}}
addEventListener('hashchange',draw);draw();
