-- ═══════════════════════════════════════════════════════════════
-- طلبات الانضمام: سنوات الخبرة تُخزَّن فارغة عند عدم وجود خبرة
-- ═══════════════════════════════════════════════════════════════
-- الغرض: واجهة التطبيق تمرّر رقمًا دائمًا (أنواع RPC المولّدة)، فتتجاهل الدالة القيمة حين has_experience=false.
-- القيود: لا تغيير في التوقيع ولا الصلاحيات. الرجوع: إعادة تعريف الدالة من 20261104000000_join_requests.sql.
-- الترتيب: بعد 20261104010000.
-- ═══════════════════════════════════════════════════════════════

create or replace function public.submit_join_request(
  p_full_name text, p_phone text, p_email text, p_city text, p_birth_date date, p_gender text,
  p_degree text, p_major text, p_university text, p_graduation_year integer,
  p_has_experience boolean, p_experience_years integer, p_experience_description text,
  p_experience_age_bands public.age_band[], p_domains public.content_domain[],
  p_preferred_age_bands public.age_band[], p_tech_skills text[], p_signature_name text,
  p_confirmed boolean
)
returns void language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  email_clean text := lower(btrim(coalesce(p_email, '')));
begin
  if p_confirmed is not true then
    raise exception 'يلزم الإقرار بصحة البيانات' using errcode = '23514';
  end if;
  if p_birth_date is null or p_birth_date > (current_date - interval '21 years')::date then
    raise exception 'يشترط ألا يقل عمر المتقدم عن 21 سنة' using errcode = '23514';
  end if;
  if p_graduation_year is null or p_graduation_year > extract(year from current_date)::int then
    raise exception 'سنة التخرج غير صحيحة' using errcode = '23514';
  end if;
  -- بريد مسجّل كحساب: نمنع الطلب (تتولاه الإدارة بالترقية) برسالة عامة موحّدة مع حالة التكرار.
  if exists (select 1 from auth.users u where lower(u.email) = email_clean) then
    raise exception 'تعذّر استلام الطلب بهذه البيانات حاليًا. إن كنت قدّمت من قبل فسنتواصل معك' using errcode = '23514';
  end if;

  begin
    insert into public.join_requests (
      full_name, phone, email, city, birth_date, gender, degree, major, university, graduation_year,
      has_experience, experience_years, experience_description, experience_age_bands,
      domains, preferred_age_bands, tech_skills, signature_name
    ) values (
      btrim(p_full_name), btrim(p_phone), email_clean, btrim(p_city), p_birth_date, nullif(p_gender, ''),
      p_degree, btrim(p_major), btrim(p_university), p_graduation_year,
      p_has_experience, case when p_has_experience then p_experience_years end, nullif(btrim(coalesce(p_experience_description, '')), ''),
      coalesce(p_experience_age_bands, '{}'), p_domains, p_preferred_age_bands,
      coalesce(p_tech_skills, '{}'), btrim(p_signature_name)
    ) returning id into rid;
  exception when unique_violation then
    raise exception 'تعذّر استلام الطلب بهذه البيانات حاليًا. إن كنت قدّمت من قبل فسنتواصل معك' using errcode = '23514';
  end;

  perform public.notify_staff(
    'canManageInstructors', 'طلب انضمام مدرب جديد', btrim(p_full_name), '/admin/join-requests'
  );
end;
$$;
