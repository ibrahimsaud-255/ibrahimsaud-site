-- ═══════════════════════════════════════════════════════════════════════
-- «الموسم» — حقيبة البرامج الشبابيّة (نظام الجمعيات الشبابية)
--   seasons         ← الموسم (الاسم، التواريخ، المرحلة، الفرق الملوّنة jsonb)
--   season_members  ← المشاركون في الموسم وفرقهم
--   season_points   ← بنك النقاط: سجلّ إضافات (لا تعديل) — للفريق أو لمشارك
-- الصلاحيّة: من له تطبيق «البرامج» (programs) — المدير التنفيذيّ دائماً.
-- العزل: org_id افتراضه my_org() + سياسات مقيِّدة مثل بقيّة الجداول (schema.sql §9).
-- التطبيق: node scripts/sql.mjs staging -f db/season.sql (ثمّ production بعد الموافقة)
-- ═══════════════════════════════════════════════════════════════════════

create table if not exists seasons (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 120),
  start_date date, end_date date,
  phase text not null default 'prep' check (phase in ('plan','prep','run','close','done')),
  teams jsonb not null default '[]'::jsonb,          -- [{id,name,color}]
  settings jsonb not null default '{}'::jsonb,
  notes text not null default '',
  created_by uuid references members(id) on delete set null default my_member_id(),
  created_at timestamptz not null default now());

create table if not exists season_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 120),
  stage text not null default '',                     -- المرحلة (ابتدائي/متوسط/ثانوي/جامعي…)
  grade text not null default '', age int check (age is null or age between 5 and 60),
  phone text not null default '', guardian_phone text not null default '', school text not null default '',
  sibling text not null default '',                   -- مفتاح يجمع الإخوة (للتوزيع)
  team_id text not null default '',
  beneficiary_id uuid references beneficiaries(id) on delete set null,
  created_at timestamptz not null default now());

create table if not exists season_points (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  team_id text not null default '',
  member_id uuid references season_members(id) on delete cascade,
  points int not null check (points between -1000 and 1000 and points <> 0),
  reason text not null default '',
  by_member uuid references members(id) on delete set null default my_member_id(),
  created_at timestamptz not null default now());

create index if not exists seasons_org_idx on seasons(org_id);
create index if not exists season_members_org_idx on season_members(org_id);
create index if not exists season_members_season_idx on season_members(season_id);
create index if not exists season_points_org_idx on season_points(org_id);
create index if not exists season_points_season_idx on season_points(season_id);

do $$ declare t text; begin
  foreach t in array array['seasons','season_members','season_points'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_r', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_i', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_u', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_d', t);
    execute format('drop policy if exists %I on %I', t || '_app', t);
    -- مقيِّدة: جمعيّتك فقط، والكتابة بشرط اشتراك سارٍ
    execute format('create policy %I on %I as restrictive for select using (org_id = (select my_org()))', t || '_tenant_r', t);
    execute format('create policy %I on %I as restrictive for insert with check (org_id = (select my_org()) and (select org_active()))', t || '_tenant_i', t);
    execute format('create policy %I on %I as restrictive for update using (org_id = (select my_org()) and (select org_active())) with check (org_id = (select my_org()))', t || '_tenant_u', t);
    execute format('create policy %I on %I as restrictive for delete using (org_id = (select my_org()) and (select org_active()))', t || '_tenant_d', t);
    -- الصلاحيّة: تطبيق البرامج
    execute format('create policy %I on %I for all using (has_app(%L)) with check (has_app(%L))', t || '_app', t, 'programs', 'programs');
  end loop;
end $$;

-- بنك النقاط سجلّ لا يُعدَّل: التصحيح بقيد معاكس أو حذف القيد (للمدير)
revoke update on season_points from authenticated;

-- ═══════════════════════════════════════════════════════════════════════
-- المرحلة ٢: البنك والمتجر والجدول و«جوّالي» (بوّابة المشارك)
--   season_members.no   ← رقم المشارك (يُطبع على بطاقته — المشرف يمنح به)
--   season_members.pin  ← رمز سرّيّ من ٦ أرقام لدخول «جوّالي»
--   seasons.code        ← رمز الموسم العامّ (٦ أحرف) — الطالب يدخل به + رمزه
--   season_coins        ← محفظة كلّ مشارك: منح (+) وشراء (−) — سجلّ لا يُعدَّل
--   season_items        ← المتجر
--   season_schedule     ← جدول الموسم
-- البوّابة لا تُقرأ مباشرة: الدالّة season_portal تُنادى من api.ts (POST /season/me) بحدّ للمحاولات.
-- ═══════════════════════════════════════════════════════════════════════
alter table seasons add column if not exists code text;
create unique index if not exists seasons_code_uq on seasons(upper(code));
alter table season_members add column if not exists no int;
alter table season_members add column if not exists pin text;
create unique index if not exists season_members_no_uq on season_members(season_id, no);
create unique index if not exists season_members_pin_uq on season_members(season_id, pin);

-- رقم تسلسليّ ورمز سرّيّ تلقائيّان لكلّ مشارك جديد، ورمز للموسم
create or replace function season_member_defaults() returns trigger language plpgsql as $$
begin
  if new.no is null then select coalesce(max(no), 0) + 1 into new.no from season_members where season_id = new.season_id; end if;
  if new.pin is null or new.pin = '' then
    loop
      new.pin := lpad((floor(random() * 1000000))::int::text, 6, '0');
      exit when not exists (select 1 from season_members where season_id = new.season_id and pin = new.pin);
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists season_member_defaults on season_members;
create trigger season_member_defaults before insert on season_members for each row execute function season_member_defaults();

-- رمز موسم من ٦ أحرف بلا التباس (لا 0/O ولا 1/I)
create or replace function season_code() returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6)
$$;
create or replace function season_defaults() returns trigger language plpgsql as $$
begin
  if new.code is null or new.code = '' then
    loop
      new.code := season_code();
      exit when length(new.code) = 6 and not exists (select 1 from seasons where upper(code) = new.code);
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists season_defaults on seasons;
create trigger season_defaults before insert on seasons for each row execute function season_defaults();
update seasons set code = null where code is null;   -- لا شيء (الرموز للمواسم الجديدة)؛ القديمة تُملأ أدناه
do $$ declare r record; c text; begin
  for r in select id from seasons where code is null loop
    loop c := season_code(); exit when length(c) = 6 and not exists (select 1 from seasons where upper(code) = c); end loop;
    update seasons set code = c where id = r.id;
  end loop;
end $$;

create table if not exists season_coins (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  member_id uuid not null references season_members(id) on delete cascade,
  amount int not null check (amount between -100000 and 100000 and amount <> 0),
  reason text not null default '', item_id uuid,
  by_member uuid references members(id) on delete set null default my_member_id(),
  created_at timestamptz not null default now());
create table if not exists season_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 80), price int not null check (price between 1 and 1000000),
  stock int check (stock is null or stock >= 0), image_url text not null default '', active boolean not null default true, sort int not null default 0,
  created_at timestamptz not null default now());
create table if not exists season_schedule (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  day date not null, starts text not null default '', ends text not null default '',
  title text not null check (length(btrim(title)) between 2 and 120), place text not null default '', stage text not null default '',
  created_at timestamptz not null default now());
create index if not exists season_coins_season_idx on season_coins(season_id);
create index if not exists season_items_season_idx on season_items(season_id);
create index if not exists season_schedule_season_idx on season_schedule(season_id, day);

do $$ declare t text; begin
  foreach t in array array['season_coins','season_items','season_schedule'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create index if not exists %I on %I(org_id)', t || '_org_idx', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_r', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_i', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_u', t);
    execute format('drop policy if exists %I on %I', t || '_tenant_d', t);
    execute format('drop policy if exists %I on %I', t || '_app', t);
    execute format('create policy %I on %I as restrictive for select using (org_id = (select my_org()))', t || '_tenant_r', t);
    execute format('create policy %I on %I as restrictive for insert with check (org_id = (select my_org()) and (select org_active()))', t || '_tenant_i', t);
    execute format('create policy %I on %I as restrictive for update using (org_id = (select my_org()) and (select org_active())) with check (org_id = (select my_org()))', t || '_tenant_u', t);
    execute format('create policy %I on %I as restrictive for delete using (org_id = (select my_org()) and (select org_active()))', t || '_tenant_d', t);
    execute format('create policy %I on %I for all using (has_app(%L)) with check (has_app(%L))', t || '_app', t, 'programs', 'programs');
  end loop;
end $$;
revoke update on season_coins from authenticated;

-- الشراء من المتجر: يتحقّق من الرصيد والمخزون معاً (لا يُسحب أكثر من الرصيد)
create or replace function season_buy(p_member uuid, p_item uuid) returns jsonb language plpgsql security invoker set search_path = public as $$
declare it season_items; bal int; sid uuid;
begin
  select * into it from season_items where id = p_item and active for update;
  if it.id is null then raise exception 'الصنف غير متاح'; end if;
  select season_id into sid from season_members where id = p_member;
  if sid is distinct from it.season_id then raise exception 'المشارك ليس في هذا الموسم'; end if;
  if it.stock is not null and it.stock < 1 then raise exception 'نفدت الكمّيّة'; end if;
  select coalesce(sum(amount), 0) into bal from season_coins where member_id = p_member;
  if bal < it.price then raise exception 'الرصيد لا يكفي (%)', bal; end if;
  insert into season_coins(org_id, season_id, member_id, amount, reason, item_id) values (it.org_id, it.season_id, p_member, -it.price, 'شراء: ' || it.name, it.id);
  if it.stock is not null then update season_items set stock = stock - 1 where id = it.id; end if;
  return jsonb_build_object('balance', bal - it.price, 'item', it.name);
end $$;
grant execute on function season_buy(uuid, uuid) to authenticated;

-- «جوّالي»: ما يراه المشارك برمز الموسم + رمزه — تُنادى من api.ts فقط (دور المالك)
create or replace function season_portal(p_code text, p_pin text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s seasons; m season_members; tz text := 'Asia/Riyadh';
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  if s.id is null then return null; end if;
  select * into m from season_members where season_id = s.id and pin = btrim(p_pin) limit 1;
  if m.id is null then return jsonb_build_object('error', 'pin'); end if;
  return jsonb_build_object(
    'season', jsonb_build_object('name', s.name, 'phase', s.phase, 'start', s.start_date, 'end', s.end_date, 'teams', s.teams,
      'org', (select name from orgs where id = s.org_id)),
    'me', jsonb_build_object('name', m.name, 'no', m.no, 'team', m.team_id, 'stage', m.stage,
      'balance', (select coalesce(sum(amount), 0) from season_coins where member_id = m.id),
      'tx', coalesce((select jsonb_agg(jsonb_build_object('a', amount, 'r', reason, 't', created_at) order by created_at desc) from (select * from season_coins where member_id = m.id order by created_at desc limit 30) x), '[]'::jsonb)),
    'teams', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id group by team_id) x), '{}'::jsonb),
    'rich', coalesce((select jsonb_agg(jsonb_build_object('n', split_part(name, ' ', 1), 'team', team_id, 'b', bal) order by bal desc) from (
        select sm.name, sm.team_id, sum(c.amount) bal from season_coins c join season_members sm on sm.id = c.member_id where c.season_id = s.id group by sm.id having sum(c.amount) > 0 order by bal desc limit 10) x), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('n', name, 'p', price, 's', stock, 'img', image_url) order by sort, price) from season_items where season_id = s.id and active), '[]'::jsonb),
    'schedule', coalesce((select jsonb_agg(jsonb_build_object('d', day, 'f', starts, 'e', ends, 't', title, 'p', place, 'g', stage) order by day, starts) from season_schedule where season_id = s.id and (stage = '' or stage = m.stage)), '[]'::jsonb));
end $$;
revoke all on function season_portal(text, text) from public, anonymous, authenticated;

-- ═══════════════════════════════════════════════════════════════════════
-- المرحلة ٣: المشرفون (المتطوّعون من طلاب الجامعة) — «جوّال المشرف»
--   season_staff: مشرف بالاسم + رمز سرّيّ من ٦ أرقام، وصلاحيّاته (حدّ العملات، البيع، نقاط الفرق)
--   كلّ منح/بيع يُسجَّل باسم المشرف (staff_id) — تحاسُب واضح
-- الدوالّ تُنادى من api.ts فقط (POST /season/staff و /season/staff/act) بحدّ للمحاولات.
-- ═══════════════════════════════════════════════════════════════════════
create table if not exists season_staff (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 120),
  phone text not null default '', role text not null default 'staff' check (role in ('lead','staff')),
  stage text not null default '', team_id text not null default '',
  pin text, perms jsonb not null default '{"coins":50,"points":true,"sell":true}'::jsonb,
  active boolean not null default true, created_at timestamptz not null default now());
create unique index if not exists season_staff_pin_uq on season_staff(season_id, pin);
create index if not exists season_staff_season_idx on season_staff(season_id);
create index if not exists season_staff_org_idx on season_staff(org_id);
alter table season_coins add column if not exists staff_id uuid references season_staff(id) on delete set null;
alter table season_points add column if not exists staff_id uuid references season_staff(id) on delete set null;

create or replace function season_staff_defaults() returns trigger language plpgsql as $$
begin
  if new.pin is null or new.pin = '' then
    loop
      new.pin := lpad((floor(random() * 1000000))::int::text, 6, '0');
      exit when not exists (select 1 from season_staff where season_id = new.season_id and pin = new.pin)
        and not exists (select 1 from season_members where season_id = new.season_id and pin = new.pin);
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists season_staff_defaults on season_staff;
create trigger season_staff_defaults before insert on season_staff for each row execute function season_staff_defaults();

do $$ begin
  execute 'alter table season_staff enable row level security';
  execute 'drop policy if exists season_staff_tenant_r on season_staff'; execute 'drop policy if exists season_staff_tenant_i on season_staff';
  execute 'drop policy if exists season_staff_tenant_u on season_staff'; execute 'drop policy if exists season_staff_tenant_d on season_staff';
  execute 'drop policy if exists season_staff_app on season_staff';
  execute 'create policy season_staff_tenant_r on season_staff as restrictive for select using (org_id = (select my_org()))';
  execute 'create policy season_staff_tenant_i on season_staff as restrictive for insert with check (org_id = (select my_org()) and (select org_active()))';
  execute 'create policy season_staff_tenant_u on season_staff as restrictive for update using (org_id = (select my_org()) and (select org_active())) with check (org_id = (select my_org()))';
  execute 'create policy season_staff_tenant_d on season_staff as restrictive for delete using (org_id = (select my_org()) and (select org_active()))';
  execute 'create policy season_staff_app on season_staff for all using (has_app(''programs'')) with check (has_app(''programs''))';
end $$;

-- ما يراه المشرف: الموسم، نفسه وصلاحيّاته، الطلاب (أو طلاب مرحلته/فريقه)، الأرصدة، المتجر، الجدول، ترتيب الفرق
create or replace function season_staff_portal(p_code text, p_pin text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s seasons; st season_staff;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  if s.id is null then return null; end if;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active limit 1;
  if st.id is null then return jsonb_build_object('error', 'pin'); end if;
  return jsonb_build_object(
    'season', jsonb_build_object('name', s.name, 'phase', s.phase, 'teams', s.teams, 'settings', s.settings, 'org', (select name from orgs where id = s.org_id)),
    'me', jsonb_build_object('name', st.name, 'role', st.role, 'stage', st.stage, 'team', st.team_id, 'perms', st.perms,
      'given', (select coalesce(sum(amount), 0) from season_coins where staff_id = st.id and amount > 0)),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'no', m.no, 'n', m.name, 'g', m.stage, 't', m.team_id,
        'b', (select coalesce(sum(amount), 0) from season_coins c where c.member_id = m.id)) order by m.no)
      from season_members m where m.season_id = s.id and (st.role = 'lead' or st.stage = '' or m.stage = st.stage)), '[]'::jsonb),
    'teams', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id group by team_id) x), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', name, 'p', price, 's', stock) order by sort, price) from season_items where season_id = s.id and active), '[]'::jsonb),
    'schedule', coalesce((select jsonb_agg(jsonb_build_object('d', day, 'f', starts, 'e', ends, 't', title, 'p', place, 'g', stage) order by day, starts) from season_schedule where season_id = s.id), '[]'::jsonb));
end $$;
revoke all on function season_staff_portal(text, text) from public, anonymous, authenticated;

-- إجراء المشرف: coin {member_no, amount, reason} · point {team, points, reason} · sell {member_no, item}
create or replace function season_staff_act(p_code text, p_pin text, p_act jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare s seasons; st season_staff; m season_members; it season_items; amt int; bal int; lim int; k text := p_act->>'kind';
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active limit 1;
  if s.id is null or st.id is null then raise exception 'الدخول غير صالح'; end if;
  if s.phase = 'done' then raise exception 'الموسم منتهٍ'; end if;
  if k in ('coin', 'sell') then
    select * into m from season_members where season_id = s.id and no = (p_act->>'member_no')::int;
    if m.id is null then raise exception 'لا يوجد مشارك بهذا الرقم'; end if;
    if st.role <> 'lead' and st.stage <> '' and m.stage <> st.stage then raise exception 'هذا المشارك ليس في مرحلتك'; end if;
    select coalesce(sum(amount), 0) into bal from season_coins where member_id = m.id;
  end if;
  if k = 'coin' then
    amt := (p_act->>'amount')::int; lim := coalesce((st.perms->>'coins')::int, 50);
    if amt = 0 or abs(amt) > lim then raise exception 'الحدّ المسموح لك % عملة في المرّة', lim; end if;
    if bal + amt < 0 then raise exception 'الرصيد لا يكفي للخصم'; end if;
    insert into season_coins(org_id, season_id, member_id, amount, reason, staff_id, by_member) values (s.org_id, s.id, m.id, amt, left(coalesce(p_act->>'reason', ''), 60), st.id, null);
    return jsonb_build_object('ok', true, 'name', m.name, 'balance', bal + amt);
  elsif k = 'sell' then
    if not coalesce((st.perms->>'sell')::boolean, false) then raise exception 'ليست لك صلاحيّة البيع'; end if;
    select * into it from season_items where id = (p_act->>'item')::uuid and season_id = s.id and active for update;
    if it.id is null then raise exception 'الصنف غير متاح'; end if;
    if it.stock is not null and it.stock < 1 then raise exception 'نفدت الكمّيّة'; end if;
    if bal < it.price then raise exception 'الرصيد لا يكفي (%)', bal; end if;
    insert into season_coins(org_id, season_id, member_id, amount, reason, item_id, staff_id, by_member) values (s.org_id, s.id, m.id, -it.price, 'شراء: ' || it.name, it.id, st.id, null);
    if it.stock is not null then update season_items set stock = stock - 1 where id = it.id; end if;
    return jsonb_build_object('ok', true, 'name', m.name, 'balance', bal - it.price, 'item', it.name);
  elsif k = 'point' then
    if not coalesce((st.perms->>'points')::boolean, false) then raise exception 'ليست لك صلاحيّة نقاط الفرق'; end if;
    amt := (p_act->>'points')::int;
    if amt = 0 or abs(amt) > 100 then raise exception 'النقاط بين ١ و١٠٠'; end if;
    if not exists (select 1 from jsonb_array_elements(s.teams) t where t->>'id' = p_act->>'team') then raise exception 'فريق غير معروف'; end if;
    insert into season_points(org_id, season_id, team_id, points, reason, staff_id, by_member) values (s.org_id, s.id, p_act->>'team', amt, left(coalesce(p_act->>'reason', ''), 60), st.id, null);
    return jsonb_build_object('ok', true);
  end if;
  raise exception 'إجراء غير معروف';
end $$;
revoke all on function season_staff_act(text, text, jsonb) from public, anonymous, authenticated;

-- «جوّالي»: أضف إعدادات الموسم (ألوان المراحل والمدينة لمواقيت الصلاة) لما يراه الطالب
create or replace function season_portal_settings(p_code text) returns jsonb language sql stable security definer set search_path = public as $$
  select settings from seasons where upper(code) = upper(btrim(p_code)) limit 1
$$;
revoke all on function season_portal_settings(text) from public, anonymous, authenticated;

-- ═══════════════════════════════════════════════════════════════════════
-- المرحلة ٤: «الأخبار» — منصّة داخليّة كإنستغرام للموسم
--   season_posts      ← منشور (خبر، تكريم، إعلان برنامج، تشويق) من الإدارة أو المشرف، وموعد نشر
--   season_reactions  ← تفاعل (قلب) من طالب أو مشرف — يُخزَّن معه مرحلته لتُلوَّن به التفاعلات
-- لا تعليقات نصّيّة (حماية لصغار السنّ) — التفاعل فقط.
-- ═══════════════════════════════════════════════════════════════════════
create table if not exists season_posts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  kind text not null default 'news' check (kind in ('news','honor','program','teaser')),
  title text not null default '', body text not null default '', image_url text not null default '',
  member_id uuid references season_members(id) on delete set null,      -- المكرَّم
  staff_id uuid references season_staff(id) on delete set null,          -- الناشر إن كان مشرفاً
  by_member uuid references members(id) on delete set null default my_member_id(),
  publish_at timestamptz not null default now(),
  created_at timestamptz not null default now());
create table if not exists season_reactions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  post_id uuid not null references season_posts(id) on delete cascade,
  member_id uuid references season_members(id) on delete cascade,
  staff_id uuid references season_staff(id) on delete cascade,
  stage text not null default '', created_at timestamptz not null default now(),
  check ((member_id is null) <> (staff_id is null)));
create unique index if not exists season_reactions_m_uq on season_reactions(post_id, member_id) where member_id is not null;
create unique index if not exists season_reactions_s_uq on season_reactions(post_id, staff_id) where staff_id is not null;
create index if not exists season_posts_season_idx on season_posts(season_id, publish_at desc);
create index if not exists season_reactions_post_idx on season_reactions(post_id);
do $$ declare t text; begin
  foreach t in array array['season_posts','season_reactions'] loop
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
  end loop;
end $$;

-- هويّة الداخل إلى «جوّالي» (طالب أو مشرف) — للدوالّ أدناه
create or replace function season_who(p_code text, p_pin text, p_as text, out s seasons, out m season_members, out st season_staff) language plpgsql stable security definer set search_path = public as $$
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  if s.id is null then return; end if;
  if p_as = 'staff' then select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active limit 1;
  else select * into m from season_members where season_id = s.id and pin = btrim(p_pin) limit 1; end if;
end $$;
revoke all on function season_who(text, text, text) from public, anonymous, authenticated;

-- الأخبار: المنشور منذ موعده فقط، مع عدد التفاعلات لكلّ مرحلة، وهل تفاعلتُ
create or replace function season_feed(p_code text, p_pin text, p_as text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w record;
begin
  select * into w from season_who(p_code, p_pin, p_as);
  if (w.s).id is null or ((w.m).id is null and (w.st).id is null) then return null; end if;
  return coalesce((select jsonb_agg(x order by x->>'at' desc) from (
    select jsonb_build_object('id', p.id, 'k', p.kind, 't', p.title, 'b', p.body, 'img', p.image_url, 'at', p.publish_at,
      'by', coalesce((select name from season_staff where id = p.staff_id), 'الإدارة'), 'staff', p.staff_id is not null,
      'hon', (select jsonb_build_object('n', name, 'g', stage) from season_members where id = p.member_id),
      'r', coalesce((select jsonb_object_agg(g, n) from (select coalesce(nullif(stage, ''), 'جامعي') g, count(*) n from season_reactions where post_id = p.id group by 1) z), '{}'::jsonb),
      'mine', exists(select 1 from season_reactions r where r.post_id = p.id and (r.member_id = (w.m).id or r.staff_id = (w.st).id))) x
    from season_posts p where p.season_id = (w.s).id and p.publish_at <= now() order by p.publish_at desc limit 60) q), '[]'::jsonb);
end $$;
revoke all on function season_feed(text, text, text) from public, anonymous, authenticated;

-- تفاعل (قلب): يُضاف أو يُزال — ومرحلة المتفاعل تُحفظ معه (المشرف = جامعي)
create or replace function season_react(p_code text, p_pin text, p_as text, p_post uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare w record; pp season_posts; mine boolean;
begin
  select * into w from season_who(p_code, p_pin, p_as);
  if (w.s).id is null or ((w.m).id is null and (w.st).id is null) then raise exception 'الدخول غير صالح'; end if;
  select * into pp from season_posts where id = p_post and season_id = (w.s).id and publish_at <= now();
  if pp.id is null then raise exception 'المنشور غير موجود'; end if;
  if (w.m).id is not null then
    delete from season_reactions where post_id = pp.id and member_id = (w.m).id;
    if not found then insert into season_reactions(org_id, season_id, post_id, member_id, stage) values (pp.org_id, pp.season_id, pp.id, (w.m).id, (w.m).stage); mine := true; else mine := false; end if;
  else
    delete from season_reactions where post_id = pp.id and staff_id = (w.st).id;
    if not found then insert into season_reactions(org_id, season_id, post_id, staff_id, stage) values (pp.org_id, pp.season_id, pp.id, (w.st).id, 'جامعي'); mine := true; else mine := false; end if;
  end if;
  return jsonb_build_object('mine', mine);
end $$;
revoke all on function season_react(text, text, text, uuid) from public, anonymous, authenticated;

-- نشر المشرف: خبر أو تكريم (برقم الطالب) — صلاحيّة perms.post (افتراضها نعم)
create or replace function season_staff_post(p_code text, p_pin text, p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare w record; mid uuid; k text := coalesce(p->>'kind', 'news'); id uuid;
begin
  select * into w from season_who(p_code, p_pin, 'staff');
  if (w.st).id is null then raise exception 'الدخول غير صالح'; end if;
  if not coalesce(((w.st).perms->>'post')::boolean, true) then raise exception 'ليست لك صلاحيّة النشر'; end if;
  if k not in ('news', 'honor') then raise exception 'نوع غير مسموح'; end if;
  if length(btrim(coalesce(p->>'title', ''))) < 2 then raise exception 'اكتب العنوان'; end if;
  if k = 'honor' then
    select id into mid from season_members where season_id = (w.s).id and no = (p->>'member_no')::int;
    if mid is null then raise exception 'لا يوجد طالب بهذا الرقم'; end if;
  end if;
  insert into season_posts(org_id, season_id, kind, title, body, image_url, member_id, staff_id, by_member)
    values ((w.s).org_id, (w.s).id, k, left(p->>'title', 120), left(coalesce(p->>'body', ''), 1500), left(coalesce(p->>'img', ''), 500), mid, (w.st).id, null) returning season_posts.id into id;
  return jsonb_build_object('ok', true, 'id', id);
end $$;
revoke all on function season_staff_post(text, text, jsonb) from public, anonymous, authenticated;
-- مسار صور المشرف (للتحقّق في api.ts قبل الرفع): org_id للموسم إن كان الرمز صحيحاً
create or replace function season_staff_org(p_code text, p_pin text) returns uuid language sql stable security definer set search_path = public as $$
  select s.org_id from seasons s join season_staff st on st.season_id = s.id and st.active and st.pin = btrim(p_pin) where upper(s.code) = upper(btrim(p_code)) limit 1
$$;
revoke all on function season_staff_org(text, text) from public, anonymous, authenticated;
