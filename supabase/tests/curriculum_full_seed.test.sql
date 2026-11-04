-- يختبر بذرة المنهج الكامل: 4 برامج × 72 جلسة (5 مجالات)، كلها مسودات، وخطط غير مفعّلة لا تُفعَّل قبل الاعتماد.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql
\i ../seed/curriculum_6-9_extension.sql
\i ../seed/curriculum_10-12.sql
\i ../seed/curriculum_13-15.sql
\i ../seed/curriculum_16-18.sql

select t.ok((select count(*) from public.programs) = 4, '4 برامج (واحد لكل فئة عمرية)');
select t.ok((select count(*) from public.programs where is_active) = 0, 'لا برنامج مفعّل تلقائيًا');
select t.ok((select bool_and(cardinality(domains) = 5) from public.programs), 'كل برنامج يغطي المجالات الخمسة');
select t.ok((select bool_and(c = 72) from (select count(*) c from public.program_sessions group by program_id) x), '72 جلسة لكل برنامج');
select t.ok((select count(*) from public.program_sessions) = 288, '288 جلسة إجمالًا');
select t.ok((select count(*) from public.program_sessions where status <> 'draft') = 0, 'كلها مسودات (لا اعتماد تلقائي)');
select t.ok((select bool_and(mn = 1 and mx = 72 and n = 72) from (select min(position) mn, max(position) mx, count(distinct position) n from public.program_sessions group by program_id) x), 'المواضع 1..72 بلا تكرار لكل برنامج');
select t.ok((select count(*) from public.program_sessions where char_length(btrim(core_activity)) = 0 or char_length(btrim(applied_challenge)) = 0 or char_length(btrim(main_goal)) = 0 or jsonb_array_length(sub_goals) = 0) = 0, 'كل جلسة لها هدف وأهداف فرعية ونشاط وتحدٍّ');

-- عدد جلسات كل مجال في كل فئة = ما في ملفات المشروع
select t.ok((select count(*) from public.program_sessions s join public.programs p on p.id = s.program_id where p.age_band = '6-9' and s.domain = 'psychological') = 18
        and (select count(*) from public.program_sessions s join public.programs p on p.id = s.program_id where p.age_band = '6-9' and s.domain = 'social') = 18
        and (select count(*) from public.program_sessions s join public.programs p on p.id = s.program_id where p.age_band = '6-9' and s.domain in ('religious', 'personal', 'health')) = 36, '6-9: 18 + 18 + 36');
select t.ok((select string_agg(domain::text || ':' || n, ',' order by domain::text) from (
  select s.domain, count(*) n from public.program_sessions s join public.programs p on p.id = s.program_id where p.age_band = '10-12' group by s.domain) x)
  = 'health:14,personal:14,psychological:16,religious:14,social:14', '10-12: 16/14/14/14/14');
select t.ok((select string_agg(domain::text || ':' || n, ',' order by domain::text) from (
  select s.domain, count(*) n from public.program_sessions s join public.programs p on p.id = s.program_id where p.age_band = '13-15' group by s.domain) x)
  = 'health:14,personal:16,psychological:14,religious:14,social:14', '13-15: 14/16/14/14/14');
select t.ok((select string_agg(domain::text || ':' || n, ',' order by domain::text) from (
  select s.domain, count(*) n from public.program_sessions s join public.programs p on p.id = s.program_id where p.age_band = '16-18' group by s.domain) x)
  = 'health:14,personal:18,psychological:13,religious:14,social:13', '16-18: 14/18/13/14/13');

-- الجلسات 1–36 في 6-9 لم تتغير، والامتداد يبدأ من 37
select t.ok((select title from public.program_sessions s join public.programs p on p.id = s.program_id where p.slug = 'psych-social-6-9' and position = 1) = 'اكتشاف المشاعر الأولى - الفرح والحزن', '6-9: الجلسة 1 كما هي');
select t.ok((select bool_and(domain in ('religious', 'personal', 'health')) from public.program_sessions s join public.programs p on p.id = s.program_id where p.slug = 'psych-social-6-9' and position > 36), '6-9: ما بعد 36 من المجالات الثلاثة الجديدة');

-- ثلاث خطط (12 و36 و72) لكل برنامج، غير مفعّلة، وبالأسعار المعتمدة
select t.ok((select count(*) from public.program_plans) = 12 and (select count(*) from public.program_plans where is_active) = 0, '12 خطة (3 × 4) كلها غير مفعّلة');
select t.ok((select bool_and(price_total = sessions_count * case sessions_count when 12 then 600 when 36 then 500 else 450 end) from public.program_plans), 'الأسعار 600 / 500 / 450 للجلسة');

-- كل عنوان فريد داخل البرنامج (حتى لا تتشابه جلستان)
select t.ok((select count(*) from (select program_id, title from public.program_sessions group by 1, 2 having count(*) > 1) d) = 0, 'لا عناوين مكررة داخل البرنامج');

-- تفعيل خطة قبل اعتماد المنهج مرفوض (ADR 0006)
do $$
begin
  begin
    update public.program_plans set is_active = true where sessions_count = 72;
    raise exception 'FAIL: فُعِّلت خطة بلا منهج معتمد';
  exception when check_violation then
    raise notice 'ok - تفعيل الخطة قبل اعتماد المنهج رُفض';
  end;
end $$;

-- اعتماد أول 12 جلسة في برنامج 10-12 يتيح تفعيل خطة 12 فقط
update public.program_sessions s set status = 'approved', approved_at = now()
  from public.programs p where p.id = s.program_id and p.slug = 'all-10-12' and s.position <= 12;
update public.program_plans pl set is_active = true
  from public.programs p where p.id = pl.program_id and p.slug = 'all-10-12' and pl.sessions_count = 12;
select t.ok((select pl.is_active from public.program_plans pl join public.programs p on p.id = pl.program_id where p.slug = 'all-10-12' and pl.sessions_count = 12), 'خطة 12 تُفعَّل بعد اعتماد أول 12 جلسة');
do $$
begin
  begin
    update public.program_plans pl set is_active = true from public.programs p
     where p.id = pl.program_id and p.slug = 'all-10-12' and pl.sessions_count = 36;
    raise exception 'FAIL: فُعِّلت خطة 36 باعتماد 12 فقط';
  exception when check_violation then
    raise notice 'ok - خطة 36 مرفوضة قبل اعتماد 36 جلسة';
  end;
end $$;

-- إعادة التشغيل آمنة: لا تكرار ولا تغيير للحالة
\i ../seed/curriculum_6-9_extension.sql
\i ../seed/curriculum_10-12.sql
\i ../seed/curriculum_13-15.sql
\i ../seed/curriculum_16-18.sql
select t.ok((select count(*) from public.program_sessions) = 288 and (select count(*) from public.program_plans) = 12 and (select count(*) from public.programs) = 4, 'إعادة التشغيل لا تكرر شيئًا');
select t.ok((select count(*) from public.program_sessions where status = 'approved') = 12, 'إعادة التشغيل لا تغيّر الاعتماد');
\echo ✅ اكتملت اختبارات بذرة المنهج الكامل
