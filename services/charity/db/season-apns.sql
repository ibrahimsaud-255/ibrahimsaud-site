-- «جوّالي» تطبيق الآيفون: إشعارات APNs الأصليّة (الأذان بصوته المخصّص والجوال مقفل) بجانب Web Push.
-- التطبيق يسجّل رمز الجهاز عبر POST /season/push/apns، ومهمّة /cron نفسها (pushTick في api.ts) ترسل للاثنين
-- بنفس سجلّ منع التكرار season_push_log.
-- يُطبَّق بعد season-push.sql:  node scripts/sql.mjs staging -f db/season-apns.sql

create table if not exists season_push_apns (
  token text primary key check (token ~ '^[0-9a-f]{64,200}$'),
  env text not null default 'production' check (env in ('production', 'sandbox')),
  org_id uuid not null references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  member_id uuid references season_members(id) on delete cascade,
  staff_id uuid references season_staff(id) on delete cascade,
  stage text not null default '',
  created_at timestamptz not null default now(),
  check ((member_id is null) <> (staff_id is null)));
create index if not exists season_push_apns_season_idx on season_push_apns(season_id);
alter table season_push_apns enable row level security;
revoke all on season_push_apns from anonymous, authenticated;

create or replace function season_apns_subscribe(p_code text, p_pin text, p_as text, p_token text, p_env text) returns jsonb language plpgsql security definer set search_path = public as $$
declare w record;
begin
  select * into w from season_who(p_code, p_pin, p_as);
  if (w.s).id is null or ((w.m).id is null and (w.st).id is null) then raise exception 'الدخول غير صالح'; end if;
  insert into season_push_apns(token, env, org_id, season_id, member_id, staff_id, stage)
  values (lower(p_token), case when p_env = 'sandbox' then 'sandbox' else 'production' end, (w.s).org_id, (w.s).id, (w.m).id, (w.st).id, coalesce((w.m).stage, ''))
  on conflict (token) do update set env = excluded.env, org_id = excluded.org_id, season_id = excluded.season_id, member_id = excluded.member_id,
    staff_id = excluded.staff_id, stage = excluded.stage, created_at = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function season_apns_subscribe(text, text, text, text, text) from public, anonymous, authenticated;
