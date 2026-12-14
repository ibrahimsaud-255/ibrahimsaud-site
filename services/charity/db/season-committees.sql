-- «حقيبة الموسم» المرحلة ٣ — اللجان وماليّتها والتسجيل بالرسوم (من «مدينة القيم»: ٥ إدارات و١٢–١٧ لجنة،
--   ميزانيّة لكلّ لجنة وسُلَف لقائدها وفواتير ورقيّة تُمسح بعد شهرين ثمّ «إقفال»، ورسوم ٣٠٠ تُحوَّل وإيصالها في واتساب)
--   season_committees: اللجنة (الإدارة، القائد، الميزانيّة، الخطّة التشغيليّة plan = {tasks, kpis, needs})
--   season_staff.committee_id: عضويّة المشرف في لجنته
--   season_money: إيراد (منحة/رسوم/أخرى) · سلفة لقائد لجنة · مصروف بفاتورة (صورة) — المبالغ بالريال
--   season_excuses: اعتذار المشرف المسبق عن يوم
--   season_regs: طلبات التسجيل من رابط عامّ (settings.reg = {open, fee, bank, iban, note, token}) ← اعتماد يصنع المشارك
-- يُطبَّق بعد season-city.sql:  node scripts/sql.mjs staging -f db/season-committees.sql

create table if not exists season_committees (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 60),
  dept text not null default '', color text not null default '#0A84FF',
  lead_staff uuid references season_staff(id) on delete set null,
  budget numeric(12,2) not null default 0 check (budget >= 0),
  plan jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'approved', 'closed')),
  sort int not null default 0,
  created_at timestamptz not null default now());
create index if not exists season_committees_season_idx on season_committees(season_id);

alter table season_staff add column if not exists committee_id uuid references season_committees(id) on delete set null;

create table if not exists season_money (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  committee_id uuid references season_committees(id) on delete set null,
  kind text not null check (kind in ('income', 'advance', 'expense', 'return')),
  source text not null default '' check (source in ('', 'grant', 'fees', 'other')),
  amount numeric(12,2) not null check (amount > 0),
  party text not null default '', note text not null default '', receipt text not null default '',
  staff_id uuid references season_staff(id) on delete set null,
  reg_id uuid,
  by_member uuid references members(id) on delete set null default my_member_id(),
  day date not null default (now() at time zone 'Asia/Riyadh')::date,
  created_at timestamptz not null default now());
create index if not exists season_money_season_idx on season_money(season_id, kind);

create table if not exists season_excuses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  staff_id uuid not null references season_staff(id) on delete cascade,
  day date not null, reason text not null default '',
  created_at timestamptz not null default now(),
  unique (staff_id, day));

create table if not exists season_regs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  name text not null, stage text not null default '', grade text not null default '', school text not null default '',
  age int, guardian_name text not null default '', guardian_phone text not null default '', sibling text not null default '',
  notes text not null default '', receipt text not null default '',
  status text not null default 'new' check (status in ('new', 'paid', 'approved', 'rejected')),
  member_id uuid references season_members(id) on delete set null,
  created_at timestamptz not null default now());
create index if not exists season_regs_season_idx on season_regs(season_id, status);

do $$ declare t text; begin
  foreach t in array array['season_committees', 'season_money', 'season_excuses', 'season_regs'] loop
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

-- ═════════ لجنة المشرف في جوّاله: الميزانيّة، السُّلَف، ما صُرف، الخطّة ═════════
create or replace function season_committee_of(st season_staff) returns jsonb language sql stable as $$
  select case when c.id is null then null else jsonb_build_object('id', c.id, 'name', c.name, 'dept', c.dept, 'color', c.color, 'status', c.status,
    'lead', c.lead_staff = st.id, 'budget', c.budget,
    'advanced', (select coalesce(sum(amount), 0) from season_money where committee_id = c.id and kind = 'advance'),
    'returned', (select coalesce(sum(amount), 0) from season_money where committee_id = c.id and kind = 'return'),
    'spent', (select coalesce(sum(amount), 0) from season_money where committee_id = c.id and kind = 'expense'),
    'tasks', coalesce(c.plan->'tasks', '[]'::jsonb),
    'mine', coalesce((select jsonb_agg(jsonb_build_object('a', amount, 'p', party, 'n', note, 'd', day, 'r', receipt <> '') order by created_at desc)
      from (select * from season_money where committee_id = c.id and kind = 'expense' and staff_id = st.id order by created_at desc limit 20) x), '[]'::jsonb),
    'members', (select count(*) from season_staff where committee_id = c.id and active)) end
  from (select st.committee_id cid) q left join season_committees c on c.id = coalesce(q.cid, (select id from season_committees where lead_staff = st.id limit 1)) $$;

create or replace function season_committee_act(p_code text, p_pin text, p_act jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s seasons; st season_staff; c season_committees; k text := p_act->>'kind'; amt numeric; i int; t jsonb; d date; rc text;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active and (expires_at is null or expires_at > now()) limit 1;
  if s.id is null or st.id is null then raise exception 'الدخول غير صالح'; end if;

  if k = 'excuse' then   -- اعتذار مسبق عن يوم (حتى ٧ أيّام قادمة)
    d := (p_act->>'day')::date;
    if d is null or d < (now() at time zone 'Asia/Riyadh')::date or d > (now() at time zone 'Asia/Riyadh')::date + 30 then raise exception 'اختر يوماً من اليوم إلى ٣٠ يوماً قادمة'; end if;
    insert into season_excuses(org_id, season_id, staff_id, day, reason) values (s.org_id, s.id, st.id, d, left(btrim(coalesce(p_act->>'reason', '')), 120))
      on conflict (staff_id, day) do update set reason = excluded.reason;
    return jsonb_build_object('ok', true, 'day', d);
  end if;

  select * into c from season_committees where id = coalesce(st.committee_id, (select id from season_committees where lead_staff = st.id limit 1));
  if c.id is null then raise exception 'لست في لجنة'; end if;
  if c.status = 'closed' then raise exception 'أُقفلت ماليّة اللجنة'; end if;

  if k = 'expense' then   -- مصروف بفاتورة: لقائد اللجنة (من يحمل السلفة)
    if c.lead_staff is distinct from st.id then raise exception 'المصروفات يسجّلها قائد اللجنة'; end if;
    amt := round((p_act->>'amount')::numeric, 2);
    if amt is null or amt <= 0 or amt > 100000 then raise exception 'اكتب المبلغ'; end if;
    rc := btrim(coalesce(p_act->>'receipt', ''));
    if rc <> '' and rc !~ ('^site-media/' || s.org_id || '/season/[A-Za-z0-9._-]+$') then rc := ''; end if;
    insert into season_money(org_id, season_id, committee_id, kind, amount, party, note, receipt, staff_id, by_member)
      values (s.org_id, s.id, c.id, 'expense', amt, left(btrim(coalesce(p_act->>'party', '')), 80), left(btrim(coalesce(p_act->>'note', '')), 160), rc, st.id, null);
    return jsonb_build_object('ok', true, 'committee', season_committee_of(st));
  elsif k = 'task' then   -- إنجاز مهمّة من خطّة اللجنة
    i := (p_act->>'i')::int;
    if i is null or i < 0 or i >= jsonb_array_length(coalesce(c.plan->'tasks', '[]'::jsonb)) then raise exception 'مهمّة غير معروفة'; end if;
    t := c.plan->'tasks'->i;
    t := jsonb_set(t, '{done}', to_jsonb(coalesce((p_act->>'done')::boolean, true)));
    update season_committees set plan = jsonb_set(plan, array['tasks', i::text], t) where id = c.id;
    return jsonb_build_object('ok', true);
  end if;
  raise exception 'إجراء غير معروف';
end $$;

-- ═════════ التسجيل العامّ (وليّ الأمر برابط فيه رمز سرّيّ، بلا دخول) ═════════
create or replace function season_reg_info(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('season', s.name, 'org', o.name, 'start', s.start_date, 'end', s.end_date, 'open', coalesce((s.settings->'reg'->>'open')::boolean, false),
    'fee', coalesce(nullif(s.settings->'reg'->>'fee', '')::numeric, 0), 'bank', coalesce(s.settings->'reg'->>'bank', ''), 'iban', coalesce(s.settings->'reg'->>'iban', ''),
    'note', coalesce(s.settings->'reg'->>'note', ''), 'stages', coalesce(s.settings->'reg'->'stages', '["ابتدائي","متوسط","ثانوي"]'::jsonb),
    'logo', coalesce(o.profile->>'logo', ''))
  from seasons s join orgs o on o.id = s.org_id
  where length(p_token) >= 16 and s.settings->'reg'->>'token' = p_token limit 1 $$;

create or replace function season_reg_submit(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s seasons; nm text := left(btrim(coalesce(p->>'name', '')), 80); ph text := regexp_replace(coalesce(p->>'guardian_phone', ''), '[^0-9+]', '', 'g'); rc text := btrim(coalesce(p->>'receipt', '')); r season_regs;
begin
  select * into s from seasons where length(p_token) >= 16 and settings->'reg'->>'token' = p_token limit 1;
  if s.id is null then raise exception 'الرابط غير صالح'; end if;
  if not coalesce((s.settings->'reg'->>'open')::boolean, false) then raise exception 'التسجيل مغلق حالياً'; end if;
  if length(nm) < 5 or position(' ' in nm) = 0 then raise exception 'اكتب اسم المشارك الثلاثيّ'; end if;
  if length(ph) < 9 then raise exception 'اكتب جوال وليّ الأمر'; end if;
  if rc <> '' and rc !~ ('^site-media/' || s.org_id || '/reg/[A-Za-z0-9._-]+$') then rc := ''; end if;
  if (select count(*) from season_regs where season_id = s.id and guardian_phone = ph and created_at > now() - interval '1 day') >= 6 then raise exception 'طلبات كثيرة من هذا الجوال اليوم'; end if;
  insert into season_regs(org_id, season_id, name, stage, grade, school, age, guardian_name, guardian_phone, sibling, notes, receipt)
    values (s.org_id, s.id, nm, left(coalesce(p->>'stage', ''), 20), left(coalesce(p->>'grade', ''), 40), left(coalesce(p->>'school', ''), 80),
      nullif(regexp_replace(coalesce(p->>'age', ''), '\D', '', 'g'), '')::int, left(btrim(coalesce(p->>'guardian_name', '')), 80), ph, left(btrim(coalesce(p->>'sibling', '')), 80),
      left(btrim(coalesce(p->>'notes', '')), 300), rc) returning * into r;
  return jsonb_build_object('ok', true, 'ref', upper(left(replace(r.id::text, '-', ''), 6)));
end $$;
-- رفع الإيصال يحتاج جمعيّة الرابط (الدالّة تكتب في site-media/<org>/reg/)
create or replace function season_reg_org(p_token text) returns uuid language sql stable security definer set search_path = public as $$
  select org_id from seasons where length(p_token) >= 16 and settings->'reg'->>'token' = p_token and coalesce((settings->'reg'->>'open')::boolean, false) limit 1 $$;

-- ═════════ بوّابة المشرف: + لجنته (season_staff_portal يُعاد تعريفه بإضافة 'committee') ═════════
do $$ declare src text; begin
  select pg_get_functiondef('season_staff_portal(text,text)'::regprocedure) into src;
  if position('''committee''' in src) = 0 then
    src := replace(src, '''expires'', st.expires_at,', '''expires'', st.expires_at, ''committee'', season_committee_of(st), ''excuses'', coalesce((select jsonb_agg(day order by day) from season_excuses where staff_id = st.id and day >= (now() at time zone ''Asia/Riyadh'')::date), ''[]''::jsonb),');
    execute src;
  end if;
end $$;
