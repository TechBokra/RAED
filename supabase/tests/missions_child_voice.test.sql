-- اختبار: إعادة صياغة مهام 6–9 بصوت الطفل بنص بديل منشور دون المساس بالمنهج، وإعادة التشغيل لا تكرر.
\set ON_ERROR_STOP on
\set QUIET on
\i ../seed/curriculum_psych_social_6_9.sql
\i ../seed/curriculum_6-9_extension.sql

-- المهاجرة نفّذت قبل البذرة فلم تُدرج شيئًا؛ نعيد تنفيذ نصها بعد البذرة كما يحدث على قاعدة فيها منهج.
\i ../migrations/20261108040000_missions_child_voice_6_9.sql

select t.ok((select count(*) from public.engagement_items where kind = 'mission' and status = 'published') = 3, 'ثلاثة نصوص بديلة منشورة');
select t.ok((select string_agg(ps.position::text, ',' order by ps.position)
               from public.engagement_items ei join public.program_sessions ps on ps.id = ei.program_session_id) = '1,3,6', 'للجلسات 1 و3 و6');
select t.ok((select count(*) from public.engagement_items where body like 'اطلب من الطفل%') = 0, 'لا نص يخاطب ولي الأمر');
select t.ok((select count(*) from public.program_sessions where applied_challenge like 'اطلب من الطفل%') = 3, 'نص المنهج المعتمد لم يتغير');

\i ../migrations/20261108040000_missions_child_voice_6_9.sql
select t.ok((select count(*) from public.engagement_items) = 3, 'إعادة التشغيل لا تكرر');
\echo ok - missions_child_voice
