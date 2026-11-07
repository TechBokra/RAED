-- الغرض: تثبيت search_path لثلاث دوال أضفناها مع الأقساط (تنبيه function_search_path_mutable من فاحص الأمان).
-- الفكرة: الدوال نقية أو تستعمل أسماء مؤهَّلة (auth.uid)، فتثبيت المسار لا يغيّر سلوكها ويسدّ باب اختطاف الأسماء.
alter function public.installment_percents_ok(numeric[]) set search_path = public;
alter function public.split_installments(numeric, numeric[], date, integer) set search_path = public;
alter function public.enrollments_scheme_immutable() set search_path = public;
