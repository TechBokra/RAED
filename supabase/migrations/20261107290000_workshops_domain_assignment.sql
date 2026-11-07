-- ═══════════════════════════════════════════════════════════════
-- الغرض: إسناد «الورش العامة» الست (بلا محور) إلى محاورها بقرار المالك (7 نوفمبر، المجموعة ④-3).
-- الفكرة: تحديث `offerings.domain` بحسب الـslug لمن ما زال محوره فارغًا فقط (لا يُكتب فوق تعديل أجرته الإدارة).
--   آداب التعامل ← اجتماعي · أنا القيم ← ديني · كيف أكتشف شغفي؟ ← نفسي · إعلانك الأول ومشروع صغير من بيتك واكتشف العالم في 5 أيام ← شخصي.
-- الأثر: تظهر الورش الست ضمن محاورها في /workshops. لا تغيير في البنية ولا في الصلاحيات.
-- الرجوع: update public.offerings set domain = null where slug in ('ws-guide-7','ws-guide-8','ws-guide-9','ws-guide-10','ws-guide-11','ws-guide-12');
-- التحقق: select slug, domain from public.offerings where slug like 'ws-guide-%' order by slug;
-- ═══════════════════════════════════════════════════════════════

update public.offerings o
   set domain = v.domain::public.content_domain, updated_at = now()
  from (values
    ('ws-guide-7', 'religious'),
    ('ws-guide-8', 'social'),
    ('ws-guide-9', 'personal'),
    ('ws-guide-10', 'psychological'),
    ('ws-guide-11', 'personal'),
    ('ws-guide-12', 'personal')
  ) as v(slug, domain)
 where o.slug = v.slug and o.domain is null;
