-- «رسائل واتساب» في اللوحة (public/app/js/32-outreach.js): جهات نراسلها، ورسائلها وحالة إرسالها.
-- مالك فقط. ⚠️ الريبو عامّ: البيانات نفسها (الأسماء والأرقام والنصوص) في القاعدة وحدها، لا تُكتب هنا.
create table if not exists public.outreach(
  id text primary key, campaign text not null default '', pos int not null default 0,
  sale_id text,                              -- عرض السعر في S.sales
  name text not null, city text not null default '', phone text not null default '', email text not null default '',
  site text not null default '',             -- رابط النموذج، وصورته site||'og.jpg'
  links jsonb not null default '[]',         -- [{t,u}]
  msgs jsonb not null default '[]',          -- [الأولى، بعد ٣ أيام، بعد ١٠ أيام]
  mail jsonb,                                -- {subject, body}
  notes jsonb not null default '[]',
  sent jsonb not null default '[]',          -- [{at,via:wa|mail,step}]
  reply text not null default '',            -- '' | yes | no
  updated_at timestamptz not null default now());
alter table public.outreach enable row level security;
revoke all on public.outreach from anon;
grant select, insert, update, delete on public.outreach to authenticated;
drop policy if exists outreach_owner on public.outreach;
create policy outreach_owner on public.outreach for all to authenticated
  using ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'ibrahimsaud25@gmail.com');
