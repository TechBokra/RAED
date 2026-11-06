-- الغرض: لوحة مؤشرات الأداء للمالك (/admin/kpis): قمع التحويل، الإيراد المؤكد، الحضور، التفاعل، الرضا، الإعلانات.
-- الفكرة: دالة واحدة تعيد أعدادًا ومتوسطات مجمّعة فقط (لا صف شخصي واحد)، لمن يملك canViewReports.
-- الأمان: security definer لتجاوز RLS في التجميع، وتُرفض بـ 42501 لغيرهم. كل رقم قياس حي لحظة الاستدعاء.
-- الرجوع: drop function public.admin_kpis();

create or replace function public.admin_kpis()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_paid constant text[] := array['active', 'paused', 'completed'];
begin
  if not public.has_permission('canViewReports') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'generated_at', now(),
    'people', jsonb_build_object(
      'guardians',     (select count(*) from public.user_profiles where role = 'guardian' and archived_at is null),
      'guardians_7d',  (select count(*) from public.user_profiles where role = 'guardian' and created_at >= now() - interval '7 days'),
      'guardians_30d', (select count(*) from public.user_profiles where role = 'guardian' and created_at >= now() - interval '30 days'),
      'children',      (select count(*) from public.child_profiles where archived_at is null),
      'children_30d',  (select count(*) from public.child_profiles where created_at >= now() - interval '30 days')),
    'funnel', jsonb_build_object(
      'guardians',  (select count(*) from public.user_profiles where role = 'guardian' and archived_at is null),
      'with_child', (select count(distinct guardian_id) from public.child_profiles where archived_at is null),
      'intro',      (select count(distinct guardian_id) from public.intro_sessions),
      'enrolled',   (select count(distinct guardian_id) from public.enrollments where status <> 'cancelled'),
      'paid',       (select count(distinct guardian_id) from public.enrollments where status::text = any (v_paid))),
    'money', jsonb_build_object(
      'confirmed_30d',   coalesce((select sum(amount) from public.enrollments
                                    where status::text = any (v_paid)
                                      and coalesce(started_at, updated_at) >= now() - interval '30 days'), 0),
      'confirmed_total', coalesce((select sum(amount) from public.enrollments where status::text = any (v_paid)), 0),
      'awaiting',        coalesce((select sum(amount) from public.enrollments where status = 'awaiting_verification'), 0)),
    'sessions', jsonb_build_object(
      'completed_30d',        (select count(*) from public.sessions where status = 'completed' and scheduled_at >= now() - interval '30 days'),
      'missed_student_30d',   (select count(*) from public.sessions where status = 'missed_student' and scheduled_at >= now() - interval '30 days'),
      'missed_instructor_30d',(select count(*) from public.sessions where status = 'missed_instructor' and scheduled_at >= now() - interval '30 days'),
      'cancelled_30d',        (select count(*) from public.sessions where status = 'cancelled' and scheduled_at >= now() - interval '30 days'),
      'upcoming_7d',          (select count(*) from public.sessions where status in ('scheduled', 'confirmed')
                                and scheduled_at > now() and scheduled_at <= now() + interval '7 days')),
    'engagement', jsonb_build_object(
      'active_children',  (select count(distinct child_id) from public.enrollments where status = 'active'),
      'answered_7d',      (select count(*) from public.challenge_assignments where status = 'answered' and answered_at >= now() - interval '7 days'),
      'answering_7d',     (select count(distinct child_id) from public.challenge_assignments where status = 'answered' and answered_at >= now() - interval '7 days')),
    'satisfaction', jsonb_build_object(
      'feedback_30d',     (select count(*) from public.session_feedback where created_at >= now() - interval '30 days'),
      'understanding',    (select round(avg(understanding)::numeric, 2) from public.session_feedback where created_at >= now() - interval '30 days'),
      'comfort',          (select round(avg(comfort)::numeric, 2) from public.session_feedback where created_at >= now() - interval '30 days'),
      'wants_continue',   (select count(*) from public.session_feedback where wants_to_continue and created_at >= now() - interval '30 days')),
    'ads', jsonb_build_object(
      'impressions_30d',  coalesce((select sum(impressions) from public.ad_stats_daily where day >= current_date - 30), 0),
      'clicks_30d',       coalesce((select sum(clicks) from public.ad_stats_daily where day >= current_date - 30), 0)));
end;
$$;

revoke all on function public.admin_kpis() from public, anon;
grant execute on function public.admin_kpis() to authenticated;
