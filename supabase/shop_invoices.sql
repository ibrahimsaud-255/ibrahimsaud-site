-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  فواتير المتجر الرقميّ (٦ ديسمبر ٢٠٢٦) — يُلصق في SQL Editor           ║
-- ║  (لم يُطبَّق على الإنتاج بعد). يُطبَّق **قبل** نشر الدالّة shop الجديدة. ║
-- ║                                                                        ║
-- ║  • invoice_no  : رقم فاتورة تسلسليّ ثابت لكلّ طلب مدفوع (يُعطى مرّة     ║
-- ║                  واحدة عند الدفع، ولا يتغيّر بعدها).                    ║
-- ║  • bill_to     : «فاتورة إلى» جهة (جمعيّة/شركة/جهة حكوميّة) اختياريّاً: ║
-- ║                  {name, vat, cr, address} — والمشتري جهة الاتّصال.      ║
-- ║  • shop_settings.invoice_seller : بيانات البائع على الفاتورة (تتقدّم    ║
-- ║                  على إعدادات النظام الداخليّ app_state.settings).       ║
-- ║                                                                        ║
-- ║  لا وصول علنيّ لأيّ شيء هنا: الطلبات مقفلة أصلاً (سياسة المالك فقط)،    ║
-- ║  والدالّة shop تقرأ وتكتب بمفتاح الخدمة. صفحة الفاتورة العامّة          ║
-- ║  /shop/invoice/?o=&k= تمرّ بالدالّة (k = HMAC للطلب، لا يُخزَّن).       ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create sequence if not exists public.shop_invoice_seq start 1;
revoke all on sequence public.shop_invoice_seq from public, anon, authenticated;

alter table public.shop_orders add column if not exists invoice_no bigint unique;
alter table public.shop_orders add column if not exists invoice_at timestamptz;
alter table public.shop_orders add column if not exists bill_to jsonb;
alter table public.shop_orders add column if not exists bill_to_edits int not null default 0;
alter table public.shop_orders add column if not exists bill_to_updated_at timestamptz;

-- حجم معقول لبيانات الجهة (الدالّة تتحقّق أيضاً)
alter table public.shop_orders drop constraint if exists shop_orders_bill_to_chk;
alter table public.shop_orders add constraint shop_orders_bill_to_chk
  check (bill_to is null or (jsonb_typeof(bill_to) = 'object' and length(bill_to::text) <= 1200));

-- يعطي الطلب المدفوع رقم فاتورته مرّة واحدة (idempotent) ويرجعه. الطلب المجّانيّ (٠) بلا فاتورة.
create or replace function public.shop_invoice_assign(p_order uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare o record; n bigint;
begin
  select id, status, amount, invoice_no, paid_at into o from public.shop_orders where id = p_order for update;
  if not found or o.status <> 'paid' or coalesce(o.amount, 0) <= 0 then return null; end if;
  if o.invoice_no is not null then return o.invoice_no; end if;
  n := nextval('public.shop_invoice_seq');
  update public.shop_orders set invoice_no = n, invoice_at = coalesce(o.paid_at, now()) where id = p_order;
  return n;
end $$;
revoke all on function public.shop_invoice_assign(uuid) from public, anon, authenticated;
grant execute on function public.shop_invoice_assign(uuid) to service_role;

-- الطلبات المدفوعة السابقة: أرقام بترتيب تاريخ الدفع (مرّة واحدة؛ إعادة التشغيل لا تغيّر شيئاً).
do $$ declare r record; begin
  for r in select id from public.shop_orders
           where status = 'paid' and coalesce(amount, 0) > 0 and invoice_no is null
           order by coalesce(paid_at, created_at), created_at loop
    perform public.shop_invoice_assign(r.id);
  end loop;
end $$;

-- بيانات البائع على الفاتورة. vat_number: اتركه فارغاً ما دامت المنشأة غير مسجّلة في ضريبة القيمة المضافة
-- (إن وُضع ظهرت الفاتورة «فاتورة ضريبيّة مبسّطة» بتفصيل ١٥٪ شاملة). أيّ حقل فارغ يُكمَّل من إعدادات النظام الداخليّ.
insert into public.shop_settings(key, value) values ('invoice_seller', jsonb_build_object(
  'name', 'مؤسسة حروف ودروس',
  'cr', '7054189027',
  'city', 'الرياض',
  'country', 'المملكة العربية السعودية',
  'phone', '966504895213',
  'website', 'ibrahimsaud.com',
  'vat_number', ''
)) on conflict (key) do nothing;
