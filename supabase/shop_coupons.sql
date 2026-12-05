-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  أكواد السعر الخاصّ للمتجر الرقميّ (٥ ديسمبر ٢٠٢٦)                       ║
-- ║                                                                        ║
-- ║  الكود = سعر خاصّ لمنتج واحد، لمرّة واحدة (أو عدد محدّد)، بتاريخ انتهاء، ║
-- ║  ومربوط ببريد العميل غالباً. يُفتح بالرابط:                              ║
-- ║     https://ibrahimsaud.com/shop/<slug>/?c=<الكود>                       ║
-- ║  السعر نفسه صفّ في shop_products بالشكل <المنتج>@x<الهللات>             ║
-- ║  (مثلاً lessons-broadcast@x3750 = ٣٧٫٥٠ ريال) — لأنّ خادم حروف يقرأ     ║
-- ║  المبلغ من shop_products وحدها؛ والصفّ لا يُوصل إليه بلا كود (checkout   ║
-- ║  يأخذ المنتج الأساسيّ ثمّ فئة البلد فقط).                                  ║
-- ║                                                                        ║
-- ║  الإنشاء: الدالّة shop_coupon_make (للمالك وللخدمة) — تصنع صفّ السعر إن  ║
-- ║  لم يوجد وترجع الكود. الاستهلاك: shop_coupon_use بعد الدفع (دالّة shop). ║
-- ║  النسخة المجّانيّة لا تحتاج كوداً: shop_grant_free (طلب مدفوع بصفر).     ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.shop_coupons (
  code        text primary key check (code ~ '^[A-Z0-9]{6,24}$'),
  sku         text not null,                                  -- المنتج الأساسيّ (lessons-broadcast)
  price_sku   text not null references public.shop_products(sku),
  email       text check (email is null or email = lower(email)), -- null = أيّ بريد
  max_uses    int  not null default 1 check (max_uses > 0),
  used        int  not null default 0,
  expires_at  timestamptz,
  active      boolean not null default true,
  kind        text not null default 'discount' check (kind in ('discount','special','partner')),
  case_id     uuid,                                           -- حالة البيع (sales_cases) إن وُجدت
  note        text,
  created_by  text not null default 'owner',                  -- owner | claude
  created_at  timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.shop_coupons enable row level security;
drop policy if exists shop_coupons_owner on public.shop_coupons;
create policy shop_coupons_owner on public.shop_coupons for all to authenticated
  using ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com');

alter table public.shop_orders add column if not exists coupon text;

-- استهلاك ذرّيّ بعد الدفع (تناديه الدالّة shop بمفتاح الخدمة).
create or replace function public.shop_coupon_use(p_code text) returns void
language sql security definer set search_path = public as $$
  update public.shop_coupons set used = used + 1, last_used_at = now() where code = p_code;
$$;
revoke all on function public.shop_coupon_use(text) from public, anon, authenticated;

-- صنع كود: يصنع صفّ السعر <sku>@x<هللات> إن لم يوجد، ويرجع الكود.
create or replace function public.shop_coupon_make(
  p_sku text, p_price numeric, p_email text default null, p_days int default 7,
  p_max_uses int default 1, p_kind text default 'discount', p_note text default null,
  p_case uuid default null, p_by text default 'owner'
) returns text
language plpgsql security definer set search_path = public as $$
declare
  base public.shop_products;
  halalas int := round(p_price * 100);
  tier text := p_sku || '@x' || halalas;
  c text;
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'ibrahimsaud25@gmail.com' and current_user not in ('postgres', 'service_role') then
    raise exception 'owner only';
  end if;
  select * into base from public.shop_products where sku = p_sku;
  if base.sku is null or position('@' in p_sku) > 0 then raise exception 'unknown base product %', p_sku; end if;
  if p_price <= 0 or p_price >= base.price_sar then raise exception 'price must be between 0 and %', base.price_sar; end if;
  insert into public.shop_products (sku, slug, title, price_sar, active, files, max_downloads, sort, regional)
    values (tier, replace(tier, '@', '-'), base.title, round(p_price, 2), true, '[]'::jsonb, base.max_downloads, 999, '{}'::jsonb)
    on conflict (sku) do update set active = true;
  c := upper(substr(translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/=0O1IL', ''), 1, 8));
  insert into public.shop_coupons (code, sku, price_sku, email, max_uses, expires_at, kind, note, case_id, created_by)
    values (c, p_sku, tier, nullif(lower(trim(p_email)), ''), p_max_uses,
            case when p_days is null then null else now() + make_interval(days => p_days) end,
            p_kind, p_note, p_case, p_by);
  return c;
end $$;
revoke all on function public.shop_coupon_make(text, numeric, text, int, int, text, text, uuid, text) from public, anon;
grant execute on function public.shop_coupon_make(text, numeric, text, int, int, text, text, uuid, text) to authenticated;

-- نسخة مجّانيّة لمن لا يقدر يدفع (بقرار إبراهيم): طلب «تحويل» مدفوع بصفر، ثمّ
-- نداء الدالّة shop بـ {action:"transfer-notify", id} يرسل له «طلبك جاهز» كأيّ مشترٍ.
create or replace function public.shop_grant_free(p_sku text, p_name text, p_email text, p_note text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare id uuid := gen_random_uuid(); t text;
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'ibrahimsaud25@gmail.com' and current_user not in ('postgres', 'service_role') then
    raise exception 'owner only';
  end if;
  select title into t from public.shop_products where sku = p_sku and position('@' in p_sku) = 0;
  if t is null then raise exception 'unknown base product %', p_sku; end if;
  insert into public.shop_orders (id, sku, title, amount, paid_amount, buyer_name, buyer_email, status, telr_cart,
    access_token_hash, pay_method, paid_at, coupon, remind1_at, remind2_at)
  values (id, p_sku, t, 0, 0, p_name, lower(trim(p_email)), 'paid', 'free-' || id,
    encode(extensions.digest(extensions.gen_random_bytes(24), 'sha256'), 'hex'), 'transfer', now(), 'FREE', now(), now());
  return id;
end $$;
revoke all on function public.shop_grant_free(text, text, text, text) from public, anon;
grant execute on function public.shop_grant_free(text, text, text, text) to authenticated;
