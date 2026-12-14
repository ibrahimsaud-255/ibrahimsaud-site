-- ═══════════════════════════════════════════════════════════════════════
-- بنك أسئلة الألعاب (من «حروف ودروس» — ملك إبراهيم): المنهج (MCQ) + الثقافيّ العامّ (إجابة قصيرة بحرفها)
-- مشترك بين الجمعيّات، **لا يُقرأ مباشرة** (RLS بلا سياسات): يُسحب منه عبر api.ts فقط
-- (POST /season/questions برمز المشرف) — حتى لا يُنزَّل البنك كاملاً، ومنه كتب حروف المدفوعة.
-- الاستيراد: node scripts/import-questions.mjs <staging|production> <qs.jsonl>
-- ═══════════════════════════════════════════════════════════════════════
create table if not exists game_questions (
  id text primary key, src text not null check (src in ('curriculum','cultural')),
  book text not null default '', grade int not null default 0, subject text not null default '', subj_ar text not null default '', sem int not null default 0,
  chapter text not null default '', letter text not null default '', q text not null, opts jsonb, ci int, ans text not null default '',
  topic text not null default '', diff text not null default 'medium');
create index if not exists game_questions_src_idx on game_questions(src, grade, subject);
create index if not exists game_questions_letter_idx on game_questions(src, letter);
alter table game_questions enable row level security;
revoke all on game_questions from anonymous, authenticated;
