-- يختبر بذرة المنهج الحقيقي: 36 جلسة مسودة بتناوب المجالين، وخطط غير مفعّلة لا تُفعَّل قبل الاعتماد.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql

select t.ok((select count(*) from public.program_sessions) = 36, '36 جلسة مستوردة');
select t.ok((select count(*) from public.program_sessions where status = 'draft') = 36, 'كلها مسودات (لا اعتماد تلقائي)');
select t.ok((select count(*) from public.program_sessions where domain = 'psychological') = 18
        and (select count(*) from public.program_sessions where domain = 'social') = 18, '18 نفسي + 18 اجتماعي');
select t.ok((select min(position) = 1 and max(position) = 36 and count(distinct position) = 36 from public.program_sessions), 'المواضع 1..36 بلا تكرار');
select t.ok((select bool_and((position % 2 = 1) = (domain = 'psychological')) from public.program_sessions), 'تناوب: فردي = نفسي، زوجي = اجتماعي');
select t.ok((select title from public.program_sessions where position = 1) = 'اكتشاف المشاعر الأولى - الفرح والحزن', 'الجلسة 1 = أول جلسة نفسية');
select t.ok((select title from public.program_sessions where position = 2) = 'مشاعري ومشاعر أصدقائي', 'الجلسة 2 = أول جلسة اجتماعية');
select t.ok((select count(*) from public.program_sessions where char_length(btrim(core_activity)) = 0 or char_length(btrim(applied_challenge)) = 0 or jsonb_array_length(sub_goals) = 0) = 0, 'كل جلسة لها أهداف فرعية ونشاط وتحدٍّ');
select t.ok((select count(*) from public.programs where is_active) = 0, 'البرنامج غير مفعّل');
select t.ok((select count(*) from public.program_plans where is_active) = 0 and (select count(*) from public.program_plans) = 2, 'خطتان غير مفعّلتين (12 و36)');
select t.ok((select price_total from public.program_plans where sessions_count = 12) = 7200 and (select price_total from public.program_plans where sessions_count = 36) = 18000, 'الأسعار 600×12 و500×36');

-- تفعيل خطة قبل اعتماد المنهج مرفوض (ADR 0006)
do $$
begin
  begin
    update public.program_plans set is_active = true where sessions_count = 12;
    raise exception 'FAIL: فُعِّلت خطة بلا منهج معتمد';
  exception when check_violation then
    raise notice 'ok - تفعيل الخطة قبل اعتماد المنهج رُفض';
  end;
end $$;

-- إعادة التشغيل آمنة
\i ../seed/curriculum_psych_social_6_9.sql
select t.ok((select count(*) from public.program_sessions) = 36 and (select count(*) from public.program_plans) = 2, 'إعادة التشغيل لا تكرر شيئًا');
\echo ✅ اكتملت اختبارات بذرة المنهج

-- العرض المختصر: لا يظهر إلا المعتمد في برنامج مفعّل
select t.as_anon();
select t.ok((select count(*) from public.program_outline((select id from public.programs limit 1))) = 0, 'لا شيء يظهر قبل التفعيل والاعتماد');
select t.as_service();
update public.program_sessions set status = 'approved', approved_at = now() where position <= 3;
select t.as_anon();
select t.ok((select count(*) from public.program_outline((select id from public.programs limit 1))) = 0, 'برنامج غير مفعّل لا يظهر منهجه');
select t.as_service();
update public.programs set is_active = true;
select t.as_anon();
select t.ok((select count(*) from public.program_outline((select id from public.programs limit 1))) = 3, 'يظهر المعتمد فقط (3 جلسات) للزائر');
select t.ok((select count(*) from public.program_sessions) = 0, 'الزائر ما زال لا يقرأ جدول الجلسات نفسه');
select t.as_service();
\echo ✅ اختبار العرض المختصر
