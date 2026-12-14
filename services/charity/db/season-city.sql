-- «حقيبة الموسم» المرحلة ٢ — المدينة (من «مدينة القيم»): المناطق، الفترات، جدول التدوير، حضور الفترة، حضور المشرفين
--   settings.zones   = [{id:'skill', n:'المنطقة المهاريّة', p:'القاعات العلويّة', c:'#0A84FF'}, …]
--   settings.periods = [{id:'p1', n:'الفترة الأولى', f:'21:00', e:'21:45'}, …]   (بعد منتصف الليل يُكتب 00:10)
--   settings.late    = دقائق السماح قبل أن يُحسب الحضور تأخّراً (افتراض ١٠)
--   season_schedule.zone/period: صفّ لكلّ (يوم × فترة × مرحلة) يولّده «مولّد التدوير» في لوحة الإدارة — kind='zone'
--   season_staff.zone: موقع المشرف الثابت («أين مكاني»)
-- يُطبَّق بعد season-economy.sql:  node scripts/sql.mjs staging -f db/season-city.sql

alter table season_schedule add column if not exists zone text not null default '';
alter table season_schedule add column if not exists period text not null default '';
alter table season_staff add column if not exists zone text not null default '';
alter table season_schedule drop constraint if exists season_schedule_kind_check;
alter table season_schedule add constraint season_schedule_kind_check check (kind in ('', 'trip', 'zone', 'break'));

create table if not exists season_period_att (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  member_id uuid not null references season_members(id) on delete cascade,
  day date not null, period text not null, zone text not null default '',
  late boolean not null default false,
  staff_id uuid references season_staff(id) on delete set null,
  at timestamptz not null default now(),
  unique (member_id, day, period));
create index if not exists season_period_att_idx on season_period_att(season_id, day, period);

create table if not exists season_staff_att (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  staff_id uuid not null references season_staff(id) on delete cascade,
  day date not null, zone text not null default '', late boolean not null default false, minutes int not null default 0,
  at timestamptz not null default now(),
  unique (staff_id, day));
create index if not exists season_staff_att_idx on season_staff_att(season_id, day);

do $$ declare t text; begin
  foreach t in array array['season_period_att', 'season_staff_att'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create index if not exists %I on %I(org_id)', t || '_org_idx', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_r', t); execute format('drop policy if exists %I on %I', t || '_tenant_i', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_u', t); execute format('drop policy if exists %I on %I', t || '_tenant_d', t);
    execute format('drop policy if exists %I on %I', t || '_app', t);
    execute format('create policy %I on %I as restrictive for select using (org_id = (select my_org()))', t || '_tenant_r', t);
    execute format('create policy %I on %I as restrictive for insert with check (org_id = (select my_org()) and (select org_active()))', t || '_tenant_i', t);
    execute format('create policy %I on %I as restrictive for update using (org_id = (select my_org()) and (select org_active())) with check (org_id = (select my_org()))', t || '_tenant_u', t);
    execute format('create policy %I on %I as restrictive for delete using (org_id = (select my_org()) and (select org_active()))', t || '_tenant_d', t);
    execute format('create policy %I on %I for all using (has_app(%L)) with check (has_app(%L))', t || '_app', t, 'programs', 'programs');
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;

-- دقائق «يوم البرنامج» لوقت HH:MM: ما قبل ٤ فجراً يُعدّ بعد منتصف الليل (+١٤٤٠) حتى تصحّ المقارنة في البرامج المسائيّة
create or replace function season_hm(t text) returns int language sql immutable as $$
  select case when t ~ '^\d{1,2}:\d{2}' then (split_part(t, ':', 1)::int * 60 + split_part(t, ':', 2)::int)
    + case when split_part(t, ':', 1)::int < 4 then 1440 else 0 end else null end $$;
create or replace function season_now_hm() returns int language sql stable as $$
  select season_hm(to_char(now() at time zone 'Asia/Riyadh', 'HH24:MI')) $$;
-- الفترة الحاليّة: تبدأ قبل موعدها بـ١٠ دقائق وتنتهي بنهايتها
create or replace function season_period_now(s seasons) returns jsonb language sql stable as $$
  select p from jsonb_array_elements(case when jsonb_typeof(s.settings->'periods') = 'array' then s.settings->'periods' else '[]'::jsonb end) p
  where season_now_hm() between season_hm(p->>'f') - 10 and season_hm(p->>'e') order by season_hm(p->>'f') limit 1 $$;

-- ═════════ حضور الفترة (المشرف يمسح بطاقات القادمين إلى منطقته) + «وصلت» (حضور المشرف نفسه) ═════════
create or replace function season_city_act(p_code text, p_pin text, p_act jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s seasons; st season_staff; m season_members; per jsonb; k text := p_act->>'kind'; d date := season_pday(); is_late boolean; mins int; n int; z text; r jsonb;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active and (expires_at is null or expires_at > now()) limit 1;
  if s.id is null or st.id is null then raise exception 'الدخول غير صالح'; end if;
  if s.phase = 'done' then raise exception 'الموسم منتهٍ'; end if;
  z := coalesce(nullif(p_act->>'zone', ''), st.zone, '');

  if k = 'here' then   -- المشرف وصل: يُسجَّل مرّة في اليوم، والتأخّر عن بداية أوّل فترة
    select min(season_hm(p->>'f')) into mins from jsonb_array_elements(case when jsonb_typeof(s.settings->'periods') = 'array' then s.settings->'periods' else '[]'::jsonb end) p;
    mins := greatest(season_now_hm() - coalesce(mins, season_now_hm()), 0);
    is_late := mins > coalesce(nullif(s.settings->>'late', '')::int, 10);
    insert into season_staff_att(org_id, season_id, staff_id, day, zone, late, minutes) values (s.org_id, s.id, st.id, d, z, is_late, case when is_late then mins else 0 end)
      on conflict (staff_id, day) do update set zone = excluded.zone returning jsonb_build_object('ok', true, 'late', season_staff_att.late, 'minutes', season_staff_att.minutes, 'at', season_staff_att.at) into r;
    if z <> '' and z <> st.zone then update season_staff set zone = z where id = st.id; end if;
    return r;
  end if;

  if k = 'patt' then
    select * into m from season_members where season_id = s.id and no = (p_act->>'member_no')::int;
    if m.id is null then raise exception 'لا يوجد مشارك بهذا الرقم'; end if;
    per := season_period_now(s);
    if per is null then raise exception 'لا فترة الآن — حضور الفترات يُسجَّل في أوقاتها'; end if;
    is_late := season_now_hm() > season_hm(per->>'f') + coalesce(nullif(s.settings->>'late', '')::int, 10);
    -- حضور اليوم أيضاً (مرّة واحدة، ومعه عملات الحضور إن حدّدتها الإدارة)
    if not exists (select 1 from season_attendance where member_id = m.id and day = (now() at time zone 'Asia/Riyadh')::date) then perform season_checkin(p_code, p_pin, m.no); end if;
    insert into season_period_att(org_id, season_id, member_id, day, period, zone, late, staff_id) values (s.org_id, s.id, m.id, d, per->>'id', z, is_late, st.id)
      on conflict (member_id, day, period) do nothing;
    select count(*) into n from season_period_att where season_id = s.id and day = d and period = per->>'id' and zone = z;
    return jsonb_build_object('ok', true, 'name', m.name, 'stage', m.stage, 'late', is_late, 'period', per->>'n', 'here', n,
      'expected', (select stage from season_schedule where season_id = s.id and day = (d) and period = per->>'id' and zone = z and kind = 'zone' limit 1));
  end if;
  raise exception 'إجراء غير معروف';
end $$;

-- «الآن» في جوّال المشرف: الفترة الحاليّة، ومنطقته، والمرحلة المنتظرة فيها، ومن سُجّل
create or replace function season_city_now(p_code text, p_pin text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s seasons; st season_staff; per jsonb; d date := season_pday();
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active and (expires_at is null or expires_at > now()) limit 1;
  if st.id is null then raise exception 'الدخول غير صالح'; end if;
  per := season_period_now(s);
  return jsonb_build_object('day', d, 'period', per, 'zone', st.zone,
    'here', (select jsonb_build_object('at', at, 'late', late, 'minutes', minutes) from season_staff_att where staff_id = st.id and day = d),
    'expected', case when per is null then null else (select jsonb_agg(stage) from season_schedule where season_id = s.id and day = d and period = per->>'id' and zone = st.zone and kind = 'zone') end,
    'count', case when per is null then 0 else (select count(*) from season_period_att where season_id = s.id and day = d and period = per->>'id' and zone = st.zone) end);
end $$;
