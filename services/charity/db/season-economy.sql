-- «حقيبة الموسم» المرحلة ١ — الاقتصاد الصحيح (من دروس «مدينة القيم»):
--   • البطاقة تكفي وحدها: كلّ عمليّة بمسح بطاقة الطالب من جوال المشرف (لا يُشترط جوال الطالب)
--   • العملة باسم الموسم: settings.currency = {name:'الدنانير', one:'دينار', icon:'🪙'}  (الواجهات تقرؤه)
--   • الرصيد اليوميّ للمشرف: settings.daily = {staff:300, member:50}  أو perms.daily لكلّ مشرف (٠ = بلا حدّ)
--       «اليوم» = يوم البرنامج: يبدأ ٤ فجراً بتوقيت الرياض (البرامج المسائيّة تمتدّ بعد منتصف الليل)
--   • المخالفات بخصم محدّد: settings.violations = [{n:'إزعاج', a:10}, …]  — صلاحيّة perms.fine (الضبط/الإرشاد)
--   • الجمارك: رسم ثابت settings.customs.amount — صلاحيّة perms.customs
--   • رمز الضيف (مقدّم الورشة): ينشئه من له perms.guests أو القائد — رصيد يوميّ وينتهي آخر يوم البرنامج
--   • الطلب المسبق من المتجر: settings.preorder = true — الطالب يطلب من جوّالي فيُخصم ويُحجز، والكاونتر يسلّم بالمسح
--   • نوع كلّ حركة (season_coins.kind) للتقارير: grant · fine · fee · buy · order · refund · transfer · attend · salary
-- يُطبَّق بعد season-5.sql وseason-wallet.sql:  node scripts/sql.mjs staging -f db/season-economy.sql

-- ═════════ الأعمدة والجداول ═════════
alter table season_coins add column if not exists kind text not null default '';
create index if not exists season_coins_staff_day_idx on season_coins(staff_id, created_at) where staff_id is not null;
alter table season_staff add column if not exists expires_at timestamptz;
alter table season_staff drop constraint if exists season_staff_role_check;
alter table season_staff add constraint season_staff_role_check check (role in ('lead', 'staff', 'guest'));
alter table season_staff add column if not exists made_by uuid references season_staff(id) on delete set null;

create table if not exists season_orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  member_id uuid not null references season_members(id) on delete cascade,
  item_id uuid references season_items(id) on delete set null,
  name text not null default '', price int not null default 0,
  status text not null default 'pending' check (status in ('pending', 'done', 'cancel')),
  staff_id uuid references season_staff(id) on delete set null,
  created_at timestamptz not null default now(), done_at timestamptz);
create index if not exists season_orders_season_idx on season_orders(season_id, status);
do $$ declare t text := 'season_orders'; begin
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
grant select, insert, update, delete on season_orders to authenticated;

-- يوم البرنامج: من ٤ فجراً إلى ٤ فجراً بتوقيت الرياض
create or replace function season_pday(ts timestamptz default now()) returns date
language sql stable as $$ select ((ts at time zone 'Asia/Riyadh') - interval '4 hours')::date $$;
-- نهاية يوم البرنامج الحاليّ (لانتهاء رمز الضيف)
create or replace function season_pday_end(ts timestamptz default now()) returns timestamptz
language sql stable as $$ select ((season_pday(ts) + 1)::timestamp + interval '4 hours') at time zone 'Asia/Riyadh' $$;

-- المخالفات الافتراضيّة إن لم تحدّد الإدارة قائمتها
create or replace function season_violations(s seasons) returns jsonb language sql stable as $$
  select case when jsonb_typeof(s.settings->'violations') = 'array' and jsonb_array_length(s.settings->'violations') > 0 then s.settings->'violations'
    else '[{"n":"إزعاج","a":10},{"n":"تسيّب من البرنامج","a":15},{"n":"تأخّر","a":5},{"n":"لباس غير مناسب","a":5},{"n":"عدم احترام","a":20}]'::jsonb end $$;

-- الرصيد اليوميّ للمشرف (٠ = بلا حدّ) وما منحه اليوم
create or replace function season_staff_daily(s seasons, st season_staff) returns int language sql stable as $$
  select greatest(coalesce(nullif(st.perms->>'daily', '')::int, nullif(s.settings->'daily'->>'staff', '')::int, 0), 0) $$;
create or replace function season_staff_given_today(st season_staff) returns int language sql stable as $$
  select coalesce(sum(amount), 0)::int from season_coins
  where staff_id = st.id and amount > 0 and kind in ('', 'grant') and created_at >= season_pday_end() - interval '1 day' $$;

-- ═════════ إجراءات المشرف (الخادم يتحقّق من كلّ حدّ) ═════════
create or replace function season_staff_act(p_code text, p_pin text, p_act jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s seasons; st season_staff; m season_members; it season_items; o season_orders; v jsonb;
  amt int; bal int; lim int; dl int; given int; cap int; k text := p_act->>'kind'; g season_staff; nm text;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active and (expires_at is null or expires_at > now()) limit 1;
  if s.id is null or st.id is null then raise exception 'الدخول غير صالح'; end if;
  if s.phase = 'done' then raise exception 'الموسم منتهٍ'; end if;
  if k in ('coin', 'sell', 'fine', 'fee', 'deliver') then
    select * into m from season_members where season_id = s.id and no = (p_act->>'member_no')::int;
    if m.id is null then raise exception 'لا يوجد مشارك بهذا الرقم'; end if;
    if st.role = 'staff' and st.stage <> '' and m.stage <> st.stage and k in ('coin', 'fine') then raise exception 'هذا المشارك ليس في مرحلتك'; end if;
    perform pg_advisory_xact_lock(hashtext(m.id::text));
    select coalesce(sum(amount), 0) into bal from season_coins where member_id = m.id;
  end if;

  if k = 'coin' then
    amt := (p_act->>'amount')::int; lim := coalesce((st.perms->>'coins')::int, 50);
    if amt is null or amt = 0 or abs(amt) > lim then raise exception 'الحدّ المسموح لك % في المرّة', lim; end if;
    if amt < 0 then
      if bal + amt < 0 then raise exception 'الرصيد لا يكفي للخصم'; end if;
    else
      dl := season_staff_daily(s, st);
      if dl > 0 then
        perform pg_advisory_xact_lock(hashtext(st.id::text));
        given := season_staff_given_today(st);
        if given + amt > dl then raise exception 'باقي من رصيدك اليوم % فقط', greatest(dl - given, 0); end if;
      end if;
      cap := greatest(coalesce(nullif(s.settings->'daily'->>'member', '')::int, 0), 0);
      if cap > 0 and (select coalesce(sum(amount), 0) from season_coins where staff_id = st.id and member_id = m.id and amount > 0 and kind in ('', 'grant')
          and created_at >= season_pday_end() - interval '1 day') + amt > cap then
        raise exception 'وصلت حدّك اليوم لهذا الطالب (%)', cap;
      end if;
    end if;
    insert into season_coins(org_id, season_id, member_id, amount, reason, staff_id, by_member, kind)
      values (s.org_id, s.id, m.id, amt, left(coalesce(p_act->>'reason', ''), 60), st.id, null, case when amt > 0 then 'grant' else 'fine' end);
    return jsonb_build_object('ok', true, 'name', m.name, 'balance', bal + amt,
      'left', case when amt > 0 and dl > 0 then dl - given - amt end);

  elsif k = 'fine' then
    if not (st.role = 'lead' or coalesce((st.perms->>'fine')::boolean, false)) then raise exception 'المخالفات للجنة الضبط والإرشاد'; end if;
    select x into v from jsonb_array_elements(season_violations(s)) x where x->>'n' = p_act->>'violation' limit 1;
    if v is null then raise exception 'مخالفة غير معروفة'; end if;
    amt := least(greatest(coalesce((v->>'a')::int, 0), 0), 500);
    amt := least(amt, greatest(bal, 0));     -- لا يصير الرصيد سالباً
    insert into season_coins(org_id, season_id, member_id, amount, reason, staff_id, by_member, kind)
      values (s.org_id, s.id, m.id, -amt, 'مخالفة: ' || (v->>'n'), st.id, null, 'fine');
    return jsonb_build_object('ok', true, 'name', m.name, 'balance', bal - amt, 'amount', amt,
      'count', (select count(*) from season_coins where member_id = m.id and kind = 'fine'));

  elsif k = 'fee' then
    if not (st.role = 'lead' or coalesce((st.perms->>'customs')::boolean, false)) then raise exception 'ليست لك صلاحيّة الجمارك'; end if;
    amt := greatest(coalesce(nullif(s.settings->'customs'->>'amount', '')::int, 5), 1);
    if bal < amt then raise exception 'الرصيد لا يكفي للرسم (%)', bal; end if;
    insert into season_coins(org_id, season_id, member_id, amount, reason, staff_id, by_member, kind)
      values (s.org_id, s.id, m.id, -amt, left(coalesce(nullif(s.settings->'customs'->>'name', ''), 'الجمارك'), 40), st.id, null, 'fee');
    return jsonb_build_object('ok', true, 'name', m.name, 'balance', bal - amt, 'amount', amt);

  elsif k = 'sell' then
    if not coalesce((st.perms->>'sell')::boolean, false) then raise exception 'ليست لك صلاحيّة البيع'; end if;
    select * into it from season_items where id = (p_act->>'item')::uuid and season_id = s.id and active for update;
    if it.id is null then raise exception 'الصنف غير متاح'; end if;
    if it.stock is not null and it.stock < 1 then raise exception 'نفدت الكمّيّة'; end if;
    if bal < it.price then raise exception 'الرصيد لا يكفي (%)', bal; end if;
    insert into season_coins(org_id, season_id, member_id, amount, reason, item_id, staff_id, by_member, kind)
      values (s.org_id, s.id, m.id, -it.price, 'شراء: ' || it.name, it.id, st.id, null, 'buy');
    if it.stock is not null then update season_items set stock = stock - 1 where id = it.id; end if;
    return jsonb_build_object('ok', true, 'name', m.name, 'balance', bal - it.price, 'item', it.name);

  elsif k = 'deliver' then   -- تسليم طلب مسبق (o) أو إلغاؤه مع إرجاع المبلغ (cancel)
    if not coalesce((st.perms->>'sell')::boolean, false) then raise exception 'ليست لك صلاحيّة الكاونتر'; end if;
    select * into o from season_orders where id = (p_act->>'order')::uuid and member_id = m.id and status = 'pending' for update;
    if o.id is null then raise exception 'لا يوجد طلب معلّق بهذا الرقم'; end if;
    if coalesce((p_act->>'cancel')::boolean, false) then
      update season_orders set status = 'cancel', staff_id = st.id, done_at = now() where id = o.id;
      insert into season_coins(org_id, season_id, member_id, amount, reason, item_id, staff_id, by_member, kind)
        values (s.org_id, s.id, m.id, o.price, 'إلغاء طلب: ' || o.name, o.item_id, st.id, null, 'refund');
      if o.item_id is not null then update season_items set stock = stock + 1 where id = o.item_id and stock is not null; end if;
      return jsonb_build_object('ok', true, 'name', m.name, 'balance', bal + o.price, 'cancelled', o.name);
    end if;
    update season_orders set status = 'done', staff_id = st.id, done_at = now() where id = o.id;
    return jsonb_build_object('ok', true, 'name', m.name, 'balance', bal, 'item', o.name);

  elsif k = 'point' then
    if not coalesce((st.perms->>'points')::boolean, false) then raise exception 'ليست لك صلاحيّة نقاط الفرق'; end if;
    amt := (p_act->>'points')::int;
    if amt is null or amt = 0 or abs(amt) > 100 then raise exception 'النقاط بين ١ و١٠٠'; end if;
    if not exists (select 1 from jsonb_array_elements(s.teams) t where t->>'id' = p_act->>'team') then raise exception 'فريق غير معروف'; end if;
    insert into season_points(org_id, season_id, team_id, points, reason, staff_id, by_member) values (s.org_id, s.id, p_act->>'team', amt, left(coalesce(p_act->>'reason', ''), 60), st.id, null);
    return jsonb_build_object('ok', true);

  elsif k = 'guest' then   -- رمز ضيف لمقدّم ورشة: رصيد يوميّ، ينتهي آخر يوم البرنامج
    if not (st.role = 'lead' or coalesce((st.perms->>'guests')::boolean, false)) then raise exception 'إنشاء رمز الضيف لقائد أو للجنة البرامج'; end if;
    nm := left(btrim(coalesce(p_act->>'name', '')), 40);
    if length(nm) < 2 then raise exception 'اكتب اسم الضيف'; end if;
    amt := least(greatest(coalesce((p_act->>'budget')::int, coalesce(nullif(s.settings->'daily'->>'guest', '')::int, 100)), 10), 500);
    if (select count(*) from season_staff where made_by = st.id and created_at > now() - interval '1 day') >= 10 then raise exception 'وصلت حدّ اليوم: ١٠ رموز ضيوف'; end if;
    insert into season_staff(org_id, season_id, name, role, stage, pin, perms, active, expires_at, made_by)
      values (s.org_id, s.id, nm, 'guest', st.stage, '', jsonb_build_object('coins', least(amt, 20), 'daily', amt, 'post', false, 'points', false, 'sell', false), true, season_pday_end(), st.id)
      returning * into g;
    return jsonb_build_object('ok', true, 'name', g.name, 'pin', g.pin, 'budget', amt, 'expires', g.expires_at);
  end if;
  raise exception 'إجراء غير معروف';
end $$;

-- ═════════ الطلب المسبق من المتجر (الطالب) ═════════
create or replace function season_order(p_code text, p_pin text, p_item uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s seasons; m season_members; it season_items; bal int; o season_orders;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into m from season_members where season_id = s.id and pin = btrim(p_pin) limit 1;
  if m.id is null then raise exception 'الدخول غير صالح'; end if;
  if s.phase = 'done' then raise exception 'الموسم منتهٍ'; end if;
  if coalesce((s.settings->>'preorder')::boolean, false) = false then raise exception 'الطلب المسبق غير مفعّل — اشترِ من الكاونتر'; end if;
  perform pg_advisory_xact_lock(hashtext(m.id::text));
  if (select count(*) from season_orders where member_id = m.id and status = 'pending') >= 3 then raise exception 'عندك ٣ طلبات لم تستلمها بعد'; end if;
  select * into it from season_items where id = p_item and season_id = s.id and active for update;
  if it.id is null then raise exception 'الصنف غير متاح'; end if;
  if it.stock is not null and it.stock < 1 then raise exception 'نفدت الكمّيّة'; end if;
  select coalesce(sum(amount), 0) into bal from season_coins where member_id = m.id;
  if bal < it.price then raise exception 'رصيدك لا يكفي (%)', bal; end if;
  insert into season_orders(org_id, season_id, member_id, item_id, name, price) values (s.org_id, s.id, m.id, it.id, it.name, it.price) returning * into o;
  insert into season_coins(org_id, season_id, member_id, amount, reason, item_id, by_member, kind)
    values (s.org_id, s.id, m.id, -it.price, 'طلب: ' || it.name, it.id, null, 'order');
  if it.stock is not null then update season_items set stock = stock - 1 where id = it.id; end if;
  return jsonb_build_object('ok', true, 'order', o.id, 'item', it.name, 'balance', bal - it.price);
end $$;

-- ═════════ بوّابة المشرف: + رصيده اليوميّ، وكسب كلّ طالب اليوم («لم يكسب بعد»)، والطلبات المعلّقة، والمخالفات ═════════
create or replace function season_staff_portal(p_code text, p_pin text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s seasons; st season_staff; t0 timestamptz := season_pday_end() - interval '1 day';
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  if s.id is null then return null; end if;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active and (expires_at is null or expires_at > now()) limit 1;
  if st.id is null then return jsonb_build_object('error', 'pin'); end if;
  return jsonb_build_object(
    'season', jsonb_build_object('name', s.name, 'phase', s.phase, 'teams', s.teams, 'settings', s.settings, 'code', s.code, 'org', (select name from orgs where id = s.org_id),
      'violations', season_violations(s)),
    'me', jsonb_build_object('name', st.name, 'role', st.role, 'stage', st.stage, 'team', st.team_id, 'perms', st.perms, 'photo', st.photo, 'avatar', st.avatar,
      'expires', st.expires_at,
      'given', (select coalesce(sum(amount), 0) from season_coins where staff_id = st.id and amount > 0 and kind in ('', 'grant')),
      'givenToday', season_staff_given_today(st), 'daily', season_staff_daily(s, st)),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'no', m.no, 'n', m.name, 'g', m.stage, 't', m.team_id, 'ph', m.photo <> '', 'av', m.avatar,
        'b', (select coalesce(sum(amount), 0) from season_coins c where c.member_id = m.id),
        'td', (select coalesce(sum(amount), 0) from season_coins c where c.member_id = m.id and amount > 0 and kind in ('', 'grant', 'attend') and created_at >= t0),
        'f', (select count(*) from season_coins c where c.member_id = m.id and kind = 'fine' and amount < 0)) order by m.no)
      from season_members m where m.season_id = s.id and (st.role <> 'staff' or st.stage = '' or m.stage = st.stage)), '[]'::jsonb),
    'teams', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id group by team_id) x), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', name, 'p', price, 's', stock, 'img', image_url, 'd', description, 'e', emoji, 'on', active) order by sort, price) from season_items where season_id = s.id and (active or coalesce((st.perms->>'store')::boolean, false))), '[]'::jsonb),
    'orders', case when coalesce((st.perms->>'sell')::boolean, false) then coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'no', m.no, 'n', m.name, 'item', o.name, 'p', o.price, 't', o.created_at) order by o.created_at)
      from season_orders o join season_members m on m.id = o.member_id where o.season_id = s.id and o.status = 'pending'), '[]'::jsonb) else '[]'::jsonb end,
    'schedule', coalesce((select jsonb_agg(jsonb_build_object('d', day, 'f', starts, 'e', ends, 't', title, 'p', place, 'g', stage, 'r', repeat_dow, 'k', kind) order by day, starts) from season_schedule where season_id = s.id), '[]'::jsonb),
    'teamsMonth', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id and created_at >= date_trunc('month', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh' group by team_id) x), '{}'::jsonb));
end $$;

-- ═════════ بوّابة الطالب: + طلباته المعلّقة، وكسبه اليوم ═════════
create or replace function season_portal(p_code text, p_pin text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s seasons; m season_members;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  if s.id is null then return null; end if;
  select * into m from season_members where season_id = s.id and pin = btrim(p_pin) limit 1;
  if m.id is null then return jsonb_build_object('error', 'pin'); end if;
  return jsonb_build_object(
    'season', jsonb_build_object('name', s.name, 'phase', s.phase, 'start', s.start_date, 'end', s.end_date, 'teams', s.teams, 'code', s.code,
      'org', (select name from orgs where id = s.org_id)),   -- الإعدادات تضيفها الدالّة (season_portal_settings)
    'me', jsonb_build_object('name', m.name, 'no', m.no, 'team', m.team_id, 'stage', m.stage, 'grade', m.grade, 'school', m.school, 'photo', m.photo, 'avatar', m.avatar,
      'balance', (select coalesce(sum(amount), 0) from season_coins where member_id = m.id),
      'today', (select coalesce(sum(amount), 0) from season_coins where member_id = m.id and amount > 0 and created_at >= season_pday_end() - interval '1 day'),
      'att', (select count(*) from season_attendance where member_id = m.id),
      'attd', coalesce((select jsonb_agg(day order by day desc) from (select day from season_attendance where member_id = m.id order by day desc limit 120) x), '[]'::jsonb),
      'sentToday', (select count(*) from season_coins where member_id = m.id and amount < 0 and reason like 'حوالة إلى%' and created_at > now() - interval '24 hours'),
      'orders', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'item', name, 'p', price, 't', created_at) order by created_at) from season_orders where member_id = m.id and status = 'pending'), '[]'::jsonb),
      'tx', coalesce((select jsonb_agg(jsonb_build_object('a', amount, 'r', reason, 't', created_at, 'k', kind) order by created_at desc) from (select * from season_coins where member_id = m.id order by created_at desc limit 40) x), '[]'::jsonb)),
    'teams', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id group by team_id) x), '{}'::jsonb),
    'rich', coalesce((select jsonb_agg(jsonb_build_object('n', split_part(name, ' ', 1), 'team', team_id, 'g', stage, 'av', avatar, 'b', bal) order by bal desc) from (
        select sm.name, sm.team_id, sm.stage, sm.avatar, sum(c.amount) bal from season_coins c join season_members sm on sm.id = c.member_id where c.season_id = s.id group by sm.id, sm.avatar having sum(c.amount) > 0 order by bal desc limit 10) x), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', name, 'p', price, 's', stock, 'img', image_url, 'd', description, 'e', emoji) order by sort, price) from season_items where season_id = s.id and active), '[]'::jsonb),
    'schedule', coalesce((select jsonb_agg(jsonb_build_object('d', day, 'f', starts, 'e', ends, 't', title, 'p', place, 'g', stage, 'r', repeat_dow, 'k', kind) order by day, starts) from season_schedule where season_id = s.id and (stage = '' or stage = m.stage)), '[]'::jsonb),
    'teamsMonth', coalesce((select jsonb_object_agg(team_id, pts) from (select team_id, sum(points) pts from season_points where season_id = s.id and created_at >= date_trunc('month', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh' group by team_id) x), '{}'::jsonb),
    'richMonth', coalesce((select jsonb_agg(jsonb_build_object('n', split_part(name, ' ', 1), 'team', team_id, 'g', stage, 'av', avatar, 'b', earned) order by earned desc) from (
        select sm.name, sm.team_id, sm.stage, sm.avatar, sum(c.amount) earned from season_coins c join season_members sm on sm.id = c.member_id
        where c.season_id = s.id and c.amount > 0 and c.reason not like 'حوالة%' and c.created_at >= date_trunc('month', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh'
        group by sm.id, sm.avatar order by earned desc limit 10) x), '[]'::jsonb));
end $$;

-- رموز الضيوف المنتهية تُعطَّل (تستدعيها /cron كلّ دقيقة) — فتسقط من كلّ الدوالّ التي تشترط active
create or replace function season_expire_guests() returns int language sql security definer set search_path = public as $$
  with x as (update season_staff set active = false where active and expires_at is not null and expires_at <= now() returning 1) select count(*)::int from x $$;

