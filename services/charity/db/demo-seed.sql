-- جمعيّة تجريبيّة كاملة لعرض «نظام الجمعيات الشبابية» على الإنتاج — بيانات وهميّة (لا أشخاص حقيقيّون)
-- المدير: بريد :admin_email (يربطه claim_membership حين ينشئ كلمة مروره ويؤكّد بريده)
-- قابلة للإعادة: تحذف الجمعيّة التجريبيّة السابقة بالرابط shabab-demo ثمّ تبنيها من جديد.
--   node scripts/sql.mjs production -f db/demo-seed.sql
do $$
declare
  admin_email text := 'ibrahimsaud25@gmail.com';
  oid uuid; sid uuid; mid uuid; stid uuid; i int; d int; k int;
  teams jsonb := '[{"id":"t1","name":"الأخضر","color":"#16A34A"},{"id":"t2","name":"الأحمر","color":"#DC2626"},{"id":"t3","name":"الأزرق","color":"#2563EB"},{"id":"t4","name":"البرتقاليّ","color":"#EA580C"}]';
  first text[] := array['محمد','عبدالله','فهد','سلمان','نواف','يزن','بدر','مشاري','تركي','ريان','عمر','خالد','سعد','فيصل','ماجد','زياد','حمد','راشد','سلطان','عبدالعزيز','إبراهيم','يوسف','أنس','حسن'];
  last text[] := array['الحربي','العتيبي','القحطاني','الدوسري','الشمري','المطيري','الغامدي','الزهراني','العنزي','الخالدي','السبيعي','البقمي'];
  stages text[] := array['ابتدائي','متوسط','ثانوي'];
  grades text[] := array['الخامس الابتدائيّ','الثاني المتوسّط','الأوّل الثانويّ'];
  reasons text[] := array['حضور','مشاركة','فوز في مسابقة','انضباط','تعاون','إبداع'];
  today date := (now() at time zone 'Asia/Riyadh')::date;
begin
  delete from orgs where slug = 'shabab-demo';
  insert into orgs(name, slug, paid_until, trial_ends, profile) values ('جمعيّة الشباب التجريبيّة', 'shabab-demo', now() + interval '1 year', now() + interval '14 days',
    jsonb_build_object('shortName', 'الشباب التجريبيّة', 'brandColor', '#1003BD', 'city', 'الأحساء', 'region', 'eastern', 'field', 'تنمويّ — بناء شخصيّة الشباب',
      'audience', 'الطلاب من الابتدائيّ إلى الثانويّ وأسرهم', 'vision', 'شبابٌ واعٍ يبني وطنه بقيمه ومهاراته',
      'mission', 'نصمّم برامج صيفيّة وأسبوعيّة تجمع القيم والمهارة والمتعة، بشراكة مع الأسر والمدارس',
      'values', 'الأمانة، الإتقان، روح الفريق، خدمة المجتمع', 'goals', jsonb_build_array('تنمية مهارات ٥٠٠ شابّ سنوياً', 'تعزيز القيم والهويّة الوطنيّة', 'شراكات مع ١٠ جهات تعليميّة'),
      'license', '١٢٣٤', 'supervisor', 'وزارة الموارد البشريّة والتنمية الاجتماعيّة', 'execTitle', 'المدير التنفيذي', 'execName', 'إبراهيم سعود',
      'phone', '0500000000', 'email', 'demo@shabab.example', 'complaints', 'demo@shabab.example', 'boardSize', 5, 'termNo', 1))
  returning id into oid;
  insert into members(org_id, email, name, title, role, active) values (oid, admin_email, 'إبراهيم سعود', 'المدير التنفيذي', 'admin', true);
  -- الموقع العامّ ومحتواه
  insert into site_settings(org_id, key, value) values (oid, 'site', '{"published":true,"template":"sahifa","color":"#1003BD"}');
  insert into programs(org_id, slug, title, axis, audience, summary, status_label, registration_open, start_date, duration, location, seats, featured, published, sort) values
    (oid, 'summer-club', 'النادي الصيفيّ ١٤٤٨', 'القيم والمهارات', 'من الخامس الابتدائيّ إلى الثالث الثانويّ', 'أربعة أسابيع من المسابقات والرحلات والدورات — فرق ملوّنة وبنك عملات ومتجر.', 'التسجيل مفتوح', true, today - 5, '٤ أسابيع', 'الأحساء', '١٥٠ مقعداً', true, true, 1),
    (oid, 'photo-lab', 'معمل التصوير بالجوال', 'المهارات الرقميّة', 'المتوسّط والثانويّ', 'ورش عمليّة في التصوير وصناعة المحتوى بمعايير احترافيّة.', 'قريباً', false, today + 20, '٣ أيّام', 'مقرّ الجمعيّة', '٢٠ مقعداً', false, true, 2),
    (oid, 'volunteer', 'برنامج التطوّع الشبابيّ', 'خدمة المجتمع', 'الثانويّ والجامعيّ', 'فرص تطوّع بساعات معتمدة وشهادات.', 'مستمرّ', true, today - 30, 'طوال العام', 'الأحساء', 'مفتوح', false, true, 3);
  insert into news(org_id, slug, title, excerpt, date, published) values
    (oid, 'summer-start', 'انطلاق النادي الصيفيّ ١٤٤٨', 'استقبلنا ٤٨ مشاركاً في أربعة فرق ملوّنة، وبدأ الدوريّ والمسابقات.', today - 5, true),
    (oid, 'partners', 'شراكة جديدة مع إدارة التعليم', 'توقيع اتّفاقيّة لتنفيذ برامج القيم في المدارس.', today - 20, true),
    (oid, 'volunteers', 'تكريم ٣٠ متطوّعاً', 'سلّمنا شهادات الساعات التطوّعيّة لمشرفي الموسم الماضي.', today - 40, true);
  insert into faqs(org_id, question, answer, sort, published) values
    (oid, 'كيف أسجّل ابني؟', 'من صفحة البرنامج اضغط «سجّل الآن» وأكمل البيانات.', 1, true),
    (oid, 'هل البرامج مجّانيّة؟', 'أغلب البرامج برسوم رمزيّة، ولدينا مقاعد مجّانيّة للأسر المحتاجة.', 2, true),
    (oid, 'ما الأعمار المستهدفة؟', 'من الخامس الابتدائيّ حتى الثالث الثانويّ.', 3, true);
  insert into partners(org_id, name, sort, published) values (oid, 'إدارة التعليم (تجريبيّ)', 1, true), (oid, 'بلديّة المحافظة (تجريبيّ)', 2, true);
  insert into testimonials(org_id, kind, name, role, quote, program, sort, published) values
    (oid, 'quote', 'وليّ أمر', 'أب لمشارك', 'ابني صار يحافظ على الصلاة ويرجع متحمّس كلّ يوم.', 'النادي الصيفيّ', 1, true),
    (oid, 'quote', 'مشارك', 'الثاني المتوسّط', 'أحلى شيء البنك والمتجر وخلية الحروف!', 'النادي الصيفيّ', 2, true);

  -- الموسم
  insert into seasons(org_id, name, start_date, end_date, phase, teams, settings) values (oid, 'النادي الصيفيّ ١٤٤٨', today - 5, today + 23, 'run', teams,
    '{"city":"الأحساء","transfers":true,"attend_coins":5,"salary":{"on":true,"amount":20,"days":[4],"time":"17:00","stage":"","label":"راتب الأسبوع"}}') returning id into sid;
  for i in 1..6 loop
    insert into season_staff(org_id, season_id, name, role, stage, perms, active)
    values (oid, sid, first[(i * 5) % 24 + 1] || ' ' || last[(i * 3) % 12 + 1], case when i = 1 then 'lead' else 'staff' end,
      case when i = 1 then '' else stages[(i % 3) + 1] end, case when i <= 2 then '{"coins":50,"points":true,"sell":true,"post":true,"store":true}' else '{"coins":50,"points":true,"sell":true,"post":true}' end::jsonb, true) returning id into stid;
  end loop;
  for i in 1..48 loop
    insert into season_members(org_id, season_id, name, stage, grade, team_id, guardian_phone)
    values (oid, sid, first[(i * 7) % 24 + 1] || ' ' || first[(i * 11) % 24 + 1] || ' ' || last[(i * 5) % 12 + 1], stages[(i % 3) + 1], grades[(i % 3) + 1], 't' || ((i % 4) + 1), '')
    returning id into mid;
    for k in 1..(2 + i % 4) loop
      insert into season_coins(org_id, season_id, member_id, amount, reason, created_at, staff_id)
      values (oid, sid, mid, (array[10, 20, 25, 50])[(i + k) % 4 + 1], reasons[(i + k) % 6 + 1], now() - ((k * 17 + i) || ' hours')::interval, stid);
    end loop;
    for d in 1..4 loop
      if (i * 13 + d * 7) % 10 < 8 then insert into season_attendance(org_id, season_id, member_id, day, staff_id, at) values (oid, sid, mid, today - d, stid, (today - d + time '16:40') at time zone 'Asia/Riyadh'); end if;
    end loop;
  end loop;
  insert into season_points(org_id, season_id, team_id, points, reason, staff_id) values
    (oid, sid, 't1', 120, 'فوز في الدوريّ', stid), (oid, sid, 't2', 95, 'فوز في خلية الحروف', stid), (oid, sid, 't3', 80, 'انضباط', stid), (oid, sid, 't4', 60, 'تعاون', stid),
    (oid, sid, 't2', 40, 'مشاركة', stid), (oid, sid, 't1', 25, 'إبداع', stid);
  insert into season_items(org_id, season_id, name, price, stock, emoji, image_url, description, sort, active) values
    (oid, sid, 'وجبة عشاء', 30, null, '', 'lib:shop/dinner', 'برجر مع بطاطس وعصير من مطعم الموسم.', 1, true), (oid, sid, 'آيس كريم', 15, null, '', 'lib:shop/icecream', 'كوب آيس كريم بالنكهة التي تختارها.', 2, true),
    (oid, sid, 'كرة قدم', 150, 3, '', 'lib:shop/football', 'كرة مقاس ٥ — لك أن تأخذها للبيت.', 3, true), (oid, sid, 'قبّعة الموسم', 80, 12, '', 'lib:shop/cap', 'قبّعة بشعار الموسم ولون فريقك.', 4, true),
    (oid, sid, 'اختيار النشاط', 100, null, '', 'lib:shop/pick', 'فريقك يختار نشاط يوم الخميس.', 5, true), (oid, sid, 'الصفّ الأوّل في الرحلة', 200, 1, '', 'lib:shop/bus', 'مقعدك محجوز في الصفّ الأوّل في رحلة البحر.', 6, true),
    (oid, sid, 'عصير طازج', 10, null, '', 'lib:shop/juice', 'كوب عصير برتقال بارد.', 7, true), (oid, sid, 'شاحن متنقّل', 250, 2, '', 'lib:shop/powerbank', 'شاحن ١٠ آلاف ملّي أمبير — للرحلات الطويلة.', 8, true);
  for d in 0..6 loop
    insert into season_schedule(org_id, season_id, day, starts, ends, title, place, stage) values
      (oid, sid, today + d, '16:30', '17:15', 'الاستقبال والتسجيل', 'البوّابة', ''),
      (oid, sid, today + d, '17:30', '18:15', 'صلاة العصر ودرس قصير', 'المصلّى', ''),
      (oid, sid, today + d, '18:30', '19:30', (array['دوري كرة القدم','مسابقة خلية الحروف','ورشة تصوير بالجوال','سباحة','من سيربح المليون','رحلة البحر','حفل الختام الأسبوعيّ'])[d + 1], (array['الملعب','القاعة','المعمل','المسبح','القاعة','الشاطئ','الساحة'])[d + 1], ''),
      (oid, sid, today + d, '19:45', '20:30', 'وجبة العشاء', 'الساحة', '');
  end loop;
  select id into mid from season_members where season_id = sid order by no limit 1;
  insert into season_posts(org_id, season_id, kind, title, body, member_id, staff_id, publish_at) values
    (oid, sid, 'program', 'غداً: رحلة البحر 🌊', 'التجمّع الساعة ٤ عصراً عند البوّابة. أحضر قبّعتك وماءك.', null, null, now() - interval '3 hours'),
    (oid, sid, 'honor', 'نجم الأسبوع: الانضباط والصلاة في وقتها', 'حافظ على صلاة الجماعة طوال الأسبوع وكان قدوةً لفريقه.', mid, stid, now() - interval '1 hour'),
    (oid, sid, 'news', 'الأخضر يتصدّر الدوريّ', 'فوز ٣–١ على الأزرق في مباراة حماسيّة.', null, stid, now() - interval '26 hours'),
    (oid, sid, 'teaser', 'شيءٌ كبير قادم يوم الخميس… 👀', 'خمّنوا!', null, null, now() - interval '6 hours');
  insert into season_surveys(org_id, season_id, title, intro, audience, status, questions) values
    (oid, sid, 'رضا المستفيدين عن الموسم', 'رأيك يصنع الموسم القادم — دقيقتان فقط.', 'students', 'open',
     '[{"id":"a","t":"stars","l":"البرامج والأنشطة"},{"id":"b","t":"stars","l":"المشرفون وتعاملهم"},{"id":"c","t":"choice","l":"أكثر شيء أعجبك","o":["الرحلات","المسابقات","الدورات والمهارات","الرياضة"]},{"id":"d","t":"nps","l":"هل تنصح صديقك بالتسجيل معنا؟"},{"id":"e","t":"text","l":"ماذا تتمنّى في الموسم القادم؟"}]'),
    (oid, sid, 'رضا أولياء الأمور', 'شكراً لثقتكم.', 'parents', 'open',
     '[{"id":"a","t":"stars","l":"التواصل وإبلاغكم بالبرامج والمواعيد"},{"id":"b","t":"stars","l":"سلامة الأبناء والإشراف عليهم"},{"id":"c","t":"nps","l":"هل تنصحون غيركم بتسجيل أبنائهم معنا؟"},{"id":"d","t":"text","l":"اقتراحاتكم"}]');
end $$;
select o.name, o.slug, s.code, (select count(*) from season_members where season_id = s.id) members, (select count(*) from season_staff where season_id = s.id) staff
from orgs o join seasons s on s.org_id = o.id where o.slug = 'shabab-demo';
