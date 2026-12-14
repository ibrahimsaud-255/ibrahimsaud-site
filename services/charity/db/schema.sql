-- ═══════════════════════════════════════════════════════════════════════
-- «نظام الجمعيات» — قاعدة بيانات الاشتراكات (Neon، مشروع old-hill-68244483)
-- مولَّدة من supabase/charity/schema.sql (المختبَرة محلّيّاً) مع فروق Neon:
--   • الهويّة: Neon Auth (neon_auth."user") بدل auth.users؛ auth.uid() من pg_session_jwt
--   • الأدوار: anonymous بدل anon، ولا service_role (الدالّة تتّصل بدور المالك)
--   • ربط الموظّف ببريده: الدالّة claim_membership() وبشرط بريد مؤكَّد (لا trigger على جدول Neon Auth)
--   • التخزين: حاوية media في Neon Object Storage عبر الدالّة api (لا storage.objects)
-- مشروع واحد يخدم كلّ الجمعيّات المشتركة: كلّ جدول فيه org_id، والعزل بـRLS.
-- الأصل: قاعدة نظام جمعية رسو (أعمال_2026/Oct_10/جمعية رسو/supabase/schema.sql)
-- مع ثلاث إضافات فقط، بلا مساس بسياسات الصلاحيات الأصليّة:
--   (أ) جدول orgs + الدالّة my_org()، وعمود org_id افتراضه my_org() في كلّ جدول
--       ← النظام لا يرسل org_id أبداً، القاعدة تعبّيه من حساب الداخل.
--   (ب) سياسة «مقيِّدة» (restrictive) واحدة لكلّ جدول: لا ترى ولا تكتب إلا في جمعيّتك
--       ← تُضاف (AND) فوق سياسات الصلاحيات الأصليّة كما هي.
--   (ج) الاشتراك: الكتابة متوقّفة حين تنتهي التجربة والاشتراك (القراءة باقية).
-- ───────────────────────────────────────────────────────────────────────
-- طريقة التشغيل: node scripts/sql.mjs <staging|production> -f db/schema.sql (فرع فارغ).
-- ═══════════════════════════════════════════════════════════════════════


-- ═══════════════ 0) الجمعيّات المشتركة ═══════════════
create table if not exists orgs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(name) between 2 and 120),
  profile     jsonb not null default '{}'::jsonb,       -- الترخيص، العنوان، البنك، الشعار، مجلس الإدارة…
  trial_ends  timestamptz not null default now() + interval '14 days',
  paid_until  timestamptz,                              -- يمدّده الدفع فقط (الدالّة الحافّة بمفتاح الخدمة)
  created_by  uuid,
  created_at  timestamptz not null default now()
);

create table if not exists org_payments (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id) on delete cascade,
  ref         text not null unique,                     -- رقم السلّة عند تلر (is-ch-…)
  telr_ref    text,                                     -- مرجع الطلب الذي يعيده تلر (للفحص)
  amount      numeric(10,2) not null,
  status      text not null default 'pending' check (status in ('pending','paid','failed')),
  created_by  uuid,
  created_at  timestamptz not null default now(),
  paid_at     timestamptz
);

-- ═══════════════ 1) الفريق والصلاحيات ═══════════════
-- كل موظف له صف هنا. المدير يضيف البريد أولاً، وحين يسجّل الموظف بنفس البريد
-- يُربط حسابه تلقائياً (trigger أدناه).
create table if not exists members (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references orgs(id) on delete cascade,
  user_id     uuid unique,   -- الحساب الواحد في جمعيّة واحدة
  email       text not null,
  name        text not null default '',
  title       text not null default '',          -- المسمى الوظيفي (من التشكيلات الإدارية)
  -- القسم حسب الهيكل التنظيمي:
  -- exec = الإدارة التنفيذية | projects = إدارة المشاريع | comms = إدارة الاتصال والتسويق
  -- admin_fin = إدارة الشؤون الإدارية والمالية | excellence = وحدة التميز المؤسسي | volunteering = وحدة التطوع
  dept        text not null default 'projects',
  -- admin = المدير التنفيذي | manager = مدير إدارة / رئيس وحدة | staff = موظف
  role        text not null default 'staff' check (role in ('admin','manager','staff')),
  apps        text[] not null default '{}',      -- التطبيقات المتاحة (يكتبها النظام من إعدادات القسم أو تخصيص المدير)
  phone       text not null default '',
  avatar_url  text not null default '',          -- صورة الحساب (webp مضغوطة ≤ 20 ك.ب، يغيّرها الموظف من «حسابي»)
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table members add column if not exists avatar_url text not null default '';
alter table members add column if not exists apps_custom boolean;
create unique index if not exists members_org_email_uq on members(org_id, lower(email));

-- جمعيّة الداخل الحاليّ (كلّ الجداول تأخذ org_id افتراضاً منها)
create or replace function my_org() returns uuid language sql stable security definer set search_path = public as $$
  select org_id from members where user_id = auth.uid() and active limit 1
$$;
-- الجمعيّة في تجربة أو اشتراك سارٍ؟
create or replace function org_active() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from orgs where id = my_org() and greatest(coalesce(paid_until, 'epoch'), trial_ends) > now())
$$;
alter table members alter column org_id set default my_org();   -- true = تخصيص يدوي؛ false/null = يتبع صلاحيات القسم (ويحصل على أي تطبيق جديد للقسم)

-- كل التطبيقات (للمدير التنفيذي). تطبيقات بقية الموظفين في عمود members.apps
-- ويملؤه النظام تلقائياً من إعدادات القسم (system/config.js → org.deptApps) أو بتخصيص يدوي.
create or replace function all_apps() returns text[] language sql immutable as $$
  select array['site','inbox','tasks','library','finance','donors','team','newsletter','programs','reports',
               'beneficiaries','volunteers','hr','procurement','governance','grants','mail']
$$;

create or replace function my_member() returns members language sql stable security definer set search_path = public as $$
  select * from members where user_id = auth.uid() and active limit 1
$$;

create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from members where user_id = auth.uid() and active and role = 'admin')
$$;

create or replace function my_dept() returns text language sql stable security definer set search_path = public as $$
  select dept from members where user_id = auth.uid() and active limit 1
$$;

create or replace function is_manager() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from members where user_id = auth.uid() and active and role in ('admin','manager'))
$$;

-- المراجعة المالية: المدير التنفيذي أو مدير إدارة لديه تطبيق المالية (مدير الشؤون الإدارية والمالية)
create or replace function can_review_finance() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from members where user_id = auth.uid() and active
                and (role = 'admin' or (role = 'manager' and 'finance' = any(apps))))
$$;

create or replace function my_apps() returns text[] language sql stable security definer set search_path = public as $$
  select case when m.role = 'admin' then all_apps()
              when coalesce(array_length(m.apps,1),0) > 0 then m.apps
              else array['tasks','library'] end
  from members m where m.user_id = auth.uid() and m.active limit 1
$$;

create or replace function has_app(a text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(a = any(my_apps()), false)
$$;

create or replace function my_member_id() returns uuid language sql stable security definer set search_path = public as $$
  select id from members where user_id = auth.uid() limit 1
$$;

-- بريد الداخل الحاليّ (من جدول Neon Auth — المالك يقرؤه)، ومؤكَّد أم لا
create or replace function my_email() returns text language sql stable security definer set search_path = public as $$
  select lower(email) from neon_auth."user" where id = auth.uid()
$$;
create or replace function my_email_verified() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select "emailVerified" from neon_auth."user" where id = auth.uid()), false)
$$;
-- ربط الحساب بصفّ الموظّف الذي أضافه المدير ببريده — يستدعيه النظام بعد الدخول.
-- يشترط بريداً مؤكَّداً (رمز يصل البريد) حتى لا يستولي أحد على مقعد موظّف ببريده.
create or replace function claim_membership() returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); mid uuid;
begin
  if uid is null then raise exception 'سجّل الدخول أولاً'; end if;
  select id into mid from members where user_id = uid limit 1;
  if mid is not null then return mid; end if;
  if not my_email_verified() then raise exception 'أكّد بريدك أولاً'; end if;
  update members set user_id = uid
   where id = (select id from members where lower(email) = my_email() and user_id is null order by created_at limit 1)
  returning id into mid;
  return mid;
end $$;

-- ═══════════════ 2) المساحة الشخصية (من نظام بزنس) ═══════════════
-- لكل موظف «حالة» خاصة به: التقويم، الخرائط الذهنية، بنك الأفكار، تفضيلات الواجهة.
create table if not exists app_state (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  unique(owner)
);

-- ═══════════════ 3) المهام ومكتبة المخرجات ═══════════════
create table if not exists org_tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default '',
  description text not null default '',
  dept        text not null default 'projects',
  program_id  uuid,
  assignee    uuid references members(id) on delete set null,
  created_by  uuid references members(id) on delete set null,
  status      text not null default 'todo' check (status in ('todo','doing','review','done')),
  priority    text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  due_date    date,
  links       jsonb not null default '[]'::jsonb,   -- [{title,url}] روابط Google Drive للمخرجات
  done_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- واجهة Trello: تسميات، قوائم تحقق، أعضاء إضافيون، غلاف، ترتيب داخل القائمة، أرشفة، تاريخ بدء، سجل النشاط
alter table org_tasks add column if not exists labels     jsonb not null default '[]'::jsonb;
alter table org_tasks add column if not exists checklists jsonb not null default '[]'::jsonb;   -- [{id,title,items:[{id,t,done}]}]
alter table org_tasks add column if not exists members    uuid[] not null default '{}';
alter table org_tasks add column if not exists cover      text not null default '';
alter table org_tasks add column if not exists pos        double precision;
alter table org_tasks add column if not exists archived   boolean not null default false;
alter table org_tasks add column if not exists start_date date;
alter table org_tasks add column if not exists log        jsonb not null default '[]'::jsonb;

create table if not exists task_comments (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references org_tasks(id) on delete cascade,
  author      uuid references members(id) on delete set null,
  body        text not null default '',
  created_at  timestamptz not null default now()
);

create table if not exists resources (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default '',
  url         text not null default '',
  kind        text not null default 'folder',      -- folder | doc | sheet | slides | video | image | design | other
  dept        text not null default '',
  program_id  uuid,
  tags        text[] not null default '{}',
  notes       text not null default '',
  pinned      boolean not null default false,
  created_by  uuid references members(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ═══════════════ 4) المالية ═══════════════
create table if not exists donors (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default '',
  kind        text not null default 'foundation',   -- foundation | government | company | individual
  contact     text not null default '',
  phone       text not null default '',
  email       text not null default '',
  notes       text not null default '',
  created_at  timestamptz not null default now()
);

create table if not exists vouchers (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null default my_org() references orgs(id) on delete cascade,
  kind           text not null check (kind in ('receipt','payment')),   -- سند قبض | سند صرف
  number         int,
  date           date not null default current_date,
  amount         numeric(14,2) not null default 0 check (amount >= 0),
  party          text not null default '',       -- المستلم منه / المستفيد من الصرف
  donor_id       uuid references donors(id) on delete set null,
  category       text not null default '',       -- بند الإيراد / المصروف (حسب تصنيف القوائم المالية)
  program_id     uuid,
  dept           text not null default '',       -- الإدارة الطالبة
  fund           text not null default 'unrestricted' check (fund in ('unrestricted','restricted')),
  method         text not null default 'transfer' check (method in ('transfer','cash','cheque','card','other')),
  reference      text not null default '',       -- رقم الحوالة / الشيك
  bank_account   text not null default '',       -- آيبان المستفيد أو الحساب المسحوب عليه
  description    text not null default '',       -- أسباب الصرف / الغرض من القبض
  attachment_url text not null default '',       -- رابط المستندات المؤيدة على Google Drive
  quotes_count   int not null default 0,         -- عدد عروض الأسعار (مشتريات > 10,000 تتطلب 3)
  board_required boolean not null default false, -- يتجاوز 20,000 ← اعتماد مجلس الإدارة
  deposited      boolean not null default false, -- للقبض: تم الإيداع في البنك
  deposited_at   date,
  -- دورة السند (حسب سياسة الصرف ونظام الرقابة لأوامر الصرف):
  -- request طلب صرف من إدارة → pending بانتظار المراجعة المالية → reviewed روجع وتوفر الرصيد
  -- → approved معتمد من المدير التنفيذي → paid صُرف | rejected مرفوض | void ملغى
  status         text not null default 'pending' check (status in ('request','draft','pending','reviewed','approved','paid','rejected','void')),
  reject_reason  text not null default '',
  created_by     uuid references members(id) on delete set null,
  reviewed_by    uuid references members(id) on delete set null,
  reviewed_at    timestamptz,
  approved_by    uuid references members(id) on delete set null,
  approved_at    timestamptz,
  paid_by        uuid references members(id) on delete set null,
  paid_at        timestamptz,
  created_at     timestamptz not null default now(),
  unique(org_id, kind, number)
);

create or replace function vouchers_before() returns trigger language plpgsql security definer set search_path = public as $$
declare fin boolean := has_app('finance');
begin
  if new.kind = 'payment' and new.method = 'cash' and new.amount > 10000 then
    raise exception 'الصرف النقدي لا يتجاوز 10,000 ريال — استخدم شيكاً أو حوالة (سياسة الصرف)';
  end if;
  new.board_required := (new.kind = 'payment' and new.amount > 20000);

  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, my_member_id());
    if not fin then new.status := 'request'; new.kind := 'payment'; end if;
    if new.status not in ('request','draft','pending') then new.status := 'pending'; end if;
    if new.number is null and new.status <> 'request' then
      select coalesce(max(number), 1000) + 1 into new.number from vouchers where kind = new.kind and org_id = new.org_id;
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if old.status = 'request' and new.status in ('draft','pending') and not fin then
      raise exception 'تحويل طلب الصرف إلى سند من صلاحية الشؤون المالية';
    end if;
    if new.status = 'reviewed' and not can_review_finance() then
      raise exception 'المراجعة المالية لمدير الشؤون الإدارية والمالية أو المدير التنفيذي';
    end if;
    if new.status in ('approved','void') and not is_admin() then
      raise exception 'اعتماد السندات وإلغاؤها للمدير التنفيذي فقط';
    end if;
    if new.status = 'rejected' and not can_review_finance() then
      raise exception 'رفض السند للمراجع المالي أو المدير التنفيذي';
    end if;
    if new.status = 'paid' and (old.status <> 'approved' or not fin) then
      raise exception 'لا يُصرف إلا سند معتمد، ومن الشؤون المالية';
    end if;
    if new.number is null and new.status <> 'request' then
      select coalesce(max(number), 1000) + 1 into new.number from vouchers where kind = new.kind and org_id = new.org_id;
    end if;
    if new.status = 'reviewed' then new.reviewed_by := my_member_id(); new.reviewed_at := now(); end if;
    if new.status = 'approved' then
      new.approved_by := my_member_id(); new.approved_at := now();
      if new.reviewed_by is null then new.reviewed_by := my_member_id(); new.reviewed_at := now(); end if;
    end if;
    if new.status = 'paid' then new.paid_by := my_member_id(); new.paid_at := now(); end if;
  elsif old.status in ('approved','paid','void') and not is_admin() then
    -- بعد الاعتماد: يُسمح للمالية فقط بتسجيل الإيداع ورقم المرجع
    if not (fin and new.amount = old.amount and new.party = old.party and new.category = old.category) then
      raise exception 'لا يمكن تعديل سند معتمد';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists vouchers_before_trg on vouchers;
create trigger vouchers_before_trg before insert or update on vouchers
  for each row execute function vouchers_before();

create table if not exists budgets (
  id          uuid primary key default gen_random_uuid(),
  year        int not null default extract(year from now())::int,
  program_id  uuid,
  category    text not null default '',
  amount      numeric(14,2) not null default 0,
  notes       text not null default '',
  created_at  timestamptz not null default now()
);

-- كل موظف يغيّر صورته فقط (تعديل بقية بيانات العضو للمدير وحده عبر RLS)
create or replace function set_my_avatar(url text) returns void language plpgsql security definer set search_path = public as $$
begin
  if length(coalesce(url,'')) > 60000 then raise exception 'الصورة كبيرة — اختر صورة أصغر'; end if;
  if url <> '' and url !~ '^(data:image/(webp|jpeg|png);base64,|https://)' then raise exception 'صيغة صورة غير مدعومة'; end if;
  update members set avatar_url = coalesce(url,'') where id = my_member_id();
end $$;
grant execute on function set_my_avatar(text) to authenticated;

-- ═══════════════ 4ب) المحاسبة: دليل الحسابات، القيود، الأصول، العهد، البنوك، الرواتب، الإقفال ═══════════════
-- قيد مزدوج متوافق مع معيار المحاسبة للمنشآت غير الهادفة للربح (صافي أصول مقيدة/غير مقيدة).
-- سطور القيد محفوظة داخل القيد (jsonb) لتُحفظ ذرّياً: [{a: رقم الحساب, d: مدين, c: دائن, f: 'u'|'r', p: البرنامج, m: البيان, party: الطرف}]
create table if not exists accounts (
  id          uuid primary key default gen_random_uuid(),
  code        text not null,                        -- 1102 (فريد داخل الجمعيّة)
  name        text not null,
  parent      text not null default '',             -- رقم الحساب الأب ('' للجذر)
  type        text not null check (type in ('asset','liability','net_assets','revenue','expense')),
  is_group    boolean not null default false,       -- حساب تجميعي لا يُقيد عليه
  contra      boolean not null default false,       -- حساب مقابل (مجمع الإهلاك)
  category    text not null default '',             -- ربط ببند السندات (prog_exp ...) للترحيل الآلي
  cash        boolean not null default false,       -- نقد وما في حكمه (للتدفقات النقدية)
  active      boolean not null default true,
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists fiscal_years (
  org_id      uuid not null default my_org() references orgs(id) on delete cascade,
  year        int not null,
  status      text not null default 'open' check (status in ('open','closed')),
  closed_by   uuid references members(id) on delete set null,
  closed_at   timestamptz,
  closing_entry uuid,
  primary key (org_id, year)
);

create table if not exists journal_entries (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null default my_org() references orgs(id) on delete cascade,
  number        int,                                 -- تسلسل مستندات القيد من بداية السنة لنهايتها
  date          date not null default current_date,
  memo          text not null default '',
  source        text not null default 'manual' check (source in ('manual','voucher','depreciation','payroll','custody','opening','closing','reversal','asset')),
  source_id     text,                                -- يمنع ترحيل السند نفسه مرتين
  lines         jsonb not null default '[]'::jsonb,
  total         numeric(14,2) not null default 0,
  status        text not null default 'draft' check (status in ('draft','posted','void')),
  attachment_url text not null default '',
  void_reason   text not null default '',
  created_by    uuid references members(id) on delete set null,
  posted_by     uuid references members(id) on delete set null,
  posted_at     timestamptz,
  created_at    timestamptz not null default now()
);
create unique index if not exists journal_source_uq on journal_entries(org_id, source, source_id) where source_id is not null and status <> 'void';
create unique index if not exists journal_number_uq on journal_entries(org_id, extract(year from date), number) where number is not null;

create or replace function journal_before() returns trigger language plpgsql security definer set search_path = public as $$
declare d numeric; c numeric; yr int := extract(year from new.date)::int;
begin
  if exists (select 1 from fiscal_years where org_id = new.org_id and year = yr and status = 'closed') and new.source <> 'closing' then
    raise exception 'السنة المالية % مقفلة — لا يمكن إضافة أو تعديل قيودها', yr;
  end if;
  if tg_op = 'UPDATE' and old.status = 'posted' and new.status = 'posted' and new.lines is distinct from old.lines then
    raise exception 'القيد المرحّل لا يُعدّل — أنشئ قيداً عكسياً أو ألغِه';
  end if;
  select coalesce(sum((l->>'d')::numeric),0), coalesce(sum((l->>'c')::numeric),0) into d, c from jsonb_array_elements(new.lines) l;
  new.total := d;
  if new.status = 'posted' then
    if round(d,2) <> round(c,2) or d = 0 then raise exception 'القيد غير متوازن: مدين % ≠ دائن %', d, c; end if;
    if exists (select 1 from jsonb_array_elements(new.lines) l left join accounts a on a.code = l->>'a' and a.org_id = new.org_id where a.code is null or a.is_group) then
      raise exception 'القيد يحتوي حساباً غير موجود أو حساباً تجميعياً';
    end if;
    if tg_op = 'INSERT' or old.status <> 'posted' then new.posted_by := my_member_id(); new.posted_at := now(); end if;
  end if;
  if new.number is null then
    select coalesce(max(number),0) + 1 into new.number from journal_entries where org_id = new.org_id and extract(year from date) = yr;
  end if;
  if tg_op = 'INSERT' then new.created_by := coalesce(new.created_by, my_member_id()); end if;
  return new;
end $$;
drop trigger if exists journal_before_trg on journal_entries;
create trigger journal_before_trg before insert or update on journal_entries for each row execute function journal_before();

create table if not exists fixed_assets (
  id            uuid primary key default gen_random_uuid(),
  code          text not null default '',
  name          text not null,
  category      text not null default 'furniture',   -- furniture | computers | leasehold | machinery
  location      text not null default '',
  custodian     uuid references members(id) on delete set null,   -- العهدة العينية
  purchase_date date not null default current_date,
  supplier      text not null default '',
  model         text not null default '',
  cost          numeric(14,2) not null default 0,
  salvage       numeric(14,2) not null default 0,
  rate          numeric(6,2) not null default 10,     -- نسبة الإهلاك السنوية (قسط ثابت)
  acc_dep       numeric(14,2) not null default 0,     -- مجمع الإهلاك حتى dep_until (يشمل رصيد الأصول القديمة عند إدخالها)
  dep_until     date,                                  -- آخر تاريخ رُحّل إليه الإهلاك
  maintenance   numeric(14,2) not null default 0,
  status        text not null default 'active' check (status in ('active','disposed')),
  disposed_at   date,
  disposal_reason text not null default '',
  voucher_id    uuid,
  notes         text not null default '',
  created_at    timestamptz not null default now()
);

create table if not exists custodies (
  id          uuid primary key default gen_random_uuid(),
  number      int,
  member_id   uuid references members(id) on delete set null,
  kind        text not null default 'temporary' check (kind in ('permanent','temporary')),
  purpose     text not null default '',
  amount      numeric(14,2) not null default 0,        -- المبلغ المصروف / سقف المستديمة
  opened_at   date not null default current_date,
  due_at      date,
  status      text not null default 'open' check (status in ('open','settled')),
  moves       jsonb not null default '[]'::jsonb,       -- [{date, kind:'expense'|'return'|'refill', amount, a, desc, url, entry}]
  created_by  uuid references members(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists bank_accounts (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  bank        text not null default '',
  iban        text not null default '',
  account_code text not null default '',
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists bank_recs (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null default my_org() references orgs(id) on delete cascade,
  account_code text not null,
  period      text not null,                            -- YYYY-MM
  statement_balance numeric(14,2) not null default 0,
  cleared     jsonb not null default '[]'::jsonb,       -- ["<entry id>:<line index>"]
  notes       text not null default '',
  status      text not null default 'draft' check (status in ('draft','approved')),
  prepared_by uuid references members(id) on delete set null,
  approved_by uuid references members(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique(org_id, account_code, period)
);

create table if not exists payroll_profiles (
  member_id   uuid primary key references members(id) on delete cascade,
  basic       numeric(12,2) not null default 0,
  housing     numeric(12,2) not null default 0,
  transport   numeric(12,2) not null default 0,
  other       numeric(12,2) not null default 0,
  saudi       boolean not null default true,
  iban        text not null default '',
  hired_at    date,
  active      boolean not null default true
);

create table if not exists payroll_runs (
  id          uuid primary key default gen_random_uuid(),
  period      text not null,                            -- YYYY-MM (فريد داخل الجمعيّة)
  lines       jsonb not null default '[]'::jsonb,
  total_net   numeric(14,2) not null default 0,
  status      text not null default 'draft' check (status in ('draft','approved','paid')),
  entry_id    uuid,
  pay_entry_id uuid,
  created_by  uuid references members(id) on delete set null,
  approved_by uuid references members(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ═══════════════ 5) محتوى الموقع (يُدار من النظام ويُقرأ علناً) ═══════════════
create table if not exists site_settings (
  org_id      uuid not null default my_org() references orgs(id) on delete cascade,
  key         text not null,
  value       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (org_id, key)
);

create table if not exists programs (
  id               uuid primary key default gen_random_uuid(),
  slug             text,
  title            text not null default '',
  axis             text not null default '',      -- مهاري | قيمي | معرفي
  audience         text not null default '',      -- الفئة المستهدفة
  summary          text not null default '',
  body             text not null default '',
  cover_url        text not null default '',
  status_label     text not null default '',      -- التسجيل مفتوح / قريباً / مكتمل
  registration_open boolean not null default false,
  register_url     text not null default '',      -- رابط خارجي اختياري (وإلا نموذج الموقع)
  start_date       date,
  duration         text not null default '',
  location         text not null default '',
  seats            text not null default '',
  partner          text not null default '',
  outcomes         jsonb not null default '[]'::jsonb,   -- [{title,text}]
  faqs             jsonb not null default '[]'::jsonb,   -- [{q,a}]
  gallery          jsonb not null default '[]'::jsonb,   -- [url]
  featured         boolean not null default false,
  published        boolean not null default true,
  sort             int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists news (
  id          uuid primary key default gen_random_uuid(),
  slug        text,
  title       text not null default '',
  excerpt     text not null default '',
  body        text not null default '',
  cover_url   text not null default '',
  date        date not null default current_date,
  program_id  uuid references programs(id) on delete set null,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists partners (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default '',
  logo_url    text not null default '',
  url         text not null default '',
  sort        int not null default 0,
  published   boolean not null default true
);

create table if not exists testimonials (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null default 'quote' check (kind in ('quote','story')),
  name        text not null default '',
  role        text not null default '',
  quote       text not null default '',
  program     text not null default '',
  photo_url   text not null default '',
  sort        int not null default 0,
  published   boolean not null default true
);

create table if not exists faqs (
  id          uuid primary key default gen_random_uuid(),
  question    text not null default '',
  answer      text not null default '',
  sort        int not null default 0,
  published   boolean not null default true
);

create table if not exists documents (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default '',
  category    text not null default 'reports',  -- reports | financials | policies | board | other
  year        text not null default '',
  url         text not null default '',
  sort        int not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists opportunities (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null default 'volunteer' check (kind in ('volunteer','job')),
  title       text not null default '',
  description text not null default '',
  location    text not null default '',
  commitment  text not null default '',   -- عدد الساعات / دوام
  deadline    date,
  is_open     boolean not null default true,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ═══════════════ 6) الوارد من الموقع ═══════════════
create table if not exists submissions (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('contact','volunteer','registration','partnership','support','job')),
  program_id  uuid references programs(id) on delete set null,
  ref_title   text not null default '',     -- اسم البرنامج/الفرصة وقت الإرسال
  name        text not null default '' check (length(name) <= 200),
  email       text not null default '' check (length(email) <= 200),
  phone       text not null default '' check (length(phone) <= 40),
  message     text not null default '' check (length(message) <= 4000),
  payload     jsonb not null default '{}'::jsonb,
  status      text not null default 'new' check (status in ('new','in_progress','done','archived')),
  notes       text not null default '',
  assigned_to uuid references members(id) on delete set null,
  converted   boolean not null default false,       -- حُوّل إلى سجل المستفيدين/المتطوعين
  created_at  timestamptz not null default now()
);
alter table submissions add column if not exists converted boolean not null default false;

create table if not exists subscribers (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (length(email) <= 200),
  name        text not null default '',
  source      text not null default 'website',
  subscribed  boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ═══════════════ 4ج) تطبيقات التشغيل (ERP) ═══════════════
-- عمود log في الجداول ذات الدورة: [{t: الإجراء, by: العضو, at: الوقت, note}] لتوثيق مسار الاعتماد
create table if not exists beneficiaries (
  id uuid primary key default gen_random_uuid(), name text not null, gender text not null default 'm', birth_year int,
  category text not null default 'secondary', phone text not null default '', guardian_phone text not null default '', city text not null default '',
  school text not null default '', consent boolean not null default true, source text not null default 'manual', notes text not null default '',
  created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists enrollments (
  id uuid primary key default gen_random_uuid(), beneficiary_id uuid references beneficiaries(id) on delete cascade, program_id uuid references programs(id) on delete set null,
  cohort text not null default '', status text not null default 'registered', hours numeric(8,1) not null default 0, attendance jsonb not null default '[]'::jsonb,
  pre_score numeric(5,1), post_score numeric(5,1), notes text not null default '', log jsonb not null default '[]'::jsonb,
  created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists volunteers (
  id uuid primary key default gen_random_uuid(), name text not null, gender text not null default 'm', phone text not null default '', email text not null default '',
  skills text not null default '', availability text not null default '', platform_id text not null default '', joined_at date default current_date,
  status text not null default 'active', notes text not null default '', created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists volunteer_hours (
  id uuid primary key default gen_random_uuid(), volunteer_id uuid references volunteers(id) on delete cascade, date date not null default current_date,
  program_id uuid references programs(id) on delete set null, event text not null default '', task text not null default '', hours numeric(5,1) not null default 0 check (hours between 0 and 12),
  supervisor uuid references members(id) on delete set null, status text not null default 'pending', approved_by uuid references members(id) on delete set null,
  log jsonb not null default '[]'::jsonb, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists hr_requests (
  id uuid primary key default gen_random_uuid(), member_id uuid references members(id) on delete cascade, kind text not null default 'annual',
  from_date date, to_date date, days int, amount numeric(12,2), reason text not null default '', attachment_url text not null default '',
  status text not null default 'pending_manager', log jsonb not null default '[]'::jsonb, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists hr_docs (
  id uuid primary key default gen_random_uuid(), member_id uuid references members(id) on delete cascade, kind text not null default 'contract', number text not null default '',
  issued date, expiry date, url text not null default '', notes text not null default '', created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
-- التقويم المشترك (مواعيد الجمعية والبرامج والاجتماعات) — المواعيد الشخصية تبقى في مساحة كل موظف
create table if not exists org_events (
  id uuid primary key default gen_random_uuid(), title text not null, start timestamptz not null, "end" timestamptz, all_day boolean not null default false,
  calendar text not null default 'org', location text not null default '', notes text not null default '', url text not null default '', dept text not null default '',
  repeat text not null default 'none', repeat_until date, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists hr_profiles (
  id uuid primary key default gen_random_uuid(), member_id uuid unique references members(id) on delete cascade, national_id text not null default '', nationality text not null default '',
  birth_date date, hire_date date, contract_type text not null default 'full', contract_end date, probation_end date, qualification text not null default '',
  phone2 text not null default '', address text not null default '', notes text not null default '', created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists hr_reviews (
  id uuid primary key default gen_random_uuid(), member_id uuid references members(id) on delete cascade, period text not null default '', reviewer uuid references members(id) on delete set null,
  scores jsonb not null default '[]'::jsonb, strengths text not null default '', improve text not null default '', goals text not null default '', status text not null default 'draft',
  log jsonb not null default '[]'::jsonb, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists hr_cases (
  id uuid primary key default gen_random_uuid(), member_id uuid references members(id) on delete cascade, kind text not null default 'on', date date, items jsonb not null default '[]'::jsonb,
  notes text not null default '', status text not null default 'open', log jsonb not null default '[]'::jsonb, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(), name text not null, category text not null default '', contact text not null default '', phone text not null default '', email text not null default '',
  cr text not null default '', vat text not null default '', iban text not null default '', rating int, approved boolean not null default true, approved_year text not null default '',
  notes text not null default '', created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists purchase_requests (
  id uuid primary key default gen_random_uuid(), number int, title text not null, dept text not null default '', program_id uuid references programs(id) on delete set null,
  needed_by date, items jsonb not null default '[]'::jsonb, est_total numeric(14,2), category text not null default 'prog_exp', quotes jsonb not null default '[]'::jsonb,
  supplier text not null default '', award_amount numeric(14,2), receipt_url text not null default '', po_number text not null default '', ordered_at date,
  voucher_id uuid, notes text not null default '', status text not null default 'request', requested_by uuid references members(id) on delete set null,
  log jsonb not null default '[]'::jsonb, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists meetings (
  id uuid primary key default gen_random_uuid(), body text not null default 'board', number text not null default '', date date, location text not null default '',
  attendees jsonb not null default '[]'::jsonb, quorum boolean not null default false, agenda text not null default '', minutes_url text not null default '',
  status text not null default 'planned', log jsonb not null default '[]'::jsonb, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists decisions (
  id uuid primary key default gen_random_uuid(), meeting_id uuid references meetings(id) on delete cascade, number text not null default '', text text not null default '',
  owner uuid references members(id) on delete set null, due date, status text not null default 'open', followup text not null default '',
  log jsonb not null default '[]'::jsonb, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists compliance (
  id uuid primary key default gen_random_uuid(), title text not null, ref text not null default '', due date not null, recur text not null default 'yearly',
  owner uuid references members(id) on delete set null, evidence_url text not null default '', notes text not null default '', status text not null default 'open',
  log jsonb not null default '[]'::jsonb, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists disclosures (
  id uuid primary key default gen_random_uuid(), member_id uuid references members(id) on delete set null, name text not null default '', capacity text not null default '',
  year int not null default extract(year from now())::int, has_conflict boolean not null default false, details text not null default '', signed_at date default current_date,
  created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists grants (
  id uuid primary key default gen_random_uuid(), title text not null, donor_id uuid references donors(id) on delete set null, program_id uuid references programs(id) on delete set null,
  amount_requested numeric(14,2), amount_approved numeric(14,2), status text not null default 'drafting', submitted_at date, start_date date, end_date date,
  restricted boolean not null default true, reports jsonb not null default '[]'::jsonb, agreement_url text not null default '', owner uuid references members(id) on delete set null,
  notes text not null default '', log jsonb not null default '[]'::jsonb, created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists partnerships (
  id uuid primary key default gen_random_uuid(), partner text not null, kind text not null default '', scope text not null default '', signed_at date, expiry date,
  owner uuid references members(id) on delete set null, url text not null default '', status text not null default 'active',
  created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());
create table if not exists correspondence (
  id uuid primary key default gen_random_uuid(), direction text not null default 'out' check (direction in ('in','out')), number int, date date not null default current_date,
  party text not null default '', subject text not null default '', body text not null default '', ref_number text not null default '', dept text not null default '',
  assigned_to uuid references members(id) on delete set null, url text not null default '', status text not null default 'open',
  created_by uuid references members(id) on delete set null, created_at timestamptz not null default now());

-- ═══════════════ 7) سياسات الأمان (RLS) ═══════════════
do $$ declare t text; begin
  foreach t in array array['members','app_state','org_tasks','task_comments','resources','donors','vouchers','budgets',
    'accounts','fiscal_years','journal_entries','fixed_assets','custodies','bank_accounts','bank_recs','payroll_profiles','payroll_runs',
    'org_events','beneficiaries','enrollments','volunteers','volunteer_hours','hr_requests','hr_docs','hr_profiles','hr_reviews','hr_cases','suppliers','purchase_requests','meetings','decisions','compliance','disclosures','grants','partnerships','correspondence',
    'site_settings','programs','news','partners','testimonials','faqs','documents','opportunities','submissions','subscribers']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;

-- حذف السياسات القديمة قبل إعادة إنشائها (لإعادة التشغيل بأمان)
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname='public' loop
    execute format('drop policy if exists %I on %I', r.policyname, r.tablename);
  end loop;
end $$;

-- الفريق: كل عضو يرى زملاءه (للإسناد)، والمدير وحده يعدّل
create policy members_read  on members for select using (my_member_id() is not null or user_id = auth.uid());
create policy members_admin on members for all using (is_admin()) with check (is_admin());

-- المساحة الشخصية: صاحبها فقط
create policy state_owner on app_state for all using (owner = auth.uid()) with check (owner = auth.uid());

-- المهام: المدير التنفيذي يرى الكل، وكل موظف يرى مهام قسمه ومهامه المسندة إليه
create policy tasks_read on org_tasks for select using (
  has_app('tasks') and (is_admin() or dept = my_dept()
    or assignee = my_member_id() or created_by = my_member_id()));
create policy tasks_insert on org_tasks for insert with check (has_app('tasks'));
create policy tasks_update on org_tasks for update using (
  is_admin() or assignee = my_member_id() or created_by = my_member_id()
  or (is_manager() and dept = my_dept()));
create policy tasks_delete on org_tasks for delete using (
  is_admin() or created_by = my_member_id() or (is_manager() and dept = my_dept()));

create policy comments_read   on task_comments for select using (exists(select 1 from org_tasks t where t.id = task_id));
create policy comments_insert on task_comments for insert with check (has_app('tasks') and author = my_member_id());
create policy comments_delete on task_comments for delete using (is_admin() or author = my_member_id());

create policy res_read   on resources for select using (has_app('library'));
create policy res_insert on resources for insert with check (has_app('library'));
create policy res_update on resources for update using (is_admin() or created_by = my_member_id());
create policy res_delete on resources for delete using (is_admin() or created_by = my_member_id());

-- المالية
create policy donors_all   on donors   for all using (has_app('finance') or has_app('donors')) with check (has_app('finance') or has_app('donors'));
create policy vouchers_read on vouchers for select using (has_app('finance') or has_app('reports') or created_by = my_member_id());
create policy vouchers_ins  on vouchers for insert with check (my_member_id() is not null);   -- غير المالية: طلب صرف فقط (يفرضه الـtrigger)
create policy vouchers_upd  on vouchers for update using (has_app('finance') or (created_by = my_member_id() and status = 'request'));
create policy vouchers_del  on vouchers for delete using (is_admin() or (has_app('finance') and status in ('draft','rejected'))
  or (created_by = my_member_id() and status = 'request'));
create policy budgets_read  on budgets for select using (has_app('finance') or has_app('reports'));
create policy budgets_write on budgets for all using (has_app('finance')) with check (has_app('finance'));

-- المحاسبة: القراءة للمالية والتقارير، والكتابة للمالية؛ الترحيل والإلغاء لمراجِع المالية؛ الإقفال للمدير التنفيذي
create policy acc_read  on accounts for select using (has_app('finance') or has_app('reports'));
create policy acc_write on accounts for all using (has_app('finance')) with check (has_app('finance'));
create policy fy_read   on fiscal_years for select using (has_app('finance') or has_app('reports'));
create policy fy_write  on fiscal_years for all using (is_admin()) with check (is_admin());
create policy je_read   on journal_entries for select using (has_app('finance') or has_app('reports'));
create policy je_ins    on journal_entries for insert with check (has_app('finance') and (status = 'draft' or can_review_finance() or source in ('voucher','custody')));
create policy je_upd    on journal_entries for update using (has_app('finance') and (status = 'draft' or can_review_finance()));
create policy je_del    on journal_entries for delete using (has_app('finance') and status = 'draft');
do $$ declare t text; begin
  foreach t in array array['fixed_assets','custodies','bank_accounts','bank_recs','payroll_runs'] loop
    execute format('create policy %I on %I for select using (has_app(''finance'') or has_app(''reports''))', t || '_read', t);
    execute format('create policy %I on %I for all using (has_app(''finance'')) with check (has_app(''finance''))', t || '_write', t);
  end loop;
end $$;
-- الرواتب الفردية حساسة: المالية والمدير التنفيذي فقط، والموظف يرى سجله
create policy pp_read  on payroll_profiles for select using (has_app('finance') or member_id = my_member_id());
create policy pp_write on payroll_profiles for all using (can_review_finance()) with check (can_review_finance());

-- تطبيقات التشغيل: كل سجل لصاحب التطبيق، والمدير التنفيذي يرى الكل (has_app يشمل المدير)
do $$ declare r record; begin
  for r in select * from (values ('beneficiaries','beneficiaries'),('enrollments','beneficiaries'),('volunteers','volunteers'),('volunteer_hours','volunteers'),
    ('hr_docs','hr'),('hr_cases','hr'),('suppliers','procurement'),('meetings','governance'),('decisions','governance'),('compliance','governance'),
    ('grants','grants'),('partnerships','grants'),('correspondence','mail')) v(t, app) loop
    execute format('create policy %I on %I for all using (has_app(%L)) with check (has_app(%L))', r.t || '_app', r.t, r.app, r.app);
  end loop;
end $$;
-- طلبات الشراء: الإدارة الطالبة تنشئ وتتابع، والمشتريات والمالية تديران الدورة
create policy pr_read  on purchase_requests for select using (has_app('procurement') or has_app('finance') or requested_by = my_member_id() or dept = my_dept());
create policy pr_ins   on purchase_requests for insert with check (my_member_id() is not null);
create policy pr_upd   on purchase_requests for update using (has_app('procurement') or has_app('finance') or is_admin() or (requested_by = my_member_id() and status = 'request'));
create policy pr_del   on purchase_requests for delete using (is_admin() or (requested_by = my_member_id() and status = 'request'));
-- طلبات الموظفين: الموظف يرى طلباته، والمدير المباشر يرى طلبات إدارته، والموارد البشرية الكل
create policy hrq_read on hr_requests for select using (member_id = my_member_id() or has_app('hr') or (is_manager() and (select dept from members where id = member_id) = my_dept()));
create policy hrq_ins  on hr_requests for insert with check (member_id = my_member_id() or has_app('hr'));
create policy hrq_upd  on hr_requests for update using (member_id = my_member_id() or has_app('hr') or (is_manager() and (select dept from members where id = member_id) = my_dept()));
create policy hrq_del  on hr_requests for delete using (has_app('hr'));
-- التقويم المشترك: يراه كل الفريق، ويعدّل الحدث منشئه أو المديرون
create policy ev_read on org_events for select using (my_member_id() is not null);
create policy ev_ins  on org_events for insert with check (my_member_id() is not null);
create policy ev_upd  on org_events for update using (created_by = my_member_id() or is_manager());
create policy ev_del  on org_events for delete using (created_by = my_member_id() or is_manager());
-- ملف الموظف: الموارد البشرية تدير، والموظف يرى ملفه ووثائقه
create policy hrp_read on hr_profiles for select using (has_app('hr') or member_id = my_member_id());
create policy hrp_write on hr_profiles for all using (has_app('hr')) with check (has_app('hr'));
create policy hrd_self on hr_docs for select using (member_id = my_member_id());
-- التقييم: الموارد البشرية والمقيّم، والموظف يرى تقييمه بعد اعتماده ويؤكد اطلاعه
create policy rev_read on hr_reviews for select using (has_app('hr') or reviewer = my_member_id() or (member_id = my_member_id() and status <> 'draft'));
create policy rev_ins on hr_reviews for insert with check (has_app('hr') or is_manager());
create policy rev_upd on hr_reviews for update using (has_app('hr') or reviewer = my_member_id() or (member_id = my_member_id() and status = 'submitted'));
-- إقرارات تعارض المصالح: كل موظف يقدّم إقراره ويراه، والحوكمة ترى الكل
create policy disc_read on disclosures for select using (member_id = my_member_id() or has_app('governance'));
create policy disc_ins  on disclosures for insert with check (member_id = my_member_id() or has_app('governance'));
create policy disc_upd  on disclosures for update using (member_id = my_member_id() or has_app('governance'));

-- محتوى الموقع: قراءة عامة للمنشور، والكتابة لمن عنده «site»
create policy settings_public on site_settings for select using (true);
create policy settings_write  on site_settings for all using (has_app('site')) with check (has_app('site'));

create policy programs_public on programs for select using (published or has_app('site') or has_app('programs'));
create policy programs_write  on programs for all using (has_app('site') or has_app('programs')) with check (has_app('site') or has_app('programs'));

create policy news_public on news for select using (published or has_app('site'));
create policy news_write  on news for all using (has_app('site')) with check (has_app('site'));

create policy partners_public on partners for select using (published or has_app('site'));
create policy partners_write  on partners for all using (has_app('site')) with check (has_app('site'));

create policy testi_public on testimonials for select using (published or has_app('site'));
create policy testi_write  on testimonials for all using (has_app('site')) with check (has_app('site'));

create policy faqs_public on faqs for select using (published or has_app('site'));
create policy faqs_write  on faqs for all using (has_app('site')) with check (has_app('site'));

create policy docs_public on documents for select using (published or has_app('site'));
create policy docs_write  on documents for all using (has_app('site')) with check (has_app('site'));

create policy opp_public on opportunities for select using (published or has_app('site'));
create policy opp_write  on opportunities for all using (has_app('site')) with check (has_app('site'));

-- الوارد: أي زائر يرسل (حالة new فقط)، والقراءة لمن عنده «inbox»
create policy sub_insert_public on submissions for insert with check (status = 'new' and notes = '' and assigned_to is null);
create policy sub_read   on submissions for select using (has_app('inbox') or has_app('beneficiaries') or has_app('volunteers'));
create policy sub_update on submissions for update using (has_app('inbox') or has_app('beneficiaries') or has_app('volunteers'));
create policy sub_delete on submissions for delete using (is_admin());

create policy subs_insert_public on subscribers for insert with check (subscribed = true);
create policy subs_read   on subscribers for select using (has_app('newsletter'));
create policy subs_write  on subscribers for update using (has_app('newsletter'));
create policy subs_delete on subscribers for delete using (has_app('newsletter'));

-- الصلاحيات الأساسية للأدوار
grant usage on schema public to anonymous, authenticated;
grant select on site_settings, programs, news, partners, testimonials, faqs, documents, opportunities to anonymous;
grant insert on submissions, subscribers to anonymous;
grant all on all tables in schema public to authenticated;
grant execute on all functions in schema public to anonymous, authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ═══════════════ 8) تخزين الصور ═══════════════
-- في Neon Object Storage (حاوية media) عبر الدالّة api: تتحقّق من الجلسة وتكتب تحت مجلّد جمعيّتك فقط.


-- ═══════════════════════════════════════════════════════════════════════
-- 9) تعدّد الجمعيّات (Multi-tenant) — العزل والاشتراك
-- ═══════════════════════════════════════════════════════════════════════

-- (أ) org_id في كلّ جدول، افتراضه جمعيّة الداخل — النظام لا يرسله
do $$ declare t text; begin
  foreach t in array array['app_state','org_tasks','task_comments','resources','donors','budgets',
    'accounts','fixed_assets','custodies','bank_accounts','bank_recs','payroll_profiles','payroll_runs',
    'org_events','beneficiaries','enrollments','volunteers','volunteer_hours','hr_requests','hr_docs','hr_profiles','hr_reviews','hr_cases','suppliers','purchase_requests','meetings','decisions','compliance','disclosures','grants','partnerships','correspondence',
    'programs','news','partners','testimonials','faqs','documents','opportunities','submissions','subscribers']
  loop
    execute format('alter table %I add column if not exists org_id uuid not null default my_org() references orgs(id) on delete cascade', t);
  end loop;
  foreach t in array array['members','app_state','org_tasks','task_comments','resources','donors','vouchers','budgets',
    'accounts','fiscal_years','journal_entries','fixed_assets','custodies','bank_accounts','bank_recs','payroll_profiles','payroll_runs',
    'org_events','beneficiaries','enrollments','volunteers','volunteer_hours','hr_requests','hr_docs','hr_profiles','hr_reviews','hr_cases','suppliers','purchase_requests','meetings','decisions','compliance','disclosures','grants','partnerships','correspondence',
    'site_settings','programs','news','partners','testimonials','faqs','documents','opportunities','submissions','subscribers']
  loop
    execute format('create index if not exists %I on %I(org_id)', t || '_org_idx', t);
  end loop;
end $$;

-- القيود الفريدة الأصليّة صارت داخل الجمعيّة
create unique index if not exists accounts_org_code_uq     on accounts(org_id, code);
create unique index if not exists payroll_runs_org_uq      on payroll_runs(org_id, period);
create unique index if not exists programs_org_slug_uq     on programs(org_id, slug);
create unique index if not exists news_org_slug_uq         on news(org_id, slug);
create unique index if not exists subscribers_org_email_uq on subscribers(org_id, lower(email));

-- (ب) سياسات مقيِّدة: تُضاف (AND) فوق سياسات الصلاحيات الأصليّة
-- القراءة: جمعيّتك فقط. الكتابة: جمعيّتك فقط، وبشرط اشتراك سارٍ (عدا مساحتك الشخصيّة app_state).
do $$ declare t text; pub text[] := array['site_settings','programs','news','partners','testimonials','faqs','documents','opportunities'];
  anon_ins text[] := array['submissions','subscribers'];
begin
  foreach t in array array['members','app_state','org_tasks','task_comments','resources','donors','vouchers','budgets',
    'accounts','fiscal_years','journal_entries','fixed_assets','custodies','bank_accounts','bank_recs','payroll_profiles','payroll_runs',
    'org_events','beneficiaries','enrollments','volunteers','volunteer_hours','hr_requests','hr_docs','hr_profiles','hr_reviews','hr_cases','suppliers','purchase_requests','meetings','decisions','compliance','disclosures','grants','partnerships','correspondence',
    'site_settings','programs','news','partners','testimonials','faqs','documents','opportunities','submissions','subscribers']
  loop
    -- قراءة: محتوى الموقع العامّ يقرؤه الزائر (السياسة الأصليّة تشترط «منشور»)، والباقي لأعضاء الجمعيّة فقط
    if t = any(pub) then
      execute format('create policy %I on %I as restrictive for select using (org_id = (select my_org()) or (select my_org()) is null)', t || '_tenant_r', t);
    else
      execute format('create policy %I on %I as restrictive for select using (org_id = (select my_org()))', t || '_tenant_r', t);
    end if;
    -- إدراج: نماذج الموقع العامّة يرسلها الزائر مع org_id الجمعيّة
    if t = any(anon_ins) then
      execute format('create policy %I on %I as restrictive for insert with check ((org_id = (select my_org()) and (select org_active())) or auth.uid() is null)', t || '_tenant_i', t);
    elsif t = 'app_state' then
      execute format('create policy %I on %I as restrictive for insert with check (org_id = (select my_org()))', t || '_tenant_i', t);
    else
      execute format('create policy %I on %I as restrictive for insert with check (org_id = (select my_org()) and (select org_active()))', t || '_tenant_i', t);
    end if;
    if t = 'app_state' then
      execute format('create policy %I on %I as restrictive for update using (org_id = (select my_org())) with check (org_id = (select my_org()))', t || '_tenant_u', t);
      execute format('create policy %I on %I as restrictive for delete using (org_id = (select my_org()))', t || '_tenant_d', t);
    else
      execute format('create policy %I on %I as restrictive for update using (org_id = (select my_org()) and (select org_active())) with check (org_id = (select my_org()))', t || '_tenant_u', t);
      execute format('create policy %I on %I as restrictive for delete using (org_id = (select my_org()) and (select org_active()))', t || '_tenant_d', t);
    end if;
  end loop;
end $$;

-- الجمعيّة والمدفوعات: قراءة فقط لأعضائها؛ لا كتابة مباشرة (الدوالّ أدناه + الدالّة الحافّة)
alter table orgs enable row level security;
alter table org_payments enable row level security;
create policy orgs_read on orgs for select using (id = (select my_org()));
create policy pay_read  on org_payments for select using (org_id = (select my_org()) and is_admin());
revoke insert, update, delete on orgs, org_payments from anonymous, authenticated;
revoke all on orgs, org_payments from anonymous;

-- (ج) تسجيل جمعيّة جديدة: الحساب الجديد يصير مديرها التنفيذي، وتبدأ التجربة المجانيّة
create or replace function create_org(org_name text, admin_name text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); em text := my_email(); oid uuid;
begin
  if uid is null then raise exception 'سجّل الدخول أولاً'; end if;
  if exists (select 1 from members where user_id = uid) then raise exception 'حسابك مرتبط بجمعيّة مسبقاً'; end if;
  org_name := btrim(coalesce(org_name, ''));
  if length(org_name) < 2 or length(org_name) > 120 then raise exception 'اسم الجمعيّة غير صالح'; end if;
  -- حدّ بسيط ضدّ الإغراق: ٣ جمعيّات لكلّ حساب على الأكثر (لو حُذفت عضويّته وعاد)
  if (select count(*) from orgs where created_by = uid) >= 3 then raise exception 'تجاوزت عدد الجمعيّات المسموح للحساب'; end if;
  insert into orgs (name, created_by, profile) values (org_name, uid, jsonb_build_object('email', coalesce(em, '')))
  returning id into oid;
  insert into members (org_id, user_id, email, name, title, dept, role)
  values (oid, uid, coalesce(em, ''), left(btrim(coalesce(nullif(admin_name, ''), 'المدير التنفيذي')), 120), 'المدير التنفيذي', 'exec', 'admin');
  return oid;
end $$;
revoke execute on function create_org(text, text) from anonymous;

-- بيانات الجمعيّة (الاسم والترخيص والبنك…) — للمدير التنفيذي، ولا تمسّ حقول الاشتراك
create or replace function update_org_profile(org_name text, org_profile jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'بيانات الجمعيّة يعدّلها المدير التنفيذي'; end if;
  if not org_active() then raise exception 'انتهى الاشتراك — جدّد للتعديل'; end if;
  org_name := btrim(coalesce(org_name, ''));
  if length(org_name) < 2 or length(org_name) > 120 then raise exception 'اسم الجمعيّة غير صالح'; end if;
  if org_profile is null or jsonb_typeof(org_profile) <> 'object' or length(org_profile::text) > 20000 then raise exception 'بيانات غير صالحة'; end if;
  update orgs set name = org_name, profile = org_profile where id = my_org();
end $$;
revoke execute on function update_org_profile(text, jsonb) from anonymous;

-- تمديد الاشتراك سنة — للدالّة الحافّة فقط (مفتاح الخدمة)، بعد تأكيد الدفع من تلر
create or replace function extend_org_subscription(p_ref text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare p org_payments; until_ts timestamptz;
begin
  select * into p from org_payments where ref = p_ref for update;
  if not found then raise exception 'طلب دفع غير موجود'; end if;
  if p.status = 'paid' then select paid_until into until_ts from orgs where id = p.org_id; return until_ts; end if;
  update org_payments set status = 'paid', paid_at = now() where id = p.id;
  update orgs set paid_until = greatest(coalesce(paid_until, now()), now()) + interval '1 year'
   where id = p.org_id returning paid_until into until_ts;
  return until_ts;
end $$;
revoke execute on function extend_org_subscription(text) from public, anonymous, authenticated;
-- لا منح: تستدعيها الدالّة api بدور المالك (neondb_owner) بعد تأكيد الدفع من تلر.

-- (د) فروق Neon: الدوالّ الجديدة وصلاحيّاتها
revoke execute on function claim_membership() from public, anonymous;
grant execute on function claim_membership() to authenticated;
revoke execute on function my_email(), my_email_verified() from public, anonymous;
grant execute on function my_email(), my_email_verified() to authenticated;
