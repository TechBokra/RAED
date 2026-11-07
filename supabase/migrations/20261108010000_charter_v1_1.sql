-- الغرض: رفع نسخة ميثاق المدرب إلى 1.1 بعد إضافة بند «حضور ولي الأمر والمشرفين».
-- الفكرة: current_charter_version() هي مرجع النسخة المطلوبة؛ رفعها يجعل توقيع 1.0 غير ساري فيُطلب التوقيع من جديد
--         (السجل القديم يبقى كما هو بتاريخه، ولا يُمحى).
-- الأثر: كل مدرب موقّع على 1.0 يعود «غير مستوفٍ» لشرط حماية الطفل حتى يوقّع 1.1 (يظهر له ذلك في لوحته).
--        رقم النسخة في الكود (src/lib/instructor/charter.ts) يجب أن يطابقه.
-- الرجوع: إعادة تعريف الدالة بالقيمة '1.0' (وإرجاع CHARTER_VERSION في الكود).
-- التحقق: supabase/tests/trainer_charter.test.sql (يوقّع بالنسخة 1.1).

create or replace function public.current_charter_version()
returns text language sql immutable set search_path = public as $$ select '1.1'::text $$;
