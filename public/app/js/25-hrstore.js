/* ═══════════════════════════════════════════════════════════════════════════
 * 25-hrstore.js — حروف ودروس ← «المتجر»: إدارة طلبات huroofduroos.com/store
 * ───────────────────────────────────────────────────────────────────────────
 * تبويب داخل تطبيق حروف (HR_TABS في 03-huroof، HR_VIEWS في 99-boot).
 * كلّ البيانات من خادم حروف عبر hrApi (جسر x-system-token):
 *   admin/store/summary · admin/store/orders · admin/store/orders/:ref (+ events)
 *   PATCH admin/store/orders/:ref · POST …/shipment · …/track · …/recheck · …/resend-email
 *   admin/store/products (+ PUT /:slug) · POST admin/store/images · PUT admin/store/settings · POST admin/store/purge-test
 *   admin/store/inventory (+ PUT /:slug) · …/:ref/ship-now
 *   …/quotes · …/cancel-shipment (OTO)
 * البادئة hst — تعريفات فقط (لا تنفيذ عند التحميل).
 * ═══════════════════════════════════════════════════════════════════════════ */

let HST={sum:null,orders:null,inv:[],err:null,filter:'all',q:'',allOpen:false};

const HST_PAY={pending:['بانتظار الدفع','#f59e0b'],paid:['مدفوع','#22c55e'],failed:['فشل الدفع','#ef4444'],cancelled:['أُلغي الدفع','#64748b'],refunded:['مُسترجَع','#a78bfa']};
const HST_FUL={new:['جديد','#3b82f6'],preparing:['نجهّزه','#f59e0b'],shipped:['في الطريق','#6366f1'],delivered:['وصل','#22c55e'],cancelled:['أُلغي','#64748b']};
const HST_FILTERS=[
  ['todo','بانتظار التجهيز',o=>o.paymentStatus==='paid'&&(o.fulfillment==='new'||o.fulfillment==='preparing')],
  ['transit','في الطريق',o=>o.paymentStatus==='paid'&&o.fulfillment==='shipped'],
  ['done','مكتملة',o=>o.paymentStatus==='paid'&&o.fulfillment==='delivered'],
  ['paid','كلّ المدفوعة',o=>o.paymentStatus==='paid'],
  ['unpaid','غير مدفوعة',o=>o.paymentStatus==='pending'||o.paymentStatus==='failed'||o.paymentStatus==='cancelled'],
  ['refunded','مُسترجَعة',o=>o.paymentStatus==='refunded'],
  ['all','الكلّ',()=>true],
];

function hstSar(n){return HR_ar(n)+' ر.س';}
function hstPhone(p){p=String(p||'');return /^9665\d{8}$/.test(p)?'0'+p.slice(3):p;}
function hstAddr(a){a=a||{};return [a.city,a.district&&('حيّ '+a.district),a.street,a.buildingNo&&('مبنى '+a.buildingNo),a.additionalNo&&('إضافيّ '+a.additionalNo),a.postalCode&&('ص.ب '+a.postalCode),a.shortAddress].filter(Boolean).join(' — ');}
function hstWhen(s){if(!s)return '—';try{return new Date(s).toLocaleString('ar-SA',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}catch(e){return '—'}}

function hrViewStore(){HST.orders=null;HST.err=null;hrSet(hrLoading());hstLoad();}

async function hstLoad(){
  try{
    const [sum,list,inv,prods]=await Promise.all([hrApi('admin/store/summary'),hrApi('admin/store/orders'),hrApi('admin/store/inventory'),hrApi('admin/store/products')]);
    HST.sum=sum;HST.orders=list.orders||[];HST.inv=inv.products||[];HST.prods=prods.products||[];HST.err=null;
  }catch(e){HST.err=e.message||'خطأ';}
  if(hrActive('store'))hstRender();
}

function hstSetFilter(f){HST.filter=f;hstRender();}
function hstSearch(v){HST.q=v;hstRenderTable();}

function hstFiltered(){
  const f=(HST_FILTERS.find(x=>x[0]===HST.filter)||HST_FILTERS[0])[2];
  const q=(HST.q||'').trim().toLowerCase();
  return (HST.orders||[]).filter(f).filter(o=>!q||[o.no,o.customer&&o.customer.name,o.customer&&o.customer.phone,hstPhone(o.customer&&o.customer.phone),o.customer&&o.customer.email,o.address&&o.address.city,o.trackingNo,o.tracking&&o.tracking.number].join(' ').toLowerCase().includes(q));
}

function hstRender(){
  if(HST.err){hrSet(hrErr(HST.err,'hstLoad()'));return}
  const s=HST.sum||{};
  const counts=Object.fromEntries(HST_FILTERS.map(([k,,fn])=>[k,(HST.orders||[]).filter(fn).length]));
  hrSet(`${hrHead('المتجر','shopping-bag',`
      <a class="btn btn-ghost btn-sm" href="https://huroofduroos.com/store" target="_blank" rel="noopener"><i data-lucide="external-link"></i> فتح المتجر</a>
      <button class="btn btn-ghost btn-sm" onclick="hstLoad()"><i data-lucide="refresh-cw"></i> تحديث</button>`)}
    ${s.test||!s.open?`<div class="card" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:12px 16px;margin-bottom:14px;font-size:13px">
      ${s.open?'':hrChip('البيع متوقّف','#f59e0b')} ${s.test?hrChip('وضع التجربة: لا يُخصم مبلغ حقيقيّ','#ef4444'):''}
      ${s.testOrders?`<button class="btn btn-ghost btn-sm" onclick="hstPurgeTest()">احذف طلبات التجربة (${HR_ar(s.testOrders)})</button>`:''}</div>`:''}
    ${hstTodoHtml()}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:14px">
      ${hrTile(HR_ar(s.toShip||0),'للشحن','#f59e0b')}
      ${hrTile(HR_ar(s.inTransit||0),'في الطريق','#6366f1')}
      ${hrTile(hstSar(s.revenue||0),'الإيراد','var(--gold)')}
    </div>
    ${hstInvHtml()}
    <details class="card" ${HST.allOpen?'open':''} ontoggle="HST.allOpen=this.open"><summary style="cursor:pointer;font-weight:800">كلّ الطلبات (${HR_ar((HST.orders||[]).length)})</summary>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 10px">
        ${HST_FILTERS.map(([k,l])=>`<button class="btn btn-sm ${HST.filter===k?'btn-gold':'btn-ghost'}" onclick="hstSetFilter('${k}')">${l} (${HR_ar(counts[k])})</button>`).join('')}
        <button class="btn btn-ghost btn-sm" onclick="hstExportCsv()"><i data-lucide="download"></i> تصدير CSV</button>
      </div>
      <input class="field" placeholder="بحث: رقم الطلب، الاسم، الجوال، المدينة، رقم الشحنة…" value="${esc(HST.q)}" oninput="hstSearch(this.value)" style="margin-bottom:12px">
      <div id="hstTable"></div></details>`);
  hstRenderTable();
}

/* ─── «عليك الحين»: ما يحتاج يداً فقط، وكلّ بطاقة بزرّ واحد ─── */
const HST_WEEK=7*864e5;
function hstTodo(){
  const out=[];
  (HST.orders||[]).filter(o=>o.paymentStatus==='paid').forEach(o=>{
    if(o.stockState==='oversold'&&o.fulfillment!=='delivered'&&o.fulfillment!=='shipped')out.push({k:'refund',o});
    else if(o.fulfillment==='new'||o.fulfillment==='preparing')out.push({k:'ship',o});
    else if(o.fulfillment==='shipped'&&Date.now()-new Date(o.shippedAt)>HST_WEEK)out.push({k:'late',o});
  });
  return out.sort((a,b)=>new Date(a.o.createdAt)-new Date(b.o.createdAt));   // الأقدم أوّلاً
}
function hstTodoHtml(){
  const list=hstTodo();
  if(!list.length)return `<div class="card" style="margin-bottom:14px;padding:22px 18px"><b style="font-size:17px">ما عليك شي الحين.</b><div style="color:var(--muted);font-size:13px;margin-top:4px">أوّل ما يجي طلب مدفوع يظهر هنا، ويوصلك بريد.</div></div>`;
  return `<div style="font-weight:800;font-size:17px;margin:4px 0 10px">عليك الحين (${HR_ar(list.length)})</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:12px;margin-bottom:16px">${list.map(hstCard).join('')}</div>`;
}
function hstCard({k,o}){
  const a=o.address||{},c=o.customer||{},s=o.shipment,ref=esc(o.ref),oto=HST.sum&&HST.sum.carriers&&HST.sum.carriers.oto,label=s&&/^https:\/\//i.test(s.labelUrl||'')?s.labelUrl:'';
  const btn=(js,t,cls)=>`<button class="btn ${cls||'btn-gold'}" onclick="${js}">${t}</button>`;
  let act='',hint='';
  if(k==='refund'){hint='بيعت القطعة لغيره قبل ما يكمل الدفع. رجّع المبلغ من لوحة تلر.';act=btn(`hstQuick('${ref}',{paymentStatus:'refunded',fulfillment:'cancelled'},'رجّعت المبلغ فعلاً من تلر؟')`,'رجّعت المبلغ');}
  else if(k==='late'){hint='في الطريق من أكثر من أسبوع.';act=btn(`hstQuick('${ref}',{fulfillment:'delivered'})`,'وصل');}
  else if(label){hint='البوليصة جاهزة. ألصقها على الطرد وسلّمه، والباقي يتحدّث وحده.';act=`<a class="btn btn-gold" href="${esc(label)}" target="_blank" rel="noopener">اطبع البوليصة</a>`;}
  else if(s&&(s.state==='requested'||s.state==='claiming')){hint=s.error?esc(s.error):'البوليصة تصدر الحين…';act=btn(`hstPoke('${ref}')`,'حدّث','btn-ghost');}
  else if(oto){hint=s&&s.error?esc(s.error):'';act=btn(`hstShipNow('${ref}',this)`,'اشحن');}
  else act=`<input class="field" id="hstQ_${ref}" dir="ltr" placeholder="رقم الشحنة" style="flex:1;min-width:120px;margin:0">${btn(`hstShipped('${ref}')`,'شحنته')}`;
  return `<div class="card" style="margin:0;display:flex;flex-direction:column;gap:10px">
    <div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(a.recipientName||c.name||'')}</b><span style="color:var(--muted);font-size:12px" dir="ltr">#${esc(o.no)}</span></div>
    <div style="font-size:14px;line-height:1.8">${(o.items||[]).map(l=>esc(l.name)+(l.qty>1?' × '+HR_ar(l.qty):'')).join('<br>')}<div style="color:var(--muted)">${esc(a.city||'')} · ${esc(o.shipping&&o.shipping.label||'')} · ${hstWhen(o.paidAt||o.createdAt)}${o.isTest?' · تجربة':''}</div></div>
    ${hint?`<div style="font-size:13px;color:var(--muted)">${hint}</div>`:''}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto">${act}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${k==='ship'&&!s?`<button class="btn btn-ghost btn-sm" onclick="hstCopyShip('${ref}')">انسخ العنوان</button><button class="btn btn-ghost btn-sm" onclick="hstQuick('${ref}',{fulfillment:'delivered'},'وصّلت الطلب للعميل بنفسك؟ يوصله بريد.')">وصّلته بنفسي</button>`:''}<button class="btn btn-ghost btn-sm" onclick="hstOpen('${ref}')">التفاصيل</button></div></div>`;
}
function hstOrder(ref){return (HST.orders||[]).find(o=>o.ref===ref);}
function hstCopyShip(ref){const o=hstOrder(ref);if(o)hstCopy(hstShipText(o));}
async function hstQuick(ref,body,ask){
  if(ask&&!confirm(ask))return;
  try{await hrApi('admin/store/orders/'+encodeURIComponent(ref),{method:'PATCH',body});}catch(e){alert('تعذّر: '+e.message)}
  hstLoad();
}
function hstShipped(ref){
  const no=document.getElementById('hstQ_'+ref).value.trim(),o=hstOrder(ref);
  if(!no){alert('اكتب رقم الشحنة، ويوصل العميل ببريده.');return}
  hstQuick(ref,{carrier:o.shipping&&o.shipping.id||null,trackingNo:no,fulfillment:'shipped'});
}
async function hstShipNow(ref,b){
  b.disabled=true;b.textContent='نصدر البوليصة…';
  try{const r=await hrApi('admin/store/orders/'+encodeURIComponent(ref)+'/ship-now',{method:'POST'}),u=r.order&&r.order.shipment&&r.order.shipment.labelUrl;if(/^https:\/\//i.test(u||''))window.open(u,'_blank');}
  catch(e){alert('تعذّر: '+e.message)}
  hstLoad();
}
async function hstPoke(ref){try{await hrApi('admin/store/orders/'+encodeURIComponent(ref)+'/track',{method:'POST'});}catch(e){alert('تعذّر: '+e.message)}hstLoad();}

/* ─── المنتجات: قائمة تُدار من مكانها — العرض بمفتاح، والباقي بفتح المنتج ─── */
const HST_ST={available:'معروض',soon:'قريباً',draft:'مخفيّ'};
const HST_CAT={learning:'وسائل تعليميّة',accessory:'إكسسوارات'};
const HST_LAYOUTS={grid:['الشبكة','الأسرع للتصفّح'],shelf:['الرفّ','المنتجات واقفة على رفوف'],hive:['الخليّة','سداسيّات مثل لعبة الحروف'],stage:['المسرح','منتج كبير، والباقي بالسحب']};
function hstImg(u){u=String(u||'');return u.startsWith('/')?'https://huroofduroos.com'+u:u;}
function hstProd(slug){return (HST.prods||[]).find(p=>p.slug===slug);}
function hstInvRow(slug){return HST.inv.find(p=>p.slug===slug);}
function hstInvHtml(){
  const lay=(HST.sum&&HST.sum.settings&&HST.sum.settings.layout)||'grid';
  return `<div class="card hsl" style="margin-bottom:14px">
    <div class="hsl-top"><b>المنتجات</b>
      <button class="btn btn-ghost btn-sm" onclick="hstLayout()"><i data-lucide="layout-grid"></i> شكل العرض: ${(HST_LAYOUTS[lay]||HST_LAYOUTS.grid)[0]}</button>
      <button class="btn btn-ghost btn-sm" onclick="hstSettings()"><i data-lucide="settings"></i> الشحن وإيقاف البيع</button>
      <button class="btn btn-gold btn-sm" onclick="hstEdit(null)"><i data-lucide="plus"></i> منتج جديد</button></div>
    <div id="hstList">${hstListHtml()}</div></div>`;
}
function hstListHtml(){
  const rank={available:0,soon:1,draft:2},list=HST.inv.slice().sort((a,b)=>(rank[a.status]||0)-(rank[b.status]||0));
  return list.map(p=>{
    const f=hstProd(p.slug),s=esc(p.slug),pic=f&&f.images&&f.images[0];
    const facts=[p.sold?'بيع '+HR_ar(p.sold):'',p.held?'محجوز '+HR_ar(p.held):''].filter(Boolean).join(' · ');
    return `<div class="hsl-row${p.status==='draft'?' off':''}">
      <button class="hsl-main" type="button" onclick="hstEdit('${s}')" aria-label="تعديل ${esc(p.name)}">${pic?`<img src="${esc(hstImg(pic))}" alt="">`:'<span class="hsl-ph"><i data-lucide="image"></i></span>'}
        <span class="hsl-t"><b>${esc(p.name)}</b>${facts?`<small>${facts}</small>`:''}${p.waiting?`<small class="w">${HR_ar(p.waiting)} ينتظرون توفّره</small>`:p.status==='available'&&!p.stock?`<small class="w">وصل الحدّ. افتحه وارجع الرقم ٣٠</small>`:''}</span></button>
      <div class="hsl-m"><label><small>التكلفة</small><input inputmode="decimal" value="${p.unitCost==null?'':p.unitCost}" placeholder="—" onchange="hstCost('${s}',this)" aria-label="تكلفة ${esc(p.name)} بالريال"></label><span><small>البيع</small><b>${HR_ar(p.price)}</b></span>${hstMargin(p)}</div>
      ${p.status==='soon'?'<span class="hsl-soon">قريباً</span>':`<label class="hsl-sw" title="${p.status==='draft'?'مخفيّ':'معروض في المتجر'}"><input type="checkbox" ${p.status==='available'?'checked':''} onchange="hstShow('${s}',this)" aria-label="يظهر في المتجر"><i></i></label>`}</div>`;
  }).join('')||'<p style="color:var(--muted)">أضف أوّل منتج.</p>';
}
/* الهامش = الربح من سعر البيع، قبل رسوم الدفع. */
function hstPct(price,cost){return Math.round((price-cost)*100/price);}
function hstMargin(p){
  if(p.unitCost==null)return '<span><small>ربحك</small><b>—</b></span>';
  const d=Math.round((p.price-p.unitCost)*100)/100;
  return `<span class="${d>0?'g':'bad'}"><small>ربحك</small><b>${HR_ar(d)}</b><small>${HR_ar(hstPct(p.price,p.unitCost))}٪</small></span>`;
}
function hstToNum(v){const t=String(v).trim().replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[٫,]/g,'.');return t===''?null:Number(t);}
async function hstCost(slug,inp){
  const row=hstInvRow(slug),c=hstToNum(inp.value);if(!row)return;
  if(c!=null&&!(c>=0)){rToast('اكتب التكلفة رقماً، مثل 38',true);inp.value=row.unitCost==null?'':row.unitCost;return}
  inp.disabled=true;
  try{await hrApi('admin/store/inventory/'+slug,{method:'PUT',body:{unitCost:c}});row.unitCost=c==null?null:Math.round(c*100)/100;rToast('حُفظت التكلفة');}
  catch(e){rToast('تعذّر: '+e.message,true);}
  hstListRedraw();
}
function hstListRedraw(){const el=document.getElementById('hstList');if(el){el.innerHTML=hstListHtml();refreshIcons();}}
function hstBody(p){const {slug,position,supplierUrl,...product}=p;return product;}

async function hstShow(slug,box){
  const p=hstProd(slug),row=hstInvRow(slug);if(!p||!row)return;
  const status=box.checked?'available':'draft';box.disabled=true;
  try{await hrApi('admin/store/products/'+slug,{method:'PUT',body:{product:{...hstBody(p),status},position:p.position||0,supplierUrl:p.supplierUrl||null}});
    p.status=row.status=status;rToast(status==='available'?'ظهر في المتجر':'اختفى من المتجر');}
  catch(e){rToast('تعذّر: '+e.message,true);}
  hstListRedraw();
}

/* ─── شكل العرض في المتجر ─── */
function hstLayout(){
  const cur=(HST.sum&&HST.sum.settings&&HST.sum.settings.layout)||'grid';
  const hex='M12 1 22 7v11L12 24 2 18V7z',art={
    grid:'<rect x="6" y="6" width="26" height="22" rx="4"/><rect x="40" y="6" width="26" height="22" rx="4"/><rect x="74" y="6" width="26" height="22" rx="4"/><rect x="6" y="36" width="26" height="22" rx="4"/><rect x="40" y="36" width="26" height="22" rx="4"/><rect x="74" y="36" width="26" height="22" rx="4"/>',
    shelf:'<rect x="14" y="8" width="16" height="18" rx="2"/><rect x="45" y="5" width="16" height="21" rx="2"/><rect x="76" y="10" width="16" height="16" rx="2"/><path d="M4 26h98v3H4zM4 57h98v3H4z"/><rect x="14" y="38" width="16" height="19" rx="2"/><rect x="45" y="40" width="16" height="17" rx="2"/>',
    hive:[[16,2],[41,2],[66,2],[28.5,34],[53.5,34]].map(([x,y])=>`<path transform="translate(${x} ${y})" d="${hex}"/>`).join(''),
    stage:`<path transform="translate(31 3) scale(1.85)" d="${hex}"/><path opacity=".4" transform="translate(0 16) scale(1)" d="${hex}"/><path opacity=".4" transform="translate(82 16) scale(1)" d="${hex}"/><circle cx="43" cy="60" r="2.5"/><circle cx="53" cy="60" r="2.5"/><circle cx="63" cy="60" r="2.5"/>`};
  openModal('شكل عرض المنتجات',`<div class="hsl-lay">${Object.entries(HST_LAYOUTS).map(([k,[n,d]])=>`<div><label><input type="radio" name="hstLay" value="${k}" ${k===cur?'checked':''}><svg viewBox="0 0 106 64" aria-hidden="true">${art[k]}</svg><b>${n}</b><small>${d}</small></label><a href="https://huroofduroos.com/store?layout=${k}" target="_blank" rel="noopener">شوفه في المتجر</a></div>`).join('')}</div>`,async()=>{
    const layout=(document.querySelector('[name=hstLay]:checked')||{}).value||cur,b=document.getElementById('mSave'),s=HST.sum.settings;b.disabled=true;
    try{await hrApi('admin/store/settings',{method:'PUT',body:{paused:s.paused,autoShip:s.autoShip,fees:s.fees,layout}});closeModal();rToast('تغيّر شكل المتجر');hstLoad();}catch(e){b.disabled=false;rToast('تعذّر: '+e.message,true);}
  });
}

/* ─── المنتج: صورة واسم وسعر وعدد. والباقي اختياريّ خلف «تفاصيل أكثر» ─── */
let HST_ED=null;
const HST_TR={'ا':'a','أ':'a','إ':'e','آ':'a','ء':'','ؤ':'o','ئ':'e','ب':'b','ت':'t','ث':'th','ج':'j','ح':'h','خ':'kh','د':'d','ذ':'th','ر':'r','ز':'z','س':'s','ش':'sh','ص':'s','ض':'d','ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','ة':'a','و':'w','ي':'y','ى':'a'};
/* الرابط من الاسم، بلا تكرار. */
function hstSlug(name){
  const base=[...String(name).toLowerCase()].map(c=>c in HST_TR?HST_TR[c]:/[a-z0-9]/.test(c)?c:/[\u064B-\u0652\u0640]/.test(c)?'':'-').join('').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,34).replace(/-$/,'')||'item';
  const taken=new Set((HST.prods||[]).map(p=>p.slug).concat(['cart','order','track','policy']));let s=base,n=2;while(taken.has(s))s=base+'-'+n++;return s;
}
function hstEdit(slug,copy){
  const row=slug?hstInvRow(slug):null,p=slug?hstProd(slug):null;
  if(slug&&(!p||!row)){hstLoad();return}
  const create=!slug||!!copy,v=p||{};
  HST_ED={create,inv:create?null:row,p:v,images:create?[]:[...(v.images||[])],busy:0};
  const g=(id,label,val,extra)=>`<div><label for="hsp_${id}">${label}</label><input id="hsp_${id}" value="${esc(val==null?'':val)}" ${extra||''}></div>`;
  const ta=(id,label,val,rows,ph)=>`<div class="full"><label for="hsp_${id}">${label}</label><textarea id="hsp_${id}" rows="${rows}" placeholder="${esc(ph||'')}">${esc(val||'')}</textarea></div>`;
  const cur=create?'available':v.status||'draft';
  openModal(create?(copy?'منتج مشابه':'منتج جديد'):esc(v.shortName),`<div class="hse">
    <div class="hse-pics" id="hspImgs"></div><input type="file" id="hspFile" accept="image/*" multiple hidden onchange="hstUpload(this.files);this.value=''">
    <div class="full"><label for="hsp_name">اسم المنتج</label><input id="hsp_name" value="${esc(create?(v.shortName||''):v.shortName||v.name||'')}" placeholder="مثل: بزل الحروف العربيّة"></div>
    <div class="hse-3">${g('price','سعر البيع (ر.س)',v.price,'inputmode="numeric" oninput="hstGain()"')}${g('cost','التكلفة (ر.س)',row?row.unitCost:'','inputmode="decimal" oninput="hstGain()" placeholder="اختياريّ"')}${g('stock','أقصى عدد تقدر توفّره',create?30:row.stock,'inputmode="numeric"')}</div>
    <p id="hspGain" class="hse-gain" role="status"></p>
    ${ta('intro','وصف قصير',v.intro,3,'سطر أو سطرين يقولون وش هو ولمين')}
    <fieldset class="hse-st"><legend>في المتجر</legend>${Object.entries(HST_ST).map(([k,l])=>`<label><input type="radio" name="hspSt" value="${k}" ${k===cur?'checked':''}><span>${l}</span></label>`).join('')}</fieldset>
    <details class="hse-more"><summary>تفاصيل أكثر <small>اختياريّ، والفاضي ما يظهر للعميل</small></summary><div class="hse-2">
      ${ta('highlights','المميّزات، كلّ سطر ميزة',(v.highlights||[]).map(h=>h.title+(h.body?': '+h.body:'')).join('\n'),3,'قطع كبيرة: يمسكها الطفل بسهولة')}
      ${ta('box','وش في العلبة، كلّ سطر قطعة',(v.inTheBox||[]).join('\n'),2)}
      ${ta('specs','المواصفات، كلّ سطر مواصفة',(v.specs||[]).map(x=>x.label+': '+x.value).join('\n'),2,'العمر: من ٣ سنوات')}
      ${ta('classroomNote','ملاحظة قبل الشراء',v.classroomNote,2)}
      ${g('listPrice','السعر قبل الخصم (يحتاج ترخيص تخفيضات)',v.listPrice,'inputmode="numeric" placeholder="فاضي = بلا خصم"')}${g('tagline','سطر تحت الاسم',v.tagline)}${g('fullname','الاسم في الفاتورة',create?'':v.name,'placeholder="نفس اسم المنتج"')}
      ${g('brand','الماركة',v.brand)}${g('warranty','الضمان',v.warranty)}
      ${g('weight','الوزن مع التغليف (كيلو)',v.shipWeightKg==null?0.5:v.shipWeightKg,'inputmode="decimal"')}${g('dims','مقاس الكرتون سم',(v.shipDimsCm||[25,20,5]).join('×'),'dir="ltr"')}
      ${g('supplier','رابط المورّد (لك فقط)',v.supplierUrl,'dir="ltr" inputmode="url"')}${g('position','الترتيب، الأصغر أوّلاً',create?500:v.position,'inputmode="numeric"')}
      <div><label for="hsp_category">القسم</label><select id="hsp_category">${Object.entries(HST_CAT).map(([k,l])=>`<option value="${k}" ${k===(v.category||'learning')?'selected':''}>${l}</option>`).join('')}</select></div>
      ${g('bundle','أشهر اشتراك هديّة معه',v.bundleMonths||0,'inputmode="numeric"')}
    </div></details>
    ${create?'':`<div class="hse-links"><button type="button" onclick="hstEdit('${esc(slug)}',true)">أضف منتجاً مشابهاً</button><a href="https://huroofduroos.com/store/${esc(slug)}" target="_blank" rel="noopener">افتح صفحته</a></div>`}
    <p id="hspErr" class="hse-err" role="alert" hidden></p></div>`,hstSaveProd);
  const m=document.querySelector('#modalRoot .modal');if(m){m.style.maxWidth='560px';
    m.addEventListener('dragover',e=>e.preventDefault());m.addEventListener('drop',e=>{e.preventDefault();hstUpload(e.dataTransfer.files);});}
  document.getElementById('mSave').textContent=create?'أضف المنتج':'حفظ';
  hstImgs();hstGain();
}
function hstNum(id){return hstToNum(document.getElementById('hsp_'+id).value);}
function hstGain(){
  const p=hstNum('price'),c=hstNum('cost'),el=document.getElementById('hspGain');if(!el)return;
  const d=p!=null&&c!=null?Math.round((p-c)*100)/100:NaN;
  el.textContent=Number.isNaN(d)?'':d>0?'ربحك في الحبّة '+hstSar(d)+' ('+HR_ar(hstPct(p,c))+'٪) قبل رسوم الدفع.':'السعر ما يغطّي التكلفة.';el.classList.toggle('bad',d<=0);
}
function hstImgs(){
  const el=document.getElementById('hspImgs');if(!el)return;
  el.innerHTML=HST_ED.images.map((u,i)=>`<figure><img src="${esc(hstImg(u))}" alt="" ${i?`onclick="hstImgFirst(${i})" title="اجعلها الأولى"`:''}><button type="button" onclick="hstImgDel(${i})" aria-label="احذف الصورة">×</button>${i?'':'<figcaption>الأساسيّة</figcaption>'}</figure>`).join('')
    +`<button type="button" class="hse-add${HST_ED.images.length?'':' big'}" onclick="document.getElementById('hspFile').click()" ${HST_ED.busy?'disabled':''}><i data-lucide="camera"></i>${HST_ED.busy?'نجهّز الصورة…':HST_ED.images.length?'صورة ثانية':'<b>أضف صورة المنتج</b><small>الخلفيّة البيضاء تنشال وحدها</small>'}</button>`;
  refreshIcons();
}
function hstImgFirst(i){HST_ED.images.unshift(HST_ED.images.splice(i,1)[0]);hstImgs();}
function hstImgDel(i){HST_ED.images.splice(i,1);hstImgs();}
/* تصغير، ثمّ إزالة الأبيض المتّصل بالحواف فقط (أبيض داخل المنتج يبقى)، ثمّ قصّ الفراغ. */
async function hstCut(file){
  const url=URL.createObjectURL(file),im=new Image();
  try{im.src=url;await im.decode();}catch(e){throw new Error('الملفّ ليس صورة يفتحها المتصفّح')}finally{URL.revokeObjectURL(url)}
  const k=Math.min(1,1200/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.max(1,Math.round(im.naturalWidth*k)),h=Math.max(1,Math.round(im.naturalHeight*k));
  let cv=document.createElement('canvas');cv.width=w;cv.height=h;let cx=cv.getContext('2d');cx.drawImage(im,0,0,w,h);
  const d=cx.getImageData(0,0,w,h),a=d.data,N=w*h;
  const white=i=>{const r=a[i*4],g=a[i*4+1],b=a[i*4+2];return a[i*4+3]<10||(Math.min(r,g,b)>=236&&Math.max(r,g,b)-Math.min(r,g,b)<=12)};
  const edge=[];for(let x=0;x<w;x++)edge.push(x,(h-1)*w+x);for(let y=0;y<h;y++)edge.push(y*w,y*w+w-1);
  if(edge.filter(white).length/edge.length>.9){   // خلفيّة بيضاء فعلاً، لا صورة من الواقع
    const seen=new Uint8Array(N),st=[];edge.forEach(i=>{if(!seen[i]&&white(i)){seen[i]=1;st.push(i)}});
    while(st.length){const i=st.pop(),x=i%w;for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<N&&!seen[j]&&white(j)){seen[j]=1;st.push(j)}}
    let cut=0;for(let i=0;i<N;i++)if(seen[i]){a[i*4+3]=0;cut++}
    if(cut<N*.97){
      for(let i=0;i<N;i++)if(!seen[i]){const x=i%w;if((x&&seen[i-1])||(x<w-1&&seen[i+1])||seen[i-w]||seen[i+w]){const m=Math.min(a[i*4],a[i*4+1],a[i*4+2]);a[i*4+3]=Math.min(a[i*4+3],m>200?Math.round((255-m)*4.6):255)}}
      cx.putImageData(d,0,0);
      let x0=w,y0=h,x1=0,y1=0;for(let i=0;i<N;i++)if(a[i*4+3]>20){const x=i%w,y=(i/w)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
      const c2=document.createElement('canvas');c2.width=x1-x0+1;c2.height=y1-y0+1;c2.getContext('2d').drawImage(cv,-x0,-y0);cv=c2;
    }
  }
  const out=await new Promise(ok=>cv.toBlob(ok,'image/webp',.9));   // سفاري القديم يعيد PNG، والخادم يقبله
  return await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(out)});
}
async function hstUpload(list){
  const ed=HST_ED,files=[...list].filter(f=>f.type.startsWith('image/')).slice(0,8-ed.images.length);if(!files.length)return;
  ed.busy++;hstImgs();
  for(const f of files){
    try{const r=await hrApi('admin/store/images',{method:'POST',body:{dataBase64:await hstCut(f)}});ed.images.push(r.url);}
    catch(e){rToast('تعذّر رفع '+f.name+': '+e.message,true)}
  }
  ed.busy--;if(ed===HST_ED)hstImgs();
}
/* «العنوان: الشرح» — أوّل نقطتين تفصل. */
function hstPairs(txt){return String(txt).split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const k=l.indexOf(':');return k<0?[l,'']:[l.slice(0,k).trim(),l.slice(k+1).trim()]});}
async function hstSaveProd(){
  const ed=HST_ED,g=id=>document.getElementById('hsp_'+id).value.trim(),old=ed.p,more=document.querySelector('.hse-more');
  const err=(m,id)=>{const e=document.getElementById('hspErr');e.hidden=false;e.textContent=m;const f=id&&document.getElementById('hsp_'+id);if(f){if(more.contains(f))more.open=true;f.focus();}else e.scrollIntoView({block:'nearest'})};
  document.getElementById('hspErr').hidden=true;
  const name=g('name'),price=hstNum('price'),stock=hstNum('stock'),cost=hstNum('cost'),weight=hstNum('weight'),status=document.querySelector('[name=hspSt]:checked').value;
  const dims=g('dims').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).split(/[×x*,\s]+/i).filter(Boolean).map(Number);
  if(ed.busy)return err('الصورة لسّه تترفع، لحظة.');
  if(name.length<2)return err('اكتب اسم المنتج.','name');
  if(!Number.isInteger(price)||price<1)return err('اكتب السعر رقماً صحيحاً، مثل 29.','price');
  const list=hstNum('listPrice');
  if(list!=null&&!(Number.isInteger(list)&&list>price))return err('السعر قبل الخصم لازم يكون أعلى من سعر البيع، أو خلّه فاضي.','listPrice');
  if(!Number.isInteger(stock)||stock<0)return err('اكتب العدد رقماً، مثل 30.','stock');
  if(cost!=null&&!(cost>=0))return err('راجع التكلفة.','cost');
  if(!(weight>0))return err('الوزن بالكيلو، مثل 0.5','weight');
  if(dims.length!==3||dims.some(d=>!(d>0)))return err('المقاس ثلاثة أرقام، مثل 25×20×5','dims');
  if(status==='available'&&!ed.images.length)return err('أضف صورة قبل عرضه في المتجر، أو اختر «مخفيّ».');
  const slug=ed.create?(ed.slug||(ed.slug=hstSlug(name))):old.slug,icons=old.highlights||[];
  const product={...hstBody(old),category:g('category'),status,sku:ed.create?('HD-'+slug.toUpperCase()).slice(0,40):old.sku,brand:g('brand'),name:g('fullname')||name,shortName:name,tagline:g('tagline'),intro:g('intro'),price,listPrice:list||undefined,
    bundleMonths:hstNum('bundle')||0,color:old.color||'',images:ed.images,
    highlights:hstPairs(g('highlights')).map(([title,body],i)=>({icon:(icons[i]&&icons[i].icon)||'puzzle',title,body})),
    specs:hstPairs(g('specs')).map(([label,value])=>({label,value})),inTheBox:g('box').split('\n').map(x=>x.trim()).filter(Boolean),
    warranty:g('warranty'),classroomNote:g('classroomNote'),shipWeightKg:weight,shipDimsCm:dims};
  const btn=document.getElementById('mSave'),was=btn.textContent;btn.disabled=true;btn.textContent='نحفظ…';
  try{
    await hrApi('admin/store/products/'+slug,{method:'PUT',body:{product,position:hstNum('position')||0,supplierUrl:g('supplier')||null,create:ed.create}});
    const added=ed.create;ed.create=false;ed.p={...old,...product,slug};   // لو فشل المخزون بعده، الحفظ الثاني تعديل لا إضافة
    const had=ed.inv?ed.inv.stock:0,body={unitCost:cost};
    if(stock!==had){body.stock=stock;body.expected=had;}
    await hrApi('admin/store/inventory/'+slug,{method:'PUT',body});
    closeModal();rToast(added?'أُضيف المنتج':'حُفظ');hstLoad();
  }catch(e){btn.disabled=false;btn.textContent=was;err('تعذّر الحفظ: '+e.message)}
}

function hstSettings(){
  const s=(HST.sum&&HST.sum.settings)||{paused:false,fees:{}};
  openModal('الشحن وإيقاف البيع',`<div class="hse">
    <div class="hse-2"><div><label for="hssSmsa">رسوم سمسا (ر.س)</label><input id="hssSmsa" inputmode="numeric" value="${Number(s.fees.smsa)||30}"></div>
    <div><label for="hssAramex">رسوم أرامكس (ر.س)</label><input id="hssAramex" inputmode="numeric" value="${Number(s.fees.aramex)||30}"></div></div>
    <label class="hse-sw"><span><b>أوقف البيع مؤقّتاً</b><small>المنتجات تبقى ظاهرة، والطلب عبر واتساب</small></span><span class="hsl-sw"><input type="checkbox" id="hssPaused" ${s.paused?'checked':''}><i></i></span></label>
    <label class="hse-sw"><span><b>أصدر البوليصة وحدها بعد الدفع</b><small>بعد ربط OTO، وتُخصم من رصيدك فيه</small></span><span class="hsl-sw"><input type="checkbox" id="hssAuto" ${s.autoShip?'checked':''}><i></i></span></label>
  </div>`,async()=>{try{await hrApi('admin/store/settings',{method:'PUT',body:{paused:document.getElementById('hssPaused').checked,autoShip:document.getElementById('hssAuto').checked,layout:s.layout,fees:{smsa:Number(document.getElementById('hssSmsa').value),aramex:Number(document.getElementById('hssAramex').value)}}});closeModal();rToast('حُفظ');hstLoad();}catch(e){rToast('تعذّر: '+e.message,true)}});
}
async function hstPurgeTest(){
  if(!confirm('حذف كلّ طلبات التجربة نهائيّاً وإرجاع قطعها للمخزون؟ الطلبات الحقيقيّة لا تتأثّر.'))return;
  try{const r=await hrApi('admin/store/purge-test',{method:'POST'});alert('حُذف '+HR_ar(r.removed)+' طلب تجربة.');hstLoad();}catch(e){alert('تعذّر: '+e.message)}
}

function hstRenderTable(){
  const el=document.getElementById('hstTable');if(!el)return;
  const rows=hstFiltered();
  if(!rows.length){el.innerHTML=`<div class="card" style="text-align:center;color:var(--muted);padding:26px">${(HST.orders||[]).length?'لا طلبات في هذا التصنيف.':'لا طلبات بعد — أوّل طلب يظهر هنا لحظة الدفع.'}</div>`;return}
  el.innerHTML=`<div style="overflow:auto"><table class="hr-table"><thead><tr><th>الطلب</th><th>العميل</th><th>المدينة</th><th>المنتجات</th><th>المبلغ</th><th>الدفع</th><th>التنفيذ</th><th></th></tr></thead><tbody>
    ${rows.map(o=>{const p=HST_PAY[o.paymentStatus]||[o.paymentStatus,'#64748b'],f=HST_FUL[o.fulfillment]||[o.fulfillment,'#64748b'];
      return `<tr style="cursor:pointer" onclick="hstOpen('${esc(o.ref)}')">
        <td><b dir="ltr">#${esc(o.no)}</b><div style="font-size:11px;color:var(--muted)">${hstWhen(o.createdAt)}</div></td>
        <td><b>${esc(o.customer&&o.customer.name||'—')}</b><div style="font-size:11px;color:var(--muted)" dir="ltr">${esc(hstPhone(o.customer&&o.customer.phone))}</div></td>
        <td>${esc(o.address&&o.address.city||'—')}<div style="font-size:11px;color:var(--muted)">${esc(o.shipping&&o.shipping.label||'')}</div></td>
        <td>${(o.items||[]).map(l=>esc(l.sku)+' ×'+HR_ar(l.qty)).join('<br>')}</td>
        <td><b>${hstSar(o.total)}</b></td>
        <td>${hrChip(p[0],p[1])}${o.isTest?' '+hrChip('تجربة','#64748b'):''}${o.stockState==='oversold'?' '+hrChip('القطعة بيعت لغيره','#ef4444'):''}</td>
        <td>${hrChip(f[0],f[1])}${o.tracking?`<div style="font-size:11px;color:var(--muted)" dir="ltr">${esc(o.tracking.number)}</div>`:''}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();hstOpen('${esc(o.ref)}')"><i data-lucide="chevron-left"></i></button></td>
      </tr>`}).join('')}</tbody></table></div>`;
  refreshIcons();
}

/* ─── تفاصيل الطلب ─── */
let HST_CUR=null;

async function hstOpen(ref){
  openModal('الطلب','<div id="hstDetail" style="color:var(--muted)">…جارٍ التحميل</div>',null,null);
  const sv=document.getElementById('mSave');if(sv)sv.style.display='none';
  const m=document.querySelector('#modalRoot .modal');if(m)m.style.maxWidth='860px';
  try{const r=await hrApi('admin/store/orders/'+encodeURIComponent(ref));HST_CUR=r;hstRenderDetail();}
  catch(e){const d=document.getElementById('hstDetail');if(d)d.innerHTML=`<div class="badge-note">${esc(e.message)}</div>`}
}

function hstCopyBtn(txt,label){return `<button class="btn btn-ghost btn-sm" onclick="hstCopy(${esc(JSON.stringify(String(txt||'')))})" title="نسخ"><i data-lucide="copy"></i>${label?' '+label:''}</button>`;}
async function hstCopy(t){try{await navigator.clipboard.writeText(t)}catch(e){prompt('انسخ:',t)}}

function hstRenderDetail(){
  const d=document.getElementById('hstDetail');if(!d||!HST_CUR)return;
  const o=HST_CUR.order,ev=HST_CUR.events||[],a=o.address||{},c=o.customer||{},pc=o.parcel||{};
  const h3=document.querySelector('#modalRoot .modal-head h3');if(h3)h3.innerHTML=`الطلب <span dir="ltr">#${esc(o.no)}</span> ${hrChip((HST_PAY[o.paymentStatus]||[o.paymentStatus])[0],(HST_PAY[o.paymentStatus]||[,'#64748b'])[1])}`;
  const paid=o.paymentStatus==='paid';
  const map=(a.lat&&a.lng)?`https://www.google.com/maps?q=${a.lat},${a.lng}`:'';
  const shipText=hstShipText(o);
  const ful=['new','preparing','shipped','delivered','cancelled'];
  d.style.color='var(--ink)';
  d.innerHTML=`
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px">
    <div class="card" style="margin:0">
      <div style="font-weight:800;margin-bottom:8px"><i data-lucide="truck"></i> الشحن إلى</div>
      <div style="line-height:1.9;font-size:14px">
        <b>${esc(a.recipientName||c.name)}</b> · <span dir="ltr">${esc(hstPhone(a.recipientPhone||c.phone))}</span><br>
        ${esc(hstAddr(a))}
        ${a.landmark?`<br><span style="color:var(--muted)">معلم:</span> ${esc(a.landmark)}`:''}
        ${a.notes?`<br><span style="color:var(--muted)">ملاحظة:</span> ${esc(a.notes)}`:''}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
        ${hstCopyBtn(shipText,'نسخ بيانات الشحن')}
        ${map?`<a class="btn btn-ghost btn-sm" href="${map}" target="_blank" rel="noopener"><i data-lucide="map-pin"></i> الموقع</a>`:''}
        <a class="btn btn-ghost btn-sm" href="https://wa.me/${esc(a.recipientPhone||c.phone)}" target="_blank" rel="noopener"><i data-lucide="message-circle"></i> واتساب</a>
        <button class="btn btn-ghost btn-sm" onclick="hstPrintSlip()"><i data-lucide="printer"></i> بوليصة/ورقة تغليف</button>
      </div>
    </div>
    <div class="card" style="margin:0">
      <div style="font-weight:800;margin-bottom:8px"><i data-lucide="user"></i> المشتري</div>
      <div style="line-height:1.9;font-size:14px">${esc(c.name)} · <span dir="ltr">${esc(hstPhone(c.phone))}</span><br><span dir="ltr">${esc(c.email)}</span><br>
      <span style="color:var(--muted)">التوصيل:</span> ${esc(o.shipping&&o.shipping.label)}<br>
      <span style="color:var(--muted)">الطرد:</span> ${HR_ar(pc.pieces)} قطعة · ${pc.weightKg} كجم · ${(pc.dimsCm||[]).join('×')} سم${o.source?`<br><span style="color:var(--muted)">المصدر:</span> ${esc(o.source)}`:''}</div>
      ${o.customerLink?`<div style="margin-top:10px">${hstCopyBtn(o.customerLink,'رابط العميل')}</div>`:''}
    </div>
  </div>

  <div class="card" style="margin:12px 0 0">
    <table class="hr-table"><tbody>
      ${(o.items||[]).map(l=>`<tr><td>${esc(l.name)}<div style="font-size:11px;color:var(--muted)">${esc(l.sku)}${l.bundleMonths?' · + اشتراك '+HR_ar(l.bundleMonths)+' شهراً':''}</div></td><td style="white-space:nowrap">الكمّيّة ${HR_ar(l.qty)}</td><td style="text-align:left">${hstSar(l.lineTotal)}</td></tr>`).join('')}
      <tr><td style="color:var(--muted)">التوصيل</td><td></td><td style="text-align:left">${hstSar(o.shippingFee)}</td></tr>
      <tr><td><b>الإجماليّ</b></td><td></td><td style="text-align:left"><b>${hstSar(o.total)}</b></td></tr>
    </tbody></table>
    ${(o.activationCodes||[]).length?`<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span style="color:var(--muted);font-size:13px">أكواد الاشتراك:</span>${o.activationCodes.map(k=>`<code dir="ltr" style="font-weight:800">${esc(k)}</code>`).join(' ')}</div>`:''}
    <div style="font-size:12px;color:var(--muted);margin-top:8px" dir="ltr">Telr order: ${esc(o.telrOrderRef||'—')} · tran: ${esc(o.telrTranRef||'—')}</div>
  </div>

  ${o.stockState==='oversold'?`<div class="badge-note" style="margin-top:12px">دُفع بعد انتهاء مهلة الحجز وبيعت القطعة لغيره — وفّر بديلاً أو استرجع المبلغ من تلر.</div>`:''}
  ${paid?`<div class="card" style="margin:12px 0 0">
    <div style="font-weight:800;margin-bottom:10px"><i data-lucide="package-check"></i> التنفيذ</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
      ${ful.map(k=>`<button class="btn btn-sm ${o.fulfillment===k?'btn-gold':'btn-ghost'}" onclick="hstSetFul('${k}')">${HST_FUL[k][0]}</button>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:140px 1fr auto;gap:8px;align-items:end">
      <div>${hrLbl('شركة الشحن')}<select class="field" id="hstCarrier">
        ${[['','—'],['oto','OTO'],['smsa','سمسا'],['aramex','أرامكس'],['spl','سبل (البريد)'],['jt','J&T'],['redbox','ريدبوكس'],['other','أخرى']].map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}
      </select></div>
      <div>${hrLbl('رقم البوليصة / الشحنة')}<input class="field" id="hstTrack" dir="ltr" value="${esc(o.tracking&&o.tracking.number||'')}"></div>
      <button class="btn btn-gold btn-sm" onclick="hstSaveTracking()"><i data-lucide="save"></i> حفظ</button>
    </div>
    ${hstOtoHtml(o)}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
      ${!o.tracking&&!o.shipment&&HST.sum&&HST.sum.carriers&&HST.sum.carriers.smsa?`<button class="btn btn-ghost btn-sm" onclick="hstShip('smsa')"><i data-lucide="send"></i> بوليصة سمسا تلقائيّة</button>`:''}
      ${!o.tracking&&!o.shipment&&HST.sum&&HST.sum.carriers&&HST.sum.carriers.aramex?`<button class="btn btn-ghost btn-sm" onclick="hstShip('aramex')"><i data-lucide="send"></i> بوليصة أرامكس تلقائيّة</button>`:''}
      ${o.tracking&&(o.tracking.carrier==='smsa'||o.tracking.carrier==='aramex')&&HST.sum&&HST.sum.carriers&&HST.sum.carriers[o.tracking.carrier]?`<button class="btn btn-ghost btn-sm" onclick="hstTrackNow()"><i data-lucide="radar"></i> تحديث التتبّع</button>`:''}
      ${o.tracking&&o.tracking.url?`<a class="btn btn-ghost btn-sm" href="${esc(o.tracking.url)}" target="_blank" rel="noopener"><i data-lucide="external-link"></i> صفحة التتبّع</a>`:''}
      <button class="btn btn-ghost btn-sm" onclick="hstResend()"><i data-lucide="mail"></i> أعد إرسال بريد الطلب</button>
      <button class="btn btn-ghost btn-sm" style="color:var(--bad)" onclick="hstRefund()"><i data-lucide="undo-2"></i> علّمه مُسترجَعاً</button>
    </div>
    ${o.tracking&&o.tracking.status?`<div style="font-size:13px;color:var(--muted);margin-top:8px">آخر تتبّع: ${esc(o.tracking.status)}</div>`:''}
  </div>`:`<div class="card" style="margin:12px 0 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
    <span style="color:var(--muted)">الطلب غير مدفوع — لو العميل يقول دفع، اسأل تلر مباشرة:</span>
    <button class="btn btn-gold btn-sm" onclick="hstRecheck()"><i data-lucide="refresh-cw"></i> أعد فحص الدفع</button>
  </div>`}

  <div class="card" style="margin:12px 0 0">
    ${hrLbl('ملاحظات داخليّة (لا يراها العميل)')}
    <textarea class="field" id="hstNotes" rows="2">${esc(o.internalNotes||'')}</textarea>
    <button class="btn btn-ghost btn-sm" style="margin-top:6px" onclick="hstSaveNotes()"><i data-lucide="save"></i> حفظ الملاحظة</button>
  </div>

  <details style="margin-top:12px"><summary style="cursor:pointer;color:var(--muted);font-size:13px">سجلّ الطلب (${HR_ar(ev.length)})</summary>
    <div style="font-size:12px;line-height:1.9;margin-top:6px">${ev.map(e=>`<div><span dir="ltr" style="color:var(--muted)">${hstWhen(e.createdAt)}</span> · <b>${esc(e.type)}</b> ${e.by&&e.by!=='system'?'('+esc(e.by)+')':''} <span style="color:var(--muted)" dir="ltr">${e.data?esc(JSON.stringify(e.data)).slice(0,160):''}</span></div>`).join('')}</div>
  </details>`;
  const sel=document.getElementById('hstCarrier');if(sel&&o.tracking&&o.tracking.carrier)sel.value=o.tracking.carrier;
  refreshIcons();
}

/** نصّ الشحن كاملاً — يُلصق في أيّ منصّة بوالص. */
function hstShipText(o){
  const a=o.address||{},c=o.customer||{},pc=o.parcel||{};
  return [
    'طلب #'+o.no,
    'المستلم: '+(a.recipientName||c.name),
    'الجوال: '+hstPhone(a.recipientPhone||c.phone),
    'المدينة: '+(a.city||''),
    a.district?'الحيّ: '+a.district:'',
    a.street?'الشارع: '+a.street:'',
    a.buildingNo?'رقم المبنى: '+a.buildingNo:'',
    a.additionalNo?'الرقم الإضافيّ: '+a.additionalNo:'',
    a.postalCode?'الرمز البريديّ: '+a.postalCode:'',
    a.shortAddress?'العنوان المختصر: '+a.shortAddress:'',
    a.landmark?'معلم: '+a.landmark:'',
    (a.lat&&a.lng)?'الموقع: https://www.google.com/maps?q='+a.lat+','+a.lng:'',
    'المحتوى: '+(pc.description||''),
    'الوزن: '+pc.weightKg+' كجم · القطع: '+pc.pieces+' · الأبعاد: '+(pc.dimsCm||[]).join('×')+' سم',
    'القيمة: '+o.subtotal+' ر.س (مدفوع مسبقاً — بلا تحصيل)',
    a.notes?'ملاحظة: '+a.notes:'',
  ].filter(Boolean).join('\n');
}

async function hstPatch(body,okMsg){
  if(!HST_CUR)return;
  try{const r=await hrApi('admin/store/orders/'+encodeURIComponent(HST_CUR.order.ref),{method:'PATCH',body});HST_CUR.order=r.order;
    const fresh=await hrApi('admin/store/orders/'+encodeURIComponent(HST_CUR.order.ref));HST_CUR=fresh;hstRenderDetail();hstLoadQuiet();}
  catch(e){alert('تعذّر: '+e.message)}
}
async function hstLoadQuiet(){try{const [sum,list,inv]=await Promise.all([hrApi('admin/store/summary'),hrApi('admin/store/orders'),hrApi('admin/store/inventory')]);HST.sum=sum;HST.orders=list.orders||[];HST.inv=inv.products||[];if(hrActive('store'))hstRender();}catch(e){}}

function hstSetFul(k){
  const lbl=HST_FUL[k][0];
  if(k==='cancelled'&&!confirm('إلغاء تنفيذ الطلب؟ (المبلغ لا يُسترجع تلقائيّاً — استرجعه من لوحة تلر ثم «علّمه مُسترجَعاً»)'))return;
  if((k==='shipped'||k==='delivered')&&!confirm('تغيير الحالة إلى «'+lbl+'»؟ يصل العميل بريد بذلك.'))return;
  hstPatch({fulfillment:k});
}
function hstSaveTracking(){
  const carrier=document.getElementById('hstCarrier').value||null,trackingNo=(document.getElementById('hstTrack').value||'').trim()||null;
  const body={carrier,trackingNo};
  if(trackingNo&&HST_CUR.order.fulfillment!=='shipped'&&HST_CUR.order.fulfillment!=='delivered'&&confirm('علّم الطلب «في الطريق» ويصل العميل بريد برقم الشحنة؟'))body.fulfillment='shipped';
  hstPatch(body);
}
function hstSaveNotes(){hstPatch({internalNotes:document.getElementById('hstNotes').value||null});}
function hstRefund(){if(!confirm('تأكّدت أنّك استرجعت المبلغ من لوحة تلر؟ هذا يعلّم الطلب «مُسترجَع» فقط.'))return;hstPatch({paymentStatus:'refunded',fulfillment:'cancelled'});}

async function hstShip(carrier){
  if(!HST_CUR||!confirm('إنشاء بوليصة '+(carrier==='smsa'?'سمسا':'أرامكس')+' الآن؟ (تُحتسب عليك)'))return;
  try{const r=await hrApi('admin/store/orders/'+encodeURIComponent(HST_CUR.order.ref)+'/shipment',{method:'POST',body:{carrier}});
    if(r.labelUrl)window.open(r.labelUrl,'_blank');
    else if(r.labelPdfBase64){const w=window.open();if(w)w.document.write('<iframe style="border:0;width:100%;height:100vh" src="data:application/pdf;base64,'+r.labelPdfBase64+'"></iframe>');}
    hstOpen(HST_CUR.order.ref);hstLoadQuiet();}
  catch(e){alert('تعذّر: '+e.message)}
}
/* ─── OTO: أسعار كلّ الشركات ثم بوليصة ─── */
function hstOtoHtml(o){
  const on=HST.sum&&HST.sum.carriers&&HST.sum.carriers.oto,s=o.shipment;
  if(!on&&!s)return '';
  const https=u=>/^https:\/\//i.test(u||'');
  const can=on&&!o.tracking&&(!s||s.state==='order'||s.state==='failed');
  return `<div style="margin-top:12px">
    ${s?`<div style="font-size:13px;margin-bottom:6px"><b>OTO</b> ${s.company?'· '+esc(s.company):''} · ${s.state==='ready'?'البوليصة صادرة':s.state==='failed'?'أُلغيت أو فشلت':s.state==='order'?'مسجّل بلا بوليصة':'البوليصة قيد الإصدار'}${s.error?`<div style="color:var(--bad)">${esc(s.error)}</div>`:''}</div>`:''}
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      ${can?`<button class="btn btn-gold btn-sm" onclick="hstQuotes()">اعرض أسعار شركات الشحن</button>`:''}
      ${s?`<button class="btn btn-ghost btn-sm" onclick="hstTrackNow()">تحديث التتبّع</button>`:''}
      ${s&&https(s.labelUrl)?`<a class="btn btn-gold btn-sm" href="${esc(s.labelUrl)}" target="_blank" rel="noopener">اطبع البوليصة</a>`:''}
      ${s&&s.state==='ready'&&s.shipmentId&&o.fulfillment==='preparing'?`<button class="btn btn-ghost btn-sm" style="color:var(--bad)" onclick="hstCancelShip()">ألغِ الشحنة</button>`:''}
    </div><div id="hstQuotes" style="margin-top:8px"></div></div>`;
}
let HST_QUOTES=[];
async function hstQuotes(){
  const el=document.getElementById('hstQuotes');el.textContent='…نجيب الأسعار';
  try{
    HST_QUOTES=(await hrApi('admin/store/orders/'+encodeURIComponent(HST_CUR.order.ref)+'/quotes')).quotes||[];
    el.innerHTML=HST_QUOTES.length?HST_QUOTES.map((q,i)=>`<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:13px;margin-bottom:4px"><b>${hstSar(q.price)}</b><span>${esc(q.company)} ${esc(q.option)}</span><span style="color:var(--muted)">${esc(q.eta||'')}${q.toDoor?'':' · استلام من الفرع'}</span><button class="btn btn-ghost btn-sm" onclick="hstShipOto(${i})">أصدر البوليصة</button></div>`).join(''):'لا شركة تخدم هذه المدينة بهذا الوزن.';
  }catch(e){el.textContent='تعذّر: '+e.message}
}
async function hstShipOto(i){
  const q=HST_QUOTES[i];if(!q||!confirm('إصدار بوليصة '+q.company+' بسعر '+q.price+' ر.س؟ (تُخصم من رصيدك في OTO)'))return;
  document.querySelectorAll('#hstQuotes button').forEach(b=>{b.disabled=true});
  const ref=HST_CUR.order.ref;
  try{await hrApi('admin/store/orders/'+encodeURIComponent(ref)+'/shipment',{method:'POST',body:{carrier:'oto',deliveryOptionId:q.id}});alert('طلبنا البوليصة. تصدر خلال لحظات — اضغط «تحديث التتبّع».');}
  catch(e){alert('تعذّر: '+e.message)}
  hstOpen(ref);hstLoadQuiet();
}
async function hstCancelShip(){
  if(!confirm('إلغاء الشحنة لدى الشركة؟'))return;const ref=HST_CUR.order.ref;
  try{await hrApi('admin/store/orders/'+encodeURIComponent(ref)+'/cancel-shipment',{method:'POST'});}catch(e){alert('تعذّر: '+e.message)}
  hstOpen(ref);hstLoadQuiet();
}
async function hstTrackNow(){try{const r=await hrApi('admin/store/orders/'+encodeURIComponent(HST_CUR.order.ref)+'/track',{method:'POST'});alert('آخر حالة: '+(r.status||'—'));hstOpen(HST_CUR.order.ref);}catch(e){alert('تعذّر: '+e.message)}}
async function hstRecheck(){try{const r=await hrApi('admin/store/orders/'+encodeURIComponent(HST_CUR.order.ref)+'/recheck',{method:'POST'});alert(r.ok?('الحالة لدى تلر: '+((HST_PAY[r.status]||[r.status])[0])):('تعذّر: '+r.reason));hstOpen(HST_CUR.order.ref);hstLoadQuiet();}catch(e){alert('تعذّر: '+e.message)}}
async function hstResend(){try{await hrApi('admin/store/orders/'+encodeURIComponent(HST_CUR.order.ref)+'/resend-email',{method:'POST'});alert('أُرسل البريد للعميل.');}catch(e){alert('تعذّر: '+e.message)}}

/** ورقة تغليف/بوليصة مبدئيّة بمقاس A6 — تُطبع وتُلصق على الطرد حين يوصَّل باليد أو كمرجع. */
function hstPrintSlip(){
  if(!HST_CUR)return;
  const o=HST_CUR.order,a=o.address||{},c=o.customer||{},pc=o.parcel||{};
  const w=window.open('','_blank');if(!w)return;
  const e=s=>String(s==null?'':s).replace(/[&<>]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[ch]));
  w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>طلب ${e(o.no)}</title>
  <style>@page{size:A6;margin:6mm}body{font-family:-apple-system,Tahoma,Arial,sans-serif;margin:0;color:#000}
  .b{border:2px solid #000;border-radius:8px;padding:10px;margin-bottom:8px}h1{font-size:15px;margin:0 0 6px}
  .big{font-size:20px;font-weight:800}.row{display:flex;justify-content:space-between;gap:8px;font-size:12px}
  .muted{color:#444;font-size:11px}.no{font-family:monospace;font-size:18px;font-weight:800;letter-spacing:1px;direction:ltr}</style></head><body>
  <div class="row"><b>حروف و دروس — المتجر</b><span class="no">#${e(o.no)}</span></div>
  <div class="b"><div class="muted">إلى</div><div class="big">${e(a.recipientName||c.name)}</div>
    <div class="big" dir="ltr" style="text-align:right">${e(hstPhone(a.recipientPhone||c.phone))}</div>
    <div style="font-size:13px;line-height:1.6;margin-top:4px">${e(hstAddr(a))}${a.landmark?'<br>'+e(a.landmark):''}</div></div>
  <div class="b"><div class="muted">من</div><div style="font-size:12px">حروف و دروس — الرياض · huroofduroos.com</div></div>
  <div class="row"><span>${e(pc.pieces)} قطعة · ${e(pc.weightKg)} كجم · ${e((pc.dimsCm||[]).join('×'))} سم</span><span>مدفوع مسبقاً</span></div>
  <div class="muted" style="margin-top:6px">${(o.items||[]).map(l=>e(l.sku)+' ×'+e(l.qty)).join(' · ')}</div>
  ${a.notes?'<div class="muted">ملاحظة: '+e(a.notes)+'</div>':''}
  <script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}

/** CSV بكلّ بيانات الشحن للطلبات الظاهرة — يُرفع لأيّ منصّة بوالص (بترميز UTF‑8 مع BOM لإكسل). */
function hstExportCsv(){
  const rows=hstFiltered().filter(o=>o.paymentStatus==='paid');
  if(!rows.length){alert('لا طلبات مدفوعة في التصنيف الحاليّ.');return}
  const head=['order_no','created_at','recipient_name','recipient_phone','city','district','street','building_no','additional_no','postal_code','short_address','landmark','notes','lat','lng','buyer_email','pieces','weight_kg','length_cm','width_cm','height_cm','contents','declared_value_sar','cod_amount','shipping_method','fulfillment','carrier','tracking_no'];
  const q=v=>{const s=String(v==null?'':v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  const lines=rows.map(o=>{const a=o.address||{},c=o.customer||{},pc=o.parcel||{},d=pc.dimsCm||[];
    return [o.no,o.createdAt,a.recipientName||c.name,hstPhone(a.recipientPhone||c.phone),a.city,a.district,a.street,a.buildingNo,a.additionalNo,a.postalCode,a.shortAddress,a.landmark,a.notes,a.lat,a.lng,c.email,pc.pieces,pc.weightKg,d[0],d[1],d[2],pc.description,o.subtotal,0,o.shipping&&o.shipping.id,o.fulfillment,o.tracking&&o.tracking.carrier,o.tracking&&o.tracking.number].map(q).join(',')});
  const blob=new Blob(['﻿'+[head.join(','),...lines].join('\n')],{type:'text/csv;charset=utf-8'});
  const u=URL.createObjectURL(blob),el=document.createElement('a');el.href=u;el.download='huroof-store-'+new Date().toISOString().slice(0,10)+'.csv';el.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
}
