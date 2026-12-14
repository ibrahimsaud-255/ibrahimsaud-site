-- «حقيبة الموسم» المرحلة ٥ — الدوري والشهادات (من «مدينة القيم»: «الدوري بذاته أسطوريّ»، وشكوى «ظلم في تقسيم الدوري» و«الحكم»)
--   season_leagues: دوري لكلّ رياضة ومرحلة؛ teams = [{id, name, color, players:[member_id], pos:{member_id:'GK'|…}}], rules = {win, draw, mvp_coins, win_coins}
--   season_matches: مباراة (فريقان، الموعد، المكان)؛ النتيجة والأحداث يسجّلها المشرف الرياضيّ من جوّاله (perms.sports)
--     كرة القدم: أهداف بالهدّاف · الطائرة: أشواط ٢٥ (فارق نقطتين، الحاسم ١٥) — sets = [[25,20],[18,25],[15,11]]
--     عند الإنهاء: عملات لرجل المباراة ولكلّ لاعب في الفريق الفائز (rules) — الكسب يُكتب بنوع 'grant' بلا مشرف (لا يُحسب من رصيده اليوميّ)
--   season_certs: شهادات الشكر والتقدير برقم تحقّق عامّ (season/cert/?id=)
-- يُطبَّق بعد season-eval.sql:  node scripts/sql.mjs staging -f db/season-league.sql

create table if not exists season_leagues (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  name text not null, sport text not null default 'football' check (sport in ('football', 'volleyball', 'other')),
  stage text not null default '', formation text not null default '',
  teams jsonb not null default '[]'::jsonb,
  rules jsonb not null default '{"win":3,"draw":1,"mvp_coins":20,"win_coins":10}'::jsonb,
  created_at timestamptz not null default now());
create table if not exists season_matches (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  league_id uuid not null references season_leagues(id) on delete cascade,
  home text not null, away text not null, round int not null default 1,
  day date, starts text not null default '', place text not null default '',
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'done')),
  hs int not null default 0, aws int not null default 0, sets jsonb not null default '[]'::jsonb,
  events jsonb not null default '[]'::jsonb, mvp uuid references season_members(id) on delete set null,
  staff_id uuid references season_staff(id) on delete set null, updated_at timestamptz not null default now());
create index if not exists season_matches_league_idx on season_matches(league_id, day);
create table if not exists season_certs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  kind text not null default 'thanks' check (kind in ('thanks', 'merit', 'participation')),
  name text not null, reason text not null default '', signer text not null default '',
  staff_id uuid references season_staff(id) on delete set null,
  by_member uuid references members(id) on delete set null default my_member_id(),
  created_at timestamptz not null default now());
do $$ declare t text; begin
  foreach t in array array['season_leagues', 'season_matches', 'season_certs'] loop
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

-- الدوري للطالب والمشرف: الدوريات، فريقه ومركزه، المباريات، الترتيب، الهدّافون (أسماء ثنائيّة وشخصيّات فقط)
create or replace function season_league_data(s seasons, p_member uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'sport', l.sport, 'stage', l.stage, 'formation', l.formation, 'rules', l.rules,
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', t->>'id', 'name', t->>'name', 'color', t->>'color', 'pos', t->'pos',
        'players', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'n', split_part(m.name, ' ', 1) || ' ' || split_part(m.name, ' ', 2), 'av', m.avatar, 'no', m.no)), '[]'::jsonb)
          from season_members m where m.id::text in (select jsonb_array_elements_text(t->'players'))))), '[]'::jsonb) from jsonb_array_elements(l.teams) t),
    'mine', (select t->>'id' from jsonb_array_elements(l.teams) t where t->'players' ? p_member::text limit 1),
    'matches', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'h', x.home, 'a', x.away, 'r', x.round, 'd', x.day, 'f', x.starts, 'p', x.place, 's', x.status,
        'hs', x.hs, 'as', x.aws, 'sets', x.sets, 'ev', x.events, 'mvp', x.mvp) order by x.day nulls last, x.starts, x.round), '[]'::jsonb) from season_matches x where x.league_id = l.id)) order by l.created_at), '[]'::jsonb)
  from season_leagues l where l.season_id = s.id $$;
create or replace function season_league_me(p_code text, p_pin text, p_as text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s seasons; m season_members; st season_staff;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  if p_as = 'staff' then select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active limit 1; if st.id is null then raise exception 'الدخول غير صالح'; end if;
  else select * into m from season_members where season_id = s.id and pin = btrim(p_pin) limit 1; if m.id is null then raise exception 'الدخول غير صالح'; end if; end if;
  return jsonb_build_object('leagues', season_league_data(s, m.id), 'sports', p_as = 'staff' and (st.role = 'lead' or coalesce((st.perms->>'sports')::boolean, false)
    or exists (select 1 from season_committees c where c.id = st.committee_id and (c.name like '%ترفيه%' or c.name like '%رياض%'))));
end $$;

-- المشرف الرياضيّ: بدء، هدف (بالهدّاف)، نقطة طائرة، تراجع، إنهاء برجل المباراة
create or replace function season_league_act(p_code text, p_pin text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s seasons; st season_staff; x season_matches; l season_leagues; k text := p->>'kind'; side text := p->>'side'; ev jsonb; vs jsonb; cur jsonb; a int; b int; tgt int; win text; pl text; n int; amt int;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active and (expires_at is null or expires_at > now()) limit 1;
  if s.id is null or st.id is null then raise exception 'الدخول غير صالح'; end if;
  if not (st.role = 'lead' or coalesce((st.perms->>'sports')::boolean, false)
    or exists (select 1 from season_committees c where c.id = st.committee_id and (c.name like '%ترفيه%' or c.name like '%رياض%'))) then raise exception 'النتائج للجنة الرياضيّة'; end if;
  select * into x from season_matches where id = (p->>'match')::uuid and season_id = s.id for update;
  if x.id is null then raise exception 'مباراة غير معروفة'; end if;
  select * into l from season_leagues where id = x.league_id;
  if x.status = 'done' and k <> 'reopen' then raise exception 'انتهت المباراة'; end if;
  if k = 'start' then update season_matches set status = 'live', staff_id = st.id, updated_at = now() where id = x.id;
  elsif k = 'goal' then   -- كرة القدم وغيرها: هدف لطرف، والهدّاف اختياريّ
    if side not in ('h', 'a') then raise exception 'اختر الفريق'; end if;
    ev := jsonb_build_object('t', 'goal', 's', side, 'm', nullif(p->>'member', ''), 'at', now());
    update season_matches set status = 'live', hs = hs + (side = 'h')::int, aws = aws + (side = 'a')::int, events = events || jsonb_build_array(ev), staff_id = st.id, updated_at = now() where id = x.id;
  elsif k = 'point' then   -- الطائرة: نقطة في الشوط الحاليّ؛ الشوط ٢٥ (الحاسم ١٥) بفارق نقطتين
    if side not in ('h', 'a') then raise exception 'اختر الفريق'; end if;
    if x.hs >= 2 or x.aws >= 2 then raise exception 'حُسمت المباراة — اضغط «إنهاء»'; end if;
    vs := x.sets; if jsonb_array_length(vs) = 0 then vs := '[[0,0]]'::jsonb; end if;
    cur := vs->-1; a := (cur->>0)::int + (side = 'h')::int; b := (cur->>1)::int + (side = 'a')::int;
    vs := jsonb_set(vs, array[(jsonb_array_length(vs) - 1)::text], jsonb_build_array(a, b));
    tgt := case when jsonb_array_length(vs) >= 3 then 15 else 25 end;
    if (a >= tgt or b >= tgt) and abs(a - b) >= 2 then
      select count(*) filter (where (v->>0)::int > (v->>1)::int), count(*) filter (where (v->>1)::int > (v->>0)::int) into a, b from jsonb_array_elements(vs) v;
      if a < 2 and b < 2 then vs := vs || '[[0,0]]'::jsonb; end if;
      update season_matches set hs = a, aws = b where id = x.id;
    end if;
    update season_matches set status = 'live', sets = vs, staff_id = st.id, updated_at = now() where id = x.id;
  elsif k = 'undo' then   -- تراجع عن آخر هدف
    ev := x.events->-1; if ev is null then raise exception 'لا شيء للتراجع'; end if;
    update season_matches set events = events - (jsonb_array_length(events) - 1), hs = greatest(hs - ((ev->>'s') = 'h')::int, 0), aws = greatest(aws - ((ev->>'s') = 'a')::int, 0), updated_at = now() where id = x.id;
  elsif k = 'finish' then
    select * into x from season_matches where id = x.id;
    win := case when x.hs > x.aws then x.home when x.aws > x.hs then x.away else null end;
    update season_matches set status = 'done', mvp = nullif(p->>'mvp', '')::uuid, sets = case when l.sport = 'volleyball' then (select coalesce(jsonb_agg(v), '[]'::jsonb) from jsonb_array_elements(x.sets) v where (v->>0)::int + (v->>1)::int > 0) else x.sets end, staff_id = st.id, updated_at = now() where id = x.id;
    amt := least(greatest(coalesce((l.rules->>'mvp_coins')::int, 0), 0), 200);
    if amt > 0 and nullif(p->>'mvp', '') is not null and exists (select 1 from season_members where id = (p->>'mvp')::uuid and season_id = s.id) then
      insert into season_coins(org_id, season_id, member_id, amount, reason, kind) values (s.org_id, s.id, (p->>'mvp')::uuid, amt, 'رجل المباراة — ' || l.name, 'grant'); end if;
    amt := least(greatest(coalesce((l.rules->>'win_coins')::int, 0), 0), 100);
    if win is not null and amt > 0 then
      insert into season_coins(org_id, season_id, member_id, amount, reason, kind)
        select s.org_id, s.id, m.id, amt, 'فوز في ' || l.name, 'grant' from season_members m
        where m.season_id = s.id and m.id::text in (select jsonb_array_elements_text(t->'players') from jsonb_array_elements(l.teams) t where t->>'id' = win);
    end if;
  elsif k = 'reopen' then update season_matches set status = 'live', updated_at = now() where id = x.id;
  else raise exception 'إجراء غير معروف'; end if;
  return jsonb_build_object('ok', true, 'leagues', season_league_data(s, null));
end $$;

-- الشهادات: المشرف (القائد، أو perms.certs، أو لجنة البرامج) يصدرها من جوّاله؛ والتحقّق العامّ برقمها
create or replace function season_cert_issue(p_code text, p_pin text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s seasons; st season_staff; c season_certs; nm text := left(btrim(coalesce(p->>'name', '')), 80);
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active and (expires_at is null or expires_at > now()) limit 1;
  if s.id is null or st.id is null then raise exception 'الدخول غير صالح'; end if;
  if not (st.role = 'lead' or coalesce((st.perms->>'certs')::boolean, false)
    or exists (select 1 from season_committees x where x.id = st.committee_id and (x.name like '%برامج%' or x.name like '%نوعي%' or x.name like '%علاقات%'))) then raise exception 'الشهادات للجنة البرامج'; end if;
  if length(nm) < 3 then raise exception 'اكتب اسم المكرَّم'; end if;
  if (select count(*) from season_certs where staff_id = st.id and created_at > now() - interval '1 day') >= 60 then raise exception 'وصلت حدّ اليوم'; end if;
  insert into season_certs(org_id, season_id, kind, name, reason, signer, staff_id, by_member)
    values (s.org_id, s.id, case when p->>'kind' in ('thanks', 'merit', 'participation') then p->>'kind' else 'thanks' end, nm, left(btrim(coalesce(p->>'reason', '')), 160),
      left(btrim(coalesce(s.settings->'cert'->>'signer', '')), 80), st.id, null) returning * into c;
  return season_cert_verify(c.id::text);
end $$;
create or replace function season_cert_verify(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', c.id, 'kind', c.kind, 'name', c.name, 'reason', c.reason, 'signer', c.signer, 'at', c.created_at,
    'season', s.name, 'org', o.name, 'logo', coalesce(o.profile->>'logo', ''), 'color', coalesce(s.settings->'cert'->>'color', ''), 'title', coalesce(s.settings->'cert'->>'title', ''))
  from season_certs c join seasons s on s.id = c.season_id join orgs o on o.id = c.org_id
  where p_id ~ '^[0-9a-f-]{36}$' and c.id = p_id::uuid $$;

-- دليل وليّ الأمر (عامّ بنفس رمز رابط التسجيل): المواعيد والفترات، الضوابط، التواصل، والأخبار (قناة أولياء الأمور)
create or replace function season_guide(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('season', s.name, 'org', o.name, 'start', s.start_date, 'end', s.end_date, 'logo', coalesce(o.profile->>'logo', ''),
    'periods', coalesce(s.settings->'periods', '[]'::jsonb), 'zones', coalesce(s.settings->'zones', '[]'::jsonb), 'guide', coalesce(s.settings->'guide', '{}'::jsonb),
    'reg', coalesce((s.settings->'reg'->>'open')::boolean, false),
    'news', coalesce((select jsonb_agg(jsonb_build_object('t', title, 'b', body, 'img', image_url, 'at', publish_at) order by publish_at desc) from (
      select * from season_posts where season_id = s.id and kind in ('news', 'program') and publish_at <= now() order by publish_at desc limit 8) p), '[]'::jsonb))
  from seasons s join orgs o on o.id = s.org_id
  where length(p_token) >= 16 and s.settings->'reg'->>'token' = p_token limit 1 $$;
