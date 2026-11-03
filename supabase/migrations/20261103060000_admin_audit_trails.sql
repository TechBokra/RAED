-- ═══════════════════════════════════════════════════════════════
-- سجل تدقيق تلقائي لقرارات الإدارة الحساسة
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: كل تغيير من إداري على حالة جلسة منهج، أو تفعيل/سعر خطة، أو حالة تسجيل،
--   يُسجَّل في audit_logs تلقائيًا بمُشغِّل في القاعدة (لا يعتمد على كود التطبيق ولا يُنسى).
--   السجل يحفظ من (actor_id) وماذا (من → إلى).
--
-- القاعدة: يُسجَّل فقط حين يكون auth.uid() موجودًا (تغيير من مستخدم مسجّل).
--   عمليات الخادم المباشرة (service role) لها مسارها الخاص لاحقًا.
--
-- الترتيب: بعد 20261103050000.
-- الرجوع: drop trigger … ; drop function public.audit_column_changes().
-- ═══════════════════════════════════════════════════════════════

create or replace function public.audit_column_changes()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  col text;
  old_j jsonb := to_jsonb(old);
  new_j jsonb := to_jsonb(new);
  changes jsonb := '{}'::jsonb;
begin
  if auth.uid() is null then
    return new;
  end if;

  foreach col in array tg_argv loop
    if old_j -> col is distinct from new_j -> col then
      changes := changes || jsonb_build_object(col, jsonb_build_object('from', old_j -> col, 'to', new_j -> col));
    end if;
  end loop;

  if changes <> '{}'::jsonb then
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'update', tg_table_name, new_j ->> 'id', jsonb_build_object('changes', changes));
  end if;
  return new;
end;
$$;

revoke execute on function public.audit_column_changes() from public, anon, authenticated;

create trigger program_sessions_audit
  after update on public.program_sessions
  for each row execute function public.audit_column_changes('status');

create trigger program_plans_audit
  after update on public.program_plans
  for each row execute function public.audit_column_changes('is_active', 'price_total');

create trigger enrollments_audit
  after update on public.enrollments
  for each row execute function public.audit_column_changes('status', 'discount_amount', 'instructor_id');

create trigger user_profiles_audit
  after update on public.user_profiles
  for each row execute function public.audit_column_changes('role', 'admin_role_id', 'suspended_at', 'archived_at');
