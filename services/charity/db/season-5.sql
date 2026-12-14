-- «جوّالي» المرحلة ٥: الشخصيّة الرمزيّة بدل الصورة، وحضور الموسم بـQR (ومنح عملات الحضور)
-- يُطبَّق بعد season-wallet.sql:  node scripts/sql.mjs staging -f db/season-5.sql

-- ═════════ الحضور: يوم لكلّ مشارك (بتوقيت الرياض)، يسجّله المشرف بمسح البطاقة ═════════
create table if not exists season_attendance (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  member_id uuid not null references season_members(id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Riyadh')::date,
  staff_id uuid references season_staff(id) on delete set null,
  by_member uuid references members(id) on delete set null default my_member_id(),
  at timestamptz not null default now(),
  unique (member_id, day));
create index if not exists season_attendance_season_idx on season_attendance(season_id, day);
do $$ declare t text := 'season_attendance'; begin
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
end $$;
grant select, insert, update, delete on season_attendance to authenticated;

-- المشرف يسجّل حضور مشارك برقمه (مرّة في اليوم)، ويُمنح عملات الحضور إن حدّدتها الإدارة (settings.attend_coins)
create or replace function season_checkin(p_code text, p_pin text, p_no int) returns jsonb language plpgsql security definer set search_path = public as $$
declare s seasons; st season_staff; m season_members; a season_attendance; c int; n int;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active limit 1;
  if st.id is null then raise exception 'رمز المشرف غير صحيح'; end if;
  select * into m from season_members where season_id = s.id and no = p_no;
  if m.id is null then raise exception 'لا يوجد مشارك بهذا الرقم'; end if;
  insert into season_attendance(org_id, season_id, member_id, staff_id, by_member) values (s.org_id, s.id, m.id, st.id, null)
    on conflict (member_id, day) do nothing returning * into a;
  if a.id is null then
    select * into a from season_attendance where member_id = m.id and day = (now() at time zone 'Asia/Riyadh')::date;
    select count(*) into n from season_attendance where season_id = s.id and day = a.day;
    return jsonb_build_object('ok', true, 'already', true, 'at', a.at, 'today', n);
  end if;
  c := least(greatest(coalesce((s.settings->>'attend_coins')::int, 0), 0), 50);
  if c > 0 then insert into season_coins(org_id, season_id, member_id, amount, reason, staff_id, by_member) values (s.org_id, s.id, m.id, c, 'حضور', st.id, null); end if;
  select count(*) into n from season_attendance where season_id = s.id and day = a.day;
  return jsonb_build_object('ok', true, 'already', false, 'at', a.at, 'coins', c, 'today', n);
end $$;
revoke all on function season_checkin(text, text, int) from public, anonymous, authenticated;

-- ═════════ الشخصيّة الرمزيّة: يحفظها صاحبها من «جوّالي» — أرقام اختيارات فقط ═════════
create or replace function season_set_avatar(p_code text, p_pin text, p_as text, p_av jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare w record; k text; v jsonb;
begin
  select * into w from season_who(p_code, p_pin, p_as);
  if (w.s).id is null or ((w.m).id is null and (w.st).id is null) then raise exception 'الدخول غير صالح'; end if;
  if jsonb_typeof(p_av) <> 'object' or (select count(*) from jsonb_object_keys(p_av)) > 16 then raise exception 'شخصيّة غير صالحة'; end if;
  -- ملصق Memoji ينشئه صاحبه في جواله ويلصقه («mj»: صورة WebP/PNG صغيرة) — لا مفاتيح أخرى معه
  -- أفاتار من المكتبة الجاهزة (public/charity/season/avatars/<مجموعة>/<رقم>.webp)
  if p_av ? 'pk' then
    if (select count(*) from jsonb_object_keys(p_av)) <> 1 or (p_av->>'pk') !~ '^[a-z0-9]{2,12}/[0-9]{3}\.webp$' then raise exception 'الأفاتار غير صالح'; end if;
  elsif p_av ? 'mj' then
    if (select count(*) from jsonb_object_keys(p_av)) <> 1 or jsonb_typeof(p_av->'mj') <> 'string'
       or (p_av->>'mj') !~ '^data:image/(webp|png);base64,[A-Za-z0-9+/=]+$' or length(p_av->>'mj') > 60000 then raise exception 'صورة الشخصيّة غير صالحة'; end if;
  else
  for k, v in select * from jsonb_each(p_av) loop
    if k !~ '^[a-z]{1,3}$' or jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric not between 0 and 40 then raise exception 'شخصيّة غير صالحة'; end if;
  end loop;
  end if;
  if (w.m).id is not null then update season_members set avatar = p_av where id = (w.m).id;
  else update season_staff set avatar = p_av where id = (w.st).id; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function season_set_avatar(text, text, text, jsonb) from public, anonymous, authenticated;

-- الأخبار (يحلّ محلّ نسخة season.sql): + شخصيّة المكرَّم وشخصيّة المشرف الناشر
create or replace function season_feed(p_code text, p_pin text, p_as text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w record;
begin
  select * into w from season_who(p_code, p_pin, p_as);
  if (w.s).id is null or ((w.m).id is null and (w.st).id is null) then return null; end if;
  return coalesce((select jsonb_agg(x order by x->>'at' desc) from (
    select jsonb_build_object('id', p.id, 'k', p.kind, 't', p.title, 'b', p.body, 'img', p.image_url, 'at', p.publish_at,
      'by', coalesce((select name from season_staff where id = p.staff_id), 'الإدارة'), 'staff', p.staff_id is not null,
      'bav', (select avatar from season_staff where id = p.staff_id),
      'hon', (select jsonb_build_object('n', name, 'g', stage, 'av', avatar) from season_members where id = p.member_id),
      'r', coalesce((select jsonb_object_agg(g, n) from (select coalesce(nullif(stage, ''), 'جامعي') g, count(*) n from season_reactions where post_id = p.id group by 1) z), '{}'::jsonb),
      'mine', exists(select 1 from season_reactions r where r.post_id = p.id and (r.member_id = (w.m).id or r.staff_id = (w.st).id))) x
    from season_posts p where p.season_id = (w.s).id and p.publish_at <= now() order by p.publish_at desc limit 60) q), '[]'::jsonb);
end $$;
revoke all on function season_feed(text, text, text) from public, anonymous, authenticated;
