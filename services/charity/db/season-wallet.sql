-- «جوّالي» المرحلة ٣: بطاقة الهويّة (صورة خاصّة)، المتجر بصور ووصف، الحوالات بين المشاركين، والتحقّق من البطاقة
-- يُطبَّق بعد season.sql و surveys.sql:  node scripts/sql.mjs staging -f db/season-wallet.sql
-- الصورة تُحفظ داخل القاعدة (WebP صغير data:) لا في التخزين العامّ — صور قاصرين، تُقرأ فقط عبر الدوالّ بالرمز.

alter table season_members add column if not exists photo text not null default '';
-- الشخصيّة الرمزيّة (بديل الصورة): اختيارات صغيرة {s,e,m,h,hc,f,w,wc,g,c,cc,b} — لا بيانات شخصيّة
alter table season_members add column if not exists avatar jsonb not null default '{}'::jsonb;
alter table season_staff add column if not exists avatar jsonb not null default '{}'::jsonb;
alter table season_staff add column if not exists photo text not null default '';
alter table season_items add column if not exists description text not null default '';
alter table season_items add column if not exists emoji text not null default '';
do $$ begin
  alter table season_members add constraint season_members_photo_chk check (photo = '' or (photo like 'data:image/%' and length(photo) < 160000));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table season_staff add constraint season_staff_photo_chk check (photo = '' or (photo like 'data:image/%' and length(photo) < 160000));
exception when duplicate_object then null; end $$;

-- «جوّالي» للمشارك (يحلّ محلّ نسخة season.sql): + الصورة والصفّ والمدرسة، والأصناف بمعرّفها ووصفها وصورتها
create or replace function season_portal(p_code text, p_pin text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s seasons; m season_members;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  if s.id is null then return null; end if;
  select * into m from season_members where season_id = s.id and pin = btrim(p_pin) limit 1;
  if m.id is null then return jsonb_build_object('error', 'pin'); end if;
  return jsonb_build_object(
    'season', jsonb_build_object('name', s.name, 'phase', s.phase, 'start', s.start_date, 'end', s.end_date, 'teams', s.teams, 'code', s.code,
      'org', (select name from orgs where id = s.org_id)),
    'me', jsonb_build_object('name', m.name, 'no', m.no, 'team', m.team_id, 'stage', m.stage, 'grade', m.grade, 'school', m.school, 'photo', m.photo, 'avatar', m.avatar,
      'balance', (select coalesce(sum(amount), 0) from season_coins where member_id = m.id),
      'att', (select count(*) from season_attendance where member_id = m.id),
      'attd', coalesce((select jsonb_agg(day order by day desc) from (select day from season_attendance where member_id = m.id order by day desc limit 120) x), '[]'::jsonb),
      'sentToday', (select count(*) from season_coins where member_id = m.id and amount < 0 and reason like 'حوالة إلى%' and created_at > now() - interval '24 hours'),
      'tx', coalesce((select jsonb_agg(jsonb_build_object('a', amount, 'r', reason, 't', created_at) order by created_at desc) from (select * from season_coins where member_id = m.id order by created_at desc limit 40) x), '[]'::jsonb)),
    'teams', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id group by team_id) x), '{}'::jsonb),
    'rich', coalesce((select jsonb_agg(jsonb_build_object('n', split_part(name, ' ', 1), 'team', team_id, 'g', stage, 'av', avatar, 'b', bal) order by bal desc) from (
        select sm.name, sm.team_id, sm.stage, sm.avatar, sum(c.amount) bal from season_coins c join season_members sm on sm.id = c.member_id where c.season_id = s.id group by sm.id, sm.avatar having sum(c.amount) > 0 order by bal desc limit 10) x), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', name, 'p', price, 's', stock, 'img', image_url, 'd', description, 'e', emoji) order by sort, price) from season_items where season_id = s.id and active), '[]'::jsonb),
    'schedule', coalesce((select jsonb_agg(jsonb_build_object('d', day, 'f', starts, 'e', ends, 't', title, 'p', place, 'g', stage, 'r', repeat_dow, 'k', kind) order by day, starts) from season_schedule where season_id = s.id and (stage = '' or stage = m.stage)), '[]'::jsonb),
    -- التحفيز طوال السنة: فرق هذا الشهر، والأكثر كسباً هذا الشهر (بلا الحوالات)
    'teamsMonth', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id and created_at >= date_trunc('month', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh' group by team_id) x), '{}'::jsonb),
    'richMonth', coalesce((select jsonb_agg(jsonb_build_object('n', split_part(name, ' ', 1), 'team', team_id, 'g', stage, 'av', avatar, 'b', earned) order by earned desc) from (
        select sm.name, sm.team_id, sm.stage, sm.avatar, sum(c.amount) earned from season_coins c join season_members sm on sm.id = c.member_id
        where c.season_id = s.id and c.amount > 0 and c.reason not like 'حوالة%' and c.created_at >= date_trunc('month', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh'
        group by sm.id, sm.avatar order by earned desc limit 10) x), '[]'::jsonb));
end $$;
revoke all on function season_portal(text, text) from public, anonymous, authenticated;

-- «جوّالي» للمشرف (يحلّ محلّ نسخة season.sql): + صورته وأصناف المتجر بصورها
create or replace function season_staff_portal(p_code text, p_pin text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s seasons; st season_staff;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  if s.id is null then return null; end if;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active limit 1;
  if st.id is null then return jsonb_build_object('error', 'pin'); end if;
  return jsonb_build_object(
    'season', jsonb_build_object('name', s.name, 'phase', s.phase, 'teams', s.teams, 'settings', s.settings, 'code', s.code, 'org', (select name from orgs where id = s.org_id)),
    'me', jsonb_build_object('name', st.name, 'role', st.role, 'stage', st.stage, 'team', st.team_id, 'perms', st.perms, 'photo', st.photo, 'avatar', st.avatar,
      'given', (select coalesce(sum(amount), 0) from season_coins where staff_id = st.id and amount > 0)),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'no', m.no, 'n', m.name, 'g', m.stage, 't', m.team_id, 'ph', m.photo <> '', 'av', m.avatar,
        'b', (select coalesce(sum(amount), 0) from season_coins c where c.member_id = m.id)) order by m.no)
      from season_members m where m.season_id = s.id and (st.role = 'lead' or st.stage = '' or m.stage = st.stage)), '[]'::jsonb),
    'teams', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id group by team_id) x), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', name, 'p', price, 's', stock, 'img', image_url, 'd', description, 'e', emoji, 'on', active) order by sort, price) from season_items where season_id = s.id and (active or coalesce((st.perms->>'store')::boolean, false))), '[]'::jsonb),
    'schedule', coalesce((select jsonb_agg(jsonb_build_object('d', day, 'f', starts, 'e', ends, 't', title, 'p', place, 'g', stage, 'r', repeat_dow, 'k', kind) order by day, starts) from season_schedule where season_id = s.id), '[]'::jsonb),
    'teamsMonth', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id and created_at >= date_trunc('month', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh' group by team_id) x), '{}'::jsonb));
end $$;
revoke all on function season_staff_portal(text, text) from public, anonymous, authenticated;

-- التحقّق من البطاقة عند الدخول: المشرف يمسح رمز QR (رقم المشارك) فيرى صورته وبياناته من الخادم — لا من جوّال الطالب
create or replace function season_staff_member(p_code text, p_pin text, p_no int) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s seasons; st season_staff; m season_members;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active limit 1;
  if st.id is null then raise exception 'رمز المشرف غير صحيح'; end if;
  select * into m from season_members where season_id = s.id and no = p_no;
  if m.id is null then return jsonb_build_object('found', false); end if;
  return jsonb_build_object('found', true, 'no', m.no, 'n', m.name, 'g', m.stage, 'grade', m.grade, 't', m.team_id, 'photo', m.photo, 'av', m.avatar,
    'here', (select at from season_attendance where member_id = m.id and day = (now() at time zone 'Asia/Riyadh')::date),
    'b', (select coalesce(sum(amount), 0) from season_coins where member_id = m.id));
end $$;
revoke all on function season_staff_member(text, text, int) from public, anonymous, authenticated;

-- حوالة بين مشاركين بأرقامهم: ١–١٠٠ عملة، ٥ حوالات في اليوم، لا لنفسه، والإدارة توقفها بـ settings.transfers=false
-- p_dry = true: يعرض اسم المستلم فقط (قبل التأكيد)
create or replace function season_transfer(p_code text, p_pin text, p_to int, p_amount int, p_note text, p_dry boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare s seasons; m season_members; r season_members; bal int; n int; note text := left(btrim(coalesce(p_note, '')), 60);
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into m from season_members where season_id = s.id and pin = btrim(p_pin) limit 1;
  if m.id is null then raise exception 'الدخول غير صالح'; end if;
  if coalesce((s.settings->>'transfers')::boolean, true) = false then raise exception 'الحوالات موقوفة في هذا الموسم'; end if;
  select * into r from season_members where season_id = s.id and no = p_to;
  if r.id is null then raise exception 'لا يوجد مشارك بهذا الرقم'; end if;
  if r.id = m.id then raise exception 'لا يمكنك التحويل لنفسك'; end if;
  if p_dry then return jsonb_build_object('name', r.name, 'team', r.team_id, 'stage', r.stage, 'av', r.avatar); end if;
  if p_amount is null or p_amount < 1 or p_amount > 100 then raise exception 'الحوالة من ١ إلى ١٠٠ عملة'; end if;
  perform pg_advisory_xact_lock(hashtext(m.id::text));
  select count(*) into n from season_coins where member_id = m.id and amount < 0 and reason like 'حوالة إلى%' and created_at > now() - interval '24 hours';
  if n >= 5 then raise exception 'وصلت حدّ اليوم: ٥ حوالات'; end if;
  select coalesce(sum(amount), 0) into bal from season_coins where member_id = m.id;
  if bal < p_amount then raise exception 'رصيدك لا يكفي (%)', bal; end if;
  insert into season_coins(org_id, season_id, member_id, amount, reason, by_member)
    values (s.org_id, s.id, m.id, -p_amount, 'حوالة إلى ' || split_part(r.name, ' ', 1) || ' #' || r.no || case when note <> '' then ' — ' || note else '' end, null),
           (s.org_id, s.id, r.id, p_amount, 'حوالة من ' || split_part(m.name, ' ', 1) || ' #' || m.no || case when note <> '' then ' — ' || note else '' end, null);
  return jsonb_build_object('ok', true, 'balance', bal - p_amount, 'name', r.name);
end $$;
revoke all on function season_transfer(text, text, int, int, text, boolean) from public, anonymous, authenticated;
