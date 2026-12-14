-- البرامج الأسبوعيّة المستمرّة طوال السنة (بجانب البرنامج الصيفيّ):
--   season_schedule.repeat_dow ← نشاط يتكرّر كلّ أسبوع في هذا اليوم (٠ الأحد … ٦ السبت) ابتداءً من day
--   season_schedule.kind       ← '' نشاط عاديّ · 'trip' رحلة (المدينة، مكّة، أبها…) تُبرز في «جوّالي»
--   seasons.settings.kind       ← 'summer' | 'year' (يحدّده «موسم جديد»)
-- يُطبَّق قبل season-wallet.sql (الذي يقرأ العمودين):  node scripts/sql.mjs staging -f db/season-year.sql
alter table season_schedule add column if not exists repeat_dow int check (repeat_dow is null or repeat_dow between 0 and 6);
alter table season_schedule add column if not exists kind text not null default '' check (kind in ('', 'trip'));
create index if not exists season_schedule_repeat_idx on season_schedule(season_id, repeat_dow) where repeat_dow is not null;
