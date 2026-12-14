-- ═══════════════════════════════════════════════════════════════════════
-- «موقع الجمعيّة» — كلّ جمعيّة لها موقع جاهز من بياناتها (مثل سلّة: تعبّي وتنشر)
-- يُشغَّل بعد schema.sql (قابل للتكرار):  node scripts/sql.mjs <staging|production> -f db/site.sql
--
--   orgs.slug    ← رابط الموقع ‎/charity/site/?s=<slug>‎ (حروف إنجليزيّة صغيرة وأرقام وشرطة)
--   orgs.domain  ← نطاق الجمعيّة الخاصّ (اختياريّ؛ يُخدَم حين يُفعَّل ربط النطاقات)
--   site_settings['site'] ← {published, template, color, sections[], about…} يكتبها «موقع الجمعيّة»
--
--   site_public(slug, host) ← كلّ ما يعرضه الموقع في استدعاء واحد (للدالّة api فقط — لا منح للزوّار):
--     الجمعيّة غير موجودة = null · غير منشور = {unpublished:true} · منشور = بيانات عامّة فقط
--     (لا جوّال/بريد المسؤولين، ولا شيء من الماليّة أو الفريق أو المستفيدين).
-- ═══════════════════════════════════════════════════════════════════════

alter table orgs add column if not exists slug text;
alter table orgs add column if not exists domain text;
create unique index if not exists orgs_slug_uq   on orgs (lower(slug));
create unique index if not exists orgs_domain_uq on orgs (lower(domain));
do $$ begin
  alter table orgs add constraint orgs_slug_chk check (slug is null or slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table orgs add constraint orgs_domain_chk check (domain is null or domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$');
exception when duplicate_object then null; end $$;

-- رابط الموقع ونطاقه — للمدير التنفيذيّ
create or replace function set_site_address(p_slug text, p_domain text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s text := lower(btrim(coalesce(p_slug, ''))); d text := lower(btrim(coalesce(p_domain, '')));
begin
  if not is_admin() then raise exception 'رابط الموقع يعدّله المدير التنفيذيّ'; end if;
  if not org_active() then raise exception 'انتهى الاشتراك — جدّد للتعديل'; end if;
  d := regexp_replace(regexp_replace(d, '^https?://', ''), '^www\.|/.*$', '', 'g');
  if s !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' then raise exception 'الرابط: من ٣ إلى ٤٠ حرفاً إنجليزيّاً صغيراً أو رقماً أو شرطة'; end if;
  if s = any(array['www','api','app','admin','site','sites','charity','mail','help','support','status','demo','test','ibrahim','ibrahimsaud','login','signup']) then
    raise exception 'هذا الرابط محجوز — اختر غيره'; end if;
  if d <> '' and d !~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$' then raise exception 'اكتب النطاق هكذا: example.org.sa'; end if;
  if d ~ '(^|\.)ibrahimsaud\.com$' then raise exception 'هذا النطاق غير متاح'; end if;
  if exists (select 1 from orgs where lower(slug) = s and id <> my_org()) then raise exception 'هذا الرابط مستخدم — جرّب غيره'; end if;
  if d <> '' and exists (select 1 from orgs where lower(domain) = d and id <> my_org()) then raise exception 'هذا النطاق مربوط بجمعيّة أخرى'; end if;
  update orgs set slug = s, domain = nullif(d, '') where id = my_org();
  return jsonb_build_object('slug', s, 'domain', nullif(d, ''));
end $$;
revoke execute on function set_site_address(text, text) from public, anonymous;
grant execute on function set_site_address(text, text) to authenticated;

-- العنوان الحاليّ لجمعيّتك (orgs لا تُقرأ أعمدتها الجديدة إلا عبر هذه)
create or replace function my_site_address() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('slug', slug, 'domain', domain) from orgs where id = my_org();
$$;
revoke execute on function my_site_address() from public, anonymous;
grant execute on function my_site_address() to authenticated;

-- كلّ ما يعرضه الموقع العامّ
create or replace function site_public(p_slug text, p_host text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o orgs; st jsonb; pub text[] := array['shortName','nameEn','logo','brandColor','vision','mission','values','goals','field','audience',
  'license','licenseDate','supervisor','region','city','address','branches','email','phone','complaints','whistleEmail','privacyEmail','social',
  'termStart','termEnd','termNo','execTitle','execName','financeTitle','financeName','auditor','publicBenefit','membership','membershipFee',
  'bankName','iban','accName','zakat','zakatIban','fiscalEnd'];
  prof jsonb; k text; board jsonb; comm jsonb;
begin
  p_host := lower(regexp_replace(coalesce(p_host, ''), '^www\.', ''));
  select * into o from orgs
   where (coalesce(p_slug, '') <> '' and lower(slug) = lower(p_slug)) or (p_host <> '' and lower(domain) = p_host) limit 1;
  if not found then return null; end if;
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into st from site_settings where org_id = o.id;
  if coalesce((st -> 'site' ->> 'published')::boolean, false) is not true then
    return jsonb_build_object('unpublished', true, 'name', o.name);
  end if;
  prof := '{}'::jsonb;
  foreach k in array pub loop if o.profile ? k then prof := prof || jsonb_build_object(k, o.profile -> k); end if; end loop;
  -- المجلس واللجان: الاسم والمنصب فقط (لا حقول داخليّة)
  select coalesce(jsonb_agg(jsonb_build_object('n', m ->> 'n', 'r', m ->> 'r')), '[]'::jsonb) into board
    from jsonb_array_elements(case when jsonb_typeof(o.profile -> 'boardMembers') = 'array' then o.profile -> 'boardMembers' else '[]'::jsonb end) m
   where coalesce(m ->> 'n', '') <> '';
  select coalesce(jsonb_agg(jsonb_build_object('name', c ->> 'name', 'chair', c ->> 'chair', 'members', c ->> 'members')), '[]'::jsonb) into comm
    from jsonb_array_elements(case when jsonb_typeof(o.profile -> 'committees') = 'array' then o.profile -> 'committees' else '[]'::jsonb end) c
   where coalesce(c ->> 'name', '') <> '';
  return jsonb_build_object(
    'id', o.id, 'name', o.name, 'slug', o.slug, 'domain', o.domain,
    'profile', prof || jsonb_build_object('board', board, 'committees', comm),
    'settings', st - 'seeded',
    'programs', (select coalesce(jsonb_agg(to_jsonb(p) - 'org_id' order by p.sort, p.created_at), '[]') from programs p where p.org_id = o.id and p.published),
    'news', (select coalesce(jsonb_agg(x order by x.date desc), '[]') from (select n.id, n.slug, n.title, n.excerpt, n.body, n.cover_url, n.date, n.program_id from news n where n.org_id = o.id and n.published order by n.date desc limit 60) x),
    'partners', (select coalesce(jsonb_agg(to_jsonb(p) - 'org_id' order by p.sort), '[]') from partners p where p.org_id = o.id and p.published),
    'testimonials', (select coalesce(jsonb_agg(to_jsonb(t) - 'org_id' order by t.sort), '[]') from testimonials t where t.org_id = o.id and t.published),
    'faqs', (select coalesce(jsonb_agg(to_jsonb(f) - 'org_id' order by f.sort), '[]') from faqs f where f.org_id = o.id and f.published),
    'documents', (select coalesce(jsonb_agg(to_jsonb(d) - 'org_id' order by d.sort, d.created_at desc), '[]') from documents d where d.org_id = o.id and d.published),
    'opportunities', (select coalesce(jsonb_agg(to_jsonb(x) - 'org_id' order by x.created_at desc), '[]') from opportunities x where x.org_id = o.id and x.published)
  );
end $$;
revoke execute on function site_public(text, text) from public, anonymous, authenticated;
-- لا منح: تستدعيها الدالّة api بدور المالك وتُرجعها بترويسة تخزين مؤقّت.

-- نماذج الموقع (تواصل/تطوّع/تسجيل) — تُدرجها الدالّة api بعد التحقّق؛ الجمعيّة تُحدَّد من الرابط لا من الزائر
create or replace function site_submit(p_slug text, p_host text, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare oid uuid; pub boolean; sid uuid; prog uuid; kind text := coalesce(p ->> 'kind', 'contact');
begin
  p_host := lower(regexp_replace(coalesce(p_host, ''), '^www\.', ''));
  select o.id, coalesce((s.value ->> 'published')::boolean, false) into oid, pub
    from orgs o left join site_settings s on s.org_id = o.id and s.key = 'site'
   where (coalesce(p_slug, '') <> '' and lower(o.slug) = lower(p_slug)) or (p_host <> '' and lower(o.domain) = p_host) limit 1;
  if oid is null or not pub then raise exception 'الموقع غير متاح'; end if;
  if kind not in ('contact','volunteer','registration','partnership','support','job') then raise exception 'نوع غير معروف'; end if;
  if coalesce(p ->> 'program_id', '') ~ '^[0-9a-f-]{36}$' then
    select id into prog from programs where id = (p ->> 'program_id')::uuid and org_id = oid;
  end if;
  insert into submissions (org_id, kind, program_id, ref_title, name, email, phone, message, payload)
  values (oid, kind, prog, left(coalesce(p ->> 'ref_title', ''), 200), left(btrim(coalesce(p ->> 'name', '')), 200),
          left(btrim(coalesce(p ->> 'email', '')), 200), left(btrim(coalesce(p ->> 'phone', '')), 40), left(coalesce(p ->> 'message', ''), 4000),
          case when jsonb_typeof(p -> 'payload') = 'object' and length((p -> 'payload')::text) < 4000 then p -> 'payload' else '{}'::jsonb end)
  returning id into sid;
  return sid;
end $$;
revoke execute on function site_submit(text, text, jsonb) from public, anonymous, authenticated;
