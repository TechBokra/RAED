-- يختبر بنك التحديات اليومية المستورَد: 180 مسودة بمفاتيح إجابة سليمة وتوزيع غير منحاز.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql
\i ../seed/challenges_psych_social_6_9.sql

select t.ok((select count(*) from public.challenge_items) = 180, '180 تحديًا');
select t.ok((select count(*) from public.challenge_answer_keys) = 180, 'لكل تحدٍّ مفتاح إجابة');
select t.ok((select count(*) from public.challenge_items where status <> 'draft') = 0, 'كلها مسودات (لا نشر تلقائي)');
select t.ok((select min(c) = 5 and max(c) = 5 from (select count(*) c from public.challenge_items group by program_session_id) x), '5 تحديات لكل جلسة (36 جلسة) = معيار القبول ≥5');
select t.ok((select count(*) from public.challenge_items where age_band <> '6-9') = 0, 'كلها لفئة 6–9');
select t.ok((select count(*) from public.challenge_items where difficulty = 2) = 36 and (select count(*) from public.challenge_items where difficulty = 1) = 144, '36 تحديًا تطبيقيًا (مستوى 2) و144 أساسيًا (مستوى 1)');
select t.ok((select count(*) from public.challenge_items i join public.program_sessions s on s.id = i.program_session_id where i.domain <> s.domain) = 0, 'مجال التحدي = مجال جلسته');
select t.ok((select count(*) from public.challenge_items i join public.challenge_answer_keys k on k.item_id = i.id
              where not exists (select 1 from jsonb_array_elements(i.options) o where o ->> 'id' = k.correct ->> 'choice')) = 0,
            'الإجابة الصحيحة دائمًا أحد الخيارات');
select t.ok((select count(*) from public.challenge_items where jsonb_array_length(options) < 2) = 0, 'كل تحدٍّ بخيارين على الأقل');
select t.ok((select max(n)::numeric / 180 from (select count(*) n from public.challenge_answer_keys group by correct ->> 'choice') x) < 0.45,
            'لا حرف إجابة يتجاوز 45% (لا انحياز لموضع الجواب)');
select t.ok((select count(*) from public.challenge_items where type = 'true_false' and options <> '[{"id":"a","label":"صح"},{"id":"b","label":"خطأ"}]'::jsonb) = 0, 'صح/خطأ بخيارين ثابتين');
select t.ok((select count(*) from public.challenge_answer_keys k join public.challenge_items i on i.id = k.item_id
              where i.type = 'true_false' and k.correct ->> 'choice' = 'b') between 15 and 35, 'نسبة عبارات «خطأ» معقولة (ليست كلها صحيحة)');
select t.ok((select count(*) from public.challenge_items where char_length(prompt) > 1000) = 0, 'نصوص ضمن الحد');

-- الطفل لا يرى المسودات ولا مفاتيحها (RLS)
insert into auth.users (id, email) values ('eeeeeeee-0000-0000-0000-000000000001', 'g@example.test');
select t.as_user('eeeeeeee-0000-0000-0000-000000000001');
select t.ok((select count(*) from public.challenge_items) = 0 and (select count(*) from public.challenge_answer_keys) = 0, 'ولي الأمر لا يرى المسودات ولا المفاتيح');
select t.as_service();

-- نشر تحدٍّ من مدير عام يُسجَّل، وولي الأمر لا ينشر
insert into auth.users (id, email) values ('eeeeeeee-0000-0000-0000-000000000002', 'boss@example.test');
update public.user_profiles set role = 'super_admin' where id = 'eeeeeeee-0000-0000-0000-000000000002';
select t.as_user('eeeeeeee-0000-0000-0000-000000000001');
update public.challenge_items set status = 'published', reviewed_by = 'eeeeeeee-0000-0000-0000-000000000001', reviewed_at = now()
 where id = (select id from public.challenge_items limit 1);
select t.as_service();
select t.ok((select count(*) from public.challenge_items where status = 'published') = 0, 'ولي الأمر لا ينشر تحديًا');
select t.as_user('eeeeeeee-0000-0000-0000-000000000002');
update public.challenge_items set status = 'published', reviewed_by = 'eeeeeeee-0000-0000-0000-000000000002', reviewed_at = now()
 where id = (select id from public.challenge_items order by id limit 1);
select t.as_service();
select t.ok((select count(*) from public.challenge_items where status = 'published') = 1, 'المدير العام ينشر تحديًا مراجَعًا');
select t.ok((select count(*) from public.audit_logs where entity = 'challenge_items' and details -> 'changes' -> 'status' ->> 'to' = 'published') = 1, 'نشر التحدي سُجّل في سجل التدقيق');

-- إعادة التشغيل لا تكرر
\i ../seed/challenges_psych_social_6_9.sql
select t.ok((select count(*) from public.challenge_items) = 180 and (select count(*) from public.challenge_answer_keys) = 180, 'إعادة التشغيل لا تكرر شيئًا');
\echo ✅ اكتملت اختبارات بنك التحديات
