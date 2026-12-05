-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  نظام المبيعات بالبريد — تتبّع الحالات (٥ ديسمبر ٢٠٢٦)                   ║
-- ║                                                                        ║
-- ║  حالة = عميل واحد × منتج واحد، من أوّل ردّ حتى الشراء أو «لا» نهائيّة.   ║
-- ║  sales_events سجلّ كلّ ما حدث (رسالة واردة، مسوّدة، كود، متابعة، شراء)، ║
-- ║  ومفتاح gmail_message_id يمنع معالجة الرسالة نفسها مرّتين.              ║
-- ║  الدليل: docs/نظام-المبيعات-بالبريد.md · المهارة: mabiaat-bath           ║
-- ║  لا إرسال آليّ: Claude يكتب مسوّدات Gmail، وإبراهيم يرسل.                ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.sales_cases (
  id            uuid primary key default gen_random_uuid(),
  sku           text not null default 'lessons-broadcast',
  name          text,
  email         text not null check (email = lower(email)),
  phone         text,
  country       text,
  source        text,              -- cart_reminder | kit | inbound | whatsapp | other
  stage         text not null default 'new' check (stage in
                ('new','replied','offer_sent','waiting','won','lost','free_given','paused')),
  objection     text check (objection in
                ('price','payment_method','technical','not_convinced','wants_trial','timing','question','cannot_pay','no','bought','other')),
  offer_level   int not null default 0,          -- درجة سلّم الخصم المعروضة (٠ = بلا خصم)
  coupon        text references public.shop_coupons(code),
  needs_approval boolean not null default false, -- خصم فوق الحدّ الآليّ، أو نسخة مجّانيّة، أو حالة غريبة
  approval_note text,
  gmail_thread  text,
  order_id      uuid,
  followups     int not null default 0,          -- متابعات أُرسلت بعد آخر عرض
  next_followup_at timestamptz,
  last_in_at    timestamptz,
  last_out_at   timestamptz,
  summary       text,                            -- سطر يلخّص الحالة لإبراهيم
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (email, sku)
);

create table if not exists public.sales_events (
  id            bigserial primary key,
  case_id       uuid not null references public.sales_cases(id) on delete cascade,
  at            timestamptz not null default now(),
  kind          text not null check (kind in ('in','draft','sent','coupon','followup','paid','approval','note','stage')),
  objection     text,
  gmail_message_id text unique,                  -- رسالة واردة أو مسوّدة — مرّة واحدة
  body          text,                            -- مقتطف قصير (لا نخزّن الرسائل كاملة)
  by            text not null default 'claude'   -- claude | owner | system
);
create index if not exists sales_events_case on public.sales_events(case_id, at desc);

do $$ declare t text; begin
  foreach t in array array['sales_cases','sales_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t||'_owner', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com')
      with check ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com')$p$, t||'_owner', t);
  end loop;
end $$;

-- كلّ طلب مدفوع ← الحالة المطابقة (البريد + المنتج الأساسيّ) تصير «won» تلقائيّاً.
create or replace function public.sales_mark_won() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- لا يُسمح لهذا المشغّل أن يُفشل تفعيل دفعٍ أبداً: أيّ خطأ يُبتلع ويبقى الطلب كما هو.
  begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') then
    update public.sales_cases c
       set stage = case when coalesce(new.amount, 0) = 0 then 'free_given' else 'won' end,
           order_id = new.id, next_followup_at = null, needs_approval = false, updated_at = now()
     where c.email = lower(new.buyer_email) and c.sku = split_part(new.sku, '@', 1)
       and c.stage not in ('won', 'free_given');
    insert into public.sales_events (case_id, kind, body, by)
      select c.id, 'paid', new.amount::text || ' SAR — ' || new.sku, 'system'
        from public.sales_cases c where c.email = lower(new.buyer_email) and c.sku = split_part(new.sku, '@', 1);
  end if;
  exception when others then
    raise warning 'sales_mark_won: %', sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists sales_mark_won on public.shop_orders;
create trigger sales_mark_won after insert or update of status on public.shop_orders
  for each row execute function public.sales_mark_won();

-- سلّم الخصم وقواعد الاعتماد (يقرؤها Claude ولوحة المتجر). عدّلها من هنا أو من اللوحة.
insert into public.shop_settings (key, value) values ('sales_playbook', $j$
{
  "auto_max_off_pct": 20,
  "floor_sar": 30,
  "ladder": [
    {"level": 1, "off_pct": 20, "days": 7,  "approval": false},
    {"level": 2, "off_pct": 40, "days": 5,  "approval": true},
    {"level": 3, "named_price": true, "days": 14, "approval": true}
  ],
  "free_copy": {"approval": true, "note": "لمن لا يقدر يدفع فعلاً — shop_grant_free ثمّ transfer-notify"},
  "followup_days": [2, 5, 10],
  "close_after_followups": 3
}
$j$::jsonb) on conflict (key) do nothing;
