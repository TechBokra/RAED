-- يختبر دفعة تحديات 6–9 (ديني/صحي/شخصي): 144 مسودة بمفاتيح سليمة وتوزيع غير منحاز.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql
\i ../seed/curriculum_6-9_extension.sql
\i ../seed/challenges_6_9_extension.sql

select t.ok((select count(*) from public.challenge_items) = 144, '144 تحديًا');
select t.ok((select count(*) from public.challenge_answer_keys) = 144, 'لكل تحدٍّ مفتاح إجابة');
select t.ok((select count(*) from public.challenge_items where status <> 'draft') = 0, 'كلها مسودات (لا نشر تلقائي)');
select t.ok((select min(c) = 4 and max(c) = 4 from (select count(*) c from public.challenge_items group by program_session_id) x), '4 تحديات لكل جلسة');
select t.ok((select count(distinct program_session_id) from public.challenge_items) = 36, '36 جلسة مغطاة');
select t.ok((select count(*) from public.challenge_items where age_band <> '6-9') = 0, 'كلها لفئة 6–9');
select t.ok((select count(*) from public.challenge_items where domain not in ('religious', 'health', 'personal')) = 0, 'المجالات الثلاثة الجديدة فقط');
select t.ok((select count(*) from public.challenge_items where difficulty = 2) = 36 and (select count(*) from public.challenge_items where difficulty = 1) = 108, 'تحدٍّ تطبيقي واحد لكل جلسة (مستوى 2)');
select t.ok((select count(*) from public.challenge_items i join public.program_sessions s on s.id = i.program_session_id where i.domain <> s.domain) = 0, 'مجال التحدي = مجال جلسته');
select t.ok((select count(*) from public.challenge_items i join public.challenge_answer_keys k on k.item_id = i.id
              where not exists (select 1 from jsonb_array_elements(i.options) o where o ->> 'id' = k.correct ->> 'choice')) = 0,
            'الإجابة الصحيحة دائمًا أحد الخيارات');
select t.ok((select max(n)::numeric / 144 from (select count(*) n from public.challenge_answer_keys group by correct ->> 'choice') x) < 0.45,
            'لا حرف إجابة يتجاوز 45%');
select t.ok((select count(*) from public.challenge_items where type = 'true_false' and options <> '[{"id":"a","label":"صح"},{"id":"b","label":"خطأ"}]'::jsonb) = 0, 'صح/خطأ بخيارين ثابتين');
select t.ok((select count(*) from public.challenge_answer_keys k join public.challenge_items i on i.id = k.item_id
              where i.type = 'true_false' and k.correct ->> 'choice' = 'b') between 10 and 27, 'نسبة عبارات «خطأ» معقولة');
-- إعادة التشغيل آمنة (لا تكرار)
\i ../seed/challenges_6_9_extension.sql
select t.ok((select count(*) from public.challenge_items) = 144, 'إعادة التشغيل لا تكرر');
\echo ✅ اكتملت اختبارات دفعة تحديات 6–9 الموسعة
