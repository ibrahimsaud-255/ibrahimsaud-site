-- ╔══════════════════════════════════════════════════════════════════════╗
-- ║  منصّة الدورة (/course/learn/) — ١٢ ديسمبر ٢٠٢٦                         ║
-- ║                                                                        ║
-- ║  الدروس والتقدّم تقرأها وتكتبها الدالّة الحافّة «course» وحدها           ║
-- ║  (مفتاح الخدمة)، والمالك من لوحته. لا قراءة عامّة: محتوى الدرس (البرومت، ║
-- ║  الأسئلة، رقم الفيديو) للمشتري فقط.                                     ║
-- ║                                                                        ║
-- ║  الدخول = نفس جلسة «حسابي» (shop_logins + HMAC). المشتري = طلب مدفوع    ║
-- ║  لصنف ai-idea-to-launch[@…]، أو صفّ في course_access (هديّة/مالك/مختبِر). ║
-- ║  الفيديو على Bunny Stream (رابط تضمين موقّع ينتهي)، والملفّات في حاوية   ║
-- ║  course-files الخاصّة (روابط موقّعة قصيرة).                              ║
-- ╚══════════════════════════════════════════════════════════════════════╝

create table if not exists public.course_lessons (
  id         text primary key,                 -- "0.1"، "ر١"، "س١"
  ord        int  not null,
  unit       text not null,                    -- عنوان الوحدة
  title      text not null,
  kind       text not null default 'lesson',   -- lesson | trip
  video      text,                             -- Bunny video GUID
  dur        int,                              -- ثوانٍ
  body       jsonb not null default '{}'::jsonb,
  -- body = { task:{t,out,steps[],prompt}, files:[{id,name,d,path}], links:[{t,u,d,check}], quiz:[{t,q,o[],a,why}] }
  published  boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.course_access (
  email      text primary key,                 -- بأحرف صغيرة
  role       text not null default 'student',  -- student | tester | owner (الأخيران يشوفون غير المنشور)
  note       text,
  created_at timestamptz not null default now()
);

create table if not exists public.course_progress (
  email      text not null,
  lesson     text not null references public.course_lessons(id) on delete cascade,
  done       boolean not null default false,
  pos        real not null default 0,          -- آخر ثانية وصلها
  answers    jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (email, lesson)
);

alter table public.course_lessons  enable row level security;
alter table public.course_access   enable row level security;
alter table public.course_progress enable row level security;

-- المالك فقط (نفس قاعدة lockdown_owner_only_policies)؛ الدالّة تتجاوز RLS بمفتاح الخدمة.
drop policy if exists course_lessons_owner  on public.course_lessons;
drop policy if exists course_access_owner   on public.course_access;
drop policy if exists course_progress_owner on public.course_progress;
create policy course_lessons_owner  on public.course_lessons  for all
  using ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com') with check ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com');
create policy course_access_owner   on public.course_access   for all
  using ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com') with check ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com');
create policy course_progress_owner on public.course_progress for all
  using ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com') with check ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com');

-- ملفّات تحت الفيديو (PDF وقوالب): حاوية خاصّة، تُقرأ بروابط موقّعة من الدالّة فقط.
insert into storage.buckets (id, name, public, file_size_limit)
values ('course-files', 'course-files', false, 52428800)
on conflict (id) do nothing;

-- أسرار الدالّة (Bunny + رمز رفع الملفّات): بلا أيّ سياسة = لا يقرأها إلّا مفتاح الخدمة.
create table if not exists public.course_config (k text primary key, v text not null);
alter table public.course_config enable row level security;
