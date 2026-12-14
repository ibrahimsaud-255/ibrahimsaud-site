-- الاستبيانات (لنظام الجمعيات الشبابية): رضا المشاركين والمشرفين وأولياء الأمور وتقييم البرامج
-- تُدار من «الموسم ← الاستبيانات»؛ يجيب الطالب والمشرف من «جوّالي» برمزه، وأولياء الأمور برابط عامّ (token).
-- معيار الشفافية (مؤشّر ٣): «استبانات الرضا ونشر نتائجها سنويّاً».
-- الأسئلة jsonb: [{id, t: stars|nps|choice|text, l: نصّ السؤال, o: [خيارات]}]؛ الإجابات jsonb: {id: قيمة}
-- يُطبَّق بعد season.sql:  node scripts/sql.mjs staging -f db/surveys.sql

create table if not exists season_surveys (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid references seasons(id) on delete cascade,
  title text not null default '', intro text not null default '',
  audience text not null default 'students' check (audience in ('students', 'staff', 'parents')),
  questions jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  token text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  by_member uuid references members(id) on delete set null default my_member_id(),
  created_at timestamptz not null default now());
create unique index if not exists season_surveys_token_uq on season_surveys(token);
create table if not exists season_survey_answers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  survey_id uuid not null references season_surveys(id) on delete cascade,
  member_id uuid references season_members(id) on delete set null,     -- لمنع التكرار فقط؛ لا تُعرض الأسماء في النتائج
  staff_id uuid references season_staff(id) on delete set null,
  stage text not null default '',
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now());
create unique index if not exists season_survey_answers_m_uq on season_survey_answers(survey_id, member_id) where member_id is not null;
create unique index if not exists season_survey_answers_s_uq on season_survey_answers(survey_id, staff_id) where staff_id is not null;
create index if not exists season_survey_answers_sv_idx on season_survey_answers(survey_id);
create index if not exists season_surveys_season_idx on season_surveys(season_id);
do $$ declare t text; begin
  foreach t in array array['season_surveys','season_survey_answers'] loop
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
grant select, insert, update, delete on season_surveys, season_survey_answers to authenticated;

-- تنظيف الإجابات على أسئلة الاستبيان فقط، وبحدود (نجوم ١–٥، توصية ٠–١٠، خيار من القائمة، نصّ ≤ ١٠٠٠)
create or replace function season_survey_clean(p_q jsonb, p_a jsonb) returns jsonb language plpgsql immutable as $$
declare q jsonb; v jsonb; out jsonb := '{}'::jsonb; n numeric;
begin
  if jsonb_typeof(p_a) <> 'object' then raise exception 'إجابات غير صالحة'; end if;
  for q in select * from jsonb_array_elements(p_q) loop
    v := p_a -> (q->>'id');
    if v is null or v = 'null'::jsonb then continue; end if;
    if q->>'t' in ('stars', 'nps') then
      begin n := (v #>> '{}')::numeric; exception when others then continue; end;
      if (q->>'t' = 'stars' and n between 1 and 5) or (q->>'t' = 'nps' and n between 0 and 10) then out := out || jsonb_build_object(q->>'id', round(n)); end if;
    elsif q->>'t' = 'choice' then
      if (q->'o') ? (v #>> '{}') then out := out || jsonb_build_object(q->>'id', v #>> '{}'); end if;
    elsif q->>'t' = 'text' then
      if btrim(v #>> '{}') <> '' then out := out || jsonb_build_object(q->>'id', left(btrim(v #>> '{}'), 1000)); end if;
    end if;
  end loop;
  if out = '{}'::jsonb then raise exception 'أجب عن سؤال واحد على الأقلّ'; end if;
  return out;
end $$;

-- استبيانات «جوّالي» المفتوحة لي (الطالب: المشاركون؛ المشرف: المشرفون) مع «أجبتُ؟»
create or replace function season_surveys_for(p_code text, p_pin text, p_as text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w record;
begin
  select * into w from season_who(p_code, p_pin, p_as);
  if (w.s).id is null or ((w.m).id is null and (w.st).id is null) then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'title', v.title, 'intro', v.intro, 'q', v.questions,
      'done', exists(select 1 from season_survey_answers a where a.survey_id = v.id and (a.member_id = (w.m).id or a.staff_id = (w.st).id))) order by v.created_at desc)
    from season_surveys v where v.org_id = (w.s).org_id and (v.season_id = (w.s).id or v.season_id is null) and v.status = 'open'
      and v.audience = case when (w.st).id is not null then 'staff' else 'students' end), '[]'::jsonb);
end $$;
revoke all on function season_surveys_for(text, text, text) from public, anonymous, authenticated;

create or replace function season_survey_answer(p_code text, p_pin text, p_as text, p_survey uuid, p_answers jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare w record; v season_surveys; clean jsonb;
begin
  select * into w from season_who(p_code, p_pin, p_as);
  if (w.s).id is null or ((w.m).id is null and (w.st).id is null) then raise exception 'الدخول غير صالح'; end if;
  select * into v from season_surveys where id = p_survey and org_id = (w.s).org_id and (season_id = (w.s).id or season_id is null) and status = 'open'
    and audience = case when (w.st).id is not null then 'staff' else 'students' end;
  if v.id is null then raise exception 'الاستبيان مغلق أو غير موجود'; end if;
  if pg_column_size(p_answers) > 32000 then raise exception 'الإجابات طويلة جدّاً'; end if;
  clean := season_survey_clean(v.questions, p_answers);
  begin
    insert into season_survey_answers(org_id, survey_id, member_id, staff_id, stage, answers)
    values (v.org_id, v.id, (w.m).id, (w.st).id, coalesce((w.m).stage, case when (w.st).id is not null then 'جامعي' end, ''), clean);
  exception when unique_violation then raise exception 'أجبتَ عن هذا الاستبيان من قبل — شكراً لك';
  end;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function season_survey_answer(text, text, text, uuid, jsonb) from public, anonymous, authenticated;

-- رابط أولياء الأمور (بلا دخول): يقرأ الاستبيان المفتوح باسم الجمعيّة، ويرسل الإجابة (تحديد المعدّل في api.ts)
create or replace function survey_public(p_token text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('title', v.title, 'intro', v.intro, 'q', v.questions, 'status', v.status, 'org', o.name)
  from season_surveys v join orgs o on o.id = v.org_id where v.token = btrim(p_token) and v.audience = 'parents' and v.status <> 'draft' limit 1
$$;
revoke all on function survey_public(text) from public, anonymous, authenticated;
create or replace function survey_public_submit(p_token text, p_answers jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare v season_surveys;
begin
  select * into v from season_surveys where token = btrim(p_token) and audience = 'parents' and status = 'open';
  if v.id is null then raise exception 'الاستبيان مغلق'; end if;
  if pg_column_size(p_answers) > 32000 then raise exception 'الإجابات طويلة جدّاً'; end if;
  if (select count(*) from season_survey_answers where survey_id = v.id) >= 5000 then raise exception 'اكتمل عدد الإجابات'; end if;
  insert into season_survey_answers(org_id, survey_id, stage, answers) values (v.org_id, v.id, 'وليّ أمر', season_survey_clean(v.questions, p_answers));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function survey_public_submit(text, jsonb) from public, anonymous, authenticated;
