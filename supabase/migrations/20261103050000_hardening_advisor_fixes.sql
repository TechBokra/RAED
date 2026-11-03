-- ═══════════════════════════════════════════════════════════════
-- تحصين بعد أول تطبيق على Supabase الحقيقي (توصيات المستشار)
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: معالجة ما أظهره Supabase Advisors بعد تطبيق الملفات الأربعة:
--   ١) دوال security definer قابلة للاستدعاء عبر /rest/v1/rpc من anon/authenticated
--      بلا حاجة: مُشغِّلات (guards) ودوال مساعدة داخلية → نسحب EXECUTE.
--      ما تحتاجه سياسات RLS أو الواجهة يبقى لـauthenticated فقط.
--   ٢) search_path ثابت لكل الدوال (age_band_for وغيرها).
--   ٣) auth.uid() داخل السياسات → (select auth.uid()) لتُقيَّم مرة واحدة لكل استعلام.
--   ٤) فهارس للمفاتيح الأجنبية التي بلا فهرس.
--
-- الترتيب: بعد 20261103040000. لا يغيّر سلوكًا ظاهرًا.
-- الرجوع: إعادة منح EXECUTE وإسقاط الفهارس؛ لا بيانات تتأثر.
-- ═══════════════════════════════════════════════════════════════

-- ── ١) search_path ثابت ───────────────────────────────────────
alter function public.age_band_for(date, date)   set search_path = public;
alter function public.touch_updated_at()          set search_path = public;
alter function public.cairo_today()               set search_path = public;
alter function public.child_points(uuid)          set search_path = public;
alter function public.points_ledger_immutable()   set search_path = public;

-- ── ٢) سحب EXECUTE ───────────────────────────────────────────
-- مُشغِّلات: لا تُستدعى يدويًا أصلًا، والتنفيذ كمُشغِّل لا يتطلب EXECUTE.
revoke execute on function
  public.handle_new_user(),
  public.user_profiles_guard(),
  public.child_profiles_guard(),
  public.notifications_guard(),
  public.program_plans_guard(),
  public.enrollments_before_insert(),
  public.enrollments_before_update(),
  public.enrollments_check_instructor(),
  public.enrollments_after_activate(),
  public.instructors_guard(),
  public.challenge_items_guard(),
  public.session_incidents_guard()
from public, anon, authenticated;

-- دوال داخلية تُستدعى من دوال security definer أخرى فقط.
revoke execute on function
  public.instructor_accredited_for_plan(uuid, uuid),
  public.can_answer_for_child(uuid)
from public, anon, authenticated;

-- مساعِدات تقرؤها سياسات RLS عند authenticated: تبقى لهم، وتُسحب من anon.
-- (سياسات anon لا تستدعي أيًّا منها.)
revoke execute on function
  public.is_admin(),
  public.is_super_admin(),
  public.has_permission(text),
  public.my_instructor_id(),
  public.my_child_ids(),
  public.my_enrollment_ids(),
  public.instructor_can_see_child(uuid),
  public.instructor_can_see_enrollment(uuid),
  public.session_party_role(uuid)
from public, anon;
grant execute on function
  public.is_admin(),
  public.is_super_admin(),
  public.has_permission(text),
  public.my_instructor_id(),
  public.my_child_ids(),
  public.my_enrollment_ids(),
  public.instructor_can_see_child(uuid),
  public.instructor_can_see_enrollment(uuid),
  public.session_party_role(uuid)
to authenticated;

-- ── ٣) (select auth.uid()) في السياسات ───────────────────────
alter policy user_profiles_select_own on public.user_profiles
  using (id = (select auth.uid()));
alter policy user_profiles_select_child_account on public.user_profiles
  using (exists (
    select 1 from public.child_profiles c
    where c.account_profile_id = user_profiles.id and c.guardian_id = (select auth.uid())
  ));
alter policy user_profiles_update_own on public.user_profiles
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

alter policy child_profiles_select_guardian on public.child_profiles
  using (guardian_id = (select auth.uid()));
alter policy child_profiles_select_self on public.child_profiles
  using (account_profile_id = (select auth.uid()));
alter policy child_profiles_insert_guardian on public.child_profiles
  with check (guardian_id = (select auth.uid()));
alter policy child_profiles_update_guardian on public.child_profiles
  using (guardian_id = (select auth.uid())) with check (guardian_id = (select auth.uid()));

alter policy notifications_select_own on public.notifications
  using (recipient_id = (select auth.uid()));
alter policy notifications_update_own on public.notifications
  using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));

alter policy instructors_select_own on public.instructors
  using (user_id = (select auth.uid()));
alter policy instructors_update_own on public.instructors
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter policy enrollments_select_guardian on public.enrollments
  using (guardian_id = (select auth.uid()));
alter policy enrollments_insert on public.enrollments
  with check (guardian_id = (select auth.uid()) or public.has_permission('canManageEnrollments'));
alter policy enrollments_update_guardian on public.enrollments
  using (guardian_id = (select auth.uid())) with check (guardian_id = (select auth.uid()));

alter policy change_requests_select on public.session_change_requests
  using (
    requester_id = (select auth.uid())
    or public.has_permission('canManageEnrollments')
    or exists (select 1 from public.sessions s
               where s.id = session_id
                 and (s.enrollment_id = any (public.my_enrollment_ids()) or s.instructor_id = public.my_instructor_id()))
  );
alter policy incidents_select on public.session_incidents
  using (reporter_id = (select auth.uid()) or public.has_permission('canManageIncidents'));
alter policy feedback_select on public.session_feedback
  using (reviewer_id = (select auth.uid()) or public.has_permission('canViewReports') or public.has_permission('canReviewQuality'));
alter policy qa_reviews_all on public.session_qa_reviews
  using (public.has_permission('canReviewQuality'))
  with check (public.has_permission('canReviewQuality') and reviewer_id = (select auth.uid()));

-- ── ٤) فهارس المفاتيح الأجنبية ───────────────────────────────
create index if not exists audit_logs_actor_idx                 on public.audit_logs (actor_id);
create index if not exists challenge_assignments_item_idx       on public.challenge_assignments (item_id);
create index if not exists challenge_items_created_by_idx       on public.challenge_items (created_by);
create index if not exists challenge_items_program_session_idx  on public.challenge_items (program_session_id);
create index if not exists challenge_items_reviewed_by_idx      on public.challenge_items (reviewed_by);
create index if not exists child_badges_badge_idx               on public.child_badges (badge_id);
create index if not exists enrollments_plan_idx                 on public.enrollments (plan_id);
create index if not exists enrollments_preferred_instructor_idx on public.enrollments (preferred_instructor_id);
create index if not exists program_sessions_approved_by_idx     on public.program_sessions (approved_by);
create index if not exists session_change_requests_decided_idx  on public.session_change_requests (decided_by);
create index if not exists session_change_requests_requester_idx on public.session_change_requests (requester_id);
create index if not exists session_feedback_reviewer_idx        on public.session_feedback (reviewer_id);
create index if not exists session_incidents_child_idx          on public.session_incidents (child_id);
create index if not exists session_incidents_enrollment_idx     on public.session_incidents (enrollment_id);
create index if not exists session_incidents_reporter_idx       on public.session_incidents (reporter_id);
create index if not exists session_incidents_resolved_by_idx    on public.session_incidents (resolved_by);
create index if not exists session_qa_reviews_reviewer_idx      on public.session_qa_reviews (reviewer_id);
create index if not exists session_reports_instructor_idx       on public.session_reports (instructor_id);
create index if not exists sessions_program_session_idx         on public.sessions (program_session_id);
create index if not exists site_settings_updated_by_idx         on public.site_settings (updated_by);
create index if not exists trainer_accreditations_certified_idx on public.trainer_accreditations (certified_by);
create index if not exists user_profiles_admin_role_idx         on public.user_profiles (admin_role_id);
