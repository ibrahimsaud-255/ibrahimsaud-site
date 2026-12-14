-- «جوّالي»: إشعارات حقيقيّة تصل والجوال مقفل (Web Push) — الأذان، النشاط القادم، الأخبار، العملات
-- الاشتراك من الجوال عبر /season/push/sub؛ والإرسال من مهمّة كلّ دقيقة (/cron) في api.ts.
-- يُطبَّق بعد season-5.sql:  node scripts/sql.mjs staging -f db/season-push.sql

create table if not exists season_push_subs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  member_id uuid references season_members(id) on delete cascade,
  staff_id uuid references season_staff(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) < 1000),
  p256dh text not null check (length(p256dh) < 200), auth text not null check (length(auth) < 100),
  stage text not null default '',
  created_at timestamptz not null default now(),
  check ((member_id is null) <> (staff_id is null)));
create index if not exists season_push_subs_season_idx on season_push_subs(season_id);
-- سجلّ ما أُرسل حتى لا يتكرّر الإشعار (مفتاح: نوع:معرّف)
create table if not exists season_push_log (key text primary key, at timestamptz not null default now());
-- لا وصول من المتصفّح لهذين الجدولين: يقرأهما ويكتبهما الخادم فقط
alter table season_push_subs enable row level security;
alter table season_push_log enable row level security;
revoke all on season_push_subs, season_push_log from anonymous, authenticated;

create or replace function season_push_subscribe(p_code text, p_pin text, p_as text, p_endpoint text, p_p256dh text, p_auth text) returns jsonb language plpgsql security definer set search_path = public as $$
declare w record;
begin
  select * into w from season_who(p_code, p_pin, p_as);
  if (w.s).id is null or ((w.m).id is null and (w.st).id is null) then raise exception 'الدخول غير صالح'; end if;
  insert into season_push_subs(org_id, season_id, member_id, staff_id, endpoint, p256dh, auth, stage)
  values ((w.s).org_id, (w.s).id, (w.m).id, (w.st).id, p_endpoint, p_p256dh, p_auth, coalesce((w.m).stage, ''))
  on conflict (endpoint) do update set org_id = excluded.org_id, season_id = excluded.season_id, member_id = excluded.member_id,
    staff_id = excluded.staff_id, p256dh = excluded.p256dh, auth = excluded.auth, stage = excluded.stage, created_at = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function season_push_subscribe(text, text, text, text, text, text) from public, anonymous, authenticated;
