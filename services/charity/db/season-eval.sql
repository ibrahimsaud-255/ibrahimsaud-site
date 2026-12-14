-- «حقيبة الموسم» المرحلة ٤ — التقييم والإغلاق وذاكرة الموسم (من «مدينة القيم»: ورقة تقييم ١٦ بنداً تضخّمت ٩٦٪ «ممتاز جدّاً»،
--   والملاحظات النصّيّة أصدق: تأخّر البداية، غياب المشرفين، نفاد الموادّ… — و«عدم الاستفادة من توصيات النسخ السابقة»)
--   season_evals: kind='event' تقييم فعاليّة بأسئلة سلوكيّة (بدأت في وقتها؟ كم تأخّرت؟ المشرف حاضر؟ التجهيز جاهز؟ الحضور، التفاعل ١–٥)
--                 kind='note'  ملاحظة اليوم من أيّ مشرف (إيجابيّة · مشكلة · فكرة)
--   الدروس المستفادة لكلّ موسم في seasons.settings.lessons (تظهر للموسم التالي عند تسليمه)
-- يُطبَّق بعد season-committees.sql:  node scripts/sql.mjs staging -f db/season-eval.sql

create table if not exists season_evals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default my_org() references orgs(id) on delete cascade,
  season_id uuid not null references seasons(id) on delete cascade,
  staff_id uuid references season_staff(id) on delete set null,
  kind text not null check (kind in ('event', 'note')),
  day date not null default season_pday(),
  title text not null default '', zone text not null default '', stage text not null default '',
  on_time boolean, late_min int, staff_ok boolean, ready boolean, engage int check (engage between 1 and 5), count int,
  cat text not null default '' check (cat in ('', 'good', 'issue', 'idea')),
  body text not null default '', photo text not null default '',
  by_member uuid references members(id) on delete set null default my_member_id(),
  created_at timestamptz not null default now());
create index if not exists season_evals_season_idx on season_evals(season_id, kind, day);
do $$ declare t text := 'season_evals'; begin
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
end $$;

-- المشرف يسجّل من جوّاله: تقييم فعاليّة (القائد، أو perms.eval، أو عضو لجنة «المتابعة والتقييم») أو ملاحظة (الجميع)
create or replace function season_eval_add(p_code text, p_pin text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s seasons; st season_staff; k text := p->>'kind'; ph text := btrim(coalesce(p->>'photo', '')); e season_evals;
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active and (expires_at is null or expires_at > now()) limit 1;
  if s.id is null or st.id is null then raise exception 'الدخول غير صالح'; end if;
  if ph <> '' and ph !~ ('^site-media/' || s.org_id || '/season/[A-Za-z0-9._-]+$') then ph := ''; end if;
  if k = 'event' then
    if not (st.role = 'lead' or coalesce((st.perms->>'eval')::boolean, false)
      or exists (select 1 from season_committees c where c.id = st.committee_id and c.name like '%تقييم%')) then raise exception 'تقييم الفعاليّات للجنة المتابعة والتقييم'; end if;
    if length(btrim(coalesce(p->>'title', ''))) < 2 then raise exception 'اكتب اسم الفعاليّة'; end if;
    insert into season_evals(org_id, season_id, staff_id, kind, title, zone, stage, on_time, late_min, staff_ok, ready, engage, count, body, photo, by_member)
      values (s.org_id, s.id, st.id, 'event', left(btrim(p->>'title'), 80), left(coalesce(p->>'zone', ''), 20), left(coalesce(p->>'stage', ''), 20),
        (p->>'on_time')::boolean, least(greatest(nullif(p->>'late_min', '')::int, 0), 300), (p->>'staff_ok')::boolean, (p->>'ready')::boolean,
        least(greatest(nullif(p->>'engage', '')::int, 1), 5), least(greatest(nullif(p->>'count', '')::int, 0), 5000), left(btrim(coalesce(p->>'body', '')), 500), ph, null) returning * into e;
  elsif k = 'note' then
    if length(btrim(coalesce(p->>'body', ''))) < 3 then raise exception 'اكتب الملاحظة'; end if;
    insert into season_evals(org_id, season_id, staff_id, kind, cat, body, photo, by_member)
      values (s.org_id, s.id, st.id, 'note', case when p->>'cat' in ('good', 'issue', 'idea') then p->>'cat' else 'issue' end, left(btrim(p->>'body'), 500), ph, null) returning * into e;
  else raise exception 'إجراء غير معروف'; end if;
  return jsonb_build_object('ok', true, 'id', e.id);
end $$;
