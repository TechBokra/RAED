-- يختبر دفعة تحديات 16–18 (كل المجالات): 288 مسودة بمفاتيح سليمة وتوزيع غير منحاز.
\set ON_ERROR_STOP on
\i ../seed/curriculum_16-18.sql
\i ../seed/challenges_16_18.sql

select t.ok((select count(*) from public.challenge_items) = 288, '288 تحديًا');
select t.ok((select count(*) from public.challenge_answer_keys) = 288, 'لكل تحدٍّ مفتاح إجابة');
select t.ok((select count(*) from public.challenge_items where status <> 'draft') = 0, 'كلها مسودات (لا نشر تلقائي)');
select t.ok((select min(c) = 4 and max(c) = 4 from (select count(*) c from public.challenge_items group by program_session_id) x), '4 تحديات لكل جلسة');
select t.ok((select count(distinct program_session_id) from public.challenge_items) = 72, '72 جلسة مغطاة');
select t.ok((select count(*) from public.challenge_items where age_band <> '16-18') = 0, 'كلها لفئة 16–18');
select t.ok((select count(distinct domain) from public.challenge_items) = 5, 'المجالات الخمسة كلها');
select t.ok((select count(*) from public.challenge_items where difficulty = 2) = 72 and (select count(*) from public.challenge_items where difficulty = 1) = 216, 'تحدٍّ تطبيقي واحد لكل جلسة (مستوى 2)');
select t.ok((select count(*) from public.challenge_items i join public.program_sessions s on s.id = i.program_session_id where i.domain <> s.domain) = 0, 'مجال التحدي = مجال جلسته');
select t.ok((select count(*) from public.challenge_items i join public.challenge_answer_keys k on k.item_id = i.id
              where not exists (select 1 from jsonb_array_elements(i.options) o where o ->> 'id' = k.correct ->> 'choice')) = 0,
            'الإجابة الصحيحة دائمًا أحد الخيارات');
select t.ok((select max(n)::numeric / 288 from (select count(*) n from public.challenge_answer_keys group by correct ->> 'choice') x) < 0.45,
            'لا حرف إجابة يتجاوز 45%');
select t.ok((select count(*) from public.challenge_items where type = 'true_false' and options <> '[{"id":"a","label":"صح"},{"id":"b","label":"خطأ"}]'::jsonb) = 0, 'صح/خطأ بخيارين ثابتين');
select t.ok((select count(*) from public.challenge_answer_keys k join public.challenge_items i on i.id = k.item_id
              where i.type = 'true_false' and k.correct ->> 'choice' = 'b') between 25 and 45, 'نسبة عبارات «خطأ» معقولة (عن 40%)');
select t.ok((select count(*) from public.challenge_items where prompt ~ '''') = 0, 'لا علامة اقتباس مفردة في النصوص');
-- إعادة التشغيل آمنة (لا تكرار)
\i ../seed/challenges_16_18.sql
select t.ok((select count(*) from public.challenge_items) = 288, 'إعادة التشغيل لا تكرر');
\echo ✅ اكتملت اختبارات دفعة تحديات 16–18
