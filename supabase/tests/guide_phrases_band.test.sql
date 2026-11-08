-- اختبارات: عبارات المرشد حسب الفئة العمرية — العمود والبذور وعدم التكرار.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

do $$
declare
  ctx text;
  band text;
begin
  -- لكل مناسبة في كل فئة 4 عبارات مفعّلة على الأقل، والعبارات القديمة العامة باقية (age_band فارغ)
  foreach band in array array['6-9', '10-12', '13-15', '16-18'] loop
    foreach ctx in array array['welcome', 'done', 'goal_met', 'session_day', 'rest'] loop
      perform t.ok((select count(*) from public.guide_phrases
                     where age_band = band::public.age_band and context = ctx and is_active) >= 4,
                   'عبارات ' || ctx || ' لفئة ' || band);
    end loop;
  end loop;
  perform t.ok((select count(*) from public.guide_phrases where age_band is not null) = 80, '80 عبارة حسب الفئة');
  perform t.ok((select count(*) from public.guide_phrases where age_band is null) = 11, 'العبارات العامة القديمة باقية');
  perform t.ok(not exists (select 1 from public.guide_phrases group by context, body having count(*) > 1), 'لا عبارة مكررة في المناسبة');
  perform t.ok(not exists (select 1 from public.guide_phrases where char_length(btrim(body)) not between 3 and 200), 'حدود الطول');
end $$;

-- إعادة تشغيل البذور لا تكرر شيئًا
\i ../migrations/20261108080000_guide_phrases_by_band.sql
select t.ok((select count(*) from public.guide_phrases where age_band is not null) = 80, 'إعادة التشغيل لا تكرر العبارات');
