-- ═══════════════════════════════════════════════════════════════════════
-- التسعير بعدد المشاركين + سعر المؤسّسين (docs/نظام-الجمعيات/دراسة-التسعير.md، ٢٠٢٦-١١-٢٥)
--   الباقات: '150' (حتى ١٥٠ مشاركاً) · '400' (حتى ٤٠٠) · 'max' (بلا حدّ)
--   المؤسّسون: أوّل ٢٠ جمعيّة تدفع ← orgs.founder = true، ويبقى سعرها ما دامت تجدّد.
--   الأسعار نفسها ليست هنا: أصناف shop_products في مشروع الموقع (يقرؤها وسيط الدفع):
--     charity-year (١٥٠) · charity-year@400 · charity-year@max
--     charity-year@f150 · charity-year@f400 · charity-year@fmax   ← المؤسّسون
-- قابل للإعادة. الكتابة على orgs/org_payments ممنوعة على العملاء أصلاً (schema.sql §RLS).
-- ═══════════════════════════════════════════════════════════════════════
alter table orgs add column if not exists plan text not null default '150';
alter table orgs add column if not exists founder boolean not null default false;
do $$ begin
  alter table orgs add constraint orgs_plan_chk check (plan in ('150','400','max'));
exception when duplicate_object then null; end $$;

alter table org_payments add column if not exists sku text;
alter table org_payments add column if not exists plan text;
alter table org_payments add column if not exists founder boolean not null default false;

-- الدفع المؤكَّد يمدّد سنة، ويثبّت الباقة، ويحفظ صفة المؤسّس (لا تُنزع أبداً)
create or replace function extend_org_subscription(p_ref text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare p org_payments; until_ts timestamptz;
begin
  select * into p from org_payments where ref = p_ref for update;
  if not found then raise exception 'طلب دفع غير موجود'; end if;
  if p.status = 'paid' then select paid_until into until_ts from orgs where id = p.org_id; return until_ts; end if;
  update org_payments set status = 'paid', paid_at = now() where id = p.id;
  update orgs set paid_until = greatest(coalesce(paid_until, now()), now()) + interval '1 year',
                  plan = coalesce(p.plan, plan),
                  founder = founder or p.founder
   where id = p.org_id returning paid_until into until_ts;
  return until_ts;
end $$;
revoke execute on function extend_org_subscription(text) from public, anonymous, authenticated;

-- عدد المشاركين الذي تُقترح به الباقة: أكبر موسم للجمعيّة في آخر سنة
create or replace function org_participants(p_org uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(max(n), 0)::int from (
    select count(*) n from season_members m join seasons s on s.id = m.season_id
     where m.org_id = p_org and s.created_at > now() - interval '1 year'
     group by m.season_id) t
$$;
revoke execute on function org_participants(uuid) from public, anonymous, authenticated;

-- مقاعد المؤسّسين المتبقّية (من ٢٠)
create or replace function founder_seats_left() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, 20 - (select count(*) from orgs where founder))::int
$$;
revoke execute on function founder_seats_left() from public, anonymous, authenticated;
